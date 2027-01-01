import { payErrorMessage } from "@goshop/shared";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Linking, View } from "react-native";
import { WebView } from "react-native-webview";

import { Button } from "@/components/Button";
import { FormAlert } from "@/components/FormAlert";
import { LoadingState } from "@/components/StatusMessage";
import { showNotice } from "@/lib/notice";
import { paymentQuery } from "../api/queries";
import { paymentStep } from "../payment-navigation";

/**
 * Midtrans' hosted payment page (Snap's redirect_url) inside the app.
 *
 * - The URL is not a route parameter. goshop://pesanan/…/bayar?url=… would
 *   let a link show any page under GoShop's header; this screen asks the
 *   API for the payment itself.
 * - `originWhitelist={["*"]}` looks careless and is the opposite. With the
 *   default (http and https), the WebView opens every other address with
 *   the system, before asking us. With "*", every address reaches
 *   onShouldStartLoadWithRequest, and payment-navigation.ts decides.
 * - Nothing is injected into the page, and no message handler is set: a
 *   page that takes card numbers gets no bridge to the app.
 * - `incognito` keeps no cookies or cache after the payment.
 */
export function PaymentWebView({
  userId,
  orderId,
}: {
  userId: string;
  orderId: string;
}) {
  const query = useQuery(paymentQuery(userId, orderId));
  const [failed, setFailed] = useState(false);
  // An answer from an earlier visit may be a payment that has ended since.
  const payment = query.isFetchedAfterMount ? query.data : undefined;
  const isFake = payment?.provider === "fake";

  const close = () => {
    router.dismissTo({
      pathname: "/pesanan/[id]/pembayaran",
      params: { id: orderId },
    });
  };

  useEffect(() => {
    // The test gateway has no page to show; its order is paid from a
    // terminal, and the payment screen says how.
    if (isFake) {
      router.dismissTo({
        pathname: "/pesanan/[id]/pembayaran",
        params: { id: orderId },
      });
    }
  }, [isFake, orderId]);

  if (query.isError && !query.isFetching) {
    return (
      <View className="flex-1 justify-center gap-4 p-4">
        <FormAlert message={payErrorMessage(query.error)} />
        <Button
          label="Coba lagi"
          onPress={() => {
            void query.refetch();
          }}
        />
        <Button variant="outline" label="Kembali" onPress={close} />
      </View>
    );
  }
  if (payment === undefined || isFake) {
    return (
      <View className="flex-1 items-center justify-center">
        <LoadingState label="Membuka halaman pembayaran…" />
      </View>
    );
  }
  if (failed) {
    return (
      <View className="flex-1 justify-center gap-4 p-4">
        <FormAlert message="Halaman pembayaran tidak bisa dimuat. Periksa koneksi internet Anda." />
        <Button
          label="Muat ulang"
          onPress={() => {
            setFailed(false);
          }}
        />
        <Button variant="outline" label="Kembali" onPress={close} />
      </View>
    );
  }
  return (
    <WebView
      testID="payment-page"
      source={{ uri: payment.redirect_url }}
      originWhitelist={["*"]}
      incognito
      setSupportMultipleWindows={false}
      startInLoadingState
      onError={() => {
        setFailed(true);
      }}
      // The second net. Android does not ask about a page reached by a form
      // POST, and loads the page anyway when our answer takes longer than
      // 250 ms (react-native-webview's limit); this event always comes.
      onNavigationStateChange={({ url }) => {
        if (paymentStep(url).kind === "finish") close();
      }}
      onShouldStartLoadWithRequest={({ url, isTopFrame }) => {
        const step = paymentStep(url);
        switch (step.kind) {
          case "load":
            return true;
          case "finish":
            // iOS also asks about frames inside the page; only the page
            // itself arriving at the finish URL ends the payment. (Android
            // says true for both.)
            if (isTopFrame) close();
            return false;
          case "open":
            Linking.openURL(step.url).catch(() => {
              if (step.fallback === null) {
                showNotice("Aplikasi pembayaran ini belum terpasang di HP.");
              } else {
                void Linking.openURL(step.fallback);
              }
            });
            return false;
          case "ignore":
            return false;
        }
      }}
    />
  );
}

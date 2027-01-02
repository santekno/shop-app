import { useMutation } from "@tanstack/react-query";
import { router } from "expo-router";
import type { Href } from "expo-router";
import { Pressable, ScrollView, Text } from "react-native";

import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { LoadingState } from "@/components/StatusMessage";
import { loginHref } from "@/features/auth/return-to";
import { session, useSession } from "@/features/auth/session";
import { ConfirmSetting } from "@/features/confirm/ConfirmSetting";
import { ANSWER_NOW } from "@/lib/mutation-options";

/** A row that opens another screen. */
function AccountLink({ label, href }: { label: string; href: Href }) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={label}
      onPress={() => {
        router.push(href);
      }}
      className="min-h-12 flex-row items-center gap-3 rounded-lg border border-border bg-card px-4 active:bg-accent dark:border-border-dark dark:bg-card-dark dark:active:bg-accent-dark"
    >
      <Text className="flex-1 font-sans text-base font-semibold text-foreground dark:text-foreground-dark">
        {label}
      </Text>
      <Icon
        name="lanjut"
        className="text-muted-foreground dark:text-muted-foreground-dark"
      />
    </Pressable>
  );
}

const BODY = "font-sans text-base text-foreground dark:text-foreground-dark";

/** The Akun tab: who is logged in and what is theirs, or the way in. */
export function AccountView() {
  const { status, user, unconfirmed } = useSession();
  const logout = useMutation({
    ...ANSWER_NOW,
    mutationFn: () => session.logout(),
  });
  const retry = useMutation({
    ...ANSWER_NOW,
    mutationFn: () => session.restore(),
  });
  return (
    <ScrollView contentContainerClassName="gap-3 p-4">
      {status === "restoring" && <LoadingState label="Memeriksa sesi…" />}
      {status === "guest" && unconfirmed && (
        <>
          <Text className={BODY}>
            Kami belum bisa memeriksa sesi Anda. Sesi dicoba lagi begitu koneksi
            kembali.
          </Text>
          <Button
            variant="outline"
            label="Coba lagi"
            busy={retry.isPending}
            onPress={() => {
              retry.mutate();
            }}
          />
        </>
      )}
      {status === "guest" && (
        <>
          <Text className={BODY}>
            Masuk untuk melihat pesanan dan alamat Anda.
          </Text>
          <Button
            label="Masuk"
            onPress={() => {
              router.push(loginHref("/akun"));
            }}
          />
        </>
      )}
      {status === "authenticated" && (
        <>
          <Text
            accessibilityRole="header"
            className="font-sans text-xl font-bold text-foreground dark:text-foreground-dark"
          >
            {user.name}
          </Text>
          <Text className={BODY}>{user.email}</Text>
          <AccountLink label="Pesanan saya" href="/pesanan" />
          <AccountLink label="Alamat saya" href="/alamat" />
        </>
      )}
      <AccountLink label="Wishlist saya" href="/wishlist" />
      {status === "authenticated" && (
        <>
          <ConfirmSetting />
          <Button
            variant="destructive"
            label={logout.isPending ? "Keluar…" : "Keluar"}
            busy={logout.isPending}
            onPress={() => {
              logout.mutate();
            }}
          />
        </>
      )}
    </ScrollView>
  );
}

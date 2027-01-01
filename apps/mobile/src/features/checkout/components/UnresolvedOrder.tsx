import { router } from "expo-router";
import { Text } from "react-native";

import { Button } from "@/components/Button";
import { Panel } from "@/components/Panel";
import { ScreenScroll } from "@/components/ScreenScroll";

/**
 * No answer to "Buat pesanan", after every repeat (artikel 13). The order
 * may exist. Saying "gagal" would send the buyer back to order again, and
 * saying nothing would leave them guessing, so the screen says what is
 * true and offers the two safe steps: ask again with the same key, or look
 * in the order history.
 */
export function UnresolvedOrder({
  busy,
  onAskAgain,
}: {
  busy: boolean;
  onAskAgain: () => void;
}) {
  return (
    <ScreenScroll>
      <Panel title="Pesanan Anda belum terkonfirmasi">
        <Text
          accessibilityLiveRegion="polite"
          className="font-sans text-base text-foreground dark:text-foreground-dark"
        >
          Kami belum menerima jawaban dari server, jadi pesanan Anda mungkin
          sudah dibuat. Periksa koneksi, lalu tekan Periksa lagi. Ini aman:
          pesanan tidak akan dibuat dua kali.
        </Text>
        <Button
          label={busy ? "Memeriksa…" : "Periksa lagi"}
          busy={busy}
          onPress={onAskAgain}
        />
        <Button
          variant="outline"
          label="Lihat pesanan saya"
          disabled={busy}
          onPress={() => {
            router.replace("/pesanan");
          }}
        />
      </Panel>
    </ScreenScroll>
  );
}

import { useQuery } from "@tanstack/react-query";
import { Switch, Text, View } from "react-native";

import { askBiometrics, canUseBiometrics } from "./confirm-payment";
import { useConfirmSettings } from "./settings";

/**
 * The switch on the Akun tab. Not drawn on a phone without a sensor or
 * without anything enrolled. Turning it on or off asks for the finger or
 * the face first: a switch anyone can turn off protects nothing.
 */
export function ConfirmSetting() {
  const { enabled, setEnabled } = useConfirmSettings();
  // Asked again when the app comes back to the front: the buyer may have
  // just enrolled a finger in the system settings.
  const { data: available } = useQuery({
    queryKey: ["device", "biometrics"],
    queryFn: canUseBiometrics,
    staleTime: 0,
    networkMode: "always",
  });
  if (available !== true) return null;
  return (
    <View className="min-h-12 flex-row items-center gap-3 rounded-lg border border-border bg-card px-4 py-3 dark:border-border-dark dark:bg-card-dark">
      <Text className="flex-1 font-sans text-base text-foreground dark:text-foreground-dark">
        Konfirmasi dengan sidik jari atau wajah sebelum bayar
      </Text>
      <Switch
        accessibilityLabel="Konfirmasi dengan sidik jari atau wajah sebelum bayar"
        value={enabled}
        onValueChange={(next) => {
          void askBiometrics("Ubah konfirmasi pembayaran").then((confirmed) => {
            if (confirmed) setEnabled(next);
          });
        }}
      />
    </View>
  );
}

import { Text, View } from "react-native";

import { useAnnounceOnIos } from "@/lib/announce";

/**
 * What went wrong with a whole form or action (not one field), above its
 * button. Announced when it appears, like ErrorState.
 */
export function FormAlert({ message }: { message: string }) {
  useAnnounceOnIos(message);
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      className="rounded-md border border-destructive p-3 dark:border-destructive-dark"
    >
      <Text className="font-sans text-base text-destructive dark:text-destructive-dark">
        {message}
      </Text>
    </View>
  );
}

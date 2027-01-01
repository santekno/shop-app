import type { ReactNode } from "react";
import { Text, View } from "react-native";

/** A card with an optional heading: one step of checkout, one order's part. */
export function Panel({
  title,
  children,
}: {
  title?: string;
  children: ReactNode;
}) {
  return (
    <View className="gap-3 rounded-lg border border-border bg-card p-4 dark:border-border-dark dark:bg-card-dark">
      {title !== undefined && (
        <Text
          accessibilityRole="header"
          className="font-sans text-lg font-semibold text-foreground dark:text-foreground-dark"
        >
          {title}
        </Text>
      )}
      {children}
    </View>
  );
}

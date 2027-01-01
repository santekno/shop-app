import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

import { Icon } from "./Icon";

interface RadioOptionProps {
  selected: boolean;
  /** Everything the buyer needs to choose, in one sentence. */
  accessibilityLabel: string;
  onPress: () => void;
  children: ReactNode;
}

/**
 * One choice of a group (an address, a courier). Put it inside a View with
 * accessibilityRole="radiogroup". The chosen one has a check and a heavier
 * border, so colour does not carry the choice alone.
 */
export function RadioOption({
  selected,
  accessibilityLabel,
  onPress,
  children,
}: RadioOptionProps) {
  return (
    <Pressable
      role="radio"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      className={`min-h-12 flex-row items-center gap-3 rounded-md border p-3 ${
        selected
          ? "border-2 border-primary bg-accent dark:border-primary-dark dark:bg-accent-dark"
          : "border-border active:bg-accent dark:border-border-dark dark:active:bg-accent-dark"
      }`}
    >
      <View className="flex-1 gap-0.5">{children}</View>
      {selected && (
        <Icon
          name="terpilih"
          size={20}
          filled
          className="text-primary dark:text-primary-dark"
        />
      )}
    </Pressable>
  );
}

import { Pressable, Text } from "react-native";

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: "primary" | "outline" | "destructive";
  disabled?: boolean;
  /** Something is running because of this button; it cannot be pressed. */
  busy?: boolean;
  /** For a screen reader, when the label alone is not enough. */
  accessibilityLabel?: string;
  /** Why it is disabled, or what a press does. */
  accessibilityHint?: string;
  className?: string;
}

const BOX = {
  primary: "bg-primary active:opacity-80 dark:bg-primary-dark",
  outline:
    "border border-border bg-card active:bg-accent dark:border-border-dark dark:bg-card-dark dark:active:bg-accent-dark",
  destructive:
    "border border-destructive bg-card active:bg-accent dark:border-destructive-dark dark:bg-card-dark dark:active:bg-accent-dark",
} as const;

const TEXT = {
  primary: "text-primary-foreground dark:text-primary-foreground-dark",
  outline: "text-primary dark:text-primary-dark",
  destructive: "text-destructive dark:text-destructive-dark",
} as const;

/**
 * The app's button, 48 dp tall (Android's smallest touch target). `busy`
 * and `disabled` both stop presses; a screen reader hears which, from
 * accessibilityState.
 */
export function Button({
  label,
  onPress,
  variant = "primary",
  disabled = false,
  busy = false,
  accessibilityLabel,
  accessibilityHint,
  className = "",
}: ButtonProps) {
  const off = disabled || busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: off, busy }}
      disabled={off}
      onPress={onPress}
      className={`min-h-12 items-center justify-center rounded-md px-4 py-2 ${BOX[variant]} ${off ? "opacity-50" : ""} ${className}`}
    >
      <Text
        className={`text-center font-sans text-base font-semibold ${TEXT[variant]}`}
      >
        {label}
      </Text>
    </Pressable>
  );
}

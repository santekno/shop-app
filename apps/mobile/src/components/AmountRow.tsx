import { Text, View } from "react-native";

/** "Subtotal … Rp 89.000": one line of a summary. */
export function AmountRow({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  const text = `font-sans text-base text-foreground dark:text-foreground-dark ${strong ? "font-bold" : ""}`;
  return (
    <View
      accessible
      accessibilityLabel={`${label}, ${value}`}
      className="flex-row justify-between gap-4"
    >
      <Text className={`flex-1 ${text}`}>{label}</Text>
      <Text className={text}>{value}</Text>
    </View>
  );
}

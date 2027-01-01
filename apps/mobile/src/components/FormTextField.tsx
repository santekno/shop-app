import { useTheme } from "expo-router";
import { useController } from "react-hook-form";
import type { Control, FieldPath, FieldValues } from "react-hook-form";
import { Text, TextInput, View } from "react-native";
import type { TextInputProps } from "react-native";

interface FormTextFieldProps<Input extends FieldValues, Output> extends Omit<
  TextInputProps,
  "value" | "onChangeText" | "onBlur" | "ref" | "className" | "editable"
> {
  // The form's output type may differ from its input (the schema cleans
  // the phone number), and a field only cares about the input.
  control: Control<Input, unknown, Output>;
  name: FieldPath<Input>;
  label: string;
  hint?: string;
}

/**
 * A text field of a React Hook Form.
 *
 * On the web `register("email")` is enough: React Hook Form reads the
 * value from the DOM. A phone has no DOM, so the field is controlled:
 * useController gives the value and the change handler, and only this
 * field re-renders while the buyer types, not the whole form.
 *
 * `ref` goes to the TextInput, so an error can take the focus
 * (React Hook Form calls ref.focus()). The error is under the field and
 * is also the field's accessibility hint; on Android it is a live region.
 */
export function FormTextField<Input extends FieldValues, Output>({
  control,
  name,
  label,
  hint,
  ...input
}: FormTextFieldProps<Input, Output>) {
  const { colors } = useTheme();
  const {
    field: { ref, value, onChange, onBlur },
    fieldState,
  } = useController({ control, name });
  const error = fieldState.error?.message;
  return (
    <View className="gap-1">
      <Text className="font-sans text-sm font-semibold text-foreground dark:text-foreground-dark">
        {label}
      </Text>
      <TextInput
        {...input}
        ref={ref}
        value={value}
        onChangeText={onChange}
        onBlur={onBlur}
        accessibilityLabel={label}
        accessibilityHint={error ?? hint}
        selectionColor={colors.primary}
        className={`min-h-12 rounded-md border bg-card px-3 py-2 font-sans text-base text-foreground dark:bg-card-dark dark:text-foreground-dark ${
          error === undefined
            ? "border-border dark:border-border-dark"
            : "border-destructive dark:border-destructive-dark"
        }`}
      />
      {hint !== undefined && error === undefined && (
        <Text className="font-sans text-sm text-muted-foreground dark:text-muted-foreground-dark">
          {hint}
        </Text>
      )}
      {error !== undefined && (
        <Text
          accessibilityLiveRegion="polite"
          className="font-sans text-sm text-destructive dark:text-destructive-dark"
        >
          {error}
        </Text>
      )}
    </View>
  );
}

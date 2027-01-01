import type { ReactNode } from "react";
import { KeyboardAvoidingView, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/** The height of the native stack header, near enough on both platforms. */
const HEADER_HEIGHT = 56;

/**
 * A scrolling screen with a form or a long page on it, pushed on the root
 * stack.
 *
 * - The keyboard: under edge to edge neither platform resizes the window,
 *   so "padding" shortens the screen by what the keyboard covers (measured
 *   in Bab 13). The offset is what sits above this view, the status bar
 *   and the stack's header.
 * - `keyboardShouldPersistTaps="handled"`: with the keyboard open, a press
 *   on a button presses it. The default only closes the keyboard, and the
 *   buyer has to press twice.
 */
export function ScreenScroll({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      behavior="padding"
      keyboardVerticalOffset={insets.top + HEADER_HEIGHT}
      className="flex-1 bg-background dark:bg-background-dark"
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-4 p-4"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

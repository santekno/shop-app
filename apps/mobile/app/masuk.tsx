// Masuk, at /masuk (goshop://masuk). A protected screen sends a guest here
// with ?kembali=<its path>; registering comes back with ?email=<the new
// account's>.
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { Text } from "react-native";

import { Button } from "@/components/Button";
import { ScreenScroll } from "@/components/ScreenScroll";
import { GoogleButton } from "@/features/auth/components/GoogleButton";
import { LoginForm } from "@/features/auth/components/LoginForm";
import { safeReturnPath } from "@/features/auth/return-to";
import { useSession } from "@/features/auth/session";

export default function LoginScreen() {
  const { kembali, email } = useLocalSearchParams<{
    kembali?: string;
    email?: string;
  }>();
  const status = useSession((state) => state.status);

  // Also covers a buyer who opens the link while already logged in.
  // Redirect replaces, so Back never returns to the login form.
  if (status === "authenticated") {
    return <Redirect href={safeReturnPath(kembali)} />;
  }
  return (
    <ScreenScroll>
      {email !== undefined && (
        <Text
          accessibilityLiveRegion="polite"
          className="font-sans text-base text-foreground dark:text-foreground-dark"
        >
          Akun Anda sudah dibuat. Silakan masuk.
        </Text>
      )}
      <LoginForm initialEmail={email} />
      <GoogleButton />
      <Button
        variant="outline"
        label="Belum punya akun? Daftar"
        onPress={() => {
          router.replace({
            pathname: "/daftar",
            params: kembali === undefined ? {} : { kembali },
          });
        }}
      />
    </ScreenScroll>
  );
}

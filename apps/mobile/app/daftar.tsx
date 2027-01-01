// Daftar, at /daftar: a new buyer account, then on to /masuk with the email
// filled in and the way back kept.
import { router, useLocalSearchParams } from "expo-router";

import { Button } from "@/components/Button";
import { ScreenScroll } from "@/components/ScreenScroll";
import { RegisterForm } from "@/features/auth/components/RegisterForm";

export default function RegisterScreen() {
  const { kembali } = useLocalSearchParams<{ kembali?: string }>();
  const back = kembali === undefined ? {} : { kembali };
  return (
    <ScreenScroll>
      <RegisterForm
        onRegistered={(email) => {
          router.replace({ pathname: "/masuk", params: { ...back, email } });
        }}
      />
      <Button
        variant="outline"
        label="Sudah punya akun? Masuk"
        onPress={() => {
          router.replace({ pathname: "/masuk", params: back });
        }}
      />
    </ScreenScroll>
  );
}

import { useMutation } from "@tanstack/react-query";

import { Button } from "@/components/Button";
import { FormAlert } from "@/components/FormAlert";
import { ANSWER_NOW } from "@/lib/mutation-options";
import {
  googleErrorMessage,
  isGoogleSignInAvailable,
  pickGoogleAccount,
} from "../google";
import { session } from "../session";

/**
 * "Masuk dengan Google". Not drawn at all where it cannot work: no client
 * ID in this build, or Expo Go.
 */
export function GoogleButton() {
  const signIn = useMutation({
    ...ANSWER_NOW,
    gcTime: 0,
    mutationFn: async () => {
      const idToken = await pickGoogleAccount();
      if (idToken !== null) await session.loginWithGoogle(idToken);
    },
  });
  if (!isGoogleSignInAvailable()) return null;
  return (
    <>
      {signIn.isError && (
        <FormAlert message={googleErrorMessage(signIn.error)} />
      )}
      <Button
        variant="outline"
        label={signIn.isPending ? "Memproses…" : "Masuk dengan Google"}
        busy={signIn.isPending}
        onPress={() => {
          signIn.mutate();
        }}
      />
    </>
  );
}

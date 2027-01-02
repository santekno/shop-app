import { zodResolver } from "@hookform/resolvers/zod";
import { authErrorMessage, loginSchema } from "@goshop/shared";
import type { LoginRequest } from "@goshop/shared";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";

import { Button } from "@/components/Button";
import { FormAlert } from "@/components/FormAlert";
import { FormTextField } from "@/components/FormTextField";
import { setApiFieldErrors } from "@/lib/form-errors";
import { ANSWER_NOW } from "@/lib/mutation-options";
import { session } from "../session";

/**
 * Email and password. The rules are `loginSchema` from @goshop/shared, the
 * storefront's own. Nothing happens here on success: the session changes,
 * and the screen that shows this form reacts to that.
 *
 * The password is a mutation variable for as long as the request runs.
 * `gcTime: 0` drops the finished mutation from TanStack Query's cache at
 * once instead of keeping its variables for five minutes, and mutations
 * are never written to disk (src/lib/query-persist.ts).
 */
export function LoginForm({ initialEmail = "" }: { initialEmail?: string }) {
  const login = useMutation({
    ...ANSWER_NOW,
    gcTime: 0,
    mutationFn: (credentials: LoginRequest) => session.login(credentials),
  });
  const { control, handleSubmit, setError, setFocus, formState } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: initialEmail, password: "" },
  });

  const submit = handleSubmit((credentials) => {
    login.mutate(credentials, {
      onError: (error) => {
        if (setApiFieldErrors(error, setError, ["email", "password"])) return;
        setError("root.server", { message: authErrorMessage(error) });
      },
    });
  });
  const problem = formState.errors.root?.server?.message;

  return (
    <>
      <FormTextField
        control={control}
        name="email"
        label="Email"
        // What the password manager and the keyboard need to know.
        autoComplete="email"
        textContentType="username"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => {
          setFocus("password");
        }}
      />
      <FormTextField
        control={control}
        name="password"
        label="Kata sandi"
        autoComplete="current-password"
        textContentType="password"
        secureTextEntry
        autoCapitalize="none"
        returnKeyType="go"
        onSubmitEditing={() => void submit()}
      />
      {problem !== undefined && <FormAlert message={problem} />}
      <Button
        label={login.isPending ? "Memproses…" : "Masuk"}
        busy={login.isPending}
        onPress={() => void submit()}
      />
    </>
  );
}

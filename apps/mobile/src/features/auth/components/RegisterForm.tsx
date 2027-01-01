import { zodResolver } from "@hookform/resolvers/zod";
import {
  authErrorMessage,
  isApiError,
  PASSWORD_MIN_LENGTH,
  register,
  registerSchema,
} from "@goshop/shared";
import type { RegisterRequest } from "@goshop/shared";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";

import { Button } from "@/components/Button";
import { FormAlert } from "@/components/FormAlert";
import { FormTextField } from "@/components/FormTextField";
import { api } from "@/lib/api";
import { setApiFieldErrors } from "@/lib/form-errors";
import { ANSWER_NOW } from "@/lib/mutation-options";

/**
 * A new buyer account (POST /v1/auth/register). The API does not log in,
 * so `onRegistered` hands the email to the login screen.
 */
export function RegisterForm({
  onRegistered,
}: {
  onRegistered: (email: string) => void;
}) {
  const create = useMutation({
    ...ANSWER_NOW,
    gcTime: 0,
    mutationFn: (account: RegisterRequest) => register(api, account),
  });
  const { control, handleSubmit, setError, setFocus, formState } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", password: "" },
  });

  const submit = handleSubmit((account) => {
    create.mutate(account, {
      onSuccess: (user) => {
        onRegistered(user.email);
      },
      onError: (error) => {
        if (setApiFieldErrors(error, setError, ["name", "email", "password"])) {
          return;
        }
        if (isApiError(error, "EMAIL_TAKEN")) {
          setError(
            "email",
            { message: "Email ini sudah terdaftar. Masuk saja." },
            { shouldFocus: true },
          );
          return;
        }
        setError("root.server", { message: authErrorMessage(error) });
      },
    });
  });
  const problem = formState.errors.root?.server?.message;

  return (
    <>
      <FormTextField
        control={control}
        name="name"
        label="Nama"
        autoComplete="name"
        textContentType="name"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => {
          setFocus("email");
        }}
      />
      <FormTextField
        control={control}
        name="email"
        label="Email"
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
        hint={`Minimal ${String(PASSWORD_MIN_LENGTH)} karakter.`}
        autoComplete="new-password"
        textContentType="newPassword"
        secureTextEntry
        autoCapitalize="none"
        returnKeyType="go"
        onSubmitEditing={() => void submit()}
      />
      {problem !== undefined && <FormAlert message={problem} />}
      <Button
        label={create.isPending ? "Memproses…" : "Daftar"}
        busy={create.isPending}
        onPress={() => void submit()}
      />
    </>
  );
}

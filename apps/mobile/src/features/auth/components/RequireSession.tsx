import { Redirect } from "expo-router";
import type { ReactNode } from "react";
import { View } from "react-native";

import { LoadingState } from "@/components/StatusMessage";
import { loginHref } from "../return-to";
import { useSession } from "../session";

interface RequireSessionProps {
  /** This screen's own path, to come back to after logging in. */
  returnTo: string;
  /** The screen, given the buyer's id. */
  children: (userId: string) => ReactNode;
}

/**
 * The guard of every route in app/(pembeli). Three cases:
 *
 * - the session is still being restored: wait. Redirecting now would send
 *   a logged-in buyer who opened a link to the login screen;
 * - a guest: to /masuk, with the way back;
 * - logged in: the screen, which receives the id, so it cannot render
 *   without one.
 *
 * It decides what is shown, not what is allowed: the API checks the token
 * on every request. Logging out while the screen is open redirects too.
 */
export function RequireSession({ returnTo, children }: RequireSessionProps) {
  const { status, user } = useSession();
  if (status === "restoring") {
    return (
      <View className="flex-1 items-center justify-center">
        <LoadingState label="Memeriksa sesi…" />
      </View>
    );
  }
  if (status === "guest") return <Redirect href={loginHref(returnTo)} />;
  return children(user.id);
}

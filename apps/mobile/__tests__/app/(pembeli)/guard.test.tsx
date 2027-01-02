import { readdirSync } from "node:fs";
import path from "node:path";

import { afterEach, describe, expect, it } from "@jest/globals";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { screen, waitFor } from "@testing-library/react-native";

import { useSession } from "@/features/auth/session";
import { RESTORING } from "@/features/auth/session-manager";
import { INSTALLED_KEY, REFRESH_TOKEN_KEY } from "@/features/auth/token-store";
import { queryClient } from "@/lib/query-client";
import { deferred, fakeApi, json } from "@/test/fake-api";
import { setItemAsync } from "@/test/mocks/secure-store";
import { answerEmptyCatalog, renderApp } from "@/test/router";
import { signOut, tokenPair } from "@/test/session";
import { cartOf, ORDER_ID } from "@/test/shop-fixtures";

// Nothing in the router makes a file in app/(pembeli) protected: each one
// has to use RequireSession. So the routes are read from the disk, and a
// new file that forgets it fails here.
const GROUP = path.resolve(__dirname, "../../../app/(pembeli)");
const routes = readdirSync(GROUP, { recursive: true, encoding: "utf8" })
  .filter((file) => file.endsWith(".tsx"))
  .map(
    (file) =>
      `/${file
        .replaceAll(path.sep, "/")
        .replace(/\.tsx$/, "")
        .replace(/\/index$/, "")
        .replace("[id]", ORDER_ID)}`,
  );

afterEach(async () => {
  await signOut();
  queryClient.clear();
});

describe("app/(pembeli)", () => {
  it("has the routes this test thinks it has", () => {
    expect(routes).toHaveLength(7);
  });

  it.each(routes)("%s sends a guest to the login screen", async (route) => {
    answerEmptyCatalog();
    const app = await renderApp(route);
    await waitFor(() => {
      expect(app.getPathname()).toBe("/masuk");
    });
    expect(app.getSearchParams().kembali).toMatch(/^\//);
  });

  it("waits for the stored session instead of asking to log in", async () => {
    answerEmptyCatalog();
    fakeApi.on("GET", "/v1/cart", () => json({ data: cartOf() }));
    fakeApi.on("GET", "/v1/me/addresses", () => json({ data: [] }));
    // A session from the last launch.
    await AsyncStorage.setItem(INSTALLED_KEY, "1");
    await setItemAsync(REFRESH_TOKEN_KEY, "refresh-1");
    const answer = deferred();
    fakeApi.once("POST", "/v1/auth/refresh", answer.handler);

    // The store outlives a test; a launch starts with it like this.
    useSession.setState(RESTORING, true);

    const app = await renderApp("/alamat");
    expect(screen.getByText("Memeriksa sesi…")).toBeOnTheScreen();
    expect(app.getPathname()).toBe("/alamat");

    answer.resolve(json({ data: tokenPair(2) }));
    expect(await screen.findByText("Alamat baru")).toBeOnTheScreen();
  });
});

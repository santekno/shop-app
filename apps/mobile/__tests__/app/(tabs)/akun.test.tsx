import { afterEach, describe, expect, it } from "@jest/globals";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { screen, userEvent, waitFor } from "@testing-library/react-native";

import { queryClient } from "@/lib/query-client";
import { useSession } from "@/features/auth/session";
import { INSTALLED_KEY, REFRESH_TOKEN_KEY } from "@/features/auth/token-store";
import { fakeApi, json, networkDown, noContent } from "@/test/fake-api";
import { setItemAsync } from "@/test/mocks/secure-store";
import { answerEmptyCatalog, headerTitles, renderApp } from "@/test/router";
import { signIn, signOut, tokenPair } from "@/test/session";
import { address, cartOf } from "@/test/shop-fixtures";

afterEach(async () => {
  await signOut();
  queryClient.clear();
});

describe("the Akun tab", () => {
  it("says to sign in and links to the wishlist", async () => {
    await renderApp("/akun");

    expect(
      screen.getByText("Masuk untuk melihat pesanan dan alamat Anda."),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole("link", { name: "Wishlist saya" }),
    ).toBeOnTheScreen();
  });

  it("pressing 'Wishlist saya' opens the wishlist screen on top of the tabs", async () => {
    const app = await renderApp("/akun");

    await userEvent.press(screen.getByRole("link", { name: "Wishlist saya" }));

    expect(app.getPathname()).toBe("/wishlist");
    expect(
      await screen.findByText("Masuk dulu untuk menyimpan wishlist"),
    ).toBeOnTheScreen();
    expect(headerTitles()).toContain("Wishlist saya");
  });

  it("shows the buyer, leads to what is theirs, and logs out", async () => {
    await signIn();
    fakeApi.on("GET", "/v1/cart", () => json({ data: cartOf() }));
    fakeApi.on("GET", "/v1/me/addresses", () => json({ data: [address()] }));
    await renderApp("/akun");
    expect(screen.getByText("Budi Santoso")).toBeOnTheScreen();

    fakeApi.once("POST", "/v1/auth/logout", noContent);
    await userEvent.press(screen.getByRole("button", { name: "Keluar" }));
    expect(
      await screen.findByRole("button", { name: "Masuk" }),
    ).toBeOnTheScreen();
    expect(screen.queryByText("Budi Santoso")).toBeNull();
    await waitFor(() => {
      expect(fakeApi.requests("POST", "/v1/auth/logout")).toHaveLength(1);
    });
  });

  it("a guest goes to the login screen and comes back here", async () => {
    await signOut();
    const app = await renderApp("/akun");
    await userEvent.press(await screen.findByRole("button", { name: "Masuk" }));
    expect(app.getPathname()).toBe("/masuk");
    expect(app.getSearchParams()).toEqual({ kembali: "/akun" });
  });

  it("offline at launch it does not claim the buyer is logged out", async () => {
    await AsyncStorage.setItem(INSTALLED_KEY, "1");
    await setItemAsync(REFRESH_TOKEN_KEY, "refresh-1");
    fakeApi.once("POST", "/v1/auth/refresh", networkDown);
    answerEmptyCatalog();
    await renderApp("/akun");
    expect(
      await screen.findByText(/belum bisa memeriksa sesi Anda/),
    ).toBeOnTheScreen();

    fakeApi.on("GET", "/v1/cart", () => json({ data: cartOf() }));
    fakeApi.once("POST", "/v1/auth/refresh", () =>
      json({ data: tokenPair(2) }),
    );
    await userEvent.press(screen.getByRole("button", { name: "Coba lagi" }));
    expect(await screen.findByText("Budi Santoso")).toBeOnTheScreen();
    expect(useSession.getState().status).toBe("authenticated");
  });
});

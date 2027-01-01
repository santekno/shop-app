import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";

import { queryClient } from "@/lib/query-client";
import { apiError, fakeApi, json } from "@/test/fake-api";
import { answerEmptyCatalog, renderApp } from "@/test/router";
import { signIn, signOut } from "@/test/session";
import { address, cartOf } from "@/test/shop-fixtures";

beforeEach(async () => {
  answerEmptyCatalog();
  await signIn();
  fakeApi.on("GET", "/v1/cart", () => json({ data: cartOf() }));
});
afterEach(async () => {
  await signOut();
  queryClient.clear();
});

const press = async (name: string) => {
  await userEvent.press(await screen.findByRole("button", { name }));
};

describe("/alamat", () => {
  it("lists the addresses and opens and closes the form", async () => {
    fakeApi.once("GET", "/v1/me/addresses", () =>
      apiError(500, "INTERNAL_ERROR"),
    );
    fakeApi.on("GET", "/v1/me/addresses", () => json({ data: [address()] }));
    await renderApp("/alamat");
    await press("Coba lagi");
    expect(await screen.findByText(/Jl. Merdeka 1, Bandung/)).toBeOnTheScreen();
    await press("Tambah alamat baru");
    expect(screen.getByLabelText("Nama penerima")).toBeOnTheScreen();
    await press("Batal");
    expect(screen.queryByLabelText("Nama penerima")).toBeNull();
  });
});

import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import { onlineManager } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  screen,
  userEvent,
  waitFor,
} from "@testing-library/react-native";

import { queryClient } from "@/lib/query-client";
import {
  apiError,
  deferred,
  fakeApi,
  json,
  networkDown,
} from "@/test/fake-api";
import { answerEmptyCatalog, renderApp } from "@/test/router";
import { buyer, signOut, tokenPair } from "@/test/session";
import { cartOf } from "@/test/shop-fixtures";

beforeEach(() => {
  answerEmptyCatalog();
  fakeApi.on("GET", "/v1/cart", () => json({ data: cartOf() }));
});

afterEach(async () => {
  await signOut();
  queryClient.clear();
});

const fill = async (label: string, text: string) => {
  await userEvent.type(screen.getByLabelText(label), text);
};
const submit = (name: string) =>
  userEvent.press(screen.getByRole("button", { name }));

describe("/masuk", () => {
  it("logs in and goes back to the screen that asked", async () => {
    fakeApi.once("POST", "/v1/auth/login", () => json({ data: tokenPair() }));
    fakeApi.on("GET", "/v1/me/addresses", () => json({ data: [] }));
    const app = await renderApp("/masuk?kembali=/alamat");

    await fill("Email", ` ${buyer.email} `);
    await fill("Kata sandi", "rahasia123");
    await submit("Masuk");

    await waitFor(() => {
      expect(app.getPathname()).toBe("/alamat");
    });
    const [request] = fakeApi.requests("POST", "/v1/auth/login");
    expect(JSON.parse(request?.init.body as string)).toEqual({
      email: buyer.email,
      password: "rahasia123",
    });
  });

  it("does not leave the password in the mutation cache", async () => {
    fakeApi.once("POST", "/v1/auth/login", () =>
      apiError(401, "INVALID_CREDENTIALS"),
    );
    await renderApp("/masuk");
    await fill("Email", buyer.email);
    await fill("Kata sandi", "rahasia123");
    await submit("Masuk");
    expect(
      await screen.findByText("Email atau kata sandi salah."),
    ).toBeOnTheScreen();
    await screen.unmount();
    await waitFor(() => {
      expect(
        JSON.stringify(
          queryClient
            .getMutationCache()
            .getAll()
            .map((m) => m.state.variables),
        ),
      ).not.toContain("rahasia123");
    });
  });

  it("checks the fields before asking the API", async () => {
    await renderApp("/masuk");
    await submit("Masuk");
    expect(await screen.findByText("Masukkan email Anda.")).toBeOnTheScreen();
    expect(screen.getByText("Masukkan kata sandi Anda.")).toBeOnTheScreen();
    expect(fakeApi.requests("POST", "/v1/auth/login")).toHaveLength(0);
  });

  it("puts a field's own problem under that field", async () => {
    fakeApi.once("POST", "/v1/auth/login", () =>
      json(
        {
          error: {
            code: "VALIDATION_FAILED",
            message: "x",
            details: { email: "must be at most 254 characters" },
          },
        },
        400,
      ),
    );
    await renderApp("/masuk");
    await fill("Email", buyer.email);
    await fill("Kata sandi", "x");
    await submit("Masuk");
    expect(
      await screen.findByText("Paling panjang 254 karakter."),
    ).toBeOnTheScreen();
  });

  it("offline it fails at once instead of waiting for the network", async () => {
    fakeApi.once("POST", "/v1/auth/login", networkDown);
    await renderApp("/masuk");
    await act(() => {
      onlineManager.setOnline(false);
    });
    await fill("Email", buyer.email);
    await fill("Kata sandi", "x");
    await submit("Masuk");
    expect(
      await screen.findByText(/Tidak dapat terhubung ke server GoShop/),
    ).toBeOnTheScreen();
    await act(() => {
      onlineManager.setOnline(true);
    });
  });

  it("a button that is working cannot be pressed twice", async () => {
    const answer = deferred();
    fakeApi.once("POST", "/v1/auth/login", answer.handler);
    await renderApp("/masuk");
    await fill("Email", buyer.email);
    await fill("Kata sandi", "x");
    await submit("Masuk");
    expect(
      await screen.findByRole("button", { name: "Memproses…" }),
    ).toBeDisabled();
    answer.resolve(apiError(401, "INVALID_CREDENTIALS"));
    await screen.findByText("Email atau kata sandi salah.");
  });
});

describe("/daftar", () => {
  it("registers, then hands the email and the way back to /masuk", async () => {
    fakeApi.once("POST", "/v1/auth/register", () => json({ data: buyer }, 201));
    const app = await renderApp("/masuk?kembali=/checkout");
    await submit("Belum punya akun? Daftar");
    await fill("Nama", "Budi Santoso");
    await fill("Email", buyer.email);
    await fill("Kata sandi", "rahasia123");
    await submit("Daftar");

    expect(
      await screen.findByText("Akun Anda sudah dibuat. Silakan masuk."),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText("Email")).toHaveDisplayValue(buyer.email);
    expect(app.getSearchParams()).toMatchObject({ kembali: "/checkout" });
  });

  it("the keyboard's own key goes from field to field and submits", async () => {
    fakeApi.once("POST", "/v1/auth/register", () => json({ data: buyer }, 201));
    await renderApp("/daftar");
    const key = (label: string) =>
      fireEvent(screen.getByLabelText(label), "submitEditing");
    await fill("Nama", "Budi");
    await key("Nama");
    await fill("Email", buyer.email);
    await key("Email");
    await fill("Kata sandi", "rahasia123");
    await key("Kata sandi");
    await screen.findByText("Akun Anda sudah dibuat. Silakan masuk.");

    fakeApi.once("POST", "/v1/auth/login", () =>
      apiError(401, "INVALID_CREDENTIALS"),
    );
    await key("Email");
    await fill("Kata sandi", "salah");
    await key("Kata sandi");
    expect(
      await screen.findByText("Email atau kata sandi salah."),
    ).toBeOnTheScreen();
  });

  it("says on the email field that the address is taken", async () => {
    fakeApi.once("POST", "/v1/auth/register", () =>
      apiError(409, "EMAIL_TAKEN"),
    );
    await renderApp("/daftar");
    await fill("Nama", "Budi");
    await fill("Email", buyer.email);
    await fill("Kata sandi", "rahasia123");
    await submit("Daftar");
    expect(
      await screen.findByText("Email ini sudah terdaftar. Masuk saja."),
    ).toBeOnTheScreen();
    await submit("Sudah punya akun? Masuk");
    expect(await screen.findByLabelText("Kata sandi")).toBeOnTheScreen();
  });

  it("shows a server problem above the button", async () => {
    fakeApi.once("POST", "/v1/auth/register", () =>
      apiError(429, "RATE_LIMITED"),
    );
    await renderApp("/daftar");
    await fill("Nama", "Budi");
    await fill("Email", buyer.email);
    await fill("Kata sandi", "rahasia123");
    await submit("Daftar");
    expect(
      await screen.findByText(/Terlalu banyak permintaan/),
    ).toBeOnTheScreen();
  });
});

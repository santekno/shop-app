import { describe, expect, it } from "@jest/globals";

import { PRESSED_SCALE } from "./motion";

describe("the app's motion", () => {
  it("a pressed card shrinks to 97 percent", () => {
    expect(PRESSED_SCALE).toBe(0.97);
  });
});

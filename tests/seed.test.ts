import { describe, expect, it } from "vitest";
import { signIn } from "../src/lib/actions";
import { formatDate } from "../src/lib/dates";
import { ensureWorkspace, seedState } from "../src/lib/seed";

const old = () => {
  const s = seedState();
  s.contracts["c-lease"] = { ...s.contracts["c-lease"], title: "Sterilisation equipment lease: Harbourline Medical" };
  return s;
};

describe("older saved sample", () => {
  it("is refreshed to US spelling when only signing in has happened", () => {
    const next = ensureWorkspace(signIn(old(), "u-helen").s);
    expect(next.contracts["c-lease"].title).toBe("Sterilization equipment lease: Harborline Medical");
    expect(next.me).toBe("u-helen");
  });
  it("is left alone once the person has changed anything", () => {
    const s = old();
    s.compose = { ...s.compose, text: "1. Mine\nMy own words." };
    expect(ensureWorkspace(s)).toBe(s);
  });
  it("writes dates the US way", () => expect(formatDate("2026-12-02")).toBe("Dec 2, 2026"));
});

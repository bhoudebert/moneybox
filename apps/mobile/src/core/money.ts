import { getLanguage } from "./i18n.ts";

/** Amounts are integer cents everywhere; text exists only at the edges. */
export const MAX_CENTS = 100_000_000;

/** "12", "12,5", "12.50" -> cents. `null` for anything else, zero included. */
export function parseAmount(text: string): number | null {
  const match = /^(\d{1,7})(?:[.,](\d{1,2}))?$/.exec(text.trim());
  if (!match) return null;
  const cents = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return cents > 0 && cents <= MAX_CENTS ? cents : null;
}

export function formatAmount(cents: number): string {
  const french = getLanguage() === "fr";
  const abs = Math.abs(cents);
  const euros = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+$)/g, french ? " " : ",");
  const number = `${euros}${french ? "," : "."}${String(abs % 100).padStart(2, "0")}`;
  return `${cents < 0 ? "-" : ""}${french ? `${number} €` : `€${number}`}`;
}

const PREFIX = "moneybox:";

/** What the QR code of an invitation holds. */
export const inviteQr = (code: string) => PREFIX + code;

/** The invitation code in a scanned QR code; `null` for any other QR code. */
export function codeFromQr(data: string): string | null {
  const code = data.startsWith(PREFIX) ? data.slice(PREFIX.length) : "";
  return /^[0-9A-Z]{10}$/.test(code) ? code : null;
}

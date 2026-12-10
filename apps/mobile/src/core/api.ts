export type Role = "parent" | "child";
export type Member = { id: string; name: string; role: Role };
export type Wallet = {
  id: string;
  member_id: string;
  name: string;
  balance: number;
  reserved: number;
  available: number;
};
export type Entry = {
  id: string;
  kind: "credit" | "withdrawal";
  amount: number;
  note: string;
  created_at: string;
};
export type Status = "requested" | "approved" | "settled" | "rejected" | "cancelled";
export type Action = "approve" | "reject" | "settle" | "cancel";
export type Withdrawal = {
  id: string;
  wallet_id: string;
  name: string;
  amount: number;
  note: string;
  status: Status;
  created_at: string;
};
export type Device = { id: string; name: string; member_name: string; current: boolean };
export type Session = { url: string; token: string; member: Member };

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

const MESSAGES: Record<string, string> = {
  network: "Serveur injoignable. Vérifie la connexion puis réessaie.",
  unauthorized: "Code ou accès refusé.",
  forbidden: "Action non autorisée.",
  not_found: "Introuvable.",
  insufficient_funds: "Solde disponible insuffisant.",
  invalid_amount: "Montant invalide.",
  invalid_text: "Texte vide ou trop long.",
  invalid_state: "Cette demande a déjà été traitée.",
  current_device: "Impossible de révoquer ce téléphone.",
};

export function message(error: unknown): string {
  const code = error instanceof ApiError ? error.code : "";
  return MESSAGES[code] ?? "Une erreur est survenue.";
}

/** Adds https:// when no scheme is given; `null` if it is not an http(s) address. */
export function serverUrl(input: string): string | null {
  const text = input.trim().replace(/\/+$/, "");
  const url = /^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`;
  return /^https?:\/\/[^\s/?#@]+(\/[^\s?#]*)?$/i.test(url) ? url : null;
}

type Options = {
  body?: unknown;
  token?: string;
  headers?: Record<string, string>;
  fetch?: typeof fetch;
};

export async function request<T>(
  url: string,
  method: "GET" | "POST",
  path: string,
  { body, token, headers, fetch: send = fetch }: Options = {},
): Promise<T> {
  const abort = new AbortController();
  const timeout = setTimeout(() => abort.abort(), 15_000);
  let response: Response;
  let text: string;
  try {
    response = await send(url + path, {
      method,
      signal: abort.signal,
      headers: {
        ...(body === undefined ? {} : { "content-type": "application/json" }),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    text = await response.text();
  } catch {
    throw new ApiError(0, "network");
  } finally {
    clearTimeout(timeout);
  }
  let data: unknown;
  try {
    data = text ? JSON.parse(text) : undefined;
  } catch {
    data = undefined;
  }
  if (!response.ok) {
    const code = (data as { error?: string } | undefined)?.error;
    throw new ApiError(response.status, code ?? "unknown");
  }
  return data as T;
}

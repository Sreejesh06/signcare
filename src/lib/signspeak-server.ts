import crypto from "node:crypto";

export const SIGN_SPEAK_API_BASE =
  (process.env.SIGN_SPEAK_API_BASE || "https://api.sign-speak.com/v1").replace(/\/$/, "");

export function getSignSpeakApiKey(): string | null {
  const key = process.env.SIGN_SPEAK_API_KEY?.trim();
  return key && key.length > 0 ? key : null;
}

export function hasSignSpeakApiKey(): boolean {
  return getSignSpeakApiKey() !== null;
}

export class SignSpeakApiError extends Error {
  status: number;
  code: string;
  details: unknown;

  constructor(status: number, message: string, code = "sign_speak_error", details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function signSpeakFetch(
  path: string,
  init: RequestInit & { betaHeaders?: string[]; idempotent?: boolean } = {}
): Promise<Response> {
  const apiKey = getSignSpeakApiKey();
  if (!apiKey) {
    throw new SignSpeakApiError(
      503,
      "SIGN_SPEAK_API_KEY is not configured on the server. Add your s8k_sk_... key to .env.local.",
      "missing_api_key"
    );
  }

  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${apiKey}`);
  if (init.betaHeaders && init.betaHeaders.length > 0) {
    headers.set("Sign-Speak-Beta", init.betaHeaders.join(", "));
  }
  if (init.idempotent && !headers.has("Idempotency-Key")) {
    headers.set("Idempotency-Key", crypto.randomUUID());
  }

  const res = await fetch(`${SIGN_SPEAK_API_BASE}${path}`, {
    ...init,
    headers,
    cache: "no-store",
  });

  if (!res.ok) {
    let payload: unknown = null;
    try {
      payload = await res.json();
    } catch {
      payload = await res.text().catch(() => null);
    }
    const errObj =
      payload && typeof payload === "object" && "error" in payload
        ? (payload as { error?: { message?: string; code?: string } }).error
        : null;
    const message =
      errObj?.message ||
      (typeof payload === "string" && payload) ||
      `Sign-Speak API returned HTTP ${res.status}`;
    const code = errObj?.code || `http_${res.status}`;
    throw new SignSpeakApiError(res.status, message, code, payload);
  }

  return res;
}

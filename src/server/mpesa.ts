import "server-only";

/**
 * Safaricom Daraja, M-Pesa Express (STK Push) client.
 * Credentials are read from server-side environment variables only and are never sent to the browser.
 * Docs: https://developer.safaricom.co.ke/APIs/MpesaExpressSimulate
 */

type Env = {
  baseUrl: string;
  consumerKey: string;
  consumerSecret: string;
  shortcode: string;
  partyB: string;
  passkey: string;
  transactionType: "CustomerPayBillOnline" | "CustomerBuyGoodsOnline";
  callbackUrl: string;
};

export function mpesaConfigured() {
  return !!(process.env.MPESA_CONSUMER_KEY && process.env.MPESA_CONSUMER_SECRET && process.env.MPESA_SHORTCODE && process.env.MPESA_PASSKEY && process.env.MPESA_CALLBACK_SECRET);
}

function env(): Env {
  if (!mpesaConfigured()) throw new Error("M-Pesa is not configured. Set the MPESA_* environment variables.");
  const isProd = process.env.MPESA_ENV === "production";
  const baseUrl = process.env.MPESA_BASE_URL || (isProd ? "https://api.safaricom.co.ke" : "https://sandbox.safaricom.co.ke");
  const appUrl = (process.env.MPESA_CALLBACK_BASE_URL || process.env.APP_URL || "").replace(/\/$/, "");
  return {
    baseUrl,
    consumerKey: process.env.MPESA_CONSUMER_KEY!,
    consumerSecret: process.env.MPESA_CONSUMER_SECRET!,
    shortcode: process.env.MPESA_SHORTCODE!,
    partyB: process.env.MPESA_PARTY_B || process.env.MPESA_SHORTCODE!,
    passkey: process.env.MPESA_PASSKEY!,
    transactionType: (process.env.MPESA_TRANSACTION_TYPE as Env["transactionType"]) || "CustomerPayBillOnline",
    callbackUrl: `${appUrl}/api/payments/mpesa/callback/${process.env.MPESA_CALLBACK_SECRET}`,
  };
}

let tokenCache: { token: string; expiresAt: number; key: string } | null = null;

async function accessToken(e: Env) {
  if (tokenCache && tokenCache.key === e.consumerKey && tokenCache.expiresAt > Date.now()) return tokenCache.token;
  const auth = Buffer.from(`${e.consumerKey}:${e.consumerSecret}`).toString("base64");
  const res = await fetch(`${e.baseUrl}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: `Basic ${auth}` },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Daraja auth failed (${res.status}): ${await res.text().catch(() => "")}`);
  const data = (await res.json()) as { access_token: string; expires_in: string | number };
  tokenCache = { token: data.access_token, key: e.consumerKey, expiresAt: Date.now() + (Number(data.expires_in) - 60) * 1000 };
  return data.access_token;
}

/** yyyyMMddHHmmss in East Africa Time, as Daraja requires */
export function darajaTimestamp(d = new Date()) {
  const eat = new Date(d.getTime() + 3 * 3600_000);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${eat.getUTCFullYear()}${p(eat.getUTCMonth() + 1)}${p(eat.getUTCDate())}${p(eat.getUTCHours())}${p(eat.getUTCMinutes())}${p(eat.getUTCSeconds())}`;
}

function password(e: Env, timestamp: string) {
  return Buffer.from(`${e.shortcode}${e.passkey}${timestamp}`).toString("base64");
}

export type StkPushResponse = {
  MerchantRequestID?: string;
  CheckoutRequestID?: string;
  ResponseCode?: string;
  ResponseDescription?: string;
  CustomerMessage?: string;
  errorCode?: string;
  errorMessage?: string;
  requestId?: string;
};

export async function stkPush(opts: { amount: number; phone: string; accountReference: string; description: string }) {
  const e = env();
  const token = await accessToken(e);
  const timestamp = darajaTimestamp();
  const body = {
    BusinessShortCode: e.shortcode,
    Password: password(e, timestamp),
    Timestamp: timestamp,
    TransactionType: e.transactionType,
    Amount: Math.round(opts.amount),
    PartyA: opts.phone,
    PartyB: e.partyB,
    PhoneNumber: opts.phone,
    CallBackURL: e.callbackUrl,
    AccountReference: opts.accountReference.slice(0, 12),
    TransactionDesc: opts.description.slice(0, 13),
  };
  const res = await fetch(`${e.baseUrl}/mpesa/stkpush/v1/processrequest`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(30_000),
  });
  const data = (await res.json().catch(() => ({}))) as StkPushResponse;
  return { ok: res.ok && data.ResponseCode === "0", data };
}

export type StkQueryResponse = {
  ResponseCode?: string;
  ResponseDescription?: string;
  MerchantRequestID?: string;
  CheckoutRequestID?: string;
  ResultCode?: string;
  ResultDesc?: string;
  errorCode?: string;
  errorMessage?: string;
};

export async function stkQuery(checkoutRequestId: string) {
  const e = env();
  const token = await accessToken(e);
  const timestamp = darajaTimestamp();
  const res = await fetch(`${e.baseUrl}/mpesa/stkpushquery/v1/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      BusinessShortCode: e.shortcode,
      Password: password(e, timestamp),
      Timestamp: timestamp,
      CheckoutRequestID: checkoutRequestId,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  return (await res.json().catch(() => ({}))) as StkQueryResponse;
}

/** Map Daraja ResultCodes to our transaction states and a customer-friendly message. */
export function describeResult(code: number | null | undefined): { status: "success" | "cancelled" | "timeout" | "failed"; message: string } {
  switch (code) {
    case 0:
      return { status: "success", message: "Payment received." };
    case 1032:
      return { status: "cancelled", message: "The M-Pesa request was cancelled on your phone." };
    case 1037:
      return { status: "timeout", message: "We couldn't reach your phone in time. Please make sure it is on and unlocked, then try again." };
    case 1:
      return { status: "failed", message: "Your M-Pesa balance is insufficient for this payment." };
    case 2001:
      return { status: "failed", message: "The M-Pesa PIN entered was incorrect." };
    case 1019:
      return { status: "timeout", message: "The payment request expired before it was completed." };
    case 1001:
      return { status: "failed", message: "Another M-Pesa transaction is in progress on this number. Please wait a minute and retry." };
    default:
      return { status: "failed", message: "The payment could not be completed. Please try again." };
  }
}

/* Parsed STK callback body */
export type StkCallback = {
  MerchantRequestID: string;
  CheckoutRequestID: string;
  ResultCode: number;
  ResultDesc: string;
  CallbackMetadata?: { Item: { Name: string; Value?: string | number }[] };
};

export function callbackMeta(cb: StkCallback) {
  const items = cb.CallbackMetadata?.Item ?? [];
  const get = (n: string) => items.find((i) => i.Name === n)?.Value;
  return {
    amount: get("Amount") != null ? Number(get("Amount")) : null,
    receipt: get("MpesaReceiptNumber") != null ? String(get("MpesaReceiptNumber")) : null,
    transactionDate: get("TransactionDate") != null ? String(get("TransactionDate")) : null,
    phone: get("PhoneNumber") != null ? String(get("PhoneNumber")) : null,
  };
}

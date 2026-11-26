/**
 * LOCAL TEST DOUBLE for Safaricom Daraja. Development and automated testing only.
 *
 * It implements the same HTTP contract as the real API (OAuth, STK Push, STK Query) and then
 * POSTs a real-format callback to the CallBackURL it was given, so the store's genuine payment
 * code path is exercised end to end without a phone. Point MPESA_BASE_URL at it:
 *
 *   MPESA_BASE_URL=http://localhost:4010 npm run dev     (in one terminal)
 *   npm run mock:daraja                                  (in another)
 *
 * Behaviour is chosen by the phone number's last digit:
 *   ...0  success          ...1  insufficient funds (1)     ...2  cancelled by user (1032)
 *   ...3  timeout (1037)   ...4  no callback sent (tests the STK Query fallback; query says success)
 *   ...5  callback with the wrong amount (tests amount validation)
 *
 * Never set MPESA_BASE_URL in production. The real store must talk to api.safaricom.co.ke.
 */
import { createServer } from "node:http";
import { randomBytes } from "node:crypto";

const PORT = Number(process.env.MOCK_DARAJA_PORT || 4010);
const DELAY = Number(process.env.MOCK_DARAJA_DELAY_MS || 2500);
const pending = new Map<string, { code: number; amount: number; phone: string }>();

function json(res: import("node:http").ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

const server = createServer(async (req, res) => {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString() || "{}") : {};
  const url = new URL(req.url ?? "/", "http://x");

  if (url.pathname === "/oauth/v1/generate") {
    if (!req.headers.authorization?.startsWith("Basic ")) return json(res, 401, { errorMessage: "Invalid credentials" });
    return json(res, 200, { access_token: randomBytes(12).toString("hex"), expires_in: "3599" });
  }

  if (url.pathname === "/mpesa/stkpush/v1/processrequest") {
    if (!req.headers.authorization?.startsWith("Bearer ")) return json(res, 401, { errorMessage: "Invalid Access Token" });
    for (const k of ["BusinessShortCode", "Password", "Timestamp", "TransactionType", "Amount", "PartyA", "PartyB", "PhoneNumber", "CallBackURL", "AccountReference", "TransactionDesc"]) {
      if (body[k] == null || body[k] === "") return json(res, 400, { requestId: "x", errorCode: "400.002.02", errorMessage: `Bad Request - Invalid ${k}` });
    }
    if (!/^254[17]\d{8}$/.test(String(body.PhoneNumber))) return json(res, 400, { errorCode: "400.002.02", errorMessage: "Bad Request - Invalid PhoneNumber" });
    const merchant = `${Date.now()}-${randomBytes(3).toString("hex")}`;
    const checkout = `ws_CO_${Date.now()}${randomBytes(4).toString("hex")}`;
    const last = String(body.PhoneNumber).slice(-1);
    const code = { "0": 0, "1": 1, "2": 1032, "3": 1037, "4": 0, "5": 0 }[last] ?? 0;
    pending.set(checkout, { code, amount: Number(body.Amount), phone: String(body.PhoneNumber) });
    console.log(`[mock-daraja] STK push ${checkout} KES ${body.Amount} to ${body.PhoneNumber} → result ${code}${last === "4" ? " (no callback)" : ""}`);
    json(res, 200, { MerchantRequestID: merchant, CheckoutRequestID: checkout, ResponseCode: "0", ResponseDescription: "Success. Request accepted for processing", CustomerMessage: "Success. Request accepted for processing" });

    if (last === "4") return; // simulate a lost callback
    setTimeout(async () => {
      const stkCallback: Record<string, unknown> = { MerchantRequestID: merchant, CheckoutRequestID: checkout, ResultCode: code, ResultDesc: code === 0 ? "The service request is processed successfully." : code === 1032 ? "Request cancelled by user" : code === 1037 ? "DS timeout user cannot be reached" : "The balance is insufficient for the transaction." };
      if (code === 0) {
        const receipt = "T" + randomBytes(5).toString("hex").toUpperCase().slice(0, 9);
        stkCallback.CallbackMetadata = {
          Item: [
            { Name: "Amount", Value: last === "5" ? Number(body.Amount) - 1 : Number(body.Amount) },
            { Name: "MpesaReceiptNumber", Value: receipt },
            { Name: "Balance" },
            { Name: "TransactionDate", Value: Number(new Date().toISOString().replace(/\D/g, "").slice(0, 14)) },
            { Name: "PhoneNumber", Value: Number(body.PhoneNumber) },
          ],
        };
      }
      try {
        const r = await fetch(body.CallBackURL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ Body: { stkCallback } }) });
        console.log(`[mock-daraja] callback → ${r.status}`);
      } catch (e) {
        console.error("[mock-daraja] callback failed", e);
      }
    }, DELAY);
    return;
  }

  if (url.pathname === "/mpesa/stkpushquery/v1/query") {
    const p = pending.get(body.CheckoutRequestID);
    if (!p) return json(res, 500, { errorCode: "500.001.1001", errorMessage: "The transaction is being processed" });
    return json(res, 200, { ResponseCode: "0", ResponseDescription: "The service request has been accepted successsfully", MerchantRequestID: "x", CheckoutRequestID: body.CheckoutRequestID, ResultCode: String(p.code), ResultDesc: p.code === 0 ? "The service request is processed successfully." : "Failed" });
  }

  json(res, 404, { errorMessage: "Not found" });
});

server.listen(PORT, () => console.log(`[mock-daraja] listening on http://localhost:${PORT}`));

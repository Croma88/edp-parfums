"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useShop } from "@/components/shop/ShopProvider";
import { formatKES } from "@/lib/utils";

type Phase = "idle" | "sending" | "waiting" | "failed" | "paid";

export function PaymentPanel({ orderId, token, total, defaultPhone, initialFailure }: { orderId: string; token: string; total: number; defaultPhone: string; initialFailure: string | null }) {
  const sp = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const autoPhone = sp.get("pay");
  const [phone, setPhone] = useState(autoPhone || defaultPhone);
  const [phase, setPhase] = useState<Phase>(initialFailure ? "failed" : "idle");
  const [message, setMessage] = useState<string | null>(initialFailure);
  const [seconds, setSeconds] = useState(0);
  const started = useRef(false);

  const poll = useCallback(async () => {
    const res = await fetch(`/api/payments/mpesa/status?orderId=${orderId}&token=${encodeURIComponent(token)}`, { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as { paid: boolean; paymentStatus: string; lastPayment: { status: string; message: string | null } | null };
  }, [orderId, token]);

  const pay = useCallback(
    async (p: string) => {
      setPhase("sending");
      setMessage(null);
      const res = await fetch("/api/payments/mpesa/stk", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId, token, phone: p }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPhase("failed");
        setMessage(d.error || "M-Pesa could not start the payment. Please try again.");
        return;
      }
      if (d.status === "paid") {
        setPhase("paid");
        router.refresh();
        return;
      }
      setSeconds(0);
      setPhase("waiting");
      setMessage(d.message ?? null);
    },
    [orderId, token, router],
  );

  // checkout hands over with ?pay=<phone>: send the prompt once, then drop the param so a refresh doesn't resend
  useEffect(() => {
    if (autoPhone && !started.current && !initialFailure) {
      started.current = true;
      router.replace(`${pathname}?t=${encodeURIComponent(token)}`, { scroll: false });
      pay(autoPhone);
    }
  }, [autoPhone, pay, pathname, router, token, initialFailure]);

  const { refreshCart } = useShop();
  useEffect(() => {
    if (phase !== "waiting") return;
    const tick = setInterval(() => setSeconds((s) => s + 1), 1000);
    const iv = setInterval(async () => {
      const d = await poll();
      if (!d) return;
      if (d.paid) {
        setPhase("paid");
        refreshCart();
        router.refresh();
      } else if (d.lastPayment && ["failed", "cancelled", "timeout"].includes(d.lastPayment.status)) {
        setPhase("failed");
        setMessage(d.lastPayment.message);
      }
    }, 3000);
    return () => {
      clearInterval(tick);
      clearInterval(iv);
    };
  }, [phase, poll, router, refreshCart]);

  if (phase === "paid") return <p className="text-[15px]">Payment received. Preparing your confirmation.</p>;

  return (
    <div className="bg-white/70 p-7 sm:p-9">
      {phase === "waiting" ? (
        <div aria-live="polite">
          <h2 className="text-[34px]">Check your phone</h2>
          <p className="mt-3 max-w-md text-[15px] text-stone-700">
            We have sent an M-Pesa request for <strong className="font-medium">{formatKES(total)}</strong> to {phone}. Unlock your phone and enter your M-Pesa PIN to complete payment.
          </p>
          <div className="mt-7 h-px w-full bg-charcoal/10">
            <div className="h-px bg-gold transition-[width] duration-1000 ease-linear" style={{ width: `${Math.min(100, (seconds / 90) * 100)}%` }} />
          </div>
          <p className="mt-3 text-[12.5px] text-stone-500">Waiting for confirmation from Safaricom. This usually takes under a minute.</p>
          {seconds > 45 ? (
            <button onClick={() => pay(phone)} className="mt-6 text-[13px] underline underline-offset-4">
              No prompt? Send it again
            </button>
          ) : null}
        </div>
      ) : (
        <div>
          <h2 className="text-[34px]">{phase === "failed" ? "Payment not completed" : "Complete your payment"}</h2>
          {message ? <p className="mt-3 max-w-md text-[15px] text-[#7d2f24]" role="alert">{message}</p> : <p className="mt-3 max-w-md text-[15px] text-stone-700">Your order is reserved. Pay {formatKES(total)} with M-Pesa to confirm it.</p>}
          {phase === "failed" ? <p className="mt-2 text-[13.5px] text-stone-600">You have not been charged. Check the number below and try again.</p> : null}
          <form
            className="mt-7 flex max-w-md flex-col gap-3 sm:flex-row"
            onSubmit={(e) => {
              e.preventDefault();
              pay(phone);
            }}
          >
            <label className="sr-only" htmlFor="mp">
              M-Pesa number
            </label>
            <input id="mp" type="tel" className="field flex-1" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0712 345 678" />
            <button className="btn-dark" disabled={phase === "sending"}>
              {phase === "sending" ? "Sending request" : phase === "failed" ? "Retry payment" : "Pay now"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export function PaidEffect() {
  const { refreshCart } = useShop();
  useEffect(() => {
    refreshCart();
  }, [refreshCart]);
  return null;
}

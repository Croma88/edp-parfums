"use client";

import { useState } from "react";

export function ContactForm() {
  const [state, setState] = useState<"idle" | "pending" | "done">("idle");
  const [error, setError] = useState<string | null>(null);
  if (state === "done") return <p className="text-[15px]">Thank you. A member of our team will reply within one working day.</p>;
  return (
    <form
      className="grid gap-5 sm:grid-cols-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setState("pending");
        setError(null);
        const fd = Object.fromEntries(new FormData(e.currentTarget));
        const res = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(fd) });
        const d = await res.json().catch(() => ({}));
        if (res.ok) setState("done");
        else {
          setState("idle");
          setError(d.error ?? "Please try again.");
        }
      }}
    >
      <div><label className="field-label" htmlFor="cn">Name</label><input id="cn" name="name" className="field" required /></div>
      <div><label className="field-label" htmlFor="cph">Phone (optional)</label><input id="cph" name="phone" className="field" /></div>
      <div className="sm:col-span-2"><label className="field-label" htmlFor="ce">Email</label><input id="ce" name="email" type="email" className="field" required /></div>
      <div className="sm:col-span-2"><label className="field-label" htmlFor="cm">Message</label><textarea id="cm" name="message" className="field min-h-[150px]" required /></div>
      {error ? <p className="text-[13.5px] text-[#7d2f24] sm:col-span-2">{error}</p> : null}
      <div className="sm:col-span-2"><button className="btn-dark" disabled={state === "pending"}>{state === "pending" ? "Sending" : "Send message"}</button></div>
    </form>
  );
}

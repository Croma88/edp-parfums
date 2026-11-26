"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

export function NewsletterForm({ source = "website", dark }: { source?: string; dark?: boolean }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "pending" | "done" | "error">("idle");
  const [msg, setMsg] = useState("");
  if (state === "done")
    return <p className={cn("text-[14px]", dark ? "text-ivory/80" : "text-stone-700")}>Thank you. You'll hear from us when something new arrives.</p>;
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setState("pending");
        const res = await fetch("/api/newsletter", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, source }) });
        const d = await res.json().catch(() => ({}));
        if (res.ok) setState("done");
        else {
          setState("error");
          setMsg(d.error || "Please try again.");
        }
      }}
      className="w-full"
    >
      <div className={cn("flex border-b", dark ? "border-ivory/40" : "border-charcoal/40")}>
        <label htmlFor={`nl-${source}`} className="sr-only">
          Email address
        </label>
        <input
          id={`nl-${source}`}
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Your email address"
          className={cn("min-w-0 flex-1 bg-transparent py-3 text-[15px] focus:outline-none", dark ? "text-ivory placeholder:text-ivory/40" : "placeholder:text-stone-400")}
        />
        <button disabled={state === "pending"} className={cn("pl-4 text-[11px] font-medium uppercase tracking-luxe transition-opacity hover:opacity-70", dark ? "text-ivory" : "text-charcoal")}>
          {state === "pending" ? "Subscribing" : "Subscribe"}
        </button>
      </div>
      {state === "error" ? <p className="mt-2 text-[12.5px] text-[#d58b7c]">{msg}</p> : null}
    </form>
  );
}

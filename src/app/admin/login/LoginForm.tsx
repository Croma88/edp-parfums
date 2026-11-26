"use client";

import { useActionState } from "react";
import { adminLoginAction } from "./actions";

export function LoginForm() {
  const [s, act, pending] = useActionState(adminLoginAction, undefined);
  return (
    <form action={act} className="space-y-5">
      <div>
        <label className="a-label" htmlFor="e">Email</label>
        <input id="e" name="email" type="email" autoComplete="username" className="a-input" required />
      </div>
      <div>
        <label className="a-label" htmlFor="p">Password</label>
        <input id="p" name="password" type="password" autoComplete="current-password" className="a-input" required />
      </div>
      {s?.error ? <p className="text-[13px] text-red-300">{s.error}</p> : null}
      <button className="a-btn-primary w-full py-3" disabled={pending}>{pending ? "Signing in" : "Sign in"}</button>
    </form>
  );
}

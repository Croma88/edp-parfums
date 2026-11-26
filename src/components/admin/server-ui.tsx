import Link from "next/link";
import { cn, ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL } from "@/lib/utils";

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-serif text-[36px] font-light text-ivory">{title}</h1>
        {subtitle ? <p className="mt-1 text-[13px] text-stone-400">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

const ORDER_TONE: Record<string, string> = {
  pending_payment: "text-amber-200 border-amber-200/25",
  paid: "text-sky-200 border-sky-200/25",
  processing: "text-violet-200 border-violet-200/25",
  dispatched: "text-gold-light border-gold/30",
  delivered: "text-emerald-200 border-emerald-200/25",
  payment_failed: "text-red-300 border-red-300/25",
  cancelled: "text-stone-400 border-stone-400/25",
  refunded: "text-stone-300 border-stone-300/25",
};

export function OrderBadge({ status }: { status: string }) {
  return <span className={cn("inline-block whitespace-nowrap border px-2 py-0.5 text-[11.5px]", ORDER_TONE[status])}>{ORDER_STATUS_LABEL[status] ?? status}</span>;
}

export function PayBadge({ status }: { status: string }) {
  const tone = status === "paid" ? "text-emerald-200" : status === "failed" ? "text-red-300" : status === "pending" ? "text-amber-200" : "text-stone-400";
  return <span className={cn("whitespace-nowrap text-[12px]", tone)}>{PAYMENT_STATUS_LABEL[status] ?? status}</span>;
}

export function Card({ title, children, className, action }: { title?: string; children: React.ReactNode; className?: string; action?: React.ReactNode }) {
  return (
    <section className={cn("a-card p-5 sm:p-6", className)}>
      {title ? (
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-[14px] font-medium text-ivory">{title}</h2>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="a-card p-5">
      <p className="text-[12px] text-stone-400">{label}</p>
      <p className="mt-2 font-serif text-[32px] font-light leading-none text-ivory tabular-nums">{value}</p>
      {note ? <p className="mt-2 text-[12px] text-stone-500">{note}</p> : null}
    </div>
  );
}

export function Pager({ page, pages, href }: { page: number; pages: number; href: (n: number) => string }) {
  if (pages <= 1) return null;
  return (
    <div className="mt-5 flex items-center justify-between text-[12.5px] text-stone-400">
      <span>
        Page {page} of {pages}
      </span>
      <div className="flex gap-2">
        {page > 1 ? <Link className="a-btn-ghost" href={href(page - 1)}>Previous</Link> : null}
        {page < pages ? <Link className="a-btn-ghost" href={href(page + 1)}>Next</Link> : null}
      </div>
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="px-4 py-10 text-center text-[13px] text-stone-500">{children}</p>;
}

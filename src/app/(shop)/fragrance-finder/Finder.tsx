"use client";

import { useState } from "react";
import { ProductCard } from "@/components/shop/ProductCard";
import { cn } from "@/lib/utils";
import type { ProductCardData } from "@/server/catalog";

const FAMILIES = [
  ["Floral", "Rose, jasmine and tuberose. Romantic and luminous."],
  ["Woody", "Cedar, sandalwood and vetiver. Calm and grounded."],
  ["Amber", "Vanilla, resins and warm spice. Enveloping."],
  ["Fresh", "Clean musk, sea air and green leaves."],
  ["Citrus", "Bergamot, neroli and grapefruit. Bright and quick."],
  ["Gourmand", "Tonka, cacao and caramel. Edible warmth."],
  ["Oud", "Agarwood, saffron and incense. Deep and ceremonial."],
  ["Leather", "Suede, birch and tobacco. Polished and bold."],
] as const;

const OCCASIONS = [
  ["Everyday", "Errands, coffee, the school run"],
  ["Office", "Meetings and long days"],
  ["Evening", "Dinners and late nights"],
  ["Date night", "Someone is sitting close"],
  ["Special occasion", "Weddings, celebrations"],
  ["Weekend", "Slow mornings and travel"],
] as const;

const INTENSITY = [
  [2, "Close to the skin", "Noticed only by someone you embrace."],
  [3, "Present in a room", "A soft trail as you pass."],
  [5, "Remembered after you leave", "Bold projection that lingers."],
] as const;

const BUDGETS = [
  ["Under KES 8,000", 0, 8000],
  ["KES 8,000 to 15,000", 8000, 15000],
  ["KES 15,000 to 25,000", 15000, 25000],
  ["No limit", 0, null],
] as const;

type Result = { product: ProductCardData; why: string };

function Option({ selected, onClick, title, body }: { selected: boolean; onClick: () => void; title: string; body?: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={selected} className={cn("group flex flex-col items-start border p-5 text-left transition-colors duration-300", selected ? "border-charcoal bg-charcoal text-ivory" : "border-charcoal/15 bg-white/50 hover:border-charcoal/60")}>
      <span className="font-serif text-[25px] leading-tight">{title}</span>
      {body ? <span className={cn("mt-1.5 text-[13px]", selected ? "text-ivory/70" : "text-stone-500")}>{body}</span> : null}
    </button>
  );
}

export function Finder() {
  const [step, setStep] = useState(0);
  const [gender, setGender] = useState<"men" | "women" | "any" | null>(null);
  const [families, setFamilies] = useState<string[]>([]);
  const [occasions, setOccasions] = useState<string[]>([]);
  const [intensity, setIntensity] = useState<number | null>(null);
  const [budget, setBudget] = useState<number | null>(null);
  const [results, setResults] = useState<Result[] | null>(null);
  const [loading, setLoading] = useState(false);

  const toggle = (list: string[], set: (v: string[]) => void, v: string, max = 3) => set(list.includes(v) ? list.filter((x) => x !== v) : list.length >= max ? [...list.slice(1), v] : [...list, v]);

  const steps = [
    { q: "Who is the fragrance for?", ok: !!gender },
    { q: "Which of these draws you in?", hint: "Choose up to three.", ok: families.length > 0 },
    { q: "When will it be worn most?", hint: "Choose up to three.", ok: occasions.length > 0 },
    { q: "How noticeable should it be?", ok: intensity != null },
    { q: "What would you like to spend on a bottle?", ok: budget != null },
  ];

  async function finish() {
    setLoading(true);
    const b = BUDGETS[budget!]!;
    const res = await fetch("/api/finder", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ gender, families, occasions, intensity, budget: { min: b[1], max: b[2] } }),
    });
    const d = await res.json();
    setResults(d.results ?? []);
    setLoading(false);
  }

  if (results)
    return (
      <div>
        <h2 className="text-[44px] sm:text-[56px]">Three to try</h2>
        <p className="mt-3 max-w-xl text-[15px] text-stone-600">Chosen from what is in stock today, matched to your answers.</p>
        <div className="mt-12 grid gap-x-6 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((r) => (
            <div key={r.product.id}>
              <ProductCard p={r.product} sizes="(min-width:1024px) 30vw, 50vw" />
              <p className="mt-4 border-t border-charcoal/10 pt-4 font-serif text-[18px] italic leading-snug text-stone-700">{r.why}</p>
            </div>
          ))}
        </div>
        {!results.length ? <p className="mt-6 text-stone-600">Nothing matched closely. Try widening your budget or families.</p> : null}
        <button
          onClick={() => {
            setResults(null);
            setStep(0);
          }}
          className="link-underline mt-14"
        >
          Start again
        </button>
      </div>
    );

  const s = steps[step]!;
  return (
    <div>
      <ol className="flex gap-1.5" aria-label="Progress">
        {steps.map((_, i) => (
          <li key={i} className={cn("h-[3px] flex-1", i <= step ? "bg-charcoal" : "bg-stone-200")} aria-current={i === step ? "step" : undefined}>
            <span className="sr-only">Question {i + 1}</span>
          </li>
        ))}
      </ol>
      <p className="mt-8 text-[13px] text-stone-500">
        Question {step + 1} of {steps.length}
      </p>
      <h2 className="mt-2 text-[40px] sm:text-[54px]">{s.q}</h2>
      {s.hint ? <p className="mt-2 text-[14px] text-stone-600">{s.hint}</p> : null}

      <div className="mt-10">
        {step === 0 ? (
          <div className="grid gap-3 sm:grid-cols-3">
            <Option title="For him" selected={gender === "men"} onClick={() => setGender("men")} />
            <Option title="For her" selected={gender === "women"} onClick={() => setGender("women")} />
            <Option title="For anyone" body="Unisex compositions" selected={gender === "any"} onClick={() => setGender("any")} />
          </div>
        ) : step === 1 ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {FAMILIES.map(([f, d]) => (
              <Option key={f} title={f} body={d} selected={families.includes(f)} onClick={() => toggle(families, setFamilies, f)} />
            ))}
          </div>
        ) : step === 2 ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {OCCASIONS.map(([o, d]) => (
              <Option key={o} title={o} body={d} selected={occasions.includes(o)} onClick={() => toggle(occasions, setOccasions, o)} />
            ))}
          </div>
        ) : step === 3 ? (
          <div className="grid gap-3 sm:grid-cols-3">
            {INTENSITY.map(([v, t, d]) => (
              <Option key={v} title={t} body={d} selected={intensity === v} onClick={() => setIntensity(v)} />
            ))}
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {BUDGETS.map(([t], i) => (
              <Option key={t} title={t} selected={budget === i} onClick={() => setBudget(i)} />
            ))}
          </div>
        )}
      </div>

      <div className="mt-12 flex items-center gap-4">
        {step > 0 ? (
          <button onClick={() => setStep(step - 1)} className="btn-outline">
            Back
          </button>
        ) : null}
        {step < steps.length - 1 ? (
          <button onClick={() => setStep(step + 1)} disabled={!s.ok} className="btn-dark">
            Continue
          </button>
        ) : (
          <button onClick={finish} disabled={!s.ok || loading} className="btn-dark">
            {loading ? "Matching" : "Show my fragrances"}
          </button>
        )}
      </div>
    </div>
  );
}

"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Point = { label: string; revenue: number; orders: number };

const fmt = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M` : n >= 1000 ? `${Math.round(n / 1000)}k` : String(n));

export function SalesChart({ data }: { data: Point[] }) {
  return (
    <div className="h-[280px] w-full">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 4, left: -8, bottom: 0 }} barCategoryGap="22%">
          <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.06)" />
          <XAxis dataKey="label" tick={{ fill: "#A89C8B", fontSize: 11 }} tickLine={false} axisLine={{ stroke: "rgba(255,255,255,0.12)" }} interval="preserveStartEnd" minTickGap={18} />
          <YAxis tickFormatter={fmt} tick={{ fill: "#A89C8B", fontSize: 11 }} tickLine={false} axisLine={false} width={48} />
          <Tooltip
            cursor={{ fill: "rgba(255,255,255,0.04)" }}
            contentStyle={{ background: "#0f0e0c", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 0, fontSize: 12, color: "#F7F4EF" }}
            labelStyle={{ color: "#A89C8B", marginBottom: 4 }}
            formatter={(v, _n, item) => [`KES ${Number(v ?? 0).toLocaleString("en-KE")} from ${(item.payload as Point).orders} orders`, "Revenue"]}
          />
          <Bar dataKey="revenue" fill="#B99A62" radius={[4, 4, 0, 0]} maxBarSize={36} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// Hairline icons drawn for the brand (1px strokes, square caps) rather than a stock icon set.
const base = { width: 34, height: 34, viewBox: "0 0 34 34", fill: "none", stroke: "currentColor", strokeWidth: 1, "aria-hidden": true } as const;

export function BenefitIcon({ name }: { name: string }) {
  switch (name) {
    case "gem":
      return (
        <svg {...base}>
          <path d="M9 7h16l5 7-13 14L4 14z" />
          <path d="M4 14h26M13 7l-2 7 6 14 6-14-2-7" />
        </svg>
      );
    case "shield":
      return (
        <svg {...base}>
          <path d="M17 4l11 4v8c0 7-5 12-11 14C11 28 6 23 6 16V8z" />
          <path d="M12 16.5l3.5 3.5L22 13" />
        </svg>
      );
    case "lock":
      return (
        <svg {...base}>
          <rect x="8" y="15" width="18" height="14" />
          <path d="M12 15v-4a5 5 0 0110 0v4M17 20v4" />
        </svg>
      );
    case "truck":
      return (
        <svg {...base}>
          <path d="M3 9h18v15H3zM21 14h6l4 5v5H21" />
          <circle cx="9" cy="26" r="2.5" />
          <circle cx="25" cy="26" r="2.5" />
        </svg>
      );
    default:
      return (
        <svg {...base}>
          <rect x="12" y="10" width="10" height="18" />
          <path d="M14 10V6h6v4" />
        </svg>
      );
  }
}

import type { Config } from "tailwindcss";

export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ivory: "#F7F4EF",
        champagne: "#E9DED0",
        charcoal: "#171512",
        ink: "#090909",
        gold: { DEFAULT: "#B99A62", light: "#D4BF94", dark: "#8E7444" },
        taupe: "#C7B8A6",
        stone: { 50: "#FBFAF7", 100: "#F2EEE7", 200: "#E4DDD2", 300: "#CFC5B6", 400: "#A89C8B", 500: "#7D7264", 600: "#5C5348", 700: "#3E3831", 800: "#26221D" },
      },
      fontFamily: {
        serif: ['"Cormorant Garamond Variable"', "Cormorant Garamond", "Georgia", "serif"],
        sans: ['"DM Sans Variable"', "DM Sans", "system-ui", "sans-serif"],
      },
      letterSpacing: { luxe: "0.22em", wide2: "0.14em" },
      maxWidth: { site: "1440px" },
      transitionTimingFunction: { luxe: "cubic-bezier(0.22, 1, 0.36, 1)" },
      keyframes: {
        fadeUp: { "0%": { opacity: "0", transform: "translateY(14px)" }, "100%": { opacity: "1", transform: "none" } },
        fadeIn: { "0%": { opacity: "0" }, "100%": { opacity: "1" } },
        slideIn: { "0%": { transform: "translateX(100%)" }, "100%": { transform: "none" } },
        marquee: { "0%": { transform: "translateY(0)" }, "100%": { transform: "translateY(-100%)" } },
      },
      animation: {
        fadeUp: "fadeUp .9s cubic-bezier(0.22,1,0.36,1) both",
        fadeIn: "fadeIn .5s ease both",
        slideIn: "slideIn .45s cubic-bezier(0.22,1,0.36,1) both",
      },
    },
  },
  plugins: [],
} satisfies Config;

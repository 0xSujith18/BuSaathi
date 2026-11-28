import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";

const hsl = (v: string) => `hsl(var(--${v}) / <alpha-value>)`;

export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    container: { center: true, padding: "1rem", screens: { "2xl": "1280px" } },
    extend: {
      fontFamily: {
        display: ['"Sora Variable"', "system-ui", "sans-serif"],
        sans: ['"Manrope Variable"', "system-ui", "sans-serif"],
        tamil: ['"Noto Sans Tamil"', '"Manrope Variable"', "sans-serif"],
      },
      colors: {
        background: hsl("background"),
        foreground: hsl("foreground"),
        surface: hsl("surface"),
        card: { DEFAULT: hsl("surface"), foreground: hsl("foreground") },
        muted: { DEFAULT: hsl("muted"), foreground: hsl("muted-foreground") },
        border: hsl("border"),
        input: hsl("border"),
        ring: hsl("blue"),
        primary: { DEFAULT: hsl("primary"), foreground: hsl("primary-foreground") },
        navy: hsl("navy"),
        blue: { DEFAULT: hsl("blue"), foreground: "#fff" },
        accent: { DEFAULT: hsl("emerald"), foreground: "#fff" },
        success: hsl("emerald"),
        warning: { DEFAULT: hsl("amber"), foreground: "#1c1303" },
        destructive: { DEFAULT: hsl("red"), foreground: "#fff" },
      },
      borderRadius: { lg: "0.75rem", md: "0.5rem", sm: "0.35rem" },
      boxShadow: {
        soft: "0 1px 2px rgb(0 0 0 / 0.28), 0 8px 24px -16px hsl(var(--blue) / 0.2)",
        lift: "0 20px 48px -24px rgb(0 0 0 / 0.75), 0 0 28px -20px hsl(var(--blue) / 0.38)",
      },
      keyframes: {
        // Single purposeful motion: live-signal ping used on moving-bus indicators.
        "live-ping": { "0%": { transform: "scale(1)", opacity: "0.6" }, "100%": { transform: "scale(2.4)", opacity: "0" } },
      },
      animation: { "live-ping": "live-ping 1.8s cubic-bezier(0,0,0.2,1) infinite" },
    },
  },
  plugins: [animate],
} satisfies Config;

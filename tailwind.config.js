const { neutral } = require("tailwindcss/colors");

const montserrat = ["var(--font-montserrat)", "Montserrat", "sans-serif"];

/** @type {import('tailwindcss').Config} */
const config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        obsidian: "rgb(var(--brand-ground) / <alpha-value>)",
        bone: "rgb(var(--brand-text) / <alpha-value>)",
        "accent-slate": "rgb(var(--brand-muted) / <alpha-value>)",
        "accent-gold": "rgb(var(--brand-accent) / <alpha-value>)",
        slate: neutral,
      },
      fontFamily: {
        sans: montserrat,
        heading: montserrat,
        mono: montserrat,
        "legal-display": montserrat,
        "legal-meta": montserrat,
      },
      letterSpacing: {
        institutional: "0.14em",
      },
      keyframes: {
        "execute-pulse": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.55" },
        },
        "ghost-flash": {
          "0%, 100%": { opacity: "0.08" },
          "45%": { opacity: "0.45" },
          "55%": { opacity: "0.3" },
        },
        "ghost-sweep": {
          "0%": { transform: "translateX(-100%)" },
          "100%": { transform: "translateX(300%)" },
        },
      },
      animation: {
        "execute-pulse": "execute-pulse 1.4s ease-in-out infinite",
        "ghost-flash": "ghost-flash 2.4s ease-in-out infinite",
        "ghost-sweep": "ghost-sweep 1.6s linear infinite",
      },
    },
  },
  plugins: [],
};

module.exports = config;

const { neutral } = require("tailwindcss/colors");

const montserrat = ["var(--font-montserrat)", "Montserrat", "sans-serif"];

/** @type {import('tailwindcss').Config} */
const config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        obsidian: "#050505",
        bone: "#FFFFFF",
        "accent-slate": "#8C8C8C",
        "accent-gold": "#C9A227",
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
      },
      animation: {
        "execute-pulse": "execute-pulse 1.4s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

module.exports = config;

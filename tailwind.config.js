/** @type {import('tailwindcss').Config} */
const config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        obsidian: "#0F1F2A",
        bone: "#fdfbf7",
        "accent-slate": "#355663",
        "accent-gold": "#e6ce7e",
      },
      fontFamily: {
        sans: ["var(--font-montserrat)", "Montserrat", "sans-serif"],
        heading: ["var(--font-inter)", "Inter", "Helvetica Neue", "sans-serif"],
        mono: ["var(--font-plex-mono)", "IBM Plex Mono", "Courier", "monospace"],
        "legal-display": ['"Times New Roman"', "Times", "serif"],
        "legal-meta": ['"Courier New"', "Courier", "monospace"],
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

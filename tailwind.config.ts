import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx}", "./resources/js/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          navy: "var(--navy)",
          "navy-raised": "var(--navy-raised)",
          emerald: "var(--emerald)",
          "emerald-hover": "var(--emerald-hover)",
          blue: "var(--blue)",
          workspace: "var(--workspace)",
          surface: "var(--surface)",
          text: "var(--text)",
          muted: "var(--muted)",
          border: "var(--border)",
          success: "var(--success)",
          warning: "var(--warning)",
          danger: "var(--danger)",
        },
      },
      boxShadow: {
        card: "var(--shadow-card)",
        pop: "var(--shadow-pop)",
      },
      borderRadius: {
        card: "12px",
        control: "10px",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "Inter", "Segoe UI", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;

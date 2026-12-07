import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#0B4F6C",
          50: "#EEF7FA",
          100: "#D5EBF2",
          200: "#AAD6E5",
          300: "#75BBD4",
          400: "#3E9CC0",
          500: "#0B4F6C",
          600: "#094159",
          700: "#073447",
          800: "#052736",
          900: "#031B26",
        },
        secondary: {
          DEFAULT: "#01BAEF",
          50: "#E8F9FE",
          100: "#C9F0FD",
          500: "#01BAEF",
          600: "#019AC6",
        },
        surface: "#F8FAFC",
        ink: "#0F172A",
        status: {
          ok: "#10B981",
          warn: "#F59E0B",
          crit: "#EF4444",
        },
      },
      fontFamily: {
        sans: ["Inter", "Segoe UI", "system-ui", "-apple-system", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;

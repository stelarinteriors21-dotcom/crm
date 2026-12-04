import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--st-paper)",
        foreground: "var(--st-ink)",
        primary: "#3D2616",
        secondary: "#5E5249",
        tertiary: "#E8891E",
        neutral: "#5E5249",
        surface: "#FFFFFF",
        "surface-tint": "#EFECE6",
        canvas: "#F8F7F4",
        /* Stelar Brand Tokens v1.2 */
        paper: "#F8F7F4",
        stone: {
          DEFAULT: "#EFECE6",
          soft: "#F4F1EB",
          muted: "#BDB2A6",
        },
        walnut: {
          DEFAULT: "#3D2616",
          hover: "#52341F",
          press: "#2A1A0F",
          ink: "#241A13",
        },
        ink: {
          DEFAULT: "#241A13",
          muted: "#5E5249",
        },
        saffron: {
          DEFAULT: "#E8891E",
          press: "#C9711A",
        },
        line: {
          DEFAULT: "#DDD7CD",
          strong: "#8C7E72",
        },
        /* Harmonize legacy indigo/violet utility classes to Walnut & Stone */
        indigo: {
          50: "#F6F3ED",
          100: "#EFECE6",
          200: "#DDD7CD",
          300: "#BDB2A6",
          400: "#8C7E72",
          500: "#52341F",
          600: "#3D2616",
          700: "#2A1A0F",
          800: "#241A13",
          900: "#15100C",
        },
        violet: {
          50: "#F6F3ED",
          100: "#EFECE6",
          200: "#DDD7CD",
          300: "#BDB2A6",
          400: "#8C7E72",
          500: "#52341F",
          600: "#3D2616",
          700: "#2A1A0F",
          800: "#241A13",
          900: "#15100C",
        },
      },
      fontFamily: {
        sans: ['var(--font-urbanist)', '"Urbanist"', '"Segoe UI"', 'system-ui', 'sans-serif'],
        display: ['var(--font-urbanist)', '"Urbanist"', '"Segoe UI"', 'system-ui', 'sans-serif'],
        ml: ['var(--font-manjari)', '"Manjari"', '"Noto Sans Malayalam"', 'sans-serif'],
      },
      borderRadius: {
        checkbox: "4px",
        chip: "6px",
        smctl: "8px",
        mdctl: "10px",
        lgctl: "12px",
        card: "16px",
        dialog: "20px",
      },
      boxShadow: {
        dialog: "0 24px 48px -16px rgba(36, 26, 19, 0.28)",
      },
    },
  },
  plugins: [],
};
export default config;

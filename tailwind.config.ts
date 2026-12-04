import type { Config } from "tailwindcss";

const stelarNeutral = {
  50: "#F8F7F4",
  100: "#EFECE6",
  200: "#DDD7CD",
  300: "#BDB2A6",
  400: "#8C7E72",
  500: "#5E5249",
  600: "#5E5249",
  700: "#3D2616",
  800: "#241A13",
  900: "#241A13",
  950: "#15100C",
};

const stelarWalnut = {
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
  950: "#15100C",
};

const stelarLapis = {
  50: "#F2F6FB",
  100: "#E6EEF7",
  200: "#C7D8EE",
  300: "#94B4DF",
  400: "#4A7EC2",
  500: "#1E5AA0",
  600: "#1E5AA0",
  700: "#174882",
  800: "#123765",
  900: "#0D294D",
};

const stelarLeaf = {
  50: "#F1F8F3",
  100: "#E6F1EA",
  200: "#C5DFCE",
  300: "#8EC3A2",
  400: "#3D9A63",
  500: "#1F7A45",
  600: "#1F7A45",
  700: "#186237",
  800: "#134B2B",
  900: "#0E3720",
};

const stelarWarning = {
  50: "#FDF7EA",
  100: "#FBEFD6",
  200: "#F5DBAA",
  300: "#ECC171",
  400: "#E8891E",
  500: "#C99A2E",
  600: "#8A5A00",
  700: "#734B00",
  800: "#583900",
  900: "#3D2616",
};

const stelarDanger = {
  50: "#FDF2F1",
  100: "#FBE7E5",
  200: "#F4C5C1",
  300: "#EA968F",
  400: "#D9412B",
  500: "#B3261E",
  600: "#B3261E",
  700: "#8F1E18",
  800: "#6F1712",
  900: "#4F100D",
};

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
        /* System-wide Stelar palette calibration */
        slate: stelarNeutral,
        gray: stelarNeutral,
        zinc: stelarNeutral,
        indigo: stelarWalnut,
        violet: stelarWalnut,
        purple: stelarWalnut,
        blue: stelarLapis,
        sky: stelarLapis,
        emerald: stelarLeaf,
        green: stelarLeaf,
        teal: stelarLeaf,
        amber: stelarWarning,
        yellow: stelarWarning,
        orange: stelarWarning,
        red: stelarDanger,
        rose: stelarDanger,
      },
      fontFamily: {
        sans: ['var(--font-urbanist)', '"Urbanist"', '"Segoe UI"', 'system-ui', 'sans-serif'],
        display: ['var(--font-urbanist)', '"Urbanist"', '"Segoe UI"', 'system-ui', 'sans-serif'],
        ml: ['var(--font-manjari)', '"Manjari"', '"Noto Sans Malayalam"', 'sans-serif'],
      },
      fontSize: {
        xs: ["0.8125rem", { lineHeight: "1.4" }],     // 13px
        sm: ["0.9375rem", { lineHeight: "1.48" }],    // 15px
        base: ["1.0625rem", { lineHeight: "1.55" }],  // 17px
        lg: ["1.1875rem", { lineHeight: "1.5" }],     // 19px
        xl: ["1.375rem", { lineHeight: "1.35" }],     // 22px
        "2xl": ["1.75rem", { lineHeight: "1.2" }],    // 28px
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
        "2xs": "none",
        xs: "none",
        sm: "none",
        DEFAULT: "none",
        md: "none",
        lg: "0 24px 48px -16px rgba(36, 26, 19, 0.18)",
        xl: "0 24px 48px -16px rgba(36, 26, 19, 0.24)",
        "2xl": "0 24px 48px -16px rgba(36, 26, 19, 0.28)",
        dialog: "0 24px 48px -16px rgba(36, 26, 19, 0.28)",
        none: "none",
      },
    },
  },
  plugins: [],
};
export default config;

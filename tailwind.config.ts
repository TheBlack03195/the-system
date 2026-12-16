import type { Config } from "tailwindcss";
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: { extend: { colors: { sys: { bg: "#050811", cyan: "#00F0FF", blue: "#3B82F6", red: "#EF4444" } },
    fontFamily: { mono: ["JetBrains Mono", "Space Mono", "monospace"] } } },
} satisfies Config;

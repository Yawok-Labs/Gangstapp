import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

/** @type {import("eslint").Linter.Config[]} */
const config = [
  ...nextVitals,
  ...nextTypescript,
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "playwright-report/**",
      "test-results/**",
      "screenshots/**",
      "next-env.d.ts",
    ],
  },
  {
    files: ["src/**/*.tsx"],
    rules: {
      // UI copy lives in the i18n dictionary, never as JSX literals.
      "react/jsx-no-literals": [
        "error",
        {
          noStrings: false,
          ignoreProps: true,
          allowedStrings: ["◆", "•", "·", "→", "–", "/", ":"],
        },
      ],
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
    },
  },
  {
    files: ["src/**/*.test.tsx"],
    rules: { "react/jsx-no-literals": "off" },
  },
];

export default config;

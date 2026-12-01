import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";
import prettierRecommended from "eslint-plugin-prettier/recommended";

// Next 16 removed `next lint`, so lint runs on the eslint CLI with a native flat config like
// pos-ui. eslint-config-next 16.x ships flat-config arrays at these subpaths; the old
// FlatCompat route crashed with "Converting circular structure to JSON".
export default [
  {
    ignores: ["**/node_modules/**", ".next/**", "out/**", "storybook-static/**", "coverage/**"],
  },
  ...nextCoreWebVitals,
  ...nextTypescript,
  prettierRecommended,
  {
    files: ["**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          ignoreRestSiblings: true,
        },
      ],
    },
  },
];

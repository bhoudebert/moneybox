import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["node_modules/", "coverage/", "android/", "ios/", ".expo/", "expo-env.d.ts"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.node } },
    rules: { "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }] },
  },
  {
    // Jest mock factories load their fakes with require, as jest.mock demands.
    files: ["test/ui/**"],
    rules: { "@typescript-eslint/no-require-imports": "off" },
  },
  prettier,
);

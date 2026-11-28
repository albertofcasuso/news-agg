import tseslint from "typescript-eslint";
export default [
  { ignores: ["**/dist/**", "**/.deploy/**", "**/.wrangler/**", "**/migrations/**"] },
  ...tseslint.configs.recommended,
];

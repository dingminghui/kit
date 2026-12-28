export default {
  extends: ["stylelint-config-standard"],
  ignoreFiles: [
    "**/node_modules/**",
    "**/dist/**",
    "**/build/**",
    "**/coverage/**",
    "**/storybook-static/**",
  ],
  rules: {
    "at-rule-no-unknown": [
      true,
      {
        ignoreAtRules: [
          "apply",
          "custom-variant",
          "theme",
          "utility",
          "variant",
          "source",
          "reference",
          "plugin",
        ],
      },
    ],
    "at-rule-prelude-no-invalid": null,
    "lightness-notation": "number",
    "hue-degree-notation": "number",
    "value-keyword-case": [
      "lower",
      { ignoreProperties: ["--font-sans", "--font-serif", "--font-mono"] },
    ],
    "import-notation": "string",
    "alpha-value-notation": null,
    "color-function-alias-notation": null,
    "color-function-notation": null,
    "custom-property-empty-line-before": null,
    "custom-property-pattern": null,
    "declaration-empty-line-before": null,
    "no-descending-specificity": null,
    "selector-class-pattern": null,
  },
};

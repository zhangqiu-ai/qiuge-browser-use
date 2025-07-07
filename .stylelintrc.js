export default {
  extends: ["stylelint-config-standard"],
  ignoreFiles: ["node_modules/**/*", "dist/**/*"],
  rules: {
    "at-rule-no-unknown": [
      true,
      {
        ignoreAtRules: [
          "tailwind",
          "apply",
          "variants",
          "responsive",
          "screen",
          "layer",
        ],
      },
    ],
    "at-rule-no-deprecated": null,
    "rule-empty-line-before": null,
    "declaration-empty-line-before": null,
    "alpha-value-notation": null,
    "color-function-notation": null,
    "value-keyword-case": null,
    "color-hex-length": null,
    "no-descending-specificity": null,
    "selector-class-pattern": null,
    "selector-not-notation": null,
    "property-no-vendor-prefix": null,
    "comment-empty-line-before": null,
    "value-no-vendor-prefix": null,
  },
};

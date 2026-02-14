export const PRODUCT_STATUS_LABELS: Record<string, string> = {
  planning: "规划中",
  in_development: "开发中",
  trial_production: "试产中",
  mass_production: "量产中",
  discontinued: "已停产",
};

const DEFAULT_STATUS_ORDER = [
  "planning",
  "in_development",
  "trial_production",
  "mass_production",
  "discontinued",
];

const isChineseText = (value: string): boolean => /[\u4e00-\u9fa5]/.test(value);

export interface ProductStatusOption {
  code: string;
  label: string;
}

export const normalizeProductStatusOptions = (
  productStatuses: Record<string, string>,
): ProductStatusOption[] => {
  const entries = Object.entries(productStatuses || {});
  if (entries.length === 0) {
    return DEFAULT_STATUS_ORDER.map((code) => ({
      code,
      label: PRODUCT_STATUS_LABELS[code] || code,
    }));
  }

  const options = entries.map(([key, value]) => {
    const keyLower = key.toLowerCase();
    const valueLower = value.toLowerCase();
    const code = PRODUCT_STATUS_LABELS[valueLower]
      ? valueLower
      : PRODUCT_STATUS_LABELS[keyLower]
        ? keyLower
        : value;
    const label = isChineseText(value)
      ? value
      : isChineseText(key)
        ? key
        : PRODUCT_STATUS_LABELS[code] ||
          PRODUCT_STATUS_LABELS[valueLower] ||
          key;
    return { code, label };
  });

  const seen = new Set<string>();
  return options.filter(({ code }) => {
    if (seen.has(code)) return false;
    seen.add(code);
    return true;
  });
};

export const getProductStatusLabelMap = (
  productStatuses: Record<string, string>,
): Record<string, string> => {
  return normalizeProductStatusOptions(productStatuses).reduce<
    Record<string, string>
  >((result, item) => {
    result[item.code] = item.label;
    return result;
  }, {});
};

export const getProductStatusLabel = (
  status: string,
  statusLabelMap?: Record<string, string>,
): string => {
  const normalizedStatus = (status || "").toLowerCase();
  if (!normalizedStatus) return "-";
  if (statusLabelMap?.[normalizedStatus])
    return statusLabelMap[normalizedStatus];
  return PRODUCT_STATUS_LABELS[normalizedStatus] || status;
};

export const resolveProductStatusCode = (
  inputStatus: string | undefined,
  productStatuses: Record<string, string>,
): string | undefined => {
  if (!inputStatus) return inputStatus;
  const normalizedInput = inputStatus.toLowerCase();
  const options = normalizeProductStatusOptions(productStatuses);
  const matchedOption = options.find(
    (option) =>
      option.code.toLowerCase() === normalizedInput ||
      option.label.toLowerCase() === normalizedInput,
  );
  if (matchedOption) return matchedOption.code;
  if (PRODUCT_STATUS_LABELS[normalizedInput]) return normalizedInput;
  return inputStatus;
};

export const getProductStatusColor = (status: string): string => {
  const colorMap: Record<string, string> = {
    planning: "orange",
    in_development: "blue",
    trial_production: "gold",
    mass_production: "green",
    discontinued: "red",
  };
  return colorMap[(status || "").toLowerCase()] || "default";
};

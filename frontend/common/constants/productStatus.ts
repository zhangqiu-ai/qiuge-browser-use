export const PRODUCT_STATUS_LABELS: Record<string, string> = {
  planning: "规划中",
  in_development: "开发中",
  trial_production: "试产中",
  mass_production: "量产中",
  discontinued: "已停产",
};

const KNOWN_STATUS_CODES = new Set(Object.keys(PRODUCT_STATUS_LABELS));
const LABEL_TO_CODE = Object.entries(PRODUCT_STATUS_LABELS).reduce<
  Record<string, string>
>((result, [code, label]) => {
  result[label.toLowerCase()] = code;
  return result;
}, {});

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

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const toLowerString = (value: unknown): string =>
  String(value ?? "").toLowerCase();

const resolveStatusSource = (rawStatuses: unknown): unknown => {
  if (!rawStatuses) return {};
  if (Array.isArray(rawStatuses)) return rawStatuses;
  if (!isPlainObject(rawStatuses)) return {};

  if (isPlainObject(rawStatuses.data) || Array.isArray(rawStatuses.data))
    return rawStatuses.data;
  if (
    isPlainObject(rawStatuses.statuses) ||
    Array.isArray(rawStatuses.statuses)
  )
    return rawStatuses.statuses;
  return rawStatuses;
};

const resolveKnownStatusCode = (
  value: unknown,
  key?: unknown,
): string | null => {
  const valueLower = toLowerString(value);
  const keyLower = toLowerString(key);

  if (KNOWN_STATUS_CODES.has(valueLower)) return valueLower;
  if (KNOWN_STATUS_CODES.has(keyLower)) return keyLower;

  const byValueLabel = LABEL_TO_CODE[valueLower];
  if (byValueLabel) return byValueLabel;
  const byKeyLabel = LABEL_TO_CODE[keyLower];
  if (byKeyLabel) return byKeyLabel;

  return null;
};

const fallbackDefaultOptions = (): ProductStatusOption[] =>
  DEFAULT_STATUS_ORDER.map((code) => ({
    code,
    label: PRODUCT_STATUS_LABELS[code] || code,
  }));

export const normalizeProductStatusOptions = (
  productStatuses: unknown,
): ProductStatusOption[] => {
  const source = resolveStatusSource(productStatuses);

  if (Array.isArray(source)) {
    const options = source
      .map((item) => {
        const code = resolveKnownStatusCode(item);
        if (!code) return null;
        return {
          code,
          label: PRODUCT_STATUS_LABELS[code] || String(item ?? code),
        };
      })
      .filter((item): item is ProductStatusOption => Boolean(item));
    return options.length > 0 ? options : fallbackDefaultOptions();
  }

  const entries = Object.entries(isPlainObject(source) ? source : {});
  if (entries.length === 0) {
    return fallbackDefaultOptions();
  }

  const options = entries.map(([key, value]) => {
    const valueLower = toLowerString(value);
    const valueText = String(value ?? "");
    const code = resolveKnownStatusCode(value, key);
    if (!code) return null;
    const label = isChineseText(valueText)
      ? valueText
      : isChineseText(key)
        ? key
        : PRODUCT_STATUS_LABELS[code] ||
          PRODUCT_STATUS_LABELS[valueLower] ||
          valueText ||
          key;
    return { code, label };
  });

  const seen = new Set<string>();
  const dedupedOptions = options.filter(
    (option): option is ProductStatusOption => Boolean(option),
  );
  const validOptions = dedupedOptions.filter(({ code }) => {
    if (seen.has(code)) return false;
    seen.add(code);
    return true;
  });
  return validOptions.length > 0 ? validOptions : fallbackDefaultOptions();
};

export const getProductStatusLabelMap = (
  productStatuses: unknown,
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
  productStatuses: unknown,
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

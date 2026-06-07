import { match as pinyinMatch, pinyin } from "pinyin-pro";

export interface SearchField {
  value: unknown;
  weight?: number;
}

export interface SearchMatchRange {
  start: number;
  end: number;
}

export interface SearchMatchResult {
  matched: boolean;
  score: number;
  ranges: SearchMatchRange[];
}

export interface SearchableDocument {
  text: string;
  pinyinText: string;
  compactPinyinText: string;
  initialsText: string;
}

export interface SearchableValue {
  value: string;
  weight: number;
}

const DEFAULT_WEIGHT = 1;
const MAX_SEARCH_FIELD_LENGTH = 800;

const toSearchString = (value: unknown): string => {
  if (value === null || value === undefined) return "";
  if (Array.isArray(value)) return value.map(toSearchString).join(" ");
  if (typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch {
      return "";
    }
  }
  return String(value);
};

export const normalizeSearchText = (value: unknown): string =>
  toSearchString(value)
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

export const splitSearchTokens = (query: unknown): string[] => {
  const normalized = normalizeSearchText(query);
  if (!normalized) return [];
  return [...new Set(normalized.split(/\s+/).filter(Boolean))];
};

export const getPinyinSyllables = (value: unknown): string[] => {
  const text = toSearchString(value);
  if (!text.trim()) return [];
  return (
    pinyin(text, {
      toneType: "none",
      type: "array",
      nonZh: "consecutive",
    }) as string[]
  )
    .map((item) => normalizeSearchText(item))
    .filter(Boolean);
};

export const buildSearchableDocument = (
  fields: Array<SearchField | unknown>,
): SearchableDocument => {
  const textParts = fields
    .map((field) => toSearchString((field as SearchField)?.value ?? field))
    .map((value) => value.slice(0, MAX_SEARCH_FIELD_LENGTH))
    .filter((value) => value.trim());
  const text = normalizeSearchText(textParts.join(" "));
  const syllables = getPinyinSyllables(textParts.join(" "));
  const pinyinText = normalizeSearchText(syllables.join(" "));
  return {
    text,
    pinyinText,
    compactPinyinText: pinyinText.replace(/\s+/g, ""),
    initialsText: syllables.map((item) => item[0] || "").join(""),
  };
};

const findPlainRanges = (text: string, token: string): SearchMatchRange[] => {
  const source = normalizeSearchText(text);
  const needle = normalizeSearchText(token);
  if (!source || !needle) return [];

  const ranges: SearchMatchRange[] = [];
  let start = 0;
  while (start < source.length) {
    const index = source.indexOf(needle, start);
    if (index < 0) break;
    ranges.push({ start: index, end: index + needle.length });
    start = index + Math.max(needle.length, 1);
  }
  return ranges;
};

const mergeRanges = (ranges: SearchMatchRange[]): SearchMatchRange[] => {
  if (ranges.length <= 1) return ranges;
  const sorted = [...ranges].sort((a, b) => a.start - b.start || a.end - b.end);
  const merged: SearchMatchRange[] = [];
  for (const range of sorted) {
    const previous = merged[merged.length - 1];
    if (!previous || range.start > previous.end) {
      merged.push({ ...range });
      continue;
    }
    previous.end = Math.max(previous.end, range.end);
  }
  return merged;
};

const toPinyinRanges = (text: string, token: string): SearchMatchRange[] => {
  if (!text.trim() || !token.trim()) return [];
  const result = pinyinMatch(text, token, { continuous: true });
  if (!Array.isArray(result) || result.length === 0) return [];
  return mergeRanges(
    result
      .filter((index) => Number.isInteger(index) && index >= 0)
      .map((index) => ({ start: index, end: index + 1 })),
  );
};

const scoreToken = (
  value: string,
  token: string,
): Pick<SearchMatchResult, "matched" | "score" | "ranges"> => {
  const source = normalizeSearchText(value);
  const needle = normalizeSearchText(token);
  if (!source || !needle) return { matched: false, score: 0, ranges: [] };

  const plainRanges = findPlainRanges(value, token);
  if (plainRanges.length > 0) {
    if (source === needle) return { matched: true, score: 120, ranges: plainRanges };
    if (source.startsWith(needle)) {
      return { matched: true, score: 90, ranges: plainRanges };
    }
    return { matched: true, score: 70, ranges: plainRanges };
  }

  const document = buildSearchableDocument([value]);
  if (document.compactPinyinText.includes(needle)) {
    return { matched: true, score: 45, ranges: toPinyinRanges(value, token) };
  }
  if (document.initialsText.includes(needle)) {
    return { matched: true, score: 35, ranges: toPinyinRanges(value, token) };
  }

  const pinyinRanges = toPinyinRanges(value, token);
  if (pinyinRanges.length > 0) {
    return { matched: true, score: 30, ranges: pinyinRanges };
  }

  return { matched: false, score: 0, ranges: [] };
};

export const matchSearchValues = (
  fields: SearchField[],
  query: unknown,
): SearchMatchResult => {
  const tokens = splitSearchTokens(query);
  if (tokens.length === 0) return { matched: true, score: 0, ranges: [] };

  let score = 0;
  const ranges: SearchMatchRange[] = [];

  for (const token of tokens) {
    let best: SearchMatchResult | null = null;
    for (const field of fields) {
      const value = toSearchString(field.value);
      const weight = field.weight ?? DEFAULT_WEIGHT;
      const tokenResult = scoreToken(value, token);
      if (!tokenResult.matched) continue;
      const weightedResult: SearchMatchResult = {
        matched: true,
        score: tokenResult.score * weight,
        ranges: tokenResult.ranges,
      };
      if (!best || weightedResult.score > best.score) best = weightedResult;
    }
    if (!best) return { matched: false, score: 0, ranges: [] };
    score += best.score;
    ranges.push(...best.ranges);
  }

  return { matched: true, score, ranges: mergeRanges(ranges) };
};

export const findSearchHighlightRanges = (
  text: string,
  query: unknown,
): SearchMatchRange[] => {
  const tokens = splitSearchTokens(query);
  const ranges = tokens.flatMap((token) => {
    const plainRanges = findPlainRanges(text, token);
    return plainRanges.length > 0 ? plainRanges : toPinyinRanges(text, token);
  });
  return mergeRanges(ranges);
};

export const searchItems = <T>(
  items: T[],
  query: unknown,
  getFields: (item: T) => SearchField[],
): T[] => {
  const tokens = splitSearchTokens(query);
  if (tokens.length === 0) return items;

  return items
    .map((item, index) => ({
      item,
      index,
      result: matchSearchValues(getFields(item), query),
    }))
    .filter(({ result }) => result.matched)
    .sort((a, b) => b.result.score - a.result.score || a.index - b.index)
    .map(({ item }) => item);
};

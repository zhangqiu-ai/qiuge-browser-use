/* eslint-env node */

import fs from "node:fs";
import path from "node:path";

const colorRoots = [
  path.resolve("frontend/pages"),
  path.resolve("frontend/components"),
];
const glowRoots = [path.resolve("frontend/styles"), ...colorRoots];

const extensions = new Set([".ts", ".tsx", ".css"]);
const allowlist = [
  "/frontend/pages/Auth/",
  "/frontend/pages/BackendCronTask/",
  "/frontend/pages/Discover/promptData/",
  "/frontend/pages/JobTasks/RecurringTasks/",
  "/frontend/pages/JobTasks/RegularTasks/",
  "/frontend/pages/JobTasks/RegularTasks/components/",
  "/frontend/pages/MoldDevelopments/",
  "/frontend/pages/MoldModifications/",
  "/frontend/pages/Molds/components/",
  "/frontend/pages/MyChat/",
  "/frontend/pages/Notification/",
  "/frontend/pages/Plastics/",
  "/frontend/pages/Products/",
  "/frontend/pages/Roles/",
  "/frontend/pages/Suppliers/",
  "/frontend/components/FileUpload/",
  "/frontend/components/ImageListUploader.tsx",
  "/frontend/components/slice/CustomTitleBar/",
  "/frontend/components/slice/ErrorScreen.tsx",
  "/frontend/components/slice/LoadingScreen.tsx",
  "/frontend/components/slice/MoldInfoDisplay.tsx",
  "/frontend/components/slice/NotificationDropdown/",
  "/frontend/components/slice/PageHeader.tsx",
  "/frontend/components/slice/UnreadMessagesDropdown.tsx",
];

const colorPattern =
  /#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)|linear-gradient\([^)]*\)/g;
const ambientGlowColorPattern =
  /var\(--accent(?:-hover)?\)|#(?:1677ff|1890ff|2563eb|3b82f6|60a5fa)\b|rgba?\(\s*(?:24\s*,\s*144\s*,\s*255|37\s*,\s*99\s*,\s*235|59\s*,\s*130\s*,\s*246|96\s*,\s*165\s*,\s*250)\b/i;
const explicitGlowPathAllowlist = [
  "/frontend/components/slice/ErrorScreen.tsx",
  "/frontend/components/slice/LoadingScreen.tsx",
  "/frontend/pages/MyChat/components/chat-window/MessageList.tsx",
];
const explicitGlowSelectorPattern =
  /(:focus|focus-within|is-focused|is-highlighted|is-waiting|waiting|__beam|drop-active|drop-target|is-dragging|dragging)/i;

const shouldSkip = (filePath) =>
  allowlist.some((entry) => filePath.includes(entry));
const shouldSkipGlow = (filePath) =>
  explicitGlowPathAllowlist.some((entry) => filePath.includes(entry));

const walk = (dir, results = []) => {
  fs.readdirSync(dir, { withFileTypes: true }).forEach((entry) => {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(fullPath, results);
      return;
    }
    if (extensions.has(path.extname(entry.name))) {
      results.push(fullPath);
    }
  });
  return results;
};

const offenders = [];
const glowOffenders = [];

const findSelectorForOffset = (content, offset) => {
  const before = content.slice(0, offset);
  const openIndex = before.lastIndexOf("{");
  if (openIndex === -1) return "";
  const selectorStart = Math.max(before.lastIndexOf("}", openIndex), 0);
  return before.slice(selectorStart, openIndex).replace(/[{}]/g, "").trim();
};

const findAmbientGlowOffenders = (filePath, content) => {
  if (shouldSkipGlow(filePath)) return;

  const relativePath = path.relative(process.cwd(), filePath);
  const matches = [];
  const cssDeclarationPattern =
    /(box-shadow\s*:[^;]+;|background(?:-image)?\s*:[^;]*radial-gradient\([^;]+;|(?<!-)filter\s*:\s*blur\([^;]+;)/gis;
  const inlineDeclarationPattern =
    /boxShadow\s*:\s*(?:"[^"]*"|'[^']*'|`[^`]*`|[^}\n]+(?:\n\s*[^}\n]+){0,6})/gis;
  const declarationPattern =
    path.extname(filePath) === ".css"
      ? cssDeclarationPattern
      : inlineDeclarationPattern;

  for (const match of content.matchAll(declarationPattern)) {
    const declaration = match[0];
    const selector =
      path.extname(filePath) === ".css"
        ? findSelectorForOffset(content, match.index || 0)
        : "";
    const context = content.slice(
      Math.max(0, (match.index || 0) - 180),
      Math.min(content.length, (match.index || 0) + declaration.length + 180),
    );

    if (
      explicitGlowSelectorPattern.test(selector) ||
      explicitGlowSelectorPattern.test(context)
    ) {
      continue;
    }

    const isColoredBoxShadow =
      /^(box-shadow|boxShadow)/i.test(declaration) &&
      ambientGlowColorPattern.test(declaration);
    const isAccentRadialBackground =
      /^background/i.test(declaration) &&
      /radial-gradient/i.test(declaration) &&
      ambientGlowColorPattern.test(declaration);
    const isNamedBlurGlow =
      /^filter/i.test(declaration) && /glow|halo|bloom/i.test(selector);

    if (isColoredBoxShadow || isAccentRadialBackground || isNamedBlurGlow) {
      const line = content.slice(0, match.index || 0).split(/\r?\n/).length;
      matches.push({
        line,
        selector: selector || "(inline style)",
        sample: declaration.replace(/\s+/g, " ").trim(),
      });
    }
  }

  if (matches.length) {
    glowOffenders.push({
      filePath: relativePath,
      matches: matches.slice(0, 8),
    });
  }
};

glowRoots
  .flatMap((root) => walk(root))
  .forEach((filePath) => {
    const content = fs.readFileSync(filePath, "utf8");
    findAmbientGlowOffenders(filePath, content);
  });

colorRoots
  .flatMap((root) => walk(root))
  .forEach((filePath) => {
    if (shouldSkip(filePath)) {
      return;
    }

    const content = fs.readFileSync(filePath, "utf8");
    const matches = content.match(colorPattern) || [];
    const filtered = matches.filter(
      (item) =>
        !item.includes("var(") &&
        !item.includes("color-mix(") &&
        !item.includes("transparent"),
    );

    if (filtered.length) {
      offenders.push({
        filePath,
        samples: [...new Set(filtered)].slice(0, 5),
      });
    }
  });

if (offenders.length) {
  console.error("Hardcoded theme colors detected outside the allowlist:");
  offenders.forEach(({ filePath, samples }) => {
    console.error(`\n${path.relative(process.cwd(), filePath)}`);
    samples.forEach((sample) => console.error(`  - ${sample}`));
  });
  process.exit(1);
}

if (glowOffenders.length) {
  console.error(
    "Default ambient glow detected. Use neutral elevation by default; reserve colored glow/radial halos for explicit waiting, focus, drag, or error/loading states.",
  );
  glowOffenders.forEach(({ filePath, matches }) => {
    console.error(`\n${filePath}`);
    matches.forEach(({ line, selector, sample }) => {
      console.error(`  - ${line} ${selector}: ${sample}`);
    });
  });
  process.exit(1);
}

console.log("UI hardcoded color check passed.");

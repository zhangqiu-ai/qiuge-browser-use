/* eslint-env node */

import fs from "node:fs";
import path from "node:path";

const roots = [
  path.resolve("frontend/pages"),
  path.resolve("frontend/components"),
];

const extensions = new Set([".ts", ".tsx", ".css"]);
const allowlist = [
  "/frontend/pages/Auth/",
  "/frontend/pages/BackendCronTask/",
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

const shouldSkip = (filePath) =>
  allowlist.some((entry) => filePath.includes(entry));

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

roots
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

console.log("UI hardcoded color check passed.");

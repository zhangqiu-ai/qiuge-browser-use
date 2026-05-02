/* eslint-env node */

import fs from "node:fs";
import path from "node:path";

const roots = [
  path.resolve("frontend/pages"),
  path.resolve("frontend/components"),
];

const extensions = new Set([".ts", ".tsx"]);
const allowlist = [
  "/frontend/pages/Auth/",
  "/frontend/pages/BackendCronTask/",
  "/frontend/pages/Discover/promptData/",
  "/frontend/pages/JobTasks/RecurringTasks/",
  "/frontend/pages/JobTasks/RegularTasks/",
  "/frontend/pages/JobTasks/RegularTasks/components/",
  "/frontend/pages/JobTasks/RegularTasks/components/JobTaskExport/",
  "/frontend/pages/LicenseManagement/",
  "/frontend/pages/MoldDevelopments/",
  "/frontend/pages/MoldModifications/",
  "/frontend/pages/Molds/",
  "/frontend/pages/MyChat/",
  "/frontend/pages/Notification/",
  "/frontend/pages/Plastics/",
  "/frontend/pages/Positions/",
  "/frontend/pages/Products/",
  "/frontend/pages/Profile/",
  "/frontend/pages/Projects/",
  "/frontend/pages/Quotations/",
  "/frontend/pages/Roles/",
  "/frontend/pages/Settings/",
  "/frontend/pages/Suppliers/",
  "/frontend/pages/Users/",
  "/frontend/components/FileUpload/index.tsx",
  "/frontend/components/ImageListUploader.tsx",
  "/frontend/components/slice/AuthComponents/",
  "/frontend/components/slice/CustomTitleBar/",
  "/frontend/components/slice/ErrorScreen.tsx",
  "/frontend/components/slice/LoadingScreen.tsx",
  "/frontend/components/slice/MainLayout.tsx",
  "/frontend/components/slice/ManagementWorkspaceModal.tsx",
  "/frontend/components/slice/MoldInfoDisplay.tsx",
  "/frontend/components/slice/NotificationDropdown/",
  "/frontend/components/slice/PageHeader.tsx",
  "/frontend/components/slice/ProductInfoDisplay.tsx",
  "/frontend/components/slice/PromotionalInfo.tsx",
  "/frontend/components/slice/SystemStatus.tsx",
  "/frontend/components/slice/UnreadMessagesDropdown.tsx",
];

const suspiciousPatterns = [
  /"[^"\n]*[\u4e00-\u9fff][^"\n]*"/g,
  /'[^'\n]*[\u4e00-\u9fff][^'\n]*'/g,
  /"[^"\n]*[A-Z][A-Za-z]+(?: [A-Za-z][^"\n]*)+"/g,
  /'[^'\n]*[A-Z][A-Za-z]+(?: [A-Za-z][^'\n]*)+'/g,
];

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

const stripNoise = (content) =>
  content
    .replace(/\/\/.*$/gm, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/console\.[a-z]+\(([\s\S]*?)\);?/g, "");

const offenders = [];

roots
  .flatMap((root) => walk(root))
  .forEach((filePath) => {
    if (shouldSkip(filePath)) {
      return;
    }

    const content = stripNoise(fs.readFileSync(filePath, "utf8"));
    const matches = suspiciousPatterns.flatMap(
      (pattern) => content.match(pattern) || [],
    );
    const filtered = matches.filter(
      (item) =>
        !item.includes("className") &&
        !item.includes("http") &&
        !item.includes("aria-") &&
        !item.includes("data-") &&
        !/["'](?:\.{0,2}\/|@|[a-z0-9_-]+(?:\/[a-z0-9_.-]+)*|theme-[a-z0-9-]+|var\(--)/i.test(
          item,
        ),
    );

    if (filtered.length) {
      offenders.push({
        filePath,
        samples: filtered.slice(0, 5),
      });
    }
  });

if (offenders.length) {
  console.error("Hardcoded UI copy detected outside the allowlist:");
  offenders.forEach(({ filePath, samples }) => {
    console.error(`\n${path.relative(process.cwd(), filePath)}`);
    samples.forEach((sample) => console.error(`  - ${sample}`));
  });
  process.exit(1);
}

console.log("UI hardcoded text check passed.");

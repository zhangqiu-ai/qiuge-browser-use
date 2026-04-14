/* eslint-env node */

import fs from "node:fs";
import path from "node:path";

const localeDir = path.resolve("frontend/i18n/locales");
const files = ["zh-CN.json", "en-US.json"];

const legacyCronAliases = [
  "scheduledTasks",
  "searchTaskName",
  "filterByStatus",
  "allStatus",
  "running",
  "paused",
  "error",
  "completed",
  "reset",
  "createTask",
  "name",
  "status",
  "strategy",
  "periodicity",
  "tags",
  "actions",
  "editTask",
  "deleteTask",
  "startTask",
  "stopTask",
  "confirmDeleteTask",
  "yes",
  "no",
  "taskDetail",
  "description",
  "parameters",
  "taskCreated",
  "taskUpdated",
  "taskDeleted",
  "taskStarted",
  "taskStopped",
  "failedToFetchTasks",
  "failedToFetchStrategyConfigs",
  "failedToFetchTaskConfigs",
  "failedToSaveTask",
  "failedToDeleteTask",
  "failedToStartTask",
  "failedToStopTask",
  "noTasksFound",
  "totalItems",
  "taskId",
  "userId",
  "strategyNumber",
  "taskNumber",
  "lastRun",
  "nextRun",
  "basicInformation",
  "schedulingInfo",
  "taskTags",
  "tradingStrategy",
  "periodicityInfo",
  "strategySetting",
  "saveTask",
  "requiredField",
  "total",
  "tasks",
  "close",
];

const legacyCronIgnoredKeys = new Set([
  "backendCronTask.cancel",
  "backendCronTask.custom",
  "backendCronTask.customCronExpression",
  "backendCronTask.enterDescription",
  "backendCronTask.enterTagsSeparatedByCommas",
  "backendCronTask.enterTaskName",
  "backendCronTask.everyDay",
  "backendCronTask.everyFiveMinutes",
  "backendCronTask.everyHour",
  "backendCronTask.everyMinute",
  "backendCronTask.everyMonday",
  "backendCronTask.failedToFetchTaskConfigs",
  "backendCronTask.failedToFetchStrategyConfigs",
  "backendCronTask.firstDayOfMonth",
  "backendCronTask.initialStatus",
  "backendCronTask.invalidCronExpression",
  "backendCronTask.jsonParameters",
  "backendCronTask.parametersDescription",
  "backendCronTask.parametersNote",
  "backendCronTask.parametersTooltip",
  "backendCronTask.pleaseEnterCronExpression",
  "backendCronTask.pleaseEnterDescription",
  "backendCronTask.pleaseEnterTags",
  "backendCronTask.pleaseEnterTaskName",
  "backendCronTask.pleaseSelectPeriodicity",
  "backendCronTask.pleaseSelectStatus",
  "backendCronTask.pleaseSelectTaskNumber",
  "backendCronTask.resetForm",
  "backendCronTask.save",
  "backendCronTask.scheduleSettings",
  "backendCronTask.selectPeriodicity",
  "backendCronTask.selectTaskNumber",
  "backendCronTask.strategy",
  "backendCronTask.strategyNumber",
  "backendCronTask.strategySetting",
  "backendCronTask.tagsTooltip",
  "backendCronTask.taskName",
  "backendCronTask.taskNumber",
  "backendCronTask.taskSetting",
  "backendCronTask.taskSettings",
  "backendCronTask.tradingStrategy",
]);

const readJson = (filename) =>
  JSON.parse(fs.readFileSync(path.join(localeDir, filename), "utf8"));

const normalizeLocale = (source) => {
  const locale = structuredClone(source);
  locale.backendCronTask = locale.backendCronTask || {};

  legacyCronAliases.forEach((key) => {
    if (
      locale[key] !== undefined &&
      locale.backendCronTask[key] === undefined
    ) {
      locale.backendCronTask[key] = locale[key];
    }
  });

  legacyCronAliases.forEach((key) => {
    delete locale[key];
  });

  return locale;
};

const flatten = (input, prefix = "", output = {}) => {
  Object.entries(input).forEach(([key, value]) => {
    const nextKey = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      flatten(value, nextKey, output);
      return;
    }
    output[nextKey] = value;
  });
  return output;
};

const normalized = Object.fromEntries(
  files.map((filename) => [
    filename,
    flatten(normalizeLocale(readJson(filename))),
  ]),
);

const [baseFile, ...restFiles] = files;
let hasError = false;

restFiles.forEach((filename) => {
  const baseKeys = new Set(Object.keys(normalized[baseFile]));
  const compareKeys = new Set(Object.keys(normalized[filename]));

  const missingInCompare = [...baseKeys].filter(
    (key) => !compareKeys.has(key) && !legacyCronIgnoredKeys.has(key),
  );
  const missingInBase = [...compareKeys].filter(
    (key) => !baseKeys.has(key) && !legacyCronIgnoredKeys.has(key),
  );

  if (missingInCompare.length || missingInBase.length) {
    hasError = true;
    console.error(`\nLocale parity mismatch: ${baseFile} vs ${filename}`);
    if (missingInCompare.length) {
      console.error(`Missing in ${filename}:`);
      missingInCompare.sort().forEach((key) => console.error(`  - ${key}`));
    }
    if (missingInBase.length) {
      console.error(`Missing in ${baseFile}:`);
      missingInBase.sort().forEach((key) => console.error(`  - ${key}`));
    }
  }
});

if (hasError) {
  process.exit(1);
}

console.log("i18n parity check passed.");

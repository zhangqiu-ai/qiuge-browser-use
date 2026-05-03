/* eslint-env node */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const schemaPath = path.join(__dirname, "../local_server/prisma/schema.prisma");
const extensionPath = path.join(
  __dirname,
  "../local_server/src/lib/prismaJsonExtension.ts",
);

function syncJsonFields() {
  console.log("🔄 正在同步 Prisma JSON 字段配置...");

  if (!fs.existsSync(schemaPath)) {
    console.error("❌ 找不到 schema.prisma 文件");
    process.exit(1);
  }

  const schemaContent = fs.readFileSync(schemaPath, "utf-8");
  const models = {};

  let currentModel = null;
  const lines = schemaContent.split("\n");

  for (const line of lines) {
    const trimmedLine = line.trim();

    // 匹配模型定义开始
    const modelMatch = trimmedLine.match(/^model\s+(\w+)\s+{/);
    if (modelMatch) {
      currentModel = modelMatch[1];
      models[currentModel] = [];
      continue;
    }

    // 匹配模型定义结束
    if (trimmedLine === "}") {
      currentModel = null;
      continue;
    }

    if (currentModel) {
      // 匹配字段定义：字段名 String ... @default("[]") 或 @default("{}") 或 // JSON
      // 我们查找所有标记为 String 但实际上有 JSON 特征的字段
      if (trimmedLine.includes("String")) {
        const isJson =
          trimmedLine.includes('@default("[]")') ||
          trimmedLine.includes('@default("{}")') ||
          /[:\s]\/\/.*JSON/i.test(trimmedLine);

        if (isJson) {
          const fieldMatch = trimmedLine.match(/^(\w+)\s+/);
          if (fieldMatch) {
            models[currentModel].push(fieldMatch[1]);
          }
        }
      }
    }
  }

  // 过滤掉没有 JSON 字段的模型
  const jsonFields = Object.entries(models)
    .filter(([, fields]) => fields.length > 0)
    .reduce((acc, [model, fields]) => {
      acc[model.toLowerCase()] = fields; // Prisma 运行时模型名通常是小写（取决于 prisma.dmmf 但这里我们用小写匹配）
      // 注意：Prisma Client 的 model 属性在 $allOperations 中通常与 schema 中的名称一致（PascalCase），
      // 但在 jsonFields 映射中我们之前用了小写。
      // 为了稳健，我们在 extension 中使用 .toLowerCase() 匹配，所以这里存小写是安全的。
      return acc;
    }, {});

  console.log("✅ 检测到的 JSON 字段:", JSON.stringify(jsonFields, null, 2));

  // 更新 extension 文件
  if (!fs.existsSync(extensionPath)) {
    console.error("❌ 找不到 prismaJsonExtension.ts 文件");
    process.exit(1);
  }

  let extensionContent = fs.readFileSync(extensionPath, "utf-8");

  // 构造新的 jsonFields 对象字符串
  const newJsonFieldsStr = `const jsonFields: Record<string, string[]> = ${JSON.stringify(jsonFields, null, 2)};`;

  // 使用正则替换旧的 jsonFields 定义
  // 匹配 const jsonFields: Record<string, string[]> = { ... };
  // 注意处理多行
  const regex = /const jsonFields: Record<string, string\[\]> = \{[\s\S]*?\};/;

  if (regex.test(extensionContent)) {
    extensionContent = extensionContent.replace(regex, newJsonFieldsStr);
    fs.writeFileSync(extensionPath, extensionContent, "utf-8");
    console.log("✅ 已更新 local_server/src/lib/prismaJsonExtension.ts");
  } else {
    console.error("❌ 无法在目标文件中找到 jsonFields 定义进行替换");
    process.exit(1);
  }
}

syncJsonFields();

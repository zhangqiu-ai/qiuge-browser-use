import "../env";
import { PrismaClient } from "@prisma/client";
import { MoldService } from "../services/moldService";
import { UserSettingService } from "../services/userSettingService";
import fs from "fs";

const prisma = new PrismaClient();
const userSettingService = new UserSettingService(prisma);
const moldService = new MoldService(prisma, userSettingService);

async function main() {
  const report: string[] = [];

  report.push("Starting debugging...");

  // 1. List Molds
  const result = await moldService.list({ size: 100 });
  report.push(`Found ${result.count} molds.`);

  result.data.forEach((m: any, i: number) => {
    report.push(`Mold #${i}: ${m.mold_number}`);
    report.push(`  Images Type: ${typeof m.images}`);
    report.push(`  Is Array? ${Array.isArray(m.images)}`);
    report.push(`  Length: ${m.images?.length}`);
    report.push(`  Content: ${JSON.stringify(m.images)}`);
  });

  fs.writeFileSync("verify_report_debug.txt", report.join("\n"));
}

main()
  .catch((e) => console.error(e))
  .finally(async () => {
    await prisma.$disconnect();
  });

import "../env";
import { PrismaClient } from "@prisma/client";
import { MoldService } from "../services/moldService";
import { UserSettingService } from "../services/userSettingService";
import path from "path";
import fs from "fs";

const prisma = new PrismaClient();
const userSettingService = new UserSettingService(prisma);
const moldService = new MoldService(prisma, userSettingService);

async function main() {
  const report: string[] = []; // Collect output lines

  report.push("Starting verification...");

  // 1. List Molds
  const result = await moldService.list({ size: 10 });
  report.push(`Found ${result.count} molds.`);

  const moldWithImage = result.data.find(
    (m: any) => m.images && m.images.length > 0,
  );

  if (!moldWithImage) {
    report.push("No molds with images found.");
    fs.writeFileSync("verify_report.txt", report.join("\n"));
    return;
  }

  report.push(
    `Testing Mold: ${moldWithImage.mold_number} (${moldWithImage.id})`,
  );
  report.push(
    "Images metadata: " + JSON.stringify(moldWithImage.images, null, 2),
  );

  // 2. Try to get image
  const index = 0;
  report.push(`Attempting to retrieve image at index ${index}...`);

  // Test with "system" user (default)
  const image = await moldService.getImage(moldWithImage.id, index);

  if (image) {
    report.push("SUCCESS: Image retrieved!");
    report.push(`MimeType: ${image.mimeType}`);
    report.push(`Buffer Size: ${image.buffer.length}`);
  } else {
    report.push("FAILURE: Image returned null.");
  }

  // 3. Debug Path
  report.push("--- Path Debugging ---");
  const storagePath = await moldService.getStoragePath();
  report.push(`Storage Path (system): ${storagePath}`);

  const imgData = moldWithImage.images[index];
  if (imgData.path) {
    const fullPath = path.join(storagePath, imgData.path);
    report.push(`Constructed Full Path: ${fullPath}`);
    report.push(`File exists? ${fs.existsSync(fullPath)}`);

    // Check directory listing
    try {
      const dirFiles = fs.readdirSync(storagePath);
      report.push(`Directory contents: ${dirFiles.join(", ")}`);
      report.push(
        `Does filename match exactly? ${dirFiles.includes(imgData.path)}`,
      );
    } catch (e) {
      report.push(`Failed to list dir: ${e}`);
    }
  }

  fs.writeFileSync("verify_report.txt", report.join("\n"));
  console.log("Report written to verify_report.txt");
}

main()
  .catch((e) => console.error(e))
  .finally(async () => {
    await prisma.$disconnect();
  });

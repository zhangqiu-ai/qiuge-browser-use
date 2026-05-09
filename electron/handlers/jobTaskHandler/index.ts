import { dialog, BrowserWindow } from "electron";
import * as XLSX from "xlsx";
import * as fs from "fs";
import log from "../../common/logger";

export const jobTaskHandler = {
  exportExcel: async (data: any[], defaultFilename: string) => {
    try {
      const mainWindow = BrowserWindow.getFocusedWindow();
      if (!mainWindow) return { success: false, message: "No focused window" };

      const { filePath } = await dialog.showSaveDialog(mainWindow, {
        title: "导出 Excel",
        defaultPath: defaultFilename,
        filters: [{ name: "Excel Files", extensions: ["xlsx"] }],
      });

      if (!filePath) {
        return { success: false, message: "User cancelled" };
      }

      const worksheet = XLSX.utils.json_to_sheet(data);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "JobTasks");

      const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
      fs.writeFileSync(filePath, buffer);

      return { success: true, filePath };
    } catch (error: any) {
      log.error("Export Excel error:", error);
      return { success: false, message: error.message };
    }
  },
};

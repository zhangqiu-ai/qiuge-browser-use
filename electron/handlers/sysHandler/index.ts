import os from "os";
import log from "../../common/logger";

export const sysHandler = {
  /**
   * 获取本机IP地址
   * 返回局域网IP地址列表，过滤掉localhost和127.0.0.1
   */
  getLocalIP: async (): Promise<string[]> => {
    try {
      const interfaces = os.networkInterfaces();
      const ips: string[] = [];

      for (const [, addresses] of Object.entries(interfaces)) {
        if (!addresses) continue;

        for (const address of addresses) {
          // 只获取IPv4地址，过滤掉内部地址和环回地址
          // address.family 在新版本 Node.js 中是字符串类型
          const isIPv4 = address.family === "IPv4";
          if (isIPv4 && !address.internal && address.address !== "127.0.0.1") {
            ips.push(address.address);
          }
        }
      }

      // 如果没有找到外部IP，返回空数组
      return ips.length > 0 ? ips : [];
    } catch (error) {
      log.error("获取本地IP地址失败:", error as Error);
      return [];
    }
  },
};

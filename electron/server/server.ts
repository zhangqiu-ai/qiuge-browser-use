// src/server.ts

import express from "express";
import { Response } from "express";
import sqlite3 from "sqlite3";
import { Database } from "sqlite3"; // 导入 Database 类型以获得类型提示

const app = express();
const PORT: number = 3000;
const DB_FILE: string = "local_data.db";

// 定义用户数据类型接口，提高类型安全性
interface User {
  id: number;
  name: string;
  email: string;
  role: string;
}

// 1. 初始化数据库连接
let db: Database;

try {
  // 使用 sqlite3.verbose() 启用详细日志
  db = new (sqlite3.verbose().Database)(DB_FILE, (err: Error | null) => {
    if (err) {
      console.error("❌ 数据库连接错误:", err.message);
      process.exit(1); // 关键错误，退出应用
    }
    console.log(`✅ 成功连接到 SQLite 数据库文件: ${DB_FILE}`);

    // 2. 初始化数据库结构（创建表）
    db.serialize(() => {
      db.run(
        `
                CREATE TABLE IF NOT EXISTS users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name TEXT NOT NULL,
                    email TEXT UNIQUE,
                    role TEXT
                )
            `,
        (err: Error | null) => {
          if (err) {
            console.error("❌ 创建表错误:", err.message);
          } else {
            console.log("✅ 数据库表结构准备就绪 (users 表)");

            // 插入一些示例数据（如果表是空的）
            db.run(`INSERT OR IGNORE INTO users (id, name, email, role) VALUES 
                        (1, 'Alice', 'alice@local.com', 'admin'),
                        (2, 'Bob', 'bob@local.com', 'user')
                    `);
          }
        },
      );
    });
  });
} catch (error) {
  console.error("致命错误：无法初始化数据库。", error);
  process.exit(1);
}

// 使用 Express 中间件解析 JSON 格式的请求体
app.use(express.json());

// 3. 定义一个查询所有用户的 API 接口
// 使用 TypeScript 的类型定义 Request 和 Response
app.get("/api/users", (res: Response) => {
  const sql: string = "SELECT id, name, email, role FROM users";

  // db.all 的回调函数现在有了明确的类型定义
  db.all(sql, [], (err: Error | null, rows: User[]) => {
    if (err) {
      // 500 Internal Server Error
      res.status(500).json({ error: err.message });
      return;
    }
    // 200 OK
    res.json({
      message: "success",
      data: rows,
    });
  });
});

// 4. 启动 Express 服务器
app.listen(PORT, () => {
  console.log(`🚀 Node.js 后端服务 (TS) 启动成功!`);
  console.log(`📡 局域网访问地址: http://<您的主机IP>:${PORT}`);
  console.log(`💡 测试 API 地址: http://localhost:${PORT}/api/users`);
});

// 5. 优雅关闭数据库连接
process.on("SIGINT", () => {
  db.close((err: Error | null) => {
    if (err) {
      console.error(err.message);
    }
    console.log("\n❌ SQLite 数据库连接已关闭。");
    process.exit(0);
  });
});

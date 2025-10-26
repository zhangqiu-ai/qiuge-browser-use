// 数据库连接管理模块

import sqlite3, { Database } from "sqlite3";
import { promisify } from "util";

export class DatabaseConnection {
  private db: Database;

  constructor(dbFile: string = "mold_erp.db") {
    this.db = new (sqlite3.verbose().Database)(dbFile);
  }

  // 初始化数据库连接
  async initialize(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.db.serialize(() => {
        // 创建用户表
        this.db.run(
          `
          CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            email TEXT UNIQUE NOT NULL,
            is_active BOOLEAN DEFAULT 1,
            is_superuser BOOLEAN DEFAULT 0,
            is_admin BOOLEAN DEFAULT 0,
            username TEXT,
            nickname TEXT,
            wxid TEXT,
            avatar TEXT,
            employee_id TEXT,
            hashed_password TEXT NOT NULL,
            role_id TEXT,
            permissions TEXT DEFAULT '[]',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
          )
        `,
          (err) => {
            if (err) {
              console.error("❌ 创建用户表错误:", err.message);
              reject(err);
              return;
            }
            console.log("✅ 用户表创建成功");
          },
        );

        // 创建角色表
        this.db.run(
          `
          CREATE TABLE IF NOT EXISTS roles (
            id TEXT PRIMARY KEY,
            name TEXT UNIQUE NOT NULL,
            description TEXT,
            permissions TEXT DEFAULT '[]',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
          )
        `,
          (err) => {
            if (err) {
              console.error("❌ 创建角色表错误:", err.message);
              reject(err);
              return;
            }
            console.log("✅ 角色表创建成功");
          },
        );

        // 创建职务表
        this.db.run(
          `
          CREATE TABLE IF NOT EXISTS positions (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            name TEXT NOT NULL,
            type TEXT NOT NULL,
            level TEXT NOT NULL,
            department TEXT,
            is_primary BOOLEAN DEFAULT 0,
            start_date DATETIME NOT NULL,
            end_date DATETIME,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users (id)
          )
        `,
          (err) => {
            if (err) {
              console.error("❌ 创建职务表错误:", err.message);
              reject(err);
              return;
            }
            console.log("✅ 职务表创建成功");
          },
        );

        // 插入默认数据
        this.insertDefaultData()
          .then(() => {
            console.log("✅ 数据库初始化完成");
            resolve();
          })
          .catch(reject);
      });
    });
  }

  // 插入默认数据
  private async insertDefaultData(): Promise<void> {
    const runAsync = promisify(this.db.run.bind(this.db));

    try {
      // 插入默认角色
      await runAsync(`
        INSERT OR IGNORE INTO roles (id, name, description, permissions) VALUES 
        ('admin-role', '管理员', '系统管理员角色', '["user:read", "user:write", "user:delete", "role:read", "role:write", "role:delete"]'),
        ('user-role', '普通用户', '普通用户角色', '["user:read"]')
      `);

      // 插入默认用户
      await runAsync(`
        INSERT OR IGNORE INTO users (id, email, username, nickname, is_admin, hashed_password, role_id) VALUES 
        ('admin-user', 'admin@local.com', 'admin', '管理员', 1, '$2b$10$example_hash_admin', 'admin-role'),
        ('user-1', 'alice@local.com', 'alice', 'Alice', 0, '$2b$10$example_hash_alice', 'user-role'),
        ('user-2', 'bob@local.com', 'bob', 'Bob', 0, '$2b$10$example_hash_bob', 'user-role')
      `);

      console.log("✅ 默认数据插入完成");
    } catch (error) {
      console.error("❌ 插入默认数据错误:", error);
    }
  }

  // 获取数据库实例
  getDatabase(): Database {
    return this.db;
  }

  // 关闭数据库连接
  async close(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.db.close((err) => {
        if (err) {
          console.error("❌ 关闭数据库连接错误:", err.message);
          reject(err);
        } else {
          console.log("✅ 数据库连接已关闭");
          resolve();
        }
      });
    });
  }

  // 执行查询（返回所有行）
  async all(sql: string, params: any[] = []): Promise<any[]> {
    return new Promise((resolve, reject) => {
      this.db.all(sql, params, (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  }

  // 执行查询（返回单行）
  async get(sql: string, params: any[] = []): Promise<any> {
    return new Promise((resolve, reject) => {
      this.db.get(sql, params, (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row);
        }
      });
    });
  }

  // 执行更新操作
  async run(
    sql: string,
    params: any[] = [],
  ): Promise<{ lastID: number; changes: number }> {
    return new Promise((resolve, reject) => {
      this.db.run(sql, params, function (err) {
        if (err) {
          reject(err);
        } else {
          resolve({ lastID: this.lastID, changes: this.changes });
        }
      });
    });
  }
}

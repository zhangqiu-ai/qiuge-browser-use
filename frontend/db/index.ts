import { openDB, DBSchema, IDBPDatabase } from "idb";
import config from "../../config";

// 定义主数据库结构
const {
  dbKeys: { mainDB, logs, settings },
} = config;

// 定义数据库结构
type StoreNames = "logs" | "settings";

// 定义主数据库结构类型
interface MainDBSchema extends DBSchema {
  logs: {
    key: string;
    value: { value: Blob; etag: string };
  };
  settings: {
    key: string;
    value: { value: Blob; etag: string };
  };
}

// 定义表名
type TableNames = typeof logs | typeof settings;

class IDBManager {
  private static instance: IDBManager;
  private mainDB: IDBPDatabase<MainDBSchema> | null = null;

  private constructor() {}

  public static getInstance(): IDBManager {
    if (!IDBManager.instance) {
      IDBManager.instance = new IDBManager();
    }
    return IDBManager.instance;
  }

  public async initIDB(): Promise<void> {
    if (!this.mainDB) {
      this.mainDB = await openDB<MainDBSchema>(mainDB, 3, {
        upgrade(db) {
          if (!db.objectStoreNames.contains("logs")) {
            db.createObjectStore("logs");
          }
          if (!db.objectStoreNames.contains("settings")) {
            db.createObjectStore("settings");
          }
        },
      });
    }
  }

  // 获取主数据库
  public getMainDB(): IDBPDatabase<MainDBSchema> {
    if (!this.mainDB) {
      throw new Error(
        "IndexedDB has not been initialized. Call initIndexedDB first.",
      );
    }
    return this.mainDB;
  }

  // 保存数据
  public async putData(
    table: TableNames,
    key: string,
    value: any,
  ): Promise<void> {
    // console.log('putData', table, key, value);
    const db = this.getMainDB();
    await db.put(table as StoreNames, value, key);
  }

  // 获取数据
  public async getData(
    table: TableNames,
    key: string,
  ): Promise<any | undefined> {
    const db = this.getMainDB();
    return await db.get(table as StoreNames, key);
  }

  // 获取所有键
  public async getAllKeys(tableName: TableNames): Promise<string[]> {
    const db = this.getMainDB();
    return db.getAllKeys(tableName as StoreNames);
  }

  // 删除数据
  public async deleteData(tableName: TableNames, key: string): Promise<void> {
    const db = this.getMainDB();
    await db.delete(tableName as StoreNames, key);
  }

  // 获取表数据
  public async getTableData(tableName: TableNames): Promise<any[]> {
    const db = this.getMainDB();
    return await db.getAll(tableName as StoreNames);
  }
}

export const idbManager = IDBManager.getInstance();

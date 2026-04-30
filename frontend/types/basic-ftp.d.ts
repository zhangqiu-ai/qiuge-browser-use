declare module "basic-ftp" {
  import type { Readable, Writable } from "node:stream";
  import type { ConnectionOptions as TLSConnectionOptions } from "node:tls";

  export interface AccessOptions {
    readonly host?: string;
    readonly port?: number;
    readonly user?: string;
    readonly password?: string;
    readonly secure?: boolean | "implicit";
    readonly secureOptions?: TLSConnectionOptions;
  }

  export interface UnixPermissions {
    readonly user: number;
    readonly group: number;
    readonly world: number;
  }

  export interface ProgressInfo {
    readonly name: string;
    readonly type: "upload" | "download" | "list";
    readonly bytes: number;
    readonly bytesOverall: number;
  }

  export class FileInfo {
    name: string;
    size: number;
    rawModifiedAt: string;
    modifiedAt?: Date;
    permissions?: UnixPermissions;
    group?: string;
    user?: string;
    constructor(name: string);
    get isDirectory(): boolean;
    get isSymbolicLink(): boolean;
    get isFile(): boolean;
  }

  export class Client {
    readonly ftp: {
      socket?: unknown;
    };
    constructor(timeout?: number);
    close(): void;
    access(options?: AccessOptions): Promise<unknown>;
    pwd(): Promise<string>;
    cd(path: string): Promise<unknown>;
    list(path?: string): Promise<FileInfo[]>;
    ensureDir(path: string): Promise<unknown>;
    rename(srcPath: string, destPath: string): Promise<unknown>;
    remove(path: string, ignoreErrorCodes?: boolean): Promise<unknown>;
    removeDir(path: string): Promise<void>;
    size(path: string): Promise<number>;
    lastMod(path: string): Promise<Date>;
    send(command: string): Promise<unknown>;
    trackProgress(handler?: (info: ProgressInfo) => void): void;
    uploadFrom(
      source: Readable | string,
      toRemotePath: string,
    ): Promise<unknown>;
    downloadTo(
      destination: Writable | string,
      fromRemotePath: string,
      startAt?: number,
    ): Promise<unknown>;
  }
}

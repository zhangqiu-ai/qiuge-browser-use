declare module "ssh2-sftp-client" {
  export type SftpListItem = {
    type: "-" | "d" | "l";
    name: string;
    size: number;
    modifyTime: number;
    accessTime: number;
    rights?: {
      user?: string;
      group?: string;
      other?: string;
    };
    owner?: number | string;
    group?: number | string;
    longname?: string;
  };

  export type SftpFastTransferOptions = {
    concurrency?: number;
    chunkSize?: number;
    mode?: number | string;
    step?: (totalTransferred: number, chunk: number, total: number) => void;
  };

  export type SftpConnectOptions = {
    host: string;
    port?: number;
    username?: string;
    password?: string;
    readyTimeout?: number;
    keepaliveInterval?: number;
    keepaliveCountMax?: number;
    strictVendor?: boolean;
    promiseLimit?: number;
    hostHash?: string;
    hostVerifier?: (hashedKey: string) => boolean;
    debug?: (message: string) => void;
  };

  export default class SftpClient {
    constructor(name?: string);
    connect(config: SftpConnectOptions): Promise<SftpClient>;
    end(): Promise<boolean>;
    cwd(): Promise<string>;
    realPath(path: string): Promise<string>;
    list(path: string): Promise<SftpListItem[]>;
    exists(path: string): Promise<false | "-" | "d" | "l">;
    stat(path: string): Promise<{ size: number; modifyTime: number }>;
    mkdir(path: string, recursive?: boolean): Promise<string>;
    rmdir(path: string, recursive?: boolean): Promise<string>;
    delete(path: string, noErrorOK?: boolean): Promise<string>;
    rename(fromPath: string, toPath: string): Promise<string>;
    fastPut(
      localPath: string,
      remotePath: string,
      options?: SftpFastTransferOptions,
    ): Promise<string>;
    fastGet(
      remotePath: string,
      localPath: string,
      options?: SftpFastTransferOptions,
    ): Promise<string>;
  }
}

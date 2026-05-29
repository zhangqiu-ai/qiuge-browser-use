import assert from "node:assert/strict";
import { FileAssistantHandler } from "../electron/handlers/fileAssistantHandler";

type Site = {
  id: string;
  name: string;
  connectionType: "ftp" | "ftps" | "sftp" | "smb";
  host: string;
  port: number;
  loginType: "normal" | "anonymous" | "ask-password";
  username: string;
  password: string;
  remotePath: string;
  localPath: string;
  comment: string;
  connection: {
    retryCount: number;
    readyTimeoutMs: number;
    secure: boolean;
  };
  transfer: {
    passiveMode: boolean;
    concurrentTransfers: number;
    keepAliveSeconds: number;
    connectTimeoutMs: number;
    useCompression: boolean;
  };
  options: {
    encoding: string;
    showHiddenFiles: boolean;
    preserveTimestamps: boolean;
    useExplicitFtps: boolean;
  };
  ftp: {
    initialDirectory: string;
    transferMode: "auto" | "binary" | "ascii";
  };
  smb: {
    shareName: string;
    domain: string;
    mountPath: string;
  };
};

const buildSite = (id: string): Site => ({
  id,
  name: id,
  connectionType: "ftp",
  host: "127.0.0.1",
  port: 21,
  loginType: "normal",
  username: "tester",
  password: "secret",
  remotePath: "/remote",
  localPath: "/tmp",
  comment: "",
  connection: {
    retryCount: 1,
    readyTimeoutMs: 1000,
    secure: false,
  },
  transfer: {
    passiveMode: true,
    concurrentTransfers: 1,
    keepAliveSeconds: 0,
    connectTimeoutMs: 1000,
    useCompression: false,
  },
  options: {
    encoding: "utf-8",
    showHiddenFiles: false,
    preserveTimestamps: false,
    useExplicitFtps: false,
  },
  ftp: {
    initialDirectory: "/",
    transferMode: "auto",
  },
  smb: {
    shareName: "",
    domain: "",
    mountPath: "",
  },
});

const buildState = (site: Site) => ({
  siteId: site.id,
  connected: true,
  protocol: site.connectionType,
  localPath: site.localPath,
  remotePath: site.remotePath,
  connectedAt: new Date().toISOString(),
});

const createAdapter = (overrides: Record<string, unknown> = {}) => ({
  protocol: "ftp" as const,
  connect: async () => ({ currentPath: "/remote" }),
  disconnect: async () => {},
  pwd: async () => "/remote",
  list: async () => ({ currentPath: "/remote", entries: [] }),
  mkdir: async () => {},
  rename: async () => {},
  delete: async () => {},
  stat: async () => ({ size: 0 }),
  uploadFile: async () => {},
  downloadFile: async () => {},
  ...overrides,
});

const testStoredConnectionStateFallsBackToDisconnected = async () => {
  const handler = new FileAssistantHandler() as any;
  const site = buildSite("site-stored");

  handler.getStoredConnectionState = () => buildState(site);

  const state = await handler.getConnectionState(site.id);

  assert.equal(
    state?.connected,
    false,
    "persisted browse state must not pretend the site is still connected",
  );
};

const testConnectFailureClearsStaleBrowseConnection = async () => {
  const handler = new FileAssistantHandler() as any;
  const site = buildSite("site-reconnect");
  const previousState = buildState(site);
  let previousDisconnected = false;
  let persistedState: typeof previousState | null = null;

  handler.connections.set(site.id, {
    adapter: createAdapter({
      disconnect: async () => {
        previousDisconnected = true;
      },
    }),
    state: previousState,
  });
  handler.getStoredConnectionState = () => previousState;
  handler.persistRecentConnection = (state: typeof previousState) => {
    persistedState = state;
  };
  handler.createAdapter = () =>
    createAdapter({
      connect: async () => {
        throw new Error("boom");
      },
    });

  const result = await handler.connect(site);

  assert.equal(previousDisconnected, true);
  assert.equal(result.ok, false);
  assert.equal(handler.connections.has(site.id), false);
  assert.equal(
    persistedState?.connected,
    false,
    "failed reconnect must leave the recent state disconnected",
  );
};

const testRunningCancelDisconnectsQueueTransport = async () => {
  const handler = new FileAssistantHandler() as any;
  const site = buildSite("site-running");
  let disconnectCount = 0;

  handler.queue = [
    {
      id: "queue-running",
      siteId: site.id,
      protocol: site.connectionType,
      direction: "download",
      sourcePath: "/remote/file.txt",
      targetPath: "/tmp/file.txt",
      itemType: "file",
      status: "running",
      progress: 30,
      transferredBytes: 30,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      siteSnapshot: site,
    },
  ];
  handler.activeQueueTransfer = {
    queueItemId: "queue-running",
    siteId: site.id,
  };
  handler.queueConnections.set(site.id, {
    adapter: createAdapter({
      disconnect: async () => {
        disconnectCount += 1;
      },
    }),
    site,
  });

  const result = await handler.cancelQueueItem("queue-running");

  assert.equal(result.ok, true);
  assert.equal(disconnectCount, 1);
  assert.equal(
    handler.queueConnections.has(site.id),
    false,
    "running cancel must tear down the dedicated transfer connection",
  );
};

const testQueueKeepsProcessingAfterConnectionError = async () => {
  const handler = new FileAssistantHandler() as any;
  const failedSite = buildSite("site-failed");
  const healthySite = buildSite("site-healthy");

  handler.queue = [
    {
      id: "queue-failed",
      siteId: failedSite.id,
      protocol: failedSite.connectionType,
      direction: "download",
      sourcePath: "/remote/a.txt",
      targetPath: "/tmp/a.txt",
      itemType: "file",
      status: "pending",
      progress: 0,
      transferredBytes: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      siteSnapshot: failedSite,
    },
    {
      id: "queue-healthy",
      siteId: healthySite.id,
      protocol: healthySite.connectionType,
      direction: "download",
      sourcePath: "/remote/b.txt",
      targetPath: "/tmp/b.txt",
      itemType: "file",
      status: "pending",
      progress: 0,
      transferredBytes: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      siteSnapshot: healthySite,
    },
  ];
  handler.ensureQueueConnection = async (site: Site) => {
    if (site.id === failedSite.id) {
      throw new Error("connect failed");
    }

    return {
      adapter: createAdapter({
        downloadFile: async (
          _remotePath: string,
          _localPath: string,
          onProgress?: (transferredBytes: number, totalBytes?: number) => void,
        ) => {
          onProgress?.(128, 128);
        },
      }),
      site,
    };
  };
  handler.releaseQueueConnection = async () => {};
  handler.disconnectAllQueueConnections = async () => {};
  handler.persistQueueSnapshot = () => {};

  await handler.processQueue();

  assert.equal(handler.queue[0].status, "failed");
  assert.equal(
    handler.queue[1].status,
    "completed",
    "a failed queue connection must not stop later queue items from running",
  );
};

const testRemotePreviewDoesNotOccupyQueueConnectionPool = async () => {
  const handler = new FileAssistantHandler() as any;
  const site = buildSite("site-preview");
  let connectCount = 0;
  let downloadCount = 0;
  let disconnectCount = 0;

  handler.createAdapter = () =>
    createAdapter({
      connect: async () => {
        connectCount += 1;
        return { currentPath: "/remote" };
      },
      downloadFile: async () => {
        downloadCount += 1;
      },
      disconnect: async () => {
        disconnectCount += 1;
      },
    });

  const result = await handler.prepareRemotePreview(
    site,
    "/remote/preview.txt",
    "preview.txt",
  );

  assert.equal(result.ok, true);
  assert.equal(connectCount, 1);
  assert.equal(downloadCount, 1);
  assert.equal(disconnectCount, 1);
  assert.equal(
    handler.queueConnections.size,
    0,
    "preview temp downloads must not contaminate queue transport state",
  );
};

await testStoredConnectionStateFallsBackToDisconnected();
await testConnectFailureClearsStaleBrowseConnection();
await testRunningCancelDisconnectsQueueTransport();
await testQueueKeepsProcessingAfterConnectionError();
await testRemotePreviewDoesNotOccupyQueueConnectionPool();

console.log("file assistant LAN production checks passed");

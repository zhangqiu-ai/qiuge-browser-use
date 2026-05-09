import { ipcRenderer, contextBridge, webUtils } from "electron";

type RendererListener = Parameters<typeof ipcRenderer.on>[1];

const listenerMap = new Map<
  string,
  WeakMap<RendererListener, RendererListener>
>();

const getListenerMapForChannel = (channel: string) => {
  const existing = listenerMap.get(channel);
  if (existing) {
    return existing;
  }

  const next = new WeakMap<RendererListener, RendererListener>();
  listenerMap.set(channel, next);
  return next;
};

// --------- Expose some API to the Renderer process ---------
contextBridge.exposeInMainWorld("ipcRenderer", {
  on(...args: Parameters<typeof ipcRenderer.on>) {
    const [channel, listener] = args;
    const channelMap = getListenerMapForChannel(channel);
    const wrappedListener = (
      event: Electron.IpcRendererEvent,
      ...rest: any[]
    ) => listener(event, ...rest);
    channelMap.set(listener as unknown as RendererListener, wrappedListener);
    return ipcRenderer.on(channel, wrappedListener);
  },
  off(...args: Parameters<typeof ipcRenderer.off>) {
    const [channel, listener] = args;
    const channelMap = getListenerMapForChannel(channel);
    const wrappedListener =
      channelMap.get(listener as unknown as RendererListener) || listener;
    channelMap.delete(listener as unknown as RendererListener);
    return ipcRenderer.off(channel, wrappedListener as any);
  },
  send(...args: Parameters<typeof ipcRenderer.send>) {
    const [channel, ...omit] = args;
    return ipcRenderer.send(channel, ...omit);
  },
  invoke(...args: Parameters<typeof ipcRenderer.invoke>) {
    const [channel, ...omit] = args;
    return ipcRenderer.invoke(channel, ...omit);
  },

  // You can expose other APTs you need here.
  // ...
});

contextBridge.exposeInMainWorld("fileSystem", {
  getPathForFile(file: File) {
    return webUtils.getPathForFile(file);
  },
});

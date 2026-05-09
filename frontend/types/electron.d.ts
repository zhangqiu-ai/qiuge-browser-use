interface ElectronWindow {
  window: {
    minimize: () => Promise<boolean>;
    maximize: () => Promise<boolean>;
    close: () => Promise<boolean>;
    isMaximized: () => Promise<boolean>;
  };
}

declare global {
  interface Window {
    electron?: ElectronWindow;
    ipcRenderer?: {
      on: (channel: string, func: (...args: any[]) => void) => void;
      off: (channel: string, func: (...args: any[]) => void) => void;
      send: (channel: string, ...args: any[]) => void;
      invoke: (channel: string, ...args: any[]) => Promise<any>;
    };
    fileSystem?: {
      getPathForFile: (file: File) => string;
    };
  }
}

export {};

// 定义 store 变量
let appStore: any;

// 初始化 store
const initializeStore = async () => {
  const Store = (await import("electron-store")).default;
  appStore = new Store();
};

export { appStore, initializeStore };

// 检查是否在Electron环境中运行
export const isElectron = (): boolean => {
  // 检查window.electron对象和ipcRenderer是否存在
  return !!(window?.electron || window?.ipcRenderer);
};

// 检查是否在Web浏览器环境中运行
export const isWeb = (): boolean => {
  return !isElectron();
};

// 获取当前平台类型
export const getPlatformType = () => ({
  isElectron: isElectron(),
  isWeb: isWeb(),
});

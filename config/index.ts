const config = {
  appConfig: {
    requireAuth: false,
  },
  dbKeys: {
    mainDB: "mainDB",
    logs: "logs",
    settings: "settings",
  },
  routeKeys: {
    auth: {
      path: "/auth",
      key: "auth",
      name: "menu.auth",
    },
    dashboard: {
      path: "/dashboard",
      key: "dashboard",
      name: "menu.dashboard",
    },
    settings: {
      path: "/settings",
      key: "settings",
      name: "menu.settings",
    },
    profile: {
      path: "/profile",
      key: "profile",
      name: "menu.profile",
    },
    backendCronTask: {
      path: "/backend-cron-task",
      key: "backendCronTask",
      name: "menu.backendCronTask",
    },
    update: {
      path: "/update",
      key: "update",
      name: "update",
    },
  },
  apiPaths: {
    system: {
      getSystemStatus: "/api/v1/system/status",
    },
    cronTask: {
      createTask: "/api/v1/cron/tasks/",
      getTasks: "/api/v1/cron/tasks/",
      getTask: "/api/v1/cron/tasks/{task_id}",
      updateTask: "/api/v1/cron/tasks/{task_id}",
      deleteTask: "/api/v1/cron/tasks/{task_id}",
      startTask: "/api/v1/cron/tasks/{task_id}/start",
      stopTask: "/api/v1/cron/tasks/{task_id}/stop",
      getAllStrategyConfigs: "/api/v1/cron/tasks/configs/",
    },
    auth: {
      getUserInfo: "/api/v1/users/me",
      updateUserInfo: "/api/v1/users/me",
      getAvatar: "/api/v1/users/me/avatar",
      updateAvatar: "/api/v1/users/me/avatar",
      getRegisterCode: "/api/v1/users/request-verification",
      signup: "/api/v1/users/signup",
      resetPassword: "/api/v1/users/reset-password",
      getResetPasswordCode: "/api/v1/users/password-recovery-email-code",
      login: "/api/v1/login/access-token",
      logout: "/api/v1/logout",
    },
  },
  localStorageKeys: {
    settingsStorage: "settings-storage",
    globalStorage: "global-storage",
  },
  ipcKeys: {
    dirKeys: {
      moveDir: "moveDir",
      getDirPath: "getDirPath",
      openFileDirectory: "openFileDirectory",
      getDirList: "getDirList",
    },
    fileKeys: {
      getFilePath: "getFilePath",
      saveToLocalFileJson: "saveToLocalFileJson",
      readLocalFileJson: "readLocalFileJson",
      openFile: "openFile",
      fileExists: "fileExists",
    },
    appKeys: {
      getAppVersion: "getAppVersion",
      getAutoLaunch: "getAutoLaunch",
      setAutoLaunch: "setAutoLaunch",
      getDebugMode: "getDebugMode",
      setDebugMode: "setDebugMode",
      restartApp: "restartApp",
      windowMinimize: "windowMinimize",
      windowMaximize: "windowMaximize",
      windowClose: "windowClose",
      windowIsMaximized: "windowIsMaximized",
      updateMinimizeOnEsc: "updateMinimizeOnEsc",
      getMinimizeOnEsc: "getMinimizeOnEsc",
      getMainWindowShortcut: "getMainWindowShortcut",
      updateMainWindowShortcut: "updateMainWindowShortcut",
      openSoftware: "openSoftware",
      closeSoftware: "closeSoftware",
      findSoftwarePath: "findSoftwarePath",
      softwareRunStatus: "softwareRunStatus",
      checkingForUpdate: "checkingForUpdate",
      updateAvailable: "updateAvailable",
      updateNotAvailable: "updateNotAvailable",
      updateError: "updateError",
      downloadProgress: "downloadProgress",
      updateDownloaded: "updateDownloaded",
    },
    httpKeys: {
      HTTPRequestStatus: "HTTPRequestStatus",
    },
    otherKeys: {
      searchFile: "searchFile",
    },
    sysKeys: {
      getFileIcon: "getFileIcon",
    },
  },
  appStoreKeys: {
    debugMode: "debugMode",
    minimizeOnEsc: "minimizeOnEsc",
    mainWindowShortcut: "mainWindowShortcut",
  },
};

export default config;

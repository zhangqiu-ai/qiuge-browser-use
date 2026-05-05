import axios from "axios";
import { rendererLogger } from "../../runtime/rendererLogger";
import { getEnvironment } from "./getEnvironment";
import { updateActiveServerScopedToken } from "./serverSession";

const API_ACCESS_KEY = "xxx";

const myAxios = axios.create({
  headers: {
    "Access-Key": API_ACCESS_KEY,
  },
});

myAxios.defaults.withCredentials = true;

// 请求拦截器：添加 token
myAxios.interceptors.request.use(
  (config) => {
    // 在每次请求时动态获取baseURL
    if (!config.baseURL) {
      const baseURL = getEnvironment.getUrl();
      if (baseURL) {
        config.baseURL = baseURL;
      }
    }

    const authStorage = localStorage.getItem("auth-storage");
    const authData = authStorage ? JSON.parse(authStorage) : null;
    const token = authData?.state?.token;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  function (error) {
    return Promise.reject(error);
  },
);

// 响应拦截器：滑动过期 - 自动更新 token
myAxios.interceptors.response.use(
  (response) => {
    // 检查响应头中是否有新 token（滑动过期机制）
    const newToken = response.headers["x-new-token"];
    if (newToken) {
      // 更新 localStorage 中的 token
      const authStorage = localStorage.getItem("auth-storage");
      if (authStorage) {
        try {
          const authData = JSON.parse(authStorage);
          if (authData?.state) {
            authData.state.token = newToken;
            localStorage.setItem("auth-storage", JSON.stringify(authData));
            void updateActiveServerScopedToken(newToken);
            rendererLogger.infoTrace("Token refreshed by response header");
          }
        } catch (e) {
          rendererLogger.error("更新 token 失败", e);
        }
      }
    }
    return response;
  },
  function (error) {
    rendererLogger.warn("API request failed", {
      method: error?.config?.method,
      url: error?.config?.url,
      baseURL: error?.config?.baseURL,
      status: error?.response?.status,
      statusText: error?.response?.statusText,
    });
    return Promise.reject(error);
  },
);

export { myAxios };

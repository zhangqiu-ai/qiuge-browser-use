import axios from "axios";
import { getEnvironment } from "./getEnvironment";

const API_ACCESS_KEY = "xxx";

const myAxios = axios.create({
  headers: {
    "Access-Key": API_ACCESS_KEY,
  },
});

myAxios.defaults.withCredentials = true;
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

export { myAxios };

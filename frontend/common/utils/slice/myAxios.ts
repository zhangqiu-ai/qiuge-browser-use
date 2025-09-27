import axios from "axios";
import { getEnvironment } from "./getEnvironment";

const API_BASE_URL = getEnvironment.getUrl();
const API_ACCESS_KEY = "xxx";

const myAxios = axios.create({
  baseURL: API_BASE_URL as string,
  headers: {
    "Access-Key": API_ACCESS_KEY,
  },
});

myAxios.defaults.withCredentials = true;
myAxios.interceptors.request.use(
  (config) => {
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

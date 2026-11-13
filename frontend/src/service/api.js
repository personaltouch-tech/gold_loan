import { dataCache } from "./dataCache";
import axios from "axios";

// Local development server URL (FastAPI runs on port 8000 by default)
// For Railway production: "https://gold-loan-risk-management-production.up.railway.app"
const BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";
// const BASE_URL = import.meta.env.VITE_API_BASE_URL || "https://gold-loan-risk-management-production.up.railway.app"
const API = axios.create({
    baseURL: BASE_URL,
    timeout: 15000,
    headers: {
        "Content-Type": "application/json",
    },
});
export const loginApi = async (credentials) => {
    const response = await API.post("/auth/login", credentials);
    return response.data;
};



export const verifyUserPasswordApi = async (username, password) => {
    const response = await API.post("/auth/verify-password", { username, password });
    return response.data;
};

export const updateRatesApi = async (data) => {
    const response = await API.post("/auth/update-rates", data);
    dataCache.invalidate();
    return response.data;
};
//add 
export default API;

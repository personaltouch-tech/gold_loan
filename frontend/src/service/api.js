import axios from "axios";

const API = axios.create({
    baseURL: import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000",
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
    return response.data;
};
//add 
export default API;
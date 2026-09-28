import axios from "axios";

// const API = axios.create({
//     baseURL: import.meta.env.VITE_API_BASE_URL || "https://gold-loan-risk-management-production.up.railway.app",
//     headers: {
//         "Content-Type": "application/json",
//     },
// });
// const API = axios.create({
//     baseURL: "http://localhost:8000",  // local dev
//     headers: { "Content-Type": "application/json" },
// });

const API = axios.create({
    baseURL: "http://localhost:8000",  // local dev
    headers: { "Content-Type": "application/json" },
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
import axios from "axios";

const API = axios.create({
    baseURL: "http://127.0.0.1:8000",
    headers: {
        "Content-Type": "application/json",
    },
});

export const loginApi = async (credentials) => {
    const response = await API.post("/auth/login", credentials);
    return response.data;
};

export default API;
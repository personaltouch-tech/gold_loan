import api from "./api";
import { dataCache } from "./dataCache";


export const getSecuritySettingsApi = async (forceRefresh = false) => {
    return dataCache.getOrFetch("security_settings", async () => {
        const response = await api.get("/security/settings");
        return response.data;
    }, forceRefresh);
};


export const updateSecuritySettingApi = async (
    action,
    data
) => {
    const response = await api.put(
        `/security/settings/${action}`,
        data
    );
    dataCache.invalidate("security_settings");
    return response.data;
};


export const verifySecurityApi = async (
    action,
    password
) => {
    const response = await api.post(
        "/security/verify",
        {
            action,
            password
        }
    );

    return response.data;
};


export const verifySettingsAccessApi = async (goldRate, simulationDate = null) => {
    const payload = {
        gold_rate: goldRate,
    };
    if (simulationDate) {
        payload.simulation_date = simulationDate;
    }
    const response = await api.post(
        "/security/settings-access",
        payload
    );

    return response.data;
};
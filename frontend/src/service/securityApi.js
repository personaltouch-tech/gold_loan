import api from "./api";


export const getSecuritySettingsApi = async () => {
    const response = await api.get("/security/settings");
    return response.data;
};


export const updateSecuritySettingApi = async (
    action,
    data
) => {
    const response = await api.put(
        `/security/settings/${action}`,
        data
    );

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
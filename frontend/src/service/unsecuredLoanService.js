import API from "./api";
import { dataCache, invalidateUnsecuredCache } from "./dataCache";

export const getUnsecuredLoansApi = async (todayDate, forceRefresh = false) => {
    const key = `unsecured_${todayDate || "default"}`;
    return dataCache.getOrFetch(key, async () => {
        const url = todayDate
            ? `/unsecured-loans/get_unsecured_loans/?today_date=${todayDate}`
            : "/unsecured-loans/get_unsecured_loans/";
        const response = await API.get(url);
        return response.data;
    }, forceRefresh);
};

export const createUnsecuredLoanApi = async (loanData) => {
    const response = await API.post("/unsecured-loans/", loanData);
    invalidateUnsecuredCache();
    return response.data;
};

export const addUnsecuredLoanToCustomerApi = async (loanData) => {
    const response = await API.post("/unsecured-loans/add_loan", loanData);
    invalidateUnsecuredCache();
    return response.data;
};

export const updateUnsecuredLoanApi = async (loanData) => {
    const response = await API.put("/unsecured-loans/update_unsecured_loan/", loanData);
    invalidateUnsecuredCache();
    return response.data;
};

export const deleteUnsecuredLoanApi = async (loanId) => {
    const response = await API.delete(`/unsecured-loans/${loanId}`);
    invalidateUnsecuredCache();
    return response.data;
};

export const addKishtApi = async (loanId, payload) => {
    const response = await API.post(`/unsecured-loans/add_kishat/${loanId}`, payload);
    invalidateUnsecuredCache();
    return response.data;
};

export const deleteUnsecuredCustomerApi = async (customerId) => {
    const response = await API.delete(`/unsecured-loans/delete_customer/${customerId}`);
    invalidateUnsecuredCache();
    return response.data;
};



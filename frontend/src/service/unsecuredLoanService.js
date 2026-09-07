import API from "./api";

export const getUnsecuredLoansApi = async (todayDate) => {
    const url = todayDate
        ? `/unsecured-loans/get_unsecured_loans/?today_date=${todayDate}`
        : "/unsecured-loans/get_unsecured_loans/";
    const response = await API.get(url);
    return response.data;
};

export const createUnsecuredLoanApi = async (loanData) => {
    const response = await API.post("/unsecured-loans/", loanData);
    return response.data;
};

export const addUnsecuredLoanToCustomerApi = async (loanData) => {
    const response = await API.post("/unsecured-loans/add_loan", loanData);
    return response.data;
};

export const updateUnsecuredLoanApi = async (loanData) => {
    const response = await API.put("/unsecured-loans/update_unsecured_loan/", loanData);
    return response.data;
};

export const deleteUnsecuredLoanApi = async (loanId) => {
    const response = await API.delete(`/unsecured-loans/${loanId}`);
    return response.data;
};

export const addKishtApi = async (loanId, payload) => {
    const response = await API.post(`/unsecured-loans/add_kishat/${loanId}`, payload);
    return response.data;
};

// export const deleteUnsecuredCustomerApi = async (customerId) => {
//     const response = await API.delete(`/unsecured-loans/delete_customer/${customerId}`);
//     return response.data;
// };



import API from "../service/api";

export const getDashboardDataApi = async (todayDate) => {
    const url = todayDate ? `/customers/?today_date=${todayDate}` : "/customers/";
    const response = await API.get(url);
    return response.data;
};

export const getAnalyticsHistoryApi = async (todayDate, year) => {
    const params = new URLSearchParams();
    if (todayDate) params.append("today_date", todayDate);
    if (year && year !== "all" && year !== 0) params.append("year", year);
    const queryString = params.toString();
    const url = queryString ? `/customers/analytics-history?${queryString}` : "/customers/analytics-history";
    const response = await API.get(url);
    return response.data;
};


export const createCustomerApi = async (data) => {
    const response = await API.post("/customers/", data);
    return response.data;
};

export const addItemToCustomerApi = async (customerId, itemData) => {
    const response = await API.post(`/customers/${customerId}/items`, itemData);
    return response.data;
};

export const updateGoldItemApi = async (itemId, data) => {
    const response = await API.put(`/customers/items/${itemId}`, data);
    return response.data;
};

export const deleteGoldItemApi = async (itemId, itemType = "gold") => {
    const url = itemType ? `/customers/items/${itemId}?item_type=${itemType}` : `/customers/items/${itemId}`;
    const response = await API.delete(url);
    return response.data;
};

// export const deleteCustomerApi = async (customerId) => {
//     const response = await API.delete(`/customers/${customerId}`);
//     return response.data;
// };

export const getLockersApi = async () => {
    const response = await API.get("/customers/get_locker");
    return response.data;
};

export const createLockerApi = async (lockerData) => {
    const response = await API.post("/customers/create_locker", lockerData);
    return response.data;
};

export const getPrivetDashboardDataApi = async (todayDate) => {
    const url = todayDate ? `/customers/privet_customers?today_date=${todayDate}` : "/customers/privet_customers";
    const response = await API.get(url);
    return response.data;
};

export const getAllRecordsApi = async (todayDate) => {
    const url = todayDate ? `/customers/all_record?today_date=${todayDate}` : "/customers/all_record";
    const response = await API.get(url);
    return response.data;
};

export const verifySilverPriceApi = async (silverPrice) => {
    const response = await API.post("/customers/verify_silver_price", { silver_price: parseFloat(silverPrice) });
    return response.data;
};

export const getLoanStackApi = async (itemType, itemId, todayDate) => {
    const url = todayDate ? `/customers/loan-stack/${itemType}/${itemId}?today_date=${todayDate}` : `/customers/loan-stack/${itemType}/${itemId}`;
    const response = await API.get(url);
    return response.data;
};

export const addChildLoanApi = async (data) => {
    const response = await API.post("/customers/child-loan", data);
    return response.data;
};

export const makeLoanPaymentApi = async (data) => {
    const response = await API.post("/customers/loan-payment", data);
    return response.data;
};

export const updateLoanApi = async (loanId, data) => {
    const response = await API.put(`/customers/loans/${loanId}`, data);
    return response.data;
};

export const getDailySnapshotApi = async (todayDate) => {
    const url = todayDate ? `/customers/daily-snapshot?today_date=${todayDate}` : "/customers/daily-snapshot";
    const response = await API.post(url);
    return response.data;
};

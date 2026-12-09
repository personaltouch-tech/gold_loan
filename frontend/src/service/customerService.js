import API from "../service/api";
import { dataCache, invalidateCustomerCache, invalidateLockerCache } from "./dataCache";

export const getDashboardDataApi = async (todayDate, forceRefresh = false) => {
    const key = `dashboard_${todayDate || "default"}`;
    return dataCache.getOrFetch(key, async () => {
        const url = todayDate ? `/customers/?today_date=${todayDate}` : "/customers/";
        const response = await API.get(url);
        return response.data;
    }, forceRefresh);
};

export const getAnalyticsHistoryApi = async (todayDate, year, forceRefresh = false) => {
    const key = `analytics_${todayDate || "all"}_${year || "all"}`;
    return dataCache.getOrFetch(key, async () => {
        const params = new URLSearchParams();
        if (todayDate) params.append("today_date", todayDate);
        if (year && year !== "all" && year !== 0) params.append("year", year);
        const queryString = params.toString();
        const url = queryString ? `/customers/analytics-history?${queryString}` : "/customers/analytics-history";
        const response = await API.get(url);
        return response.data;
    }, forceRefresh);
};

export const createCustomerApi = async (data) => {
    const response = await API.post("/customers/", data);
    invalidateCustomerCache();
    return response.data;
};

export const addItemToCustomerApi = async (customerId, itemData) => {
    const response = await API.post(`/customers/${customerId}/items`, itemData);
    invalidateCustomerCache();
    return response.data;
};

export const updateGoldItemApi = async (itemId, data) => {
    const response = await API.put(`/customers/items/${itemId}`, data);
    invalidateCustomerCache();
    return response.data;
};

export const deleteGoldItemApi = async (itemId, itemType = "gold") => {
    const url = itemType ? `/customers/items/${itemId}?item_type=${itemType}` : `/customers/items/${itemId}`;
    const response = await API.delete(url);
    invalidateCustomerCache();
    return response.data;
};

export const recoverGoldItemApi = async (itemId, itemType = "gold") => {
    const url = itemType ? `/customers/items/${itemId}/recover?item_type=${itemType}` : `/customers/items/${itemId}/recover`;
    const response = await API.post(url);
    invalidateCustomerCache();
    return response.data;
};

export const deleteChildLoanApi = async (loanId) => {
    const response = await API.delete(`/customers/loans/${loanId}`);
    invalidateCustomerCache();
    return response.data;
};

export const recoverChildLoanApi = async (loanId) => {
    const response = await API.post(`/customers/loans/${loanId}/recover`);
    invalidateCustomerCache();
    return response.data;
};

export const getLockersApi = async (forceRefresh = false) => {
    return dataCache.getOrFetch("lockers", async () => {
        const response = await API.get("/customers/get_locker");
        return response.data;
    }, forceRefresh);
};

export const createLockerApi = async (lockerData) => {
    const response = await API.post("/customers/create_locker", lockerData);
    invalidateLockerCache();
    return response.data;
};

export const updateLockerApi = async (lockerId, lockerData) => {
    const response = await API.put(`/customers/update_locker/${lockerId}`, lockerData);
    invalidateLockerCache();
    return response.data;
};

export const deleteLockerApi = async (lockerId) => {
    const response = await API.delete(`/customers/delete_locker/${lockerId}`);
    invalidateLockerCache();
    return response.data;
};

export const getLockerInventoryApi = async (todayDate, forceRefresh = false, includePrivate = false) => {
    const key = `lockers_inventory_${todayDate || "default"}_${includePrivate ? "priv" : "pub"}`;
    return dataCache.getOrFetch(key, async () => {
        const params = new URLSearchParams();
        if (todayDate) params.append("today_date", todayDate);
        if (includePrivate) params.append("include_private", "true");
        const qs = params.toString();
        const url = qs ? `/customers/lockers/inventory?${qs}` : "/customers/lockers/inventory";
        const response = await API.get(url);
        return response.data;
    }, forceRefresh);
};

export const getPrivetDashboardDataApi = async (todayDate, forceRefresh = false) => {
    const key = `privet_${todayDate || "default"}`;
    return dataCache.getOrFetch(key, async () => {
        const url = todayDate ? `/customers/privet_customers?today_date=${todayDate}` : "/customers/privet_customers";
        const response = await API.get(url);
        return response.data;
    }, forceRefresh);
};

export const getAllRecordsApi = async (todayDate, forceRefresh = false) => {
    const key = `all_records_${todayDate || "default"}`;
    return dataCache.getOrFetch(key, async () => {
        const url = todayDate ? `/customers/all_record?today_date=${todayDate}` : "/customers/all_record";
        const response = await API.get(url);
        return response.data;
    }, forceRefresh);
};

export const getAllRecordsPaginatedApi = async ({
    todayDate,
    page = 1,
    pageSize = 25,
    search = "",
    metal = "all",
    category = "all",
    loanStatus = "all",
    forceRefresh = false,
    signal
} = {}) => {
    const key = `all_records_page_${todayDate || "default"}_${page}_${pageSize}_${search}_${metal}_${category}_${loanStatus}`;
    return dataCache.getOrFetch(key, async () => {
        const params = new URLSearchParams();
        if (todayDate) params.append("today_date", todayDate);
        params.append("page", String(page));
        params.append("page_size", String(pageSize));
        if (search) params.append("search", search);
        if (metal && metal !== "all") params.append("metal", metal);
        if (category && category !== "all") params.append("category", category);
        if (loanStatus && loanStatus !== "all") params.append("loan_status", loanStatus);
        const response = await API.get(`/customers/all_record/paginated?${params.toString()}`, { signal });
        return response.data;
    }, forceRefresh);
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
    invalidateCustomerCache();
    return response.data;
};

export const makeLoanPaymentApi = async (data) => {
    const response = await API.post("/customers/loan-payment", data);
    invalidateCustomerCache();
    return response.data;
};

export const updateLoanApi = async (loanId, data) => {
    const response = await API.put(`/customers/loans/${loanId}`, data);
    invalidateCustomerCache();
    return response.data;
};

export const getDailySnapshotApi = async (todayDate, forceRefresh = false) => {
    const key = `daily_snapshot_${todayDate || "default"}`;
    return dataCache.getOrFetch(key, async () => {
        const url = todayDate ? `/customers/daily-snapshot?today_date=${todayDate}` : "/customers/daily-snapshot";
        const response = await API.post(url);
        return response.data;
    }, forceRefresh);
};

export const hardDeleteCustomerApi = async (customerId) => {
    const response = await API.delete(`/customers/hard/${customerId}`);
    invalidateCustomerCache();
    return response.data;
};

export const getAllCustomersForDangerZoneApi = async () => {
    const response = await API.get("/customers/all_record");
    return response.data;
};

export const getCustomerHistoryApi = async (customerId) => {
    const response = await API.get(`/customers/history/${customerId}`);
    return response.data;
};

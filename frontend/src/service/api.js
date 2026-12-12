import axios from "axios";

// Local development server URL (FastAPI runs on port 8000 by default)
// For Railway production: "https://gold-loan-risk-management-production.up.railway.app"
const BASE_URL = import.meta.env.VITE_API_BASE_URL || "https://goldloan-production-84aaf09f.up.railway.app";
//const BASE_URL = import.meta.env.VITE_API_BAL || "http://127.0.0.1:8000";
const API = axios.create({
    baseURL: BASE_URL,
    headers: {
        "Content-Type": "application/json",
    },
});

// Single-flight & short-window deduplication for mutating requests (POST/PUT/PATCH/DELETE).
// Prevents duplicate database writes if a button click, Enter key, or handler fires more than once.
const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const MUTATION_COOLDOWN_MS = 2500;
const inFlightMutations = new Map();
const recentMutations = new Map();

const generateIdempotencyKey = () => {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
        return crypto.randomUUID();
    }
    return `idemp-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
};

const stableSerialize = (value) => {
    if (value === null || value === undefined) return "";
    if (typeof value === "string") {
        const trimmed = value.trim();
        if ((trimmed.startsWith("{") && trimmed.endsWith("}")) || (trimmed.startsWith("[") && trimmed.endsWith("]"))) {
            try {
                return stableSerialize(JSON.parse(trimmed));
            } catch {
                return value;
            }
        }
        return value;
    }
    if (typeof value !== "object") return JSON.stringify(value);
    if (value instanceof Date) return value.toISOString();
    if (typeof URLSearchParams !== "undefined" && value instanceof URLSearchParams) {
        return value.toString();
    }
    if (Array.isArray(value)) {
        return `[${value.map((item) => stableSerialize(item)).join(",")}]`;
    }
    const keys = Object.keys(value).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${stableSerialize(value[k])}`).join(",")}}`;
};

const normalizeUrl = (url = "") => {
    const str = String(url || "");
    const withoutBase = str.startsWith(BASE_URL) ? str.slice(BASE_URL.length) : str;
    return withoutBase.startsWith("/") ? withoutBase : `/${withoutBase}`;
};

const buildMutationKey = (method, url, data, params) => {
    return `${method}:${normalizeUrl(url)}?p=${stableSerialize(params)}|d=${stableSerialize(data)}`;
};

const pruneExpiredRecentMutations = (now) => {
    for (const [k, entry] of recentMutations.entries()) {
        if (now >= entry.expiresAt) {
            recentMutations.delete(k);
        }
    }
};

const dedupeMutation = (method, url, data, config, dispatchFn) => {
    const upperMethod = String(method || "GET").toUpperCase();
    const isFormData = typeof FormData !== "undefined" && data instanceof FormData;
    if (!MUTATING_METHODS.has(upperMethod) || config?.allowDuplicate === true || isFormData) {
        return dispatchFn(config);
    }

    const key = buildMutationKey(upperMethod, url, data, config?.params);
    const now = Date.now();
    pruneExpiredRecentMutations(now);

    if (inFlightMutations.has(key)) {
        return inFlightMutations.get(key);
    }

    const recent = recentMutations.get(key);
    if (recent && now < recent.expiresAt) {
        return Promise.resolve(recent.response);
    }

    const headers = { ...(config?.headers || {}) };
    if (!headers["X-Idempotency-Key"] && !headers["x-idempotency-key"]) {
        headers["X-Idempotency-Key"] = generateIdempotencyKey();
    }
    const nextConfig = { ...(config || {}), headers };

    const promise = Promise.resolve(dispatchFn(nextConfig))
        .then((response) => {
            recentMutations.set(key, {
                response,
                expiresAt: Date.now() + MUTATION_COOLDOWN_MS,
            });
            return response;
        })
        .finally(() => {
            inFlightMutations.delete(key);
        });

    inFlightMutations.set(key, promise);
    return promise;
};

const rawPost = API.post.bind(API);
const rawPut = API.put.bind(API);
const rawPatch = API.patch.bind(API);
const rawDelete = API.delete.bind(API);
const rawPostForm = API.postForm?.bind(API);
const rawPutForm = API.putForm?.bind(API);
const rawPatchForm = API.patchForm?.bind(API);
const rawRequest = API.request.bind(API);

API.post = (url, data, config = {}) =>
    dedupeMutation("POST", url, data, config, (cfg) => rawPost(url, data, cfg));

API.put = (url, data, config = {}) =>
    dedupeMutation("PUT", url, data, config, (cfg) => rawPut(url, data, cfg));

API.patch = (url, data, config = {}) =>
    dedupeMutation("PATCH", url, data, config, (cfg) => rawPatch(url, data, cfg));

API.delete = (url, config = {}) =>
    dedupeMutation("DELETE", url, config?.data, config, (cfg) => rawDelete(url, cfg));

if (rawPostForm) {
    API.postForm = (url, data, config = {}) =>
        dedupeMutation("POST", url, data, config, (cfg) => rawPostForm(url, data, cfg));
}
if (rawPutForm) {
    API.putForm = (url, data, config = {}) =>
        dedupeMutation("PUT", url, data, config, (cfg) => rawPutForm(url, data, cfg));
}
if (rawPatchForm) {
    API.patchForm = (url, data, config = {}) =>
        dedupeMutation("PATCH", url, data, config, (cfg) => rawPatchForm(url, data, cfg));
}

API.request = (configOrUrl, maybeConfig) => {
    const config =
        typeof configOrUrl === "string"
            ? { ...(maybeConfig || {}), url: configOrUrl }
            : { ...(configOrUrl || {}) };
    const method = String(config.method || "GET").toUpperCase();
    if (!MUTATING_METHODS.has(method)) {
        return rawRequest(config);
    }
    return dedupeMutation(method, config.url, config.data, config, (cfg) =>
        rawRequest({ ...config, ...cfg })
    );
};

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

export default API;
import { dataCache } from "../service/dataCache";
import { getSecuritySettingsApi } from "../service/securityApi";
import {
  getDashboardDataApi,
  getLockersApi,
  getAnalyticsHistoryApi,
  getDailySnapshotApi,
  getLockerInventoryApi,
  getAllRecordsPaginatedApi,
} from "../service/customerService";
import { getUnsecuredLoansApi } from "../service/unsecuredLoanService";

export const routeLoaders = {
  "/dashboard": () => import("../pages/Dashboard/Dashboard.jsx"),
  "/settings": () => import("../pages/Settings/Settings.jsx"),
  "/secure-folder": () => import("../pages/SecureFolder/SecureFolder.jsx"),
  "/all-records": () => import("../pages/AllRecords/AllRecords.jsx"),
  "/calculator": () => import("../pages/GoldCalculator/GoldCalculator.jsx"),
  "/unsecured-loan": () => import("../pages/UnsecuredLoan/UnsecuredLoan.jsx"),
  "/lockers": () => import("../pages/Lockers/Lockers.jsx"),
  "/risk-assessment": () => import("../pages/RiskAssessment/RiskAssessment.jsx"),
  "/analytics": () => import("../pages/Analytics/Analytics.jsx"),
};

const prefetchedChunks = new Set();
let idleScheduled = false;

const isViewUnlockedByDefault = (action) => {
  const settings = dataCache.get("security_settings");
  if (!Array.isArray(settings)) return false;
  const match = settings.find((s) => s.action === action);
  return !match || !match.is_enabled;
};

export const prefetchChunk = (path) => {
  const loader = routeLoaders[path];
  if (!loader || prefetchedChunks.has(path)) return;
  prefetchedChunks.add(path);
  loader().catch(() => {
    prefetchedChunks.delete(path);
  });
};

export const prefetchRoute = (path, simulationDate) => {
  prefetchChunk(path);

  // Warm security settings once so SecurityPopup never blocks on mount
  if (!dataCache.get("security_settings")) {
    getSecuritySettingsApi().catch(() => {});
  }

  // Warm route data quietly if not already cached (respecting view locks)
  if (path === "/dashboard") {
    getDashboardDataApi(simulationDate).catch(() => {});
    getLockersApi().catch(() => {});
  } else if (path === "/lockers") {
    getLockerInventoryApi(simulationDate).catch(() => {});
  } else if (path === "/all-records") {
    getAllRecordsPaginatedApi({ todayDate: simulationDate, page: 1, pageSize: 25 }).catch(() => {});
  } else if (path === "/analytics" && isViewUnlockedByDefault("ANALYTICS_VIEW")) {
    getAnalyticsHistoryApi(simulationDate, 0).catch(() => {});
  } else if (path === "/risk-assessment" && isViewUnlockedByDefault("RISK_ASSESSMENT_VIEW")) {
    getDailySnapshotApi(simulationDate).catch(() => {});
  } else if (path === "/unsecured-loan" && isViewUnlockedByDefault("UNSECURED_LOAN_VIEW")) {
    getUnsecuredLoansApi(simulationDate).catch(() => {});
  }
};

export const scheduleIdlePrefetch = () => {
  if (idleScheduled || typeof window === "undefined") return;
  idleScheduled = true;

  const run = () => {
    getSecuritySettingsApi().catch(() => {});
    [
      "/dashboard",
      "/analytics",
      "/risk-assessment",
      "/unsecured-loan",
      "/lockers",
      "/all-records",
      "/settings",
    ].forEach((p) => prefetchChunk(p));
  };

  if (typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(run, { timeout: 2000 });
  } else {
    setTimeout(run, 1000);
  }
};

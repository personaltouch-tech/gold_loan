import React, { useState, useEffect, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../context/AuthContext";
import Navbar from "../../components/Navbar/Navbar";
import Footer from "../../components/Footer/Footer";
import { getAnalyticsHistoryApi } from "../../service/customerService";
import { dataCache } from "../../service/dataCache";
import InvestmentAnalyticsGraph from "../../components/InvestmentAnalytics/InvestmentAnalyticsGraph";
import "./Analytics.css";
import SecurityPopup from "../../components/SecurityPopup/SecurityPopup";

export default function Analytics() {
  const { todayGoldRate, simulationDate } = useAuth();
  const { t } = useTranslation();
  const [isUnlocked, setIsUnlocked] = useState(() => {
    const cachedSettings = dataCache.get("security_settings");
    if (!Array.isArray(cachedSettings)) return false;
    const match = cachedSettings.find((s) => s.action === "ANALYTICS_VIEW");
    return !match || !match.is_enabled;
  });

  const [selectedYear, setSelectedYear] = useState(0); // 0 = all years
  const [data, setData] = useState(() => {
    try {
      return dataCache.get(`analytics_${simulationDate || "all"}_all`) || null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(() => {
    try {
      return !dataCache.get(`analytics_${simulationDate || "all"}_all`);
    } catch {
      return true;
    }
  });

  const fetchData = useCallback(async (yearVal = selectedYear) => {
    const key = `analytics_${simulationDate || "all"}_${yearVal || "all"}`;
    const cached = dataCache.get(key);
    if (cached) {
      setData(cached);
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const res = await getAnalyticsHistoryApi(simulationDate, yearVal);
      setData(res || null);
    } catch (err) {
      console.error("Failed to fetch analytics history:", err);
    } finally {
      setLoading(false);
    }
  }, [simulationDate, selectedYear]);

  useEffect(() => {
    if (isUnlocked) {
      fetchData(selectedYear);
    }
  }, [isUnlocked, fetchData, selectedYear]);

  const handleYearChange = (year) => {
    setSelectedYear(year);
  };

  if (!isUnlocked) {
    return (
      <SecurityPopup
        isOpen={true}
        action="ANALYTICS_VIEW"
        title={t("analyticsPage.securityTitle", "Analytics Security")}
        message={t("analyticsPage.securityMessage", "Enter security password to view Analytics.")}
        onSuccess={() => setIsUnlocked(true)}
        onCancel={() => window.history.back()}
      />
    );
  }

  return (
    <div className="analytics-page-root">
      <Navbar />

      <main className="analytics-main-container">
        {loading && !data ? (
          <div className="analytics-loading-card">
            <div className="spinner"></div>
            <p>{t("analyticsPage.loading", "Loading portfolio & historical loan analytics...")}</p>
          </div>
        ) : (
          <div className="analytics-content-wrapper">
            {/* Core Investment Graph & Master 4-Metric Sketch Box */}
            <InvestmentAnalyticsGraph
              data={data}
              todayGoldRate={todayGoldRate}
              selectedYear={selectedYear}
              onYearChange={handleYearChange}
            />
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
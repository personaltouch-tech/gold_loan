import React, { useState, useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import { useTranslation } from "react-i18next";
import Navbar from "../../components/Navbar/Navbar";
import Footer from "../../components/Footer/Footer";
import { getAnalyticsHistoryApi } from "../../service/customerService";
import InvestmentAnalyticsGraph from "../../components/InvestmentAnalytics/InvestmentAnalyticsGraph";
import "./Analytics.css";
import SecurityPopup from "../../components/SecurityPopup/SecurityPopup";





export default function Analytics() {
    const { todayGoldRate, simulationDate } = useAuth();
    const [isUnlocked, setIsUnlocked] = useState(false);

    const { t } = useTranslation();

    const [data, setData] = useState(null);
    const [selectedYear, setSelectedYear] = useState(0); // 0 = all years
    const [loading, setLoading] = useState(true);

    const fetchData = async (yearVal = selectedYear) => {
        try {
            setLoading(true);
            const res = await getAnalyticsHistoryApi(simulationDate, yearVal);
            setData(res || null);
        } catch (err) {
            console.error("Failed to fetch analytics history:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (isUnlocked) {
            fetchData(selectedYear);
        }
    }, [simulationDate, selectedYear, isUnlocked]);

    const handleYearChange = (year) => {
        setSelectedYear(year);
    };

    if (!isUnlocked) {
        return (
            <SecurityPopup
                isOpen={true}
                action="ANALYTICS_VIEW"
                title="Analytics Security"
                message="Enter security password to view Analytics."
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
                        <p>Loading portfolio & historical loan analytics...</p>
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


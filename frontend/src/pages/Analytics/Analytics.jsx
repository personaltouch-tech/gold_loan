import React, { useState, useEffect, useMemo } from "react";
import { useAuth } from "../../context/AuthContext";
import { useTranslation } from "react-i18next";
import Navbar from "../../components/Navbar/Navbar";
import Footer from "../../components/Footer/Footer";
import { getDashboardDataApi } from "../../service/customerService";
import InvestmentAnalyticsGraph from "../../components/InvestmentAnalytics/InvestmentAnalyticsGraph";
import "./Analytics.css";

export default function Analytics() {
    const { todayGoldRate, simulationDate } = useAuth();
    const { t } = useTranslation();

    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);

    const fetchData = async () => {
        try {
            const res = await getDashboardDataApi(simulationDate);
            setData(res || { summary: {}, customers: [] });
        } catch (err) {
            console.error("Failed to fetch analytics:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, [simulationDate]);

    return (
        <div className="analytics-page-root">
            <Navbar />

            <main className="analytics-main-container">
                {loading ? (
                    <div className="analytics-loading-card">
                        <div className="spinner"></div>
                        <p>Loading investment & interest analytics...</p>
                    </div>
                ) : (
                    <div className="analytics-content-wrapper">
                        {/* Core Investment Graph & Master 4-Metric Sketch Box */}
                        <InvestmentAnalyticsGraph
                            data={data}
                            todayGoldRate={todayGoldRate}
                        />
                    </div>
                )}
            </main>

            <Footer />
        </div>
    );
}

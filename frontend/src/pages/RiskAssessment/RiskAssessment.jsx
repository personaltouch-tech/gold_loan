import React, { useState, useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import { useTranslation } from "react-i18next";
import Navbar from "../../components/Navbar/Navbar";
import Footer from "../../components/Footer/Footer";
import { getDailySnapshotApi } from "../../service/customerService";
import "./RiskAssessment.css";
import SecurityPopup from "../../components/SecurityPopup/SecurityPopup";
export default function RiskAssessment() {
    const { simulationDate } = useAuth();
    const { t } = useTranslation();
    const [isUnlocked, setIsUnlocked] = useState(false);

    const [snapshotData, setSnapshotData] = useState({
        original_risky_gold_item: [],
        original_risky_silver_item: []
    });
    const [activeAssetFilter, setActiveAssetFilter] = useState("ALL"); // "ALL" | "GOLD" | "SILVER"
    const [searchQuery, setSearchQuery] = useState("");
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(null);

    const fetchSnapshotData = async (isManualRefresh = false) => {
        try {
            if (isManualRefresh) setRefreshing(true);
            else setLoading(true);
            setError(null);

            const data = await getDailySnapshotApi(simulationDate);
            setSnapshotData({
                original_risky_gold_item: data?.original_risky_gold_item || [],
                original_risky_silver_item: data?.original_risky_silver_item || []
            });
        } catch (err) {
            console.error("Failed to fetch daily snapshot data:", err);
            setError(err.response?.data?.detail || "Failed to load risk snapshot.");
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        if (isUnlocked) {
            fetchSnapshotData();
        }
    }, [simulationDate, isUnlocked]);

    if (!isUnlocked) {
        return (
            <SecurityPopup
                isOpen={true}
                action="RISK_ASSESSMENT_VIEW"
                title="Risk Assessment Security"
                message="Enter security password to view Risk Assessment."
                onSuccess={() => setIsUnlocked(true)}
                onCancel={() => window.history.back()}
            />
        );
    }

    // Filter items by customer name or mobile number or item name
    const filterItems = (items) => {
        if (!searchQuery.trim()) return items;
        const q = searchQuery.toLowerCase();
        return items.filter(item => {
            const matchesName = item.customer_name?.toLowerCase().includes(q);
            const matchesMobile = item.customer_mobile?.includes(q);
            const matchesItem = item.item_name?.toLowerCase().includes(q);
            return matchesName || matchesMobile || matchesItem;
        });
    };

    const riskyGoldItems = filterItems(snapshotData.original_risky_gold_item);
    const riskySilverItems = filterItems(snapshotData.original_risky_silver_item);

    // Summary calculations
    const totalGoldRisky = snapshotData.original_risky_gold_item.length;
    const totalSilverRisky = snapshotData.original_risky_silver_item.length;

    const totalGoldLoanAtRisk = snapshotData.original_risky_gold_item.reduce(
        (sum, item) => sum + (item.actual_loan_amount || 0), 0
    );
    const totalSilverLoanAtRisk = snapshotData.original_risky_silver_item.reduce(
        (sum, item) => sum + (item.actual_loan_amount || 0), 0
    );

    const totalLoanAtRisk = totalGoldLoanAtRisk + totalSilverLoanAtRisk;

    const showGoldSection = activeAssetFilter === "ALL" || activeAssetFilter === "GOLD";
    const showSilverSection = activeAssetFilter === "ALL" || activeAssetFilter === "SILVER";

    return (
        <div className="risk-assessment-container">
            <Navbar />

            {/* Header with Title & Refresh Button */}
            <div className="risk-header-bar">
                <div className="risk-header-title-group">
                    <h1>
                        <span>🛡️</span> {t("riskAssessment.title", "Daily Risk Assessment Portfolio")}
                    </h1>
                    <p>
                        {t("riskAssessment.subtitle", "Live risk exposure analysis based on daily snapshot valuations")}
                    </p>
                </div>
                <button
                    onClick={() => fetchSnapshotData(true)}
                    disabled={refreshing || loading}
                    className="risk-refresh-btn"
                    title="Refresh Daily Snapshot"
                >
                    <span className={`risk-refresh-icon ${refreshing ? "spinning" : ""}`}>🔄</span>
                    <span>{refreshing ? t("riskAssessment.refreshing", "Refreshing...") : t("riskAssessment.refresh", "Refresh Snapshot")}</span>
                </button>
            </div>

            {/* Metric Summary Cards */}
            <div className="risk-metrics-grid">
                <div
                    className={`risk-metric-card gold-accent ${activeAssetFilter === "GOLD" ? "active-card" : ""}`}
                    onClick={() => setActiveAssetFilter("GOLD")}
                    style={{ cursor: "pointer" }}
                >
                    <p className="risk-metric-label">{t("riskAssessment.goldRiskyItems", "Risky Gold Loans")}</p>
                    <p className="risk-metric-value" style={{ color: "var(--gold-light)" }}>{totalGoldRisky}</p>
                    <p className="risk-metric-subtext">Loan Vol: ₹{Math.round(totalGoldLoanAtRisk).toLocaleString("en-IN")}</p>
                </div>
                <div
                    className={`risk-metric-card silver-accent ${activeAssetFilter === "SILVER" ? "active-card" : ""}`}
                    onClick={() => setActiveAssetFilter("SILVER")}
                    style={{ cursor: "pointer" }}
                >
                    <p className="risk-metric-label">{t("riskAssessment.silverRiskyItems", "Risky Silver Loans")}</p>
                    <p className="risk-metric-value" style={{ color: "#cbd5e1" }}>{totalSilverRisky}</p>
                    <p className="risk-metric-subtext">Loan Vol: ₹{Math.round(totalSilverLoanAtRisk).toLocaleString("en-IN")}</p>
                </div>
                <div
                    className={`risk-metric-card danger-accent ${activeAssetFilter === "ALL" ? "active-card" : ""}`}
                    onClick={() => setActiveAssetFilter("ALL")}
                    style={{ cursor: "pointer" }}
                >
                    <p className="risk-metric-label">{t("riskAssessment.totalValueAtRisk", "Total Capital at Risk")}</p>
                    <p className="risk-metric-value" style={{ color: "var(--risk)" }}>
                        ₹{Math.round(totalLoanAtRisk).toLocaleString("en-IN")}
                    </p>
                    <p className="risk-metric-subtext">Recoverable exceeds asset market value</p>
                </div>
            </div>

            {/* Filter Bar: Clickable Section Tabs & Search Filter */}
            <div className="risk-filter-bar">
                {/* Clickable Asset Filter Tabs */}
                <div className="risk-asset-toggle-group">
                    <button
                        className={`risk-toggle-btn ${activeAssetFilter === "ALL" ? "active" : ""}`}
                        onClick={() => setActiveAssetFilter("ALL")}
                    >
                        <span>🌐</span> All Assets ({totalGoldRisky + totalSilverRisky})
                    </button>
                    <button
                        className={`risk-toggle-btn gold-btn ${activeAssetFilter === "GOLD" ? "active" : ""}`}
                        onClick={() => setActiveAssetFilter("GOLD")}
                    >
                        <span>🥇</span> Gold Section ({totalGoldRisky})
                    </button>
                    <button
                        className={`risk-toggle-btn silver-btn ${activeAssetFilter === "SILVER" ? "active" : ""}`}
                        onClick={() => setActiveAssetFilter("SILVER")}
                    >
                        <span>🥈</span> Silver Section ({totalSilverRisky})
                    </button>
                </div>

                {/* Search Filter input for Customer Name & Mobile */}
                <input
                    type="text"
                    className="risk-search-input"
                    placeholder={t("riskAssessment.searchPlaceholder", "Search by Customer Name or Mobile Number...")}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                />
            </div>

            {error && (
                <div style={{ padding: "1rem", backgroundColor: "var(--risk-bg)", color: "var(--risk)", borderRadius: "8px", marginBottom: "1.5rem" }}>
                    {error}
                </div>
            )}

            {loading ? (
                <div style={{ textAlign: "center", padding: "3rem", color: "var(--text-muted)" }}>
                    Loading Daily Risk Assessment Snapshot...
                </div>
            ) : (
                <>
                    {/* SECTION 1: GOLD RISK ASSESSMENT SECTION */}
                    {showGoldSection && (
                        <section className="risk-section">
                            <div className="risk-section-header">
                                <div className="risk-section-badge badge-gold">
                                    <span>{t("riskAssessment.goldSectionTitle", "Gold Asset Risk Assessment")}</span>
                                </div>
                                <span className="risk-section-count">
                                    {riskyGoldItems.length} {t("riskAssessment.itemsAtRisk", "Items at Risk")}
                                </span>
                            </div>

                            <div className="risk-table-container">
                                {riskyGoldItems.length === 0 ? (
                                    <div className="no-risk-alert">
                                        {searchQuery ? "No risky gold items match your search filter." : "✅ No Gold items currently flagged at risk."}
                                    </div>
                                ) : (
                                    <table className="risk-table">
                                        <thead>
                                            <tr>
                                                <th>Item ID</th>
                                                <th>Customer Name</th>
                                                <th>Mobile Number</th>
                                                <th>Item Name</th>
                                                <th>Weight & Purity</th>
                                                <th>Buy Rate</th>
                                                <th>Today Rate</th>
                                                <th>Actual Loan</th>
                                                <th>Recoverable Dues</th>
                                                <th>Current Value</th>
                                                <th>Risk Delta</th>
                                                <th>Pledge Date</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {riskyGoldItems.map((item) => (
                                                <tr key={`gold-${item.id}`}>
                                                    <td>#{item.id}</td>
                                                    <td className="cust-name-cell">{item.customer_name}</td>
                                                    <td className="cust-mobile-cell">📞 {item.customer_mobile}</td>
                                                    <td><strong>{item.item_name}</strong></td>
                                                    <td>{item.gross_weight}g / {item.purity_percentage}%</td>
                                                    <td>₹{Math.round(item.buy_gold_rate || 0).toLocaleString("en-IN")}</td>
                                                    <td>₹{Math.round(item.today_gold_rate || 0).toLocaleString("en-IN")}</td>
                                                    <td style={{ fontWeight: "700" }}>₹{Math.round(item.actual_loan_amount).toLocaleString("en-IN")}</td>
                                                    <td style={{ color: "#eab308", fontWeight: "700" }}>
                                                        ₹{Math.round(item.recoverable_amount).toLocaleString("en-IN")}
                                                    </td>
                                                    <td style={{ color: "#3a86c8" }}>
                                                        ₹{Math.round(item.current_value).toLocaleString("en-IN")}
                                                    </td>
                                                    <td>
                                                        <span className={`risk-delta-badge ${item.risk_delta < 0 ? "risk-delta-negative" : "risk-delta-positive"}`}>
                                                            <span className="risk-icon">{item.risk_delta < 0 ? "⚡" : "⚠️"}</span>
                                                            {item.risk_delta < 0
                                                                ? `-₹${Math.abs(Math.round(item.risk_delta)).toLocaleString("en-IN")}`
                                                                : `+₹${Math.round(item.risk_delta).toLocaleString("en-IN")}`
                                                            }
                                                        </span>
                                                    </td>
                                                    <td>{item.pledge_date || "N/A"}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                )}
                            </div>
                        </section>
                    )}

                    {/* SECTION 2: SILVER RISK ASSESSMENT SECTION */}
                    {showSilverSection && (
                        <section className="risk-section">
                            <div className="risk-section-header">
                                <div className="risk-section-badge badge-silver">
                                    <span>{t("riskAssessment.silverSectionTitle", "Silver Asset Risk Assessment")}</span>
                                </div>
                                <span className="risk-section-count">
                                    {riskySilverItems.length} {t("riskAssessment.itemsAtRisk", "Items at Risk")}
                                </span>
                            </div>

                            <div className="risk-table-container">
                                {riskySilverItems.length === 0 ? (
                                    <div className="no-risk-alert">
                                        {searchQuery ? "No risky silver items match your search filter." : "✅ No Silver items currently flagged at risk."}
                                    </div>
                                ) : (
                                    <table className="risk-table">
                                        <thead>
                                            <tr>
                                                <th>Item ID</th>
                                                <th>Customer Name</th>
                                                <th>Mobile Number</th>
                                                <th>Item Name</th>
                                                <th>Weight & Purity</th>
                                                <th>Buy Rate</th>
                                                <th>Today Rate</th>
                                                <th>Actual Loan</th>
                                                <th>Recoverable Dues</th>
                                                <th>Current Value</th>
                                                <th>Risk Delta</th>
                                                <th>Pledge Date</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {riskySilverItems.map((item) => (
                                                <tr key={`silver-${item.id}`}>
                                                    <td>#{item.id}</td>
                                                    <td className="cust-name-cell">{item.customer_name}</td>
                                                    <td className="cust-mobile-cell">📞 {item.customer_mobile}</td>
                                                    <td><strong>{item.item_name}</strong></td>
                                                    <td>{item.gross_weight}g / {item.purity_percentage}%</td>
                                                    <td>₹{Math.round(item.buy_silver_rate || 0).toLocaleString("en-IN")}</td>
                                                    <td>₹{Math.round(item.today_silver_rate || 0).toLocaleString("en-IN")}</td>
                                                    <td style={{ fontWeight: "700" }}>₹{Math.round(item.actual_loan_amount).toLocaleString("en-IN")}</td>
                                                    <td style={{ color: "#eab308", fontWeight: "700" }}>
                                                        ₹{Math.round(item.recoverable_amount).toLocaleString("en-IN")}
                                                    </td>
                                                    <td style={{ color: "#3a86c8" }}>
                                                        ₹{Math.round(item.current_value).toLocaleString("en-IN")}
                                                    </td>
                                                    <td>
                                                        <span className={`risk-delta-badge ${item.risk_delta < 0 ? "risk-delta-negative" : "risk-delta-positive"}`}>
                                                            <span className="risk-icon">{item.risk_delta < 0 ? "⚡" : "⚠️"}</span>
                                                            {item.risk_delta < 0
                                                                ? `-₹${Math.abs(Math.round(item.risk_delta)).toLocaleString("en-IN")}`
                                                                : `+₹${Math.round(item.risk_delta).toLocaleString("en-IN")}`
                                                            }
                                                        </span>
                                                    </td>
                                                    <td>{item.pledge_date || "N/A"}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                )}
                            </div>
                        </section>
                    )}
                </>
            )}

            <Footer />
        </div>
    );
}

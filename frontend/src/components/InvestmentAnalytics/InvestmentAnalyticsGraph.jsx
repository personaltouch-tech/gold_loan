import React, { useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import SplitNumber from "../Common/SplitNumber";
import "./InvestmentAnalyticsGraph.css";

export default function InvestmentAnalyticsGraph({
    data,
    selectedYear = 0,
    onYearChange
}) {
    const { t } = useTranslation();
    const [selectedMetal, setSelectedMetal] = useState("gold"); // "gold", "silver", "gold_silver", or "combined"
    const [activeMonthKey, setActiveMonthKey] = useState(null);
    const [showItemDetails, setShowItemDetails] = useState(false);

    const isGold = selectedMetal === "gold";
    const isSilver = selectedMetal === "silver";
    const isGoldSilver = selectedMetal === "gold_silver";
    const isCombined = selectedMetal === "combined";

    const formatINR = (val, decimals = 2) => {
        const num = Number(val || 0);
        return "₹" + num.toLocaleString("en-IN", {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals
        });
    };

    // Extract dataset for active metal selection
    const activeDataset = useMemo(() => {
        if (!data) return { overallTotals: {}, monthlyData: [] };
        return data[selectedMetal] || { overallTotals: {}, monthlyData: [] };
    }, [data, selectedMetal]);

    const overallTotals = activeDataset.overallTotals || {};
    const monthlyData = useMemo(() => activeDataset.monthlyData || [], [activeDataset.monthlyData]);
    const availableYears = data?.available_years || [new Date().getFullYear()];

    // Max loan amount for bar heights scaling
    const maxLoan = Math.max(...monthlyData.map(m => m.loanAmountDisbursed || 0), 1000);

    const activeMonthData = useMemo(() => {
        if (!activeMonthKey) return null;
        return monthlyData.find(m => m.key === activeMonthKey);
    }, [activeMonthKey, monthlyData]);

    return (
        <div className="investment-analytics-component">
            {/* 1. Header & Controls (Year Selector + Metal Switcher) */}
            <div className="analytics-comp-header">
                <div className="analytics-comp-title-group">
                    <h2 className="analytics-comp-title">
                        {t("analyticsPage.title", "Investment & Interest Analytics")}
                    </h2>
                    <p className="analytics-comp-desc">
                        {t("analyticsPage.subtitle", "Track loan disbursements, collected interest, and historical portfolio growth")}
                    </p>
                </div>

                <div className="analytics-controls-group">
                    {/* Year Filter Switcher */}
                    {availableYears.length > 0 && (
                        <div className="year-toggle-switch">
                            <button
                                type="button"
                                className={`year-toggle-btn ${selectedYear === 0 ? "active-year" : ""}`}
                                onClick={() => {
                                    if (onYearChange) onYearChange(0);
                                    setActiveMonthKey(null);
                                }}
                            >
                                {t("analyticsPage.allYears", "All Years")}
                            </button>
                            {availableYears.map(yr => (
                                <button
                                    key={yr}
                                    type="button"
                                    className={`year-toggle-btn ${selectedYear === yr ? "active-year" : ""}`}
                                    onClick={() => {
                                        if (onYearChange) onYearChange(yr);
                                        setActiveMonthKey(null);
                                    }}
                                >
                                    {yr}
                                </button>
                            ))}
                        </div>
                    )}

                    {/* 3-Option Metal Switcher: Gold, Silver, Combined */}
                    <div className="metal-toggle-switch">
                        <button
                            type="button"
                            className={`metal-toggle-btn ${isGold ? "active-gold" : ""}`}
                            onClick={() => {
                                setSelectedMetal("gold");
                                setActiveMonthKey(null);
                            }}
                        >
                            {t("common.gold", "Gold")}
                        </button>
                        <button
                            type="button"
                            className={`metal-toggle-btn ${isSilver ? "active-silver" : ""}`}
                            onClick={() => {
                                setSelectedMetal("silver");
                                setActiveMonthKey(null);
                            }}
                        >
                            {t("common.silver", "Silver")}
                        </button>
                        <button
                            type="button"
                            className={`metal-toggle-btn ${isGoldSilver ? "active-gold-silver" : ""}`}
                            onClick={() => {
                                setSelectedMetal("gold_silver");
                                setActiveMonthKey(null);
                            }}
                        >
                            {t("common.goldSilver", "Gold & Silver")}
                        </button>
                        <button
                            type="button"
                            className={`metal-toggle-btn ${isCombined ? "active-combined" : ""}`}
                            onClick={() => {
                                setSelectedMetal("combined");
                                setActiveMonthKey(null);
                            }}
                        >
                            {t("analyticsPage.portfolioLabel", "Combined")}
                        </button>
                    </div>
                </div>
            </div>

            {/* 4 Professional Compact Rectangular Stat Boxes (Matching Project Theme) */}
            <div className="analytics-stats-grid">
                <div className="analytics-stat-card">
                    <span className="stat-card-label">{t("analyticsPage.totalMoneyOut", "Total Loans Given")}</span>
                    <strong className="stat-card-value text-gold">
                        {overallTotals.totalLoansCount || 0} {t("analyticsPage.loans", "Loans")}
                    </strong>
                    <span className="stat-card-sub">
                        {overallTotals.settledLoansCount || 0} {t("common.settled", "Settled")} / {overallTotals.activeLoansCount || 0} {t("common.active", "Active")}
                    </span>
                </div>

                <div className="analytics-stat-card">
                    <span className="stat-card-label">{t("dashboard.totalLoan", "Total Loan Amount")}</span>
                    <strong className="stat-card-value text-white">
                        <SplitNumber prefix="₹" value={Number(overallTotals.totalLoanGiven || 0).toFixed(2)} useGrouping={true} />
                    </strong>
                    <span className="stat-card-sub">{t("analyticsPage.loanGivenInMonth", "Total Principal Disbursed")}</span>
                </div>

                <div className="analytics-stat-card">
                    <span className="stat-card-label">{t("analyticsPage.collected", "Collected Interest")}</span>
                    <strong className="stat-card-value text-gold">
                        <SplitNumber prefix="+₹" value={Number(overallTotals.totalInterestPaid || 0).toFixed(2)} useGrouping={true} />
                    </strong>
                    <span className="stat-card-sub">{t("analyticsPage.totalInterestProfit", "Realized Cash Profit")}</span>
                </div>

                <div className="analytics-stat-card">
                    <span className="stat-card-label">{t("analyticsPage.accrued", "Running Accrued Interest")}</span>
                    <strong className="stat-card-value text-silver">
                        <SplitNumber prefix="+₹" value={Number(overallTotals.totalInterestAccrued || 0).toFixed(2)} useGrouping={true} />
                    </strong>
                    <span className="stat-card-sub">{t("analyticsPage.interestProfit", "Live Accumulating Dues")}</span>
                </div>
            </div>

            {/* 2. Monthly Disbursement Graph Card */}
            <div className="chart-wrapper-card">
                <div className="chart-header-row">
                    <div>
                        <div className="chart-title">
                            {t("analyticsPage.monthlyTitle", "Monthly Loan Disbursement")}
                        </div>
                        <div className="chart-subtitle">
                            {t("analyticsPage.monthlySubtitle", "Click on any month to view loan details and interest profit")}
                        </div>
                    </div>
                    <div className="chart-legend">
                        <span className={`legend-indicator ${isGold ? "legend-gold" : isSilver ? "legend-silver" : "legend-combined"}`}></span>
                        <span>{t("analyticsPage.loanAmountGiven", "Loan Amount Given")} ({isGold ? t("common.gold", "Gold") : isSilver ? t("common.silver", "Silver") : isGoldSilver ? t("common.goldSilver", "Gold & Silver") : t("analyticsPage.portfolioLabel", "Combined")})</span>
                    </div>
                </div>

                {monthlyData.length === 0 ? (
                    <div className="no-chart-data">
                        {t("analyticsPage.noData", "No disbursements found for")} {selectedYear === 0 ? t("analyticsPage.selectedPeriod", "the selected period") : `${t("analyticsPage.yearPrefix", "year")} ${selectedYear}`}.
                    </div>
                ) : (
                    <div className="bars-graph-container">
                        <div className="bars-flex-track">
                            {monthlyData.map((m) => {
                                const heightPercent = Math.min(100, Math.max(16, (m.loanAmountDisbursed / maxLoan) * 100));
                                const isSelected = activeMonthKey === m.key;

                                return (
                                    <div
                                        key={m.key}
                                        className={`bar-column-wrapper ${isSelected ? "bar-selected" : ""}`}
                                        onClick={() => setActiveMonthKey(isSelected ? null : m.key)}
                                    >
                                        {/* Tooltip on hover */}
                                        <div className="pillar-tooltip">
                                            <div className="tooltip-month">{m.fullLabel}</div>
                                            <div><strong>{t("analyticsPage.loanGiven", "Loan Given:")}</strong> {formatINR(m.loanAmountDisbursed)}</div>
                                            <div><strong>{t("analyticsPage.totalLoans", "Total Loans:")}</strong> {m.totalLoansCount} ({m.settledLoansCount} {t("common.settled", "Settled")}, {m.activeLoansCount} {t("common.active", "Active")})</div>
                                            <div><strong>{t("analyticsPage.interestProfit", "Interest Profit:")}</strong> +{formatINR(m.totalInterestProfit)}</div>
                                            <div><span className="tooltip-subtext">({t("analyticsPage.collected", "Collected:")} {formatINR(m.totalInterestPaid)} | {t("analyticsPage.accrued", "Accrued:")} {formatINR(m.totalInterestAccrued)})</span></div>
                                            <div><strong>{t("analyticsPage.marketValue", "Market Value:")}</strong> {formatINR(m.marketCollateralValue)}</div>
                                            {m.pureWeight > 0 && (
                                                <div><strong>{t("analyticsPage.weight", "Weight:")}</strong> {m.pureWeight.toFixed(3)}g</div>
                                            )}
                                        </div>

                                        {/* Value Label above bar */}
                                        <div className="bar-val-label">
                                            {formatINR(m.loanAmountDisbursed, 0)}
                                        </div>

                                        {/* Vertical Bar */}
                                        <div className="bar-track-vertical">
                                            <div
                                                className={`bar-pillar ${isGold ? "pillar-gold" : isSilver ? "pillar-silver" : "pillar-combined"}`}
                                                style={{ height: `${heightPercent}%` }}
                                            >
                                                {/* Loans count badge inside pillar */}
                                                <span className="pillar-count-badge">
                                                    {m.totalLoansCount} {m.totalLoansCount === 1 ? t("analyticsPage.loan", "loan") : t("analyticsPage.loans", "loans")}
                                                </span>
                                            </div>
                                        </div>

                                        {/* Month Label below bar */}
                                        <div className="bar-month-label">
                                            {m.shortLabel}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>

            {/* 3. Selected Month Detail Card (If Month Selected) */}
            {activeMonthData && (
                <div className="month-detail-calc-box">
                    <div className="month-calc-header">
                        <div className="month-calc-title-group">
                            <strong className="month-calc-title">
                                {activeMonthData.fullLabel} — {t("analyticsPage.monthlySummary", "Monthly Summary")}
                            </strong>
                            <span className="month-loan-pill">
                                {activeMonthData.totalLoansCount} {activeMonthData.totalLoansCount === 1 ? t("analyticsPage.loan", "Loan") : t("analyticsPage.loans", "Loans")} ({activeMonthData.settledLoansCount} {t("common.settled", "Settled")}, {activeMonthData.activeLoansCount} {t("common.active", "Active")})
                            </span>
                        </div>
                        <div className="month-header-actions">
                            <button
                                type="button"
                                className="toggle-items-btn"
                                onClick={() => setShowItemDetails(!showItemDetails)}
                            >
                                {showItemDetails ? t("analyticsPage.hideLoanList", "Hide Loan List") : t("analyticsPage.viewCustomerLoans", "View Customer Loans")}
                            </button>
                            <button
                                type="button"
                                className="close-month-btn"
                                onClick={() => {
                                    setActiveMonthKey(null);
                                    setShowItemDetails(false);
                                }}
                            >
                                ✕ {t("common.close", "Close")}
                            </button>
                        </div>
                    </div>

                    <div className="month-calc-grid">
                        <div className="calc-item">
                            <span>{t("analyticsPage.loanGivenInMonth", "Loan Given In Month")}</span>
                            <strong>{formatINR(activeMonthData.loanAmountDisbursed)}</strong>
                        </div>
                        <div className="calc-item">
                            <span>{t("analyticsPage.totalInterestProfit", "Total Interest Profit")}</span>
                            <strong className="text-gold">+{formatINR(activeMonthData.totalInterestProfit)}</strong>
                            <small className="calc-item-sub">
                                ({t("analyticsPage.collected", "Collected:")} {formatINR(activeMonthData.totalInterestPaid)} | {t("analyticsPage.accrued", "Accrued:")} {formatINR(activeMonthData.totalInterestAccrued)})
                            </small>
                        </div>
                        <div className="calc-item">
                            <span>{t("analyticsPage.collateralMarketValue", "Collateral Market Value")}</span>
                            <strong className="text-silver">{formatINR(activeMonthData.marketCollateralValue)}</strong>
                            {activeMonthData.pureWeight > 0 && (
                                <small className="calc-item-sub">
                                    {activeMonthData.pureWeight.toFixed(3)}g {t("analyticsPage.pureMetal", "Pure Metal")}
                                </small>
                            )}
                        </div>
                        <div className="calc-item">
                            <span>{t("analyticsPage.interestLossDeficit", "Interest Loss / Deficit")}</span>
                            <strong>
                                {activeMonthData.interestLoss > 0 ? `-${formatINR(activeMonthData.interestLoss)}` : t("analyticsPage.safeZero", "₹0 (Safe)")}
                            </strong>
                            <small className="calc-item-sub">
                                {activeMonthData.interestLoss > 0 ? t("analyticsPage.uncoveredRisk", "Uncovered Portfolio Risk") : t("analyticsPage.fullyCovered", "100% Fully Covered")}
                            </small>
                        </div>
                    </div>

                    {/* Customer Loans Drilldown List */}
                    {showItemDetails && (
                        <div className="month-items-table-wrapper">
                            <table className="month-items-table">
                                <thead>
                                    <tr>
                                        <th>{t("analyticsPage.colCustomer", "Customer")}</th>
                                        <th>{t("analyticsPage.colItemName", "Item Name")}</th>
                                        <th className="text-right">{t("analyticsPage.colGivenLoan", "Given Loan")}</th>
                                        <th className="text-right">{t("analyticsPage.colOutstanding", "Outstanding")}</th>
                                        <th className="text-right">{t("analyticsPage.colTotalInterest", "Total Interest")}</th>
                                        <th className="text-center">{t("analyticsPage.colStatus", "Status")}</th>
                                        <th>{t("analyticsPage.colLoanDate", "Loan Date")}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {activeMonthData.itemsList?.map((it, idx) => (
                                        <tr key={idx}>
                                            <td>
                                                <div className="table-cust-name">{it.customerName}</div>
                                                <div className="table-cust-mobile">{it.customerMobile}</div>
                                            </td>
                                            <td>
                                                <div className="table-item-title">{it.itemName}</div>
                                                <span className="badge-asset">{it.assetType}</span>
                                            </td>
                                            <td className="text-right font-bold">{formatINR(it.principalAmount)}</td>
                                            <td className="text-right">{formatINR(it.outstandingPrincipal)}</td>
                                            <td className="text-right text-gold font-bold">+{formatINR(it.totalInterest)}</td>
                                            <td className="text-center">
                                                <span className={`status-badge ${it.status === "CLOSED" ? "badge-settled" : "badge-open"}`}>
                                                    {it.status === "CLOSED" ? t("common.settled", "Settled") : t("common.active", "Active")}
                                                </span>
                                            </td>
                                            <td>{it.pledgeDate}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}

            {/* 4. Single Bottom Box (Master 4-Metric Sketch Box) */}
            <div className="master-sketch-box">
                <div className="sketch-cell">
                    <span className="sketch-label">
                        {isGold
                            ? t("analyticsPage.totalGoldVal", "TOTAL GOLD VALUE")
                            : isSilver
                                ? t("analyticsPage.totalSilverVal", "TOTAL SILVER VALUE")
                                : isGoldSilver
                                    ? t("analyticsPage.totalGoldSilverVal", "TOTAL GOLD & SILVER VALUE")
                                    : t("analyticsPage.totalPortfolioVal", "TOTAL PORTFOLIO VALUE")}
                    </span>
                    <strong className="sketch-value text-gold">
                        <SplitNumber prefix="₹" value={Number(overallTotals.totalCollateralValue || 0).toFixed(2)} useGrouping={true} />
                    </strong>
                </div>

                <div className="sketch-divider"></div>

                <div className="sketch-cell">
                    <span className="sketch-label">{t("analyticsPage.totalMoneyOut", "TOTAL LOAN GIVEN")}</span>
                    <strong className="sketch-value text-white">
                        <SplitNumber prefix="₹" value={Number(overallTotals.totalLoanGiven || 0).toFixed(2)} useGrouping={true} />
                    </strong>
                    <span className="sketch-sub">
                        {overallTotals.totalLoansCount || 0} {t("analyticsPage.totalLoans", "Total Loans")}
                    </span>
                </div>

                <div className="sketch-divider"></div>

                <div className="sketch-cell">
                    <span className="sketch-label">{t("analyticsPage.totalInterestEarned", "TOTAL INTEREST PROFIT")}</span>
                    <strong className="sketch-value text-gold">
                        <SplitNumber prefix="+₹" value={Number(overallTotals.totalInterestProfit || 0).toFixed(2)} useGrouping={true} />
                    </strong>
                    <span className="sketch-sub">
                        {t("analyticsPage.collected", "Collected:")} {formatINR(overallTotals.totalInterestPaid, 2)} | {t("analyticsPage.accrued", "Accrued:")} {formatINR(overallTotals.totalInterestAccrued, 2)}
                    </span>
                </div>

                <div className="sketch-divider"></div>

                <div className="sketch-cell">
                    <span className="sketch-label">{t("analyticsPage.interestLossDeficit", "TOTAL UNCOVERED DEFICIT")}</span>
                    <strong className="sketch-value">
                        <SplitNumber
                            prefix={overallTotals.totalInterestLoss > 0 ? "-₹" : "₹"}
                            value={Number(overallTotals.totalInterestLoss || 0).toFixed(2)}
                            useGrouping={true}
                        />
                    </strong>
                    <span className="sketch-sub">
                        {overallTotals.totalInterestLoss > 0 ? t("analyticsPage.uncoveredRisk", "Portfolio Risk Deficit") : t("analyticsPage.fullyCovered", "100% Fully Covered")}
                    </span>
                </div>
            </div>
        </div>
    );
}

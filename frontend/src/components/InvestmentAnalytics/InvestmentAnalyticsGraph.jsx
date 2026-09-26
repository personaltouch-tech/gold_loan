import React, { useState, useMemo } from "react";
import SplitNumber from "../Common/SplitNumber";
import "./InvestmentAnalyticsGraph.css";

export default function InvestmentAnalyticsGraph({
    data,
    todayGoldRate,
    selectedYear = 0,
    onYearChange
}) {
    const [selectedMetal, setSelectedMetal] = useState("gold"); // "gold", "silver", or "combined"
    const [activeMonthKey, setActiveMonthKey] = useState(null);
    const [showItemDetails, setShowItemDetails] = useState(false);

    const isGold = selectedMetal === "gold";
    const isSilver = selectedMetal === "silver";
    const isCombined = selectedMetal === "combined";

    const formatINR = (val, decimals = 3) => {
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
    const monthlyData = activeDataset.monthlyData || [];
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
                    <h3 className="analytics-comp-title">
                        Investment & Interest Analytics
                    </h3>
                    <p className="analytics-comp-desc">
                        Historical portfolio records across 3–4+ years. Settled & active loans are permanently preserved.
                    </p>
                </div>

                <div className="analytics-controls-group">
                    {/* Year Filter Pills */}
                    {availableYears.length > 0 && (
                        <div className="year-toggle-switch">
                            <button
                                type="button"
                                className={`year-toggle-btn ${selectedYear === 0 ? "active-year" : ""}`}
                                onClick={() => {
                                    onYearChange && onYearChange(0);
                                    setActiveMonthKey(null);
                                }}
                            >
                                All Years
                            </button>
                            {availableYears.map(yr => (
                                <button
                                    key={yr}
                                    type="button"
                                    className={`year-toggle-btn ${selectedYear === yr ? "active-year" : ""}`}
                                    onClick={() => {
                                        onYearChange && onYearChange(yr);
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
                            Gold
                        </button>
                        <button
                            type="button"
                            className={`metal-toggle-btn ${isSilver ? "active-silver" : ""}`}
                            onClick={() => {
                                setSelectedMetal("silver");
                                setActiveMonthKey(null);
                            }}
                        >
                            Silver
                        </button>
                        <button
                            type="button"
                            className={`metal-toggle-btn ${isCombined ? "active-combined" : ""}`}
                            onClick={() => {
                                setSelectedMetal("combined");
                                setActiveMonthKey(null);
                            }}
                        >
                            Combined
                        </button>
                    </div>
                </div>
            </div>

            {/* Quick Status Ribbon */}
            <div className="analytics-stats-ribbon">
                <div className="ribbon-item">
                    <span className="ribbon-label">Total Loans Originated:</span>
                    <strong className="ribbon-val">{overallTotals.totalLoansCount || 0} Loans</strong>
                    <span className="ribbon-sub">
                        ({overallTotals.settledLoansCount || 0} Settled / {overallTotals.activeLoansCount || 0} Active)
                    </span>
                </div>
                <div className="ribbon-item">
                    <span className="ribbon-label">Total Capital Disbursed:</span>
                    <strong className="ribbon-val text-white">
                        <SplitNumber prefix="₹" value={Number(overallTotals.totalLoanGiven || 0).toFixed(3)} useGrouping={true} />
                    </strong>
                </div>
                <div className="ribbon-item">
                    <span className="ribbon-label">Realized Cash Profit:</span>
                    <strong className="ribbon-val text-profit">
                        <SplitNumber prefix="+₹" value={Number(overallTotals.totalInterestPaid || 0).toFixed(3)} useGrouping={true} />
                    </strong>
                </div>
                <div className="ribbon-item">
                    <span className="ribbon-label">Live Accrued Profit:</span>
                    <strong className="ribbon-val text-blue">
                        <SplitNumber prefix="+₹" value={Number(overallTotals.totalInterestAccrued || 0).toFixed(3)} useGrouping={true} />
                    </strong>
                </div>
            </div>

            {/* 2. Top Bar Chart: Loan Amount Given Month-Wise */}
            <div className="chart-wrapper-card">
                <div className="chart-header-row">
                    <div>
                        <div className="chart-title">
                            Loan Disbursement & Volume Graph (Month-Wise)
                        </div>
                        <div className="chart-subtitle">
                            Click any month bar to view full breakdown, interest profit, and customer loans
                        </div>
                    </div>
                    <div className="chart-legend">
                        <span className={`legend-indicator ${isGold ? "legend-gold" : isSilver ? "legend-silver" : "legend-combined"}`}></span>
                        <span>Loan Amount Given ({isGold ? "Gold" : isSilver ? "Silver" : "Combined"})</span>
                    </div>
                </div>

                {monthlyData.length === 0 ? (
                    <div className="no-chart-data">
                        No {isGold ? "gold" : isSilver ? "silver" : "portfolio"} loan disbursements found for {selectedYear === 0 ? "the entire history" : `year ${selectedYear}`}.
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
                                            <div><strong>Disbursed:</strong> {formatINR(m.loanAmountDisbursed)}</div>
                                            <div><strong>Total Loans:</strong> {m.totalLoansCount} ({m.settledLoansCount} Settled, {m.activeLoansCount} Active)</div>
                                            <div><strong>Interest Profit:</strong> +{formatINR(m.totalInterestProfit)}</div>
                                            <div><span className="tooltip-subtext">(Paid: {formatINR(m.totalInterestPaid)} | Accrued: {formatINR(m.totalInterestAccrued)})</span></div>
                                            <div><strong>Collateral:</strong> {formatINR(m.marketCollateralValue)}</div>
                                            {m.pureWeight > 0 && (
                                                <div><strong>Weight:</strong> {m.pureWeight.toFixed(3)}g</div>
                                            )}
                                        </div>

                                        {/* Value Label above bar */}
                                        <div className="bar-val-label">
                                            {formatINR(m.loanAmountDisbursed)}
                                        </div>

                                        {/* Vertical Bar */}
                                        <div className="bar-track-vertical">
                                            <div
                                                className={`bar-pillar ${isGold ? "pillar-gold" : isSilver ? "pillar-silver" : "pillar-combined"}`}
                                                style={{ height: `${heightPercent}%` }}
                                            >
                                                {/* Loans count badge inside/on top of pillar */}
                                                <span className="pillar-count-badge">
                                                    {m.totalLoansCount} {m.totalLoansCount === 1 ? 'loan' : 'loans'}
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

            {/* 3. Selected Month Total Interest Detail (If Month Selected) */}
            {activeMonthData && (
                <div className="month-detail-calc-box">
                    <div className="month-calc-header">
                        <div>
                            <strong>{activeMonthData.fullLabel} — Loan & Interest Performance</strong>
                            <span className="month-loan-pill">
                                {activeMonthData.totalLoansCount} {activeMonthData.totalLoansCount === 1 ? 'Loan' : 'Loans'} ({activeMonthData.settledLoansCount} Settled, {activeMonthData.activeLoansCount} Active)
                            </span>
                        </div>
                        <div className="month-header-actions">
                            <button
                                type="button"
                                className="toggle-items-btn"
                                onClick={() => setShowItemDetails(!showItemDetails)}
                            >
                                {showItemDetails ? "Hide Loan List" : "View Customer Loans"}
                            </button>
                            <button
                                type="button"
                                className="close-month-btn"
                                onClick={() => {
                                    setActiveMonthKey(null);
                                    setShowItemDetails(false);
                                }}
                            >
                                ✕ Close
                            </button>
                        </div>
                    </div>

                    <div className="month-calc-grid">
                        <div className="calc-item">
                            <span>Loan Disbursed In Month:</span>
                            <strong>{formatINR(activeMonthData.loanAmountDisbursed)}</strong>
                        </div>
                        <div className="calc-item">
                            <span>Total Interest Profit:</span>
                            <strong className="text-profit">+{formatINR(activeMonthData.totalInterestProfit)}</strong>
                            <small className="calc-item-sub">
                                (Collected: {formatINR(activeMonthData.totalInterestPaid)} | Accrued: {formatINR(activeMonthData.totalInterestAccrued)})
                            </small>
                        </div>
                        <div className="calc-item">
                            <span>Collateral Market Value:</span>
                            <strong className="text-blue">{formatINR(activeMonthData.marketCollateralValue)}</strong>
                            {activeMonthData.pureWeight > 0 && (
                                <small className="calc-item-sub">
                                    {activeMonthData.pureWeight.toFixed(3)}g Pure Metal
                                </small>
                            )}
                        </div>
                        <div className="calc-item">
                            <span>Interest Loss / Deficit:</span>
                            <strong className={activeMonthData.interestLoss > 0 ? "text-loss" : "text-profit"}>
                                {activeMonthData.interestLoss > 0 ? `-${formatINR(activeMonthData.interestLoss)}` : "₹0 (Safe)"}
                            </strong>
                            <small className="calc-item-sub">
                                {activeMonthData.interestLoss > 0 ? "Uncovered Portfolio Risk" : "100% Fully Covered"}
                            </small>
                        </div>
                    </div>

                    {/* Customer Loans Drilldown List */}
                    {showItemDetails && (
                        <div className="month-items-table-wrapper">
                            <table className="month-items-table">
                                <thead>
                                    <tr>
                                        <th>Customer</th>
                                        <th>Item</th>
                                        <th>Disbursed</th>
                                        <th>Outstanding</th>
                                        <th>Total Interest</th>
                                        <th>Status</th>
                                        <th>Pledge Date</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {activeMonthData.itemsList?.map((it, idx) => (
                                        <tr key={idx}>
                                            <td>
                                                <strong>{it.customerName}</strong>
                                                <div className="sub-text">{it.customerMobile}</div>
                                            </td>
                                            <td>
                                                <span>{it.itemName}</span>
                                                <span className="badge-asset">{it.assetType}</span>
                                            </td>
                                            <td>{formatINR(it.principalAmount)}</td>
                                            <td>{formatINR(it.outstandingPrincipal)}</td>
                                            <td className="text-profit">+{formatINR(it.totalInterest)}</td>
                                            <td>
                                                <span className={`status-badge ${it.status === "CLOSED" ? "badge-settled" : "badge-open"}`}>
                                                    {it.status === "CLOSED" ? "✓ Settled" : "⚡ Active"}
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
                            ? "TOTAL GOLD VALUE"
                            : isSilver
                                ? "TOTAL SILVER VALUE"
                                : "TOTAL PORTFOLIO VALUE"}
                    </span>
                    <strong className="sketch-value text-accent">
                        <SplitNumber prefix="₹" value={Number(overallTotals.totalCollateralValue || 0).toFixed(3)} useGrouping={true} />
                    </strong>
                    <span className="sketch-sub">
                        {isGold
                            ? `${(overallTotals.totalPureWeight || 0).toFixed(3)}g Pure Gold`
                            : isSilver
                                ? (overallTotals.totalPureWeight || 0) >= 1000
                                    ? `${((overallTotals.totalPureWeight || 0) / 1000).toFixed(3)}kg Pure Silver`
                                    : `${(overallTotals.totalPureWeight || 0).toFixed(3)}g Pure Silver`
                                : "Combined Collateral Value"}
                    </span>
                </div>

                <div className="sketch-divider"></div>

                <div className="sketch-cell">
                    <span className="sketch-label">TOTAL LOAN GIVEN</span>
                    <strong className="sketch-value text-white">
                        <SplitNumber prefix="₹" value={Number(overallTotals.totalLoanGiven || 0).toFixed(3)} useGrouping={true} />
                    </strong>
                    <span className="sketch-sub">
                        {overallTotals.totalLoansCount || 0} Total Disbursed Loans
                    </span>
                </div>

                <div className="sketch-divider"></div>

                <div className="sketch-cell">
                    <span className="sketch-label">TOTAL INTEREST PROFIT</span>
                    <strong className="sketch-value text-profit">
                        <SplitNumber prefix="+₹" value={Number(overallTotals.totalInterestProfit || 0).toFixed(3)} useGrouping={true} />
                    </strong>
                    <span className="sketch-sub">
                        Realized: {formatINR(overallTotals.totalInterestPaid)} | Accrued: {formatINR(overallTotals.totalInterestAccrued)}
                    </span>
                </div>

                <div className="sketch-divider"></div>

                <div className="sketch-cell">
                    <span className="sketch-label">TOTAL INTEREST LOSS</span>
                    <strong className={`sketch-value ${overallTotals.totalInterestLoss > 0 ? "text-loss" : "text-safe"}`}>
                        <SplitNumber
                            prefix={overallTotals.totalInterestLoss > 0 ? "-₹" : "₹"}
                            value={Number(overallTotals.totalInterestLoss || 0).toFixed(3)}
                            useGrouping={true}
                        />
                    </strong>
                    <span className="sketch-sub">
                        {overallTotals.totalInterestLoss > 0 ? "Risk / Uncovered Deficit" : "100% Fully Covered"}
                    </span>
                </div>
            </div>
        </div>
    );
}


import React, { useState, useMemo } from "react";
import "./InvestmentAnalyticsGraph.css";

export default function InvestmentAnalyticsGraph({ data, todayGoldRate }) {
    const [selectedMetal, setSelectedMetal] = useState("gold"); // "gold", "silver", or "combined"
    const [activeMonthKey, setActiveMonthKey] = useState(null);

    const isGold = selectedMetal === "gold";
    const isSilver = selectedMetal === "silver";
    const isCombined = selectedMetal === "combined";

    const formatINR = (val) => {
        const num = Number(val || 0);
        return "₹" + num.toLocaleString("en-IN", {
            minimumFractionDigits: num % 1 !== 0 ? 2 : 0,
            maximumFractionDigits: 2
        });
    };

    // Process all customer items into monthly buckets and overall totals
    const { overallTotals, monthlyData } = useMemo(() => {
        const customers = data?.customers || [];
        const monthsMap = {};

        let totalCollateralValue = 0;
        let totalLoanGiven = 0;
        let totalInterestProfit = 0;
        let totalInterestLoss = 0;
        let totalGrossWeight = 0;
        let totalPureWeight = 0;

        customers.forEach((cust) => {
            let itemsList = [];
            if (isGold) {
                itemsList = (cust.items || []).filter(i => !i.is_privet).map(i => ({ ...i, asset_type: "gold" }));
            } else if (isSilver) {
                itemsList = (cust.silver_items || []).filter(i => !i.is_privet).map(i => ({ ...i, asset_type: "silver" }));
            } else {
                itemsList = [
                    ...(cust.items || []).filter(i => !i.is_privet).map(i => ({ ...i, asset_type: "gold" })),
                    ...(cust.silver_items || []).filter(i => !i.is_privet).map(i => ({ ...i, asset_type: "silver" }))
                ];
            }

            itemsList.forEach((item) => {
                if (item.is_privet) return;
                const itemIsGold = item.asset_type === "gold" || item.item_type === "gold" || !item.item_type;
                const calc = item.calculations || {};
                const loanAmt = Number(calc.loan_amount || item.actual_loan_amount || 0);
                const marketVal = Number(itemIsGold ? calc.current_gold_value : calc.current_silver_value) || 0;
                const interestAmt = Number(calc.total_interest || 0);
                const recoverableAmt = Number(calc.recoverable_amount || (loanAmt + interestAmt));
                const grossWt = Number(item.gross_weight || 0);
                const pureWt = Number(calc.pure_gold_weight || (grossWt * ((item.purity_percentage || 100) / 100)));
                const difference = Number(calc.difference || (marketVal - recoverableAmt));

                // If recoverable debt exceeds market value, the shortfall is risk/interest loss
                const lossAmt = difference < 0 ? Math.abs(difference) : 0;
                const profitAmt = difference >= 0 ? interestAmt : Math.max(0, interestAmt - lossAmt);

                totalCollateralValue += marketVal;
                totalLoanGiven += loanAmt;
                totalInterestProfit += profitAmt;
                totalInterestLoss += lossAmt;
                totalGrossWeight += grossWt;
                totalPureWeight += pureWt;

                // Month parsing
                const pledgeDateStr = item.pledge_date || "2026-01-01";
                const d = new Date(pledgeDateStr);
                const yearMonthKey = isNaN(d.getTime())
                    ? "2026-01"
                    : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
                const monthName = isNaN(d.getTime())
                    ? "Other"
                    : d.toLocaleString("en-US", { month: "short", year: "numeric" });
                const monthFullLabel = isNaN(d.getTime())
                    ? "Other"
                    : d.toLocaleString("en-US", { month: "long", year: "numeric" });

                if (!monthsMap[yearMonthKey]) {
                    monthsMap[yearMonthKey] = {
                        key: yearMonthKey,
                        shortLabel: monthName,
                        fullLabel: monthFullLabel,
                        loanAmount: 0,
                        marketValue: 0,
                        interestProfit: 0,
                        interestLoss: 0,
                        totalInterest: 0,
                        pureWeight: 0,
                        grossWeight: 0,
                        itemCount: 0
                    };
                }

                monthsMap[yearMonthKey].loanAmount += loanAmt;
                monthsMap[yearMonthKey].marketValue += marketVal;
                monthsMap[yearMonthKey].interestProfit += profitAmt;
                monthsMap[yearMonthKey].interestLoss += lossAmt;
                monthsMap[yearMonthKey].totalInterest += interestAmt;
                monthsMap[yearMonthKey].pureWeight += pureWt;
                monthsMap[yearMonthKey].grossWeight += grossWt;
                monthsMap[yearMonthKey].itemCount += 1;
            });
        });

        // Sort chronologically ascending for standard bar chart progression
        const sortedMonths = Object.values(monthsMap).sort((a, b) => a.key.localeCompare(b.key));

        return {
            overallTotals: {
                totalCollateralValue,
                totalLoanGiven,
                totalInterestProfit,
                totalInterestLoss,
                totalGrossWeight,
                totalPureWeight
            },
            monthlyData: sortedMonths
        };
    }, [data, selectedMetal]);

    // Max loan amount for bar heights scaling
    const maxLoan = Math.max(...monthlyData.map(m => m.loanAmount), 1000);

    const activeMonthData = useMemo(() => {
        if (!activeMonthKey) return null;
        return monthlyData.find(m => m.key === activeMonthKey);
    }, [activeMonthKey, monthlyData]);

    return (
        <div className="investment-analytics-component">
            {/* 1. Header & Switcher (Gold / Silver) */}
            <div className="analytics-comp-header">
                <div className="analytics-comp-title-group">
                    <h3 className="analytics-comp-title">
                        Investment & Interest Analytics
                    </h3>
                    <p className="analytics-comp-desc">
                        Month-wise loan amount given, interest calculation, and live asset valuation
                    </p>
                </div>

                {/* 3-Option Switcher: Gold, Silver, Combined */}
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

            {/* 2. Top Bar Chart: Loan Amount Given Month Wise */}
            <div className="chart-wrapper-card">
                <div className="chart-header-row">
                    <div className="chart-title">
                        Investment Graph: Loan Amount Given (Month-Wise)
                    </div>
                    <div className="chart-legend">
                        <span className="legend-indicator"></span>
                        <span>Loan Amount Given ({isGold ? "Gold" : isSilver ? "Silver" : "Combined"})</span>
                    </div>
                </div>

                {monthlyData.length === 0 ? (
                    <div className="no-chart-data">
                        No active {isGold ? "gold" : "silver"} loan investments recorded yet.
                    </div>
                ) : (
                    <div className="bars-graph-container">
                        <div className="bars-flex-track">
                            {monthlyData.map((m) => {
                                const heightPercent = Math.min(100, Math.max(14, (m.loanAmount / maxLoan) * 100));
                                const isSelected = activeMonthKey === m.key;

                                return (
                                    <div
                                        key={m.key}
                                        className={`bar-column-wrapper ${isSelected ? "bar-selected" : ""}`}
                                        onClick={() => setActiveMonthKey(isSelected ? null : m.key)}
                                    >
                                        {/* Value Label above bar */}
                                        <div className="bar-val-label">
                                            {formatINR(m.loanAmount)}
                                        </div>

                                        {/* Vertical Bar */}
                                        <div className="bar-track-vertical">
                                            <div
                                                className={`bar-pillar ${isGold ? "pillar-gold" : "pillar-silver"}`}
                                                style={{ height: `${heightPercent}%` }}
                                            >
                                                {/* Tooltip on hover */}
                                                <div className="pillar-tooltip">
                                                    <div className="tooltip-month">{m.fullLabel}</div>
                                                    <div> <strong>Loan:</strong> {formatINR(m.loanAmount)}</div>
                                                    <div> <strong>Total Interest:</strong> +{formatINR(m.totalInterest)}</div>
                                                    <div> <strong>Market Value:</strong> {formatINR(m.marketValue)}</div>
                                                    <div> <strong>Weight:</strong> {m.pureWeight.toFixed(2)}g</div>
                                                </div>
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
                        <strong>{activeMonthData.fullLabel} — Total Interest Calculation</strong>
                        <button
                            type="button"
                            className="close-month-btn"
                            onClick={() => setActiveMonthKey(null)}
                        >
                            Close
                        </button>
                    </div>
                    <div className="month-calc-grid">
                        <div className="calc-item">
                            <span>Loan Given In Month:</span>
                            <strong>{formatINR(activeMonthData.loanAmount)}</strong>
                        </div>
                        <div className="calc-item">
                            <span>Total Interest Accrued:</span>
                            <strong className="text-profit">+{formatINR(activeMonthData.totalInterest)}</strong>
                        </div>
                        <div className="calc-item">
                            <span>Current Collateral Value:</span>
                            <strong className="text-blue">{formatINR(activeMonthData.marketValue)}</strong>
                        </div>
                        <div className="calc-item">
                            <span>Interest Loss / Deficit:</span>
                            <strong className={activeMonthData.interestLoss > 0 ? "text-loss" : "text-profit"}>
                                {activeMonthData.interestLoss > 0 ? `-${formatINR(activeMonthData.interestLoss)}` : "₹0 (Safe)"}
                            </strong>
                        </div>
                    </div>
                </div>
            )}

            {/* 4. Single Bottom Box (Exact User Sketch Box) */}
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
                        {formatINR(overallTotals.totalCollateralValue)}
                    </strong>
                    <span className="sketch-sub">
                        {isGold
                            ? `${overallTotals.totalPureWeight.toFixed(2)}g Pure Gold`
                            : isSilver
                                ? overallTotals.totalPureWeight >= 1000
                                    ? `${(overallTotals.totalPureWeight / 1000).toFixed(2)}kg Pure Silver`
                                    : `${overallTotals.totalPureWeight.toFixed(1)}g Pure Silver`
                                : "Combined Collateral Value"}
                    </span>
                </div>

                <div className="sketch-divider"></div>

                <div className="sketch-cell">
                    <span className="sketch-label">TOTAL LOAN GIVEN</span>
                    <strong className="sketch-value text-white">
                        {formatINR(overallTotals.totalLoanGiven)}
                    </strong>
                    <span className="sketch-sub">Total Disbursed Investment</span>
                </div>

                <div className="sketch-divider"></div>

                <div className="sketch-cell">
                    <span className="sketch-label">TOTAL INTEREST PROFIT</span>
                    <strong className="sketch-value text-profit">
                        +{formatINR(overallTotals.totalInterestProfit)}
                    </strong>
                    <span className="sketch-sub">Total Earned Profit</span>
                </div>

                <div className="sketch-divider"></div>

                <div className="sketch-cell">
                    <span className="sketch-label">TOTAL INTEREST LOSS</span>
                    <strong className={`sketch-value ${overallTotals.totalInterestLoss > 0 ? "text-loss" : "text-safe"}`}>
                        {overallTotals.totalInterestLoss > 0
                            ? `-${formatINR(overallTotals.totalInterestLoss)}`
                            : "₹0 (No Loss)"}
                    </strong>
                    <span className="sketch-sub">
                        {overallTotals.totalInterestLoss > 0 ? "Risk / Uncovered Deficit" : "100% Fully Covered"}
                    </span>
                </div>
            </div>
        </div>
    );
}

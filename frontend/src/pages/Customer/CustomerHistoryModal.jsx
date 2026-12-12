import { useState, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { getCustomerHistoryApi } from "../../service/customerService";
import "./CustomerHistoryModal.css";

export default function CustomerHistoryModal({ customer, onClose }) {
    const { t } = useTranslation();
    const [history, setHistory] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        const fetchHistory = async () => {
            setLoading(true);
            setError(null);
            if (String(customer?.id || "").startsWith("U-")) {
                const unsecItems = (customer?.unsecured_items || []).map((u) => {
                    const calc = u.calculations || {};
                    const isClosed = calc.status === "CLOSED";
                    const kishts = u.kisht_history || [];
                    return {
                        item_id: u.id,
                        item_type: "unsecured",
                        item_name: u.item_name || `Unsecured Loan #LN-${u.rawId || u.id}`,
                        actual_loan_amount: Number(u.actual_loan_amount || calc.loan_amount || 0),
                        loans: [
                            {
                                loan_id: u.rawId || u.id,
                                loan_type: "UNSECURED",
                                principal_amount: Number(u.actual_loan_amount || calc.loan_amount || 0),
                                outstanding_principal: isClosed ? 0 : Number(calc.recoverable_amount ?? calc.loan_amount ?? 0),
                                payments: kishts.map((k, idx) => ({
                                    id: k.id || idx + 1,
                                    payment_date: k.date,
                                    amount: Number(k.amount || 0),
                                    interest_paid: k.payment_type === "principal" ? 0 : Number(k.amount || 0),
                                    principal_paid: k.payment_type === "principal" ? Number(k.amount || 0) : 0,
                                })),
                            },
                        ],
                    };
                });
                setHistory({
                    customer_id: customer.id,
                    customer_name: customer.name,
                    mobile: customer.mobile,
                    address: customer.address,
                    items: unsecItems,
                    transactions: [],
                });
                setLoading(false);
                return;
            }

            try {
                const data = await getCustomerHistoryApi(customer.id);
                setHistory(data);
            } catch (err) {
                console.error("Failed to fetch customer history:", err);
                setError(err.response?.data?.detail || "Failed to load customer history.");
            } finally {
                setLoading(false);
            }
        };
        fetchHistory();
    }, [customer]);

    const fmt = (val) =>
        Number(val || 0).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        });

    const formatDate = (dateStr) => {
        if (!dateStr) return "—";
        try {
            const parts = String(dateStr).split("-");
            if (parts.length === 3) {
                return `${parts[2]}-${parts[1]}-${parts[0]}`;
            }
            return dateStr;
        } catch {
            return dateStr;
        }
    };

    // Calculate passbook summary & payments
    const {
        totalLoan,
        totalPaid,
        totalInterest,
        totalBalance,
        isPaid,
        paymentsList,
        itemsText,
    } = useMemo(() => {
        if (!history || !history.items) {
            return {
                totalLoan: 0,
                totalPaid: 0,
                totalInterest: 0,
                totalBalance: 0,
                isPaid: true,
                paymentsList: [],
                itemsText: "",
            };
        }

        let loanSum = 0;
        let balanceSum = 0;
        const itemNames = [];

        history.items.forEach(item => {
            const loans = item.loans || [];
            let itemLoanAmt = 0;
            let itemBalance = 0;

            if (loans.length > 0) {
                loans.forEach(loan => {
                    itemLoanAmt += Number(loan.principal_amount || 0);
                    itemBalance += Number(loan.outstanding_principal || 0);
                });
            } else {
                itemLoanAmt = Number(item.actual_loan_amount || 0);
            }

            loanSum += itemLoanAmt;
            balanceSum += itemBalance;

            const wt = item.net_weight || item.gross_weight;
            itemNames.push(`${item.item_name}${wt ? ` (${wt}g)` : ""}`);
        });

        let paidSum = 0;
        let interestSum = 0;
        const payments = [];

        // 1. Transaction-level payments (1 row per actual payment)
        if (history.transactions && history.transactions.length > 0) {
            const sortedTxns = [...history.transactions].sort(
                (a, b) => new Date(a.payment_date) - new Date(b.payment_date) || Number(a.id) - Number(b.id)
            );

            let runningBalance = loanSum;
            sortedTxns.forEach((t, idx) => {
                const pAmount = Number(t.amount || 0);
                const pInterest = Number(t.interest_paid || 0);
                const pPrincipal = Number(t.principal_paid || 0);

                paidSum += pAmount;
                interestSum += pInterest;
                runningBalance = Math.max(0, runningBalance - pPrincipal);

                payments.push({
                    id: t.id || idx + 1,
                    date: t.payment_date,
                    amount: pAmount,
                    interestPaid: pInterest,
                    balanceAfter: runningBalance,
                });
            });
        } else {
            // 2. Fallback to raw payments
            const raw = [];
            history.items.forEach(item => {
                (item.loans || []).forEach(loan => {
                    (loan.payments || []).forEach(p => {
                        raw.push({
                            id: p.id,
                            date: p.payment_date,
                            amount: Number(p.amount || 0),
                            interestPaid: Number(p.interest_paid || 0),
                            principalPaid: Number(p.principal_paid || 0),
                        });
                    });
                });
            });

            raw.sort((a, b) => new Date(a.date) - new Date(b.date));

            let runningBalance = loanSum;
            raw.forEach((p, idx) => {
                paidSum += p.amount;
                interestSum += p.interestPaid;
                runningBalance = Math.max(0, runningBalance - p.principalPaid);
                payments.push({
                    id: p.id || idx + 1,
                    date: p.date,
                    amount: p.amount,
                    interestPaid: p.interestPaid,
                    balanceAfter: runningBalance,
                });
            });
        }

        return {
            totalLoan: loanSum,
            totalPaid: paidSum,
            totalInterest: interestSum,
            totalBalance: Math.max(0, balanceSum),
            isPaid: balanceSum <= 0 && (paidSum > 0 || loanSum === 0),
            paymentsList: payments,
            itemsText: itemNames.join(", "),
        };
    }, [history]);

    const handlePrint = () => {
        window.print();
    };

    return (
        <div className="pb-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
            <div className="pb-modal">
                {/* Print Title Bar (Only visible when printed) */}
                <div className="pb-print-header">
                    <h2>MAHAKALI JEWELLERS</h2>
                    <p>{t("modals.customerHistory.statementTitle", "Customer Loan Passbook Statement")}</p>
                </div>

                {/* Header */}
                <div className="pb-header">
                    <div>
                        <div className="pb-cust-name-row">
                            <h2 className="pb-cust-name">{history?.customer_name || customer.name}</h2>
                            <span className={`pb-status-tag ${isPaid ? "cleared" : "pending"}`}>
                                {isPaid
                                    ? t("modals.customerHistory.paidSettled", "✓ Paid & Settled")
                                    : t("modals.customerHistory.paymentPending", "● Payment Pending")}
                            </span>
                        </div>
                        <div className="pb-cust-details">
                            {(history?.mobile || customer.mobile) && (
                                <span>{t("modals.customerHistory.mobile", "Mobile:")} <strong>{history?.mobile || customer.mobile}</strong></span>
                            )}
                            {history?.address && (
                                <span>{t("modals.customerHistory.address", "Address:")} <strong>{history.address}</strong></span>
                            )}
                            {itemsText && (
                                <span>{t("modals.customerHistory.pledged", "Pledged:")} <strong>{itemsText}</strong></span>
                            )}
                        </div>
                    </div>

                    <div className="pb-actions no-print">
                        <button className="pb-btn-print" onClick={handlePrint} type="button">
                            {t("modals.customerHistory.printPassbook", "🖨️ Print Passbook")}
                        </button>
                        <button className="pb-btn-close" onClick={onClose} type="button">
                            ✕
                        </button>
                    </div>
                </div>

                {/* Body */}
                <div className="pb-body">
                    {loading && (
                        <div className="pb-message">
                            {t("modals.customerHistory.loading", "Loading passbook history...")}
                        </div>
                    )}

                    {error && (
                        <div className="pb-error">
                            ⚠️ {error}
                        </div>
                    )}

                    {!loading && !error && history && (
                        <>
                            {/* 3 Simple Big Numbers */}
                            <div className="pb-cards-grid">
                                <div className="pb-card">
                                    <span className="pb-card-label">{t("modals.customerHistory.totalLoanAmount", "Total Loan Amount")}</span>
                                    <span className="pb-card-value loan">₹{fmt(totalLoan)}</span>
                                </div>
                                <div className="pb-card">
                                    <span className="pb-card-label">{t("modals.customerHistory.totalAmountPaid", "Total Amount Paid")}</span>
                                    <span className="pb-card-value paid">₹{fmt(totalPaid)}</span>
                                </div>
                                <div className={`pb-card ${isPaid ? "card-cleared" : "card-due"}`}>
                                    <span className="pb-card-label">{t("modals.customerHistory.remainingBalance", "Remaining Balance")}</span>
                                    <span className="pb-card-value balance">
                                        {isPaid ? t("modals.customerHistory.clearedZero", "₹0.00 (Cleared)") : `₹${fmt(totalBalance)}`}
                                    </span>
                                </div>
                            </div>

                            {/* Passbook Table */}
                            <div className="pb-table-wrap">
                                {paymentsList.length === 0 ? (
                                    <div className="pb-empty">
                                        {t("modals.customerHistory.noPayments", "No payments recorded yet.")}
                                    </div>
                                ) : (
                                    <table className="pb-table">
                                        <thead>
                                            <tr>
                                                <th style={{ width: "50px" }}>#</th>
                                                <th style={{ width: "130px" }}>{t("modals.customerHistory.paymentDate", "Payment Date")}</th>
                                                <th className="align-right">{t("modals.customerHistory.paidCash", "Paid Amount (Cash)")}</th>
                                                <th className="align-right">{t("modals.customerHistory.interestIncluded", "Interest Included")}</th>
                                                <th className="align-right">{t("modals.customerHistory.remainingBalance", "Remaining Balance")}</th>
                                                <th className="align-center" style={{ width: "90px" }}>{t("modals.customerHistory.status", "Status")}</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {paymentsList.map((p, idx) => (
                                                <tr key={p.id || idx}>
                                                    <td className="align-center font-bold text-muted">
                                                        {idx + 1}
                                                    </td>
                                                    <td className="pb-td-date">
                                                        {formatDate(p.date)}
                                                    </td>
                                                    <td className="align-right pb-td-amount">
                                                        ₹{fmt(p.amount)}
                                                    </td>
                                                    <td className="align-right pb-td-interest">
                                                        ₹{fmt(p.interestPaid)}
                                                    </td>
                                                    <td className="align-right pb-td-balance">
                                                        {p.balanceAfter <= 0 ? "₹0.00" : `₹${fmt(p.balanceAfter)}`}
                                                    </td>
                                                    <td className="align-center">
                                                        <span className="pb-tag-paid">{t("modals.customerHistory.paidTag", "Paid")}</span>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                        <tfoot>
                                            <tr className="pb-total-row">
                                                <td colSpan={2} className="pb-total-label">{t("modals.customerHistory.total", "Total")}</td>
                                                <td className="align-right pb-total-amount">₹{fmt(totalPaid)}</td>
                                                <td className="align-right pb-total-interest">₹{fmt(totalInterest)}</td>
                                                <td className="align-right pb-total-balance">
                                                    {isPaid ? "₹0.00" : `₹${fmt(totalBalance)}`}
                                                </td>
                                                <td className="align-center">
                                                    <span className={`pb-status-badge ${isPaid ? "cleared" : "pending"}`}>
                                                        {isPaid ? t("modals.customerHistory.clearedTag", "Cleared") : t("modals.customerHistory.activeTag", "Active")}
                                                    </span>
                                                </td>
                                            </tr>
                                        </tfoot>
                                    </table>
                                )}
                            </div>
                        </>
                    )}
                </div>

                {/* Footer */}
                <div className="pb-footer no-print">
                    <div className="pb-footer-status">
                        {t("modals.customerHistory.accountStatus", "Account Status:")} &nbsp;
                        <strong className={isPaid ? "text-cleared" : "text-pending"}>
                            {isPaid
                                ? t("modals.customerHistory.fullyPaid", "Fully Paid & Account Cleared")
                                : `${t("modals.customerHistory.paymentPendingAmt", "Payment Pending:")} ₹${fmt(totalBalance)} ${t("modals.customerHistory.dueSuffix", "Due")}`}
                        </strong>
                    </div>
                    <button className="pb-btn-close-footer" onClick={onClose} type="button">
                        {t("common.close", "Close")}
                    </button>
                </div>
            </div>
        </div>
    );
}

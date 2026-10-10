import { useState, useEffect } from "react";
import { getCustomerHistoryApi } from "../../service/customerService";
import "./CustomerHistoryModal.css";

export default function CustomerHistoryModal({ customer, onClose }) {
    const [history, setHistory] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [expandedItems, setExpandedItems] = useState({});

    useEffect(() => {
        const fetchHistory = async () => {
            setLoading(true);
            setError(null);
            try {
                const data = await getCustomerHistoryApi(customer.id);
                setHistory(data);
                // Auto-expand all items
                const initial = {};
                (data.items || []).forEach((item, idx) => {
                    initial[idx] = true;
                });
                setExpandedItems(initial);
            } catch (err) {
                console.error("Failed to fetch customer history:", err);
                setError(err.response?.data?.detail || "Failed to load customer history.");
            } finally {
                setLoading(false);
            }
        };
        fetchHistory();
    }, [customer.id]);

    const toggleItem = (idx) => {
        setExpandedItems(prev => ({ ...prev, [idx]: !prev[idx] }));
    };

    const fmt = (val) =>
        Number(val || 0).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        });

    const totalPaymentsMade = (item) => {
        let total = 0;
        (item.loans || []).forEach(loan => {
            (loan.payments || []).forEach(p => {
                total += p.amount || 0;
            });
        });
        return total;
    };

    return (
        <div className="ch-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
            <div className="ch-modal-container">
                {/* Header */}
                <div className="ch-header">
                    <div className="ch-header-left">
                        <div className="ch-header-icon">📜</div>
                        <div>
                            <h2 className="ch-title">Transaction History</h2>
                            <p className="ch-subtitle">
                                {history?.customer_name || customer.name}
                                {(history?.mobile || customer.mobile) && (
                                    <span className="ch-mobile"> · 📞 {history?.mobile || customer.mobile}</span>
                                )}
                            </p>
                        </div>
                    </div>
                    <button className="ch-close-btn" onClick={onClose} title="Close">✕</button>
                </div>

                {/* Body */}
                <div className="ch-body">
                    {loading && (
                        <div className="ch-loading">
                            <div className="ch-spinner" />
                            <span>Loading transaction history...</span>
                        </div>
                    )}

                    {error && (
                        <div className="ch-error-box">
                            ⚠️ {error}
                        </div>
                    )}

                    {!loading && !error && history && (
                        <>
                            {/* Summary strip */}
                            <div className="ch-summary-strip">
                                <div className="ch-summary-chip">
                                    <span className="ch-summary-label">Total Items</span>
                                    <strong className="ch-summary-value">{history.items?.length || 0}</strong>
                                </div>
                                <div className="ch-summary-chip">
                                    <span className="ch-summary-label">Total Loans</span>
                                    <strong className="ch-summary-value">
                                        {history.items?.reduce((acc, it) => acc + (it.loans?.length || 0), 0) || 0}
                                    </strong>
                                </div>
                                <div className="ch-summary-chip">
                                    <span className="ch-summary-label">Total Payments</span>
                                    <strong className="ch-summary-value">
                                        {history.items?.reduce((acc, it) =>
                                            acc + (it.loans?.reduce((a, l) => a + (l.payments?.length || 0), 0) || 0), 0) || 0}
                                    </strong>
                                </div>
                                <div className="ch-summary-chip highlight">
                                    <span className="ch-summary-label">Total Paid</span>
                                    <strong className="ch-summary-value">
                                        ₹{fmt(history.items?.reduce((acc, it) => acc + totalPaymentsMade(it), 0) || 0)}
                                    </strong>
                                </div>
                            </div>

                            {/* Items */}
                            {history.items?.length === 0 && (
                                <div className="ch-empty">
                                    <span>No loan records found for this customer.</span>
                                </div>
                            )}

                            {history.items?.map((item, idx) => (
                                <div key={`${item.item_type}-${item.item_id}`} className="ch-item-card">
                                    {/* Item Header */}
                                    <div
                                        className="ch-item-header"
                                        onClick={() => toggleItem(idx)}
                                    >
                                        <div className="ch-item-header-left">
                                            <span className={`ch-metal-badge ${item.item_type === "silver" ? "silver" : "gold"}`}>
                                                {item.item_type === "silver" ? "Silver" : "Gold"}
                                            </span>
                                            <div>
                                                <span className="ch-item-name">{item.item_name}</span>
                                                <span className="ch-item-meta">
                                                    Pledged: {item.pledge_date || "—"} · Original Loan: ₹{fmt(item.actual_loan_amount)}
                                                </span>
                                            </div>
                                        </div>
                                        <div className="ch-item-header-right">
                                            <span className={`ch-item-status ${item.is_active ? "active" : "inactive"}`}>
                                                {item.is_active ? "Active" : "Deleted"}
                                            </span>
                                            <span className="ch-chevron">{expandedItems[idx] ? "▲" : "▼"}</span>
                                        </div>
                                    </div>

                                    {/* Loans */}
                                    {expandedItems[idx] && (
                                        <div className="ch-loans-section">
                                            {item.loans?.length === 0 && (
                                                <p className="ch-no-loans">No loan accounts found.</p>
                                            )}

                                            {item.loans?.map((loan) => (
                                                <div key={loan.loan_id} className="ch-loan-block">
                                                    {/* Loan info row */}
                                                    <div className="ch-loan-info-row">
                                                        <span className={`ch-loan-type-tag ${loan.loan_type === "PARENT" ? "parent" : "child"}`}>
                                                            {loan.loan_type}
                                                            {loan.sequence_no > 0 ? ` #${loan.sequence_no}` : ""}
                                                        </span>
                                                        <span className="ch-loan-detail">
                                                            Principal: <strong>₹{fmt(loan.principal_amount)}</strong>
                                                        </span>
                                                        <span className="ch-loan-detail">
                                                            Outstanding: <strong>₹{fmt(loan.outstanding_principal)}</strong>
                                                        </span>
                                                        <span className="ch-loan-detail">
                                                            Rate: <strong className="ch-gold-text">{loan.interest_rate}%</strong>
                                                        </span>
                                                        <span className="ch-loan-detail">
                                                            Start: <strong>{loan.start_date}</strong>
                                                        </span>
                                                        <span className={`ch-loan-status-pill ${loan.status === "CLOSED" ? "closed" : "open"}`}>
                                                            {loan.status === "CLOSED" ? "✓ PAID" : "● OPEN"}
                                                        </span>
                                                    </div>

                                                    {/* Payment Table */}
                                                    {loan.payments?.length > 0 ? (
                                                        <div className="ch-payments-wrapper">
                                                            <table className="ch-payments-table">
                                                                <thead>
                                                                    <tr>
                                                                        <th>#</th>
                                                                        <th>Payment Date</th>
                                                                        <th>Total Amount</th>
                                                                        <th>Interest Paid</th>
                                                                        <th>Principal Paid</th>
                                                                    </tr>
                                                                </thead>
                                                                <tbody>
                                                                    {loan.payments.map((payment, pIdx) => (
                                                                        <tr key={payment.id} className="ch-payment-row">
                                                                            <td className="ch-td-seq">{pIdx + 1}</td>
                                                                            <td className="ch-td-date">{payment.payment_date}</td>
                                                                            <td className="ch-td-amount">₹{fmt(payment.amount)}</td>
                                                                            <td className="ch-td-interest">₹{fmt(payment.interest_paid)}</td>
                                                                            <td className="ch-td-principal">₹{fmt(payment.principal_paid)}</td>
                                                                        </tr>
                                                                    ))}
                                                                </tbody>
                                                                <tfoot>
                                                                    <tr className="ch-payment-total-row">
                                                                        <td colSpan={2} className="ch-td-total-label">Total Paid</td>
                                                                        <td className="ch-td-total-amount">
                                                                            ₹{fmt(loan.payments.reduce((a, p) => a + (p.amount || 0), 0))}
                                                                        </td>
                                                                        <td className="ch-td-total-interest">
                                                                            ₹{fmt(loan.payments.reduce((a, p) => a + (p.interest_paid || 0), 0))}
                                                                        </td>
                                                                        <td className="ch-td-total-principal">
                                                                            ₹{fmt(loan.payments.reduce((a, p) => a + (p.principal_paid || 0), 0))}
                                                                        </td>
                                                                    </tr>
                                                                </tfoot>
                                                            </table>
                                                        </div>
                                                    ) : (
                                                        <p className="ch-no-payments">No payments recorded for this loan.</p>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </>
                    )}
                </div>

                {/* Footer */}
                <div className="ch-footer">
                    <button className="ch-close-footer-btn" onClick={onClose}>
                        Close History
                    </button>
                </div>
            </div>
        </div>
    );
}

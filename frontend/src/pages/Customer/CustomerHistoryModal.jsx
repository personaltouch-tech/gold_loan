import { useState, useEffect, useMemo } from "react";
import { getCustomerHistoryApi } from "../../service/customerService";
import goldSymbolImg from "../../assets/gold_symbol.png";
import silverSymbolImg from "../../assets/silver_symbol.png";
import "./CustomerHistoryModal.css";

export default function CustomerHistoryModal({ customer, onClose }) {
    const [history, setHistory] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        const fetchHistory = async () => {
            setLoading(true);
            setError(null);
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
    }, [customer.id]);

    const fmt = (val) =>
        Number(val || 0).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        });

    // Calculate all customer ledger summaries & payments
    const {
        totalLoan,
        totalPaid,
        totalInterest,
        totalPrincipal,
        totalBalance,
        isPaid,
        paymentsList,
        itemsList,
    } = useMemo(() => {
        if (!history || !history.items) {
            return {
                totalLoan: 0,
                totalPaid: 0,
                totalInterest: 0,
                totalPrincipal: 0,
                totalBalance: 0,
                isPaid: true,
                paymentsList: [],
                itemsList: [],
            };
        }

        let loanSum = 0;
        let balanceSum = 0;
        let paidSum = 0;
        let interestSum = 0;
        let principalSum = 0;
        const payments = [];
        const items = [];

        history.items.forEach(item => {
            const loans = item.loans || [];
            let itemLoanAmt = 0;
            let itemBalance = 0;

            if (loans.length > 0) {
                loans.forEach(loan => {
                    itemLoanAmt += Number(loan.principal_amount || 0);
                    itemBalance += Number(loan.outstanding_principal || 0);

                    (loan.payments || []).forEach(p => {
                        const pAmount = Number(p.amount || 0);
                        const pInterest = Number(p.interest_paid || 0);
                        const pPrincipal = Number(p.principal_paid || 0);

                        paidSum += pAmount;
                        interestSum += pInterest;
                        principalSum += pPrincipal;

                        payments.push({
                            id: p.id,
                            date: p.payment_date,
                            amount: pAmount,
                            interestPaid: pInterest,
                            principalPaid: pPrincipal,
                            itemName: item.item_name,
                            itemType: item.item_type,
                        });
                    });
                });
            } else {
                itemLoanAmt = Number(item.actual_loan_amount || 0);
            }

            loanSum += itemLoanAmt;
            balanceSum += itemBalance;

            items.push({
                name: item.item_name,
                type: item.item_type,
                pledgeDate: item.pledge_date,
                loanAmount: itemLoanAmt,
                isClosed: itemBalance <= 0,
            });
        });

        // Sort payments chronologically
        payments.sort((a, b) => new Date(a.date) - new Date(b.date));

        // Calculate running remaining balance after each payment
        let runningBalance = loanSum;
        const paymentsWithBalance = payments.map(p => {
            runningBalance = Math.max(0, runningBalance - p.principalPaid);
            return {
                ...p,
                balanceAfter: runningBalance,
            };
        });

        return {
            totalLoan: loanSum,
            totalPaid: paidSum,
            totalInterest: interestSum,
            totalPrincipal: principalSum,
            totalBalance: Math.max(0, balanceSum),
            isPaid: balanceSum <= 0 && (paidSum > 0 || loanSum === 0),
            paymentsList: paymentsWithBalance,
            itemsList: items,
        };
    }, [history]);

    const handlePrint = () => {
        window.print();
    };

    return (
        <div className="ch-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
            <div className="ch-modal-container">
                {/* Print Title (Only shows in print) */}
                <div className="ch-print-title-bar">
                    <h2>MAHAKALI JEWELLERS</h2>
                    <p>Customer Payment History</p>
                </div>

                {/* Header */}
                <div className="ch-header">
                    <div>
                        <h2 className="ch-title">Customer History</h2>
                        <div className="ch-subtitle">
                            <span className="ch-cust-name">{history?.customer_name || customer.name}</span>
                            {(history?.mobile || customer.mobile) && (
                                <span className="ch-cust-mobile"> | {history?.mobile || customer.mobile}</span>
                            )}
                            {history?.address && (
                                <span className="ch-cust-addr"> | {history.address}</span>
                            )}
                        </div>
                    </div>
                    <div className="ch-header-actions">
                        <button className="ch-btn-print" onClick={handlePrint} type="button">
                            Print
                        </button>
                        <button className="ch-btn-close" onClick={onClose} type="button">
                            ✕
                        </button>
                    </div>
                </div>

                {/* Body */}
                <div className="ch-body">
                    {loading && (
                        <div className="ch-loading">
                            <span>Loading...</span>
                        </div>
                    )}

                    {error && (
                        <div className="ch-error-box">
                            {error}
                        </div>
                    )}

                    {!loading && !error && history && (
                        <>
                            {/* Simple Summary Cards */}
                            <div className="ch-summary-row">
                                <div className="ch-summary-box">
                                    <span className="ch-sum-label">Loan Amount</span>
                                    <strong className="ch-sum-val">₹{fmt(totalLoan)}</strong>
                                </div>
                                <div className="ch-summary-box">
                                    <span className="ch-sum-label">Interest Paid</span>
                                    <strong className="ch-sum-val interest">₹{fmt(totalInterest)}</strong>
                                </div>
                                <div className="ch-summary-box">
                                    <span className="ch-sum-label">Principal Paid</span>
                                    <strong className="ch-sum-val principal">₹{fmt(totalPrincipal)}</strong>
                                </div>
                                <div className="ch-summary-box highlight">
                                    <span className="ch-sum-label">Total Paid</span>
                                    <strong className="ch-sum-val total">₹{fmt(totalPaid)}</strong>
                                </div>
                                <div className={`ch-summary-box ${isPaid ? "cleared" : "due"}`}>
                                    <span className="ch-sum-label">Balance</span>
                                    <strong className="ch-sum-val balance">
                                        {isPaid ? "₹0.00 (Paid)" : `₹${fmt(totalBalance)}`}
                                    </strong>
                                </div>
                            </div>

                            {/* Pledged Items Info */}
                            {itemsList.length > 0 && (
                                <div className="ch-items-bar">
                                    <span className="ch-items-title">Pledged Items:</span>
                                    {itemsList.map((item, idx) => {
                                        const isSilver = item.type === "silver";
                                        const metalSymbol = isSilver ? silverSymbolImg : goldSymbolImg;
                                        return (
                                            <span key={idx} className={`ch-item-chip ${isSilver ? "silver-chip" : "gold-chip"}`}>
                                                <img 
                                                    src={metalSymbol} 
                                                    alt={isSilver ? "Silver" : "Gold"} 
                                                    className="ch-item-metal-icon" 
                                                />
                                                <strong className="ch-item-name">{item.name}</strong>
                                                <span className="ch-item-type-label">({isSilver ? "Silver" : "Gold"})</span>
                                                <span className="ch-item-loan-val"> - Loan: ₹{fmt(item.loanAmount)}</span>
                                                <span className={`ch-chip-status ${item.isClosed ? "closed" : "active"}`}>
                                                    {item.isClosed ? " • Paid" : " • Active"}
                                                </span>
                                            </span>
                                        );
                                    })}
                                </div>
                            )}

                            {/* Payments Table */}
                            <div className="ch-table-wrap">
                                {paymentsList.length === 0 ? (
                                    <div className="ch-empty">
                                        <span>No payments recorded for this customer.</span>
                                    </div>
                                ) : (
                                    <table className="ch-table">
                                        <thead>
                                            <tr>
                                                <th>#</th>
                                                <th>Date</th>
                                                <th>Item</th>
                                                <th className="align-right">Interest Paid</th>
                                                <th className="align-right">Principal Paid</th>
                                                <th className="align-right">Total Paid</th>
                                                <th className="align-right">Balance</th>
                                                <th className="align-center">Status</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {paymentsList.map((p, idx) => (
                                                <tr key={p.id || idx}>
                                                    <td className="ch-td-num">{idx + 1}</td>
                                                    <td className="ch-td-date">{p.date}</td>
                                                    <td className="ch-td-item">
                                                        <div className="ch-table-item-cell">
                                                            <img 
                                                                src={p.itemType === "silver" ? silverSymbolImg : goldSymbolImg} 
                                                                alt={p.itemType === "silver" ? "Silver" : "Gold"} 
                                                                className="ch-td-metal-icon" 
                                                                title={p.itemType === "silver" ? "Silver Loan Item" : "Gold Loan Item"}
                                                            />
                                                            <span>{p.itemName}</span>
                                                            <span className={`ch-metal-pill ${p.itemType === "silver" ? "silver" : "gold"}`}>
                                                                {p.itemType === "silver" ? "Silver" : "Gold"}
                                                            </span>
                                                        </div>
                                                    </td>
                                                    <td className="align-right ch-td-interest">₹{fmt(p.interestPaid)}</td>
                                                    <td className="align-right ch-td-principal">₹{fmt(p.principalPaid)}</td>
                                                    <td className="align-right ch-td-total">₹{fmt(p.amount)}</td>
                                                    <td className="align-right ch-td-balance">
                                                        {p.balanceAfter <= 0 ? "₹0.00" : `₹${fmt(p.balanceAfter)}`}
                                                    </td>
                                                    <td className="align-center">
                                                        <span className="ch-tag-paid">Paid</span>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                        <tfoot>
                                            <tr className="ch-total-row">
                                                <td colSpan={3} className="ch-total-title">Total</td>
                                                <td className="align-right ch-td-interest">₹{fmt(totalInterest)}</td>
                                                <td className="align-right ch-td-principal">₹{fmt(totalPrincipal)}</td>
                                                <td className="align-right ch-td-total">₹{fmt(totalPaid)}</td>
                                                <td className="align-right ch-td-balance">
                                                    {isPaid ? "₹0.00" : `₹${fmt(totalBalance)}`}
                                                </td>
                                                <td className="align-center">
                                                    <span className={`ch-status-badge ${isPaid ? "badge-paid" : "badge-due"}`}>
                                                        {isPaid ? "Cleared" : "Active"}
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
                <div className="ch-footer">
                    <div className="ch-footer-status">
                        <span>Account Status: </span>
                        <strong className={isPaid ? "text-green" : "text-amber"}>
                            {isPaid ? "Paid & Cleared" : "Payment Pending"}
                        </strong>
                    </div>
                    <div className="ch-footer-actions">
                        <button className="ch-btn-print" onClick={handlePrint} type="button">
                            Print
                        </button>
                        <button className="ch-btn-close-footer" onClick={onClose} type="button">
                            Close
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

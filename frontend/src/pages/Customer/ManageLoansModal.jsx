import { useState, useEffect, useCallback } from "react";
import { useAuth } from "../../context/AuthContext";
import {
    getLoanStackApi,
    addChildLoanApi,
    makeLoanPaymentApi,
    updateLoanApi,
    deleteChildLoanApi
} from "../../service/customerService";
import { sanitizeDecimal } from "../../utils/validation";
import SplitNumber from "../../components/Common/SplitNumber";
import { handleFormEnterNavigation } from "../../utils/formKeyboardNav";
import { formatLoanDuration } from "../../utils/duration";
import goldSymbolImg from "../../assets/gold_symbol.png";
import silverSymbolImg from "../../assets/silver_symbol.png";
import "../addcustomer/AddCustomer.css";
import "./ManageLoansModal.css";

export default function ManageLoansModal({ item, customer, onClose, onSuccess, onDeleteItem, isDummyMode }) {
    const { simulationDate } = useAuth();

    const [loanStack, setLoanStack] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [actionError, setActionError] = useState(null);
    const [actionSuccess, setActionSuccess] = useState(null);

    // Add Child Loan Form States
    const [kistAmount, setKistAmount] = useState("");
    const [kistRate, setKistRate] = useState("2.0");
    const [kistDate, setKistDate] = useState(simulationDate || new Date().toISOString().split("T")[0]);

    // Repayment Form States
    const [payAmount, setPayAmount] = useState("");
    const [payDate, setPayDate] = useState(simulationDate || new Date().toISOString().split("T")[0]);

    // Edit Loan Form States
    const [editingLoan, setEditingLoan] = useState(null);
    const [editPrincipal, setEditPrincipal] = useState("");
    const [editOutstanding, setEditOutstanding] = useState("");
    const [editRate, setEditRate] = useState("2.0");
    const [editStartDate, setEditStartDate] = useState("");
    const [editStatus, setEditStatus] = useState("OPEN");

    // Active sub-tab: 'view' | 'add' | 'pay' | 'edit'
    const [activeTab, setActiveTab] = useState("view");

    const fetchLoanStack = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            if (isDummyMode) {
                // Return a mock loan stack
                const mockLoanStack = {
                    item_id: item.id,
                    item_type: item.item_type || "gold",
                    loans: [
                        {
                            id: 99001,
                            parent_id: null,
                            loan_type: "PARENT",
                            principal_amount: item.calculations?.loan_amount || 5000,
                            outstanding_principal: item.status === "Completed" ? 0 : (item.calculations?.loan_amount || 5000),
                            interest_rate: 2.0,
                            start_date: item.pledge_date || "2023-01-01",
                            status: item.status === "Completed" ? "CLOSED" : "OPEN",
                            elapsed_months: item.calculations?.elapsed_months || 1,
                            accrued_interest: item.calculations?.total_interest || 0,
                            recoverable_amount: item.calculations?.recoverable_amount || 0
                        }
                    ]
                };
                setLoanStack(mockLoanStack);
            } else {
                const targetDate = (activeTab === "pay" && payDate) ? payDate : simulationDate;
                const data = await getLoanStackApi(item.item_type || "gold", item.id, targetDate);
                setLoanStack(data);
            }
        } catch (err) {
            console.error("Failed to load loan stack:", err);
            setError(err.response?.data?.detail || "Failed to load loan stack details.");
        } finally {
            setLoading(false);
        }
    }, [isDummyMode, item, simulationDate, activeTab, payDate]);

    useEffect(() => {
        fetchLoanStack();
    }, [fetchLoanStack]);

    // Make sure dates update if simulationDate changes
    useEffect(() => {
        if (simulationDate) {
            setKistDate(simulationDate);
            setPayDate(simulationDate);
        }
    }, [simulationDate]);

    const handleAddKist = async (e) => {
        e.preventDefault();
        setActionError(null);
        setActionSuccess(null);

        if (!kistAmount || parseFloat(kistAmount) <= 0) {
            setActionError("Please enter a valid loan amount.");
            return;
        }

        try {
            if (isDummyMode) {
                const newChild = {
                    id: Math.floor(Math.random() * 100000),
                    parent_id: 99001,
                    loan_type: "CHILD",
                    principal_amount: parseFloat(kistAmount),
                    outstanding_principal: parseFloat(kistAmount),
                    interest_rate: parseFloat(kistRate),
                    start_date: kistDate,
                    status: "OPEN",
                    elapsed_months: 0,
                    accrued_interest: 0,
                    recoverable_amount: parseFloat(kistAmount)
                };
                setLoanStack(prev => ({
                    ...prev,
                    loans: [...prev.loans, newChild]
                }));
                setActionSuccess("Simulated: Kist / Child loan added successfully!");
                setKistAmount("");
                setActiveTab("view");
            } else {
                await addChildLoanApi({
                    item_id: item.id,
                    item_type: item.item_type || "gold",
                    amount: parseFloat(kistAmount),
                    interest_rate: parseFloat(kistRate),
                    start_date: kistDate || null
                });
                setActionSuccess("Kist / Child loan added successfully!");
                setKistAmount("");
                await fetchLoanStack();
                setActiveTab("view");
                if (onSuccess) onSuccess();
            }
        } catch (err) {
            console.error("Failed to add child loan:", err);
            setActionError(err.response?.data?.detail || "Failed to add child loan.");
        }
    };

    const handlePayment = async (e) => {
        e.preventDefault();
        setActionError(null);
        setActionSuccess(null);

        if (!payAmount || parseFloat(payAmount) <= 0) {
            setActionError("Please enter a valid payment amount.");
            return;
        }

        const targetLoan = loanStack?.loans?.find(l => l.loan_type === "PARENT");
        if (!targetLoan) {
            setActionError("Parent loan not found in stack to apply payment.");
            return;
        }

        try {
            if (isDummyMode) {
                setActionSuccess(`Simulated payment of ₹${parseFloat(payAmount).toLocaleString("en-IN")} processed successfully!`);
                setPayAmount("");
                setLoanStack(prev => {
                    const updatedLoans = prev.loans.map(l => {
                        if (l.loan_type === "PARENT") {
                            const newOutstanding = Math.max(0, l.outstanding_principal - parseFloat(payAmount));
                            return {
                                ...l,
                                outstanding_principal: newOutstanding,
                                status: newOutstanding === 0 ? "CLOSED" : "OPEN"
                            };
                        }
                        return l;
                    });
                    return { ...prev, loans: updatedLoans };
                });
                setActiveTab("view");
            } else {
                const res = await makeLoanPaymentApi({
                    loan_id: targetLoan.id,
                    amount: parseFloat(payAmount),
                    payment_date: payDate || null
                });

                setActionSuccess(`Payment of ₹${res.total_payment.toLocaleString("en-IN")} processed successfully! Allocated Interest: ₹${res.interest_paid.toLocaleString("en-IN")}, Allocated Principal: ₹${res.principal_paid.toLocaleString("en-IN")}`);
                setPayAmount("");
                await fetchLoanStack();
                setActiveTab("view");
                if (onSuccess) onSuccess();
            }
        } catch (err) {
            console.error("Repayment failed:", err);
            setActionError(err.response?.data?.detail || "Repayment failed.");
        }
    };

    const handleStartEdit = (loan) => {
        setEditingLoan(loan);
        setEditPrincipal(loan.principal_amount.toString());
        setEditOutstanding(loan.outstanding_principal.toString());
        setEditRate(loan.interest_rate.toString());
        setEditStartDate(loan.start_date);
        setEditStatus(loan.status);
        setActiveTab("edit");
    };

    const handleUpdateLoan = async (e) => {
        e.preventDefault();
        setActionError(null);
        setActionSuccess(null);

        if (!editPrincipal || parseFloat(editPrincipal) <= 0) {
            setActionError("Please enter a valid principal amount.");
            return;
        }
        if (parseFloat(editOutstanding) < 0) {
            setActionError("Outstanding principal cannot be negative.");
            return;
        }

        try {
            if (isDummyMode) {
                setActionSuccess("Simulated: Loan account updated successfully!");
                setEditingLoan(null);
                setLoanStack(prev => {
                    const updatedLoans = prev.loans.map(l => {
                        if (l.id === editingLoan.id) {
                            return {
                                ...l,
                                principal_amount: parseFloat(editPrincipal),
                                outstanding_principal: parseFloat(editOutstanding),
                                interest_rate: parseFloat(editRate),
                                start_date: editStartDate,
                                status: editStatus
                            };
                        }
                        return l;
                    });
                    return { ...prev, loans: updatedLoans };
                });
                setActiveTab("view");
            } else {
                await updateLoanApi(editingLoan.id, {
                    principal_amount: parseFloat(editPrincipal),
                    outstanding_principal: parseFloat(editOutstanding),
                    interest_rate: parseFloat(editRate),
                    start_date: editStartDate,
                    status: editStatus
                });
                setActionSuccess("Loan account updated successfully!");
                setEditingLoan(null);
                await fetchLoanStack();
                setActiveTab("view");
                if (onSuccess) onSuccess();
            }
        } catch (err) {
            console.error("Failed to update loan account:", err);
            setActionError(err.response?.data?.detail || "Failed to update loan account.");
        }
    };

    const handleDeleteChildLoan = async (loan) => {
        if (!window.confirm(`Move Child Loan #${loan.sequence_no} (₹${Number(loan.principal_amount || 0).toLocaleString("en-IN")}) to History? You can recover it later from Customer History.`)) {
            return;
        }
        setActionError(null);
        setActionSuccess(null);
        try {
            if (isDummyMode) {
                setLoanStack(prev => ({
                    ...prev,
                    loans: prev.loans.filter(l => l.id !== loan.id)
                }));
                setActionSuccess(`Simulated: Child Loan #${loan.sequence_no} moved to History.`);
            } else {
                await deleteChildLoanApi(loan.id);
                setActionSuccess(`Child Loan #${loan.sequence_no} moved to History. You can recover it anytime from History.`);
                await fetchLoanStack();
                if (onSuccess) onSuccess();
            }
        } catch (err) {
            console.error("Failed to soft-delete child loan:", err);
            setActionError(err.response?.data?.detail || "Failed to delete child loan.");
        }
    };

    const isClosed = loanStack && (loanStack.total_outstanding <= 0 || loanStack.loans?.every(l => l.status === "CLOSED"));
    const availableAmount = loanStack?.available_amount || 0;
    const totalOutstanding = loanStack?.total_outstanding || 0;
    const isGoldSilver = item.item_type === "gold_silver";
    const isSilver = item.item_type === "silver";
    const metalSymbol = isSilver ? silverSymbolImg : goldSymbolImg;
    const metalLabel = isGoldSilver ? "Gold & Silver" : (isSilver ? "Silver" : "Gold");
    const resolvedCustomer = customer || item.customer || {};

    // Live calculation preview for the Edit Loan Account form
    const editPreview = (() => {
        const outP = parseFloat(editOutstanding) || 0;
        const rate = parseFloat(editRate) || 0;
        const monthlyInt = outP * (rate / 100.0);
        const refTodayStr = simulationDate || new Date().toISOString().split("T")[0];
        let daysElapsed = 0;
        if (editStartDate && refTodayStr) {
            const startD = new Date(editStartDate);
            const endD = new Date(refTodayStr);
            if (!isNaN(startD.getTime()) && !isNaN(endD.getTime())) {
                daysElapsed = Math.max(0, Math.round((endD - startD) / (1000 * 60 * 60 * 24)));
            }
        }
        const effectiveDays = Math.max(15, daysElapsed);
        const accruedInt = outP > 0 ? (monthlyInt * (effectiveDays / 30.0)) : 0;
        const recoverable = outP + accruedInt;
        return {
            monthlyInt: monthlyInt.toFixed(2),
            accruedInt: accruedInt.toFixed(2),
            recoverable: recoverable.toFixed(2),
            effectiveDays
        };
    })();

    const handleDeleteParentItem = () => {
        if (!onDeleteItem) return;
        if (window.confirm(`Move "${item.item_name}" to History (soft delete)? You can recover it anytime from Customer History.`)) {
            onDeleteItem(item);
        }
    };

    return (
        <div className="manage-loans-container">
            {/* Header */}
            <div className="manage-loans-header">
                <div className="manage-loans-title-group">
                    <div className="manage-loans-title-row">
                        <div className={`manage-loans-metal-avatar ${isSilver ? "silver" : "gold"}`} title={`${metalLabel} Loan`}>
                            <img 
                                src={metalSymbol} 
                                alt={`${metalLabel} Symbol`} 
                                className="manage-loans-metal-img"
                            />
                        </div>
                        <div className="manage-loans-title-text-wrap">
                            <h2 className="manage-loans-title">
                                <span>Loan Management: {item.item_name}</span>
                                <span className={`item-type-badge ${isSilver ? "silver" : "gold"}`}>
                                    <img 
                                        src={metalSymbol} 
                                        alt="" 
                                        className="item-type-badge-icon" 
                                    />
                                    {isGoldSilver ? "Gold & Silver Item" : (isSilver ? "Silver Item" : "Gold Item")}
                                </span>
                            </h2>
                            <p className="manage-loans-desc">
                                Pledge Account & Sub-Loan (Kist) Stack Ledger • {isGoldSilver ? "Combined Gold & Silver Loan" : (isSilver ? "Silver Collateral Loan" : "Gold Collateral Loan")}
                            </p>
                        </div>
                    </div>
                </div>
                <button type="button" className="modal-top-close-btn" onClick={onClose} title="Close">
                    &times;
                </button>
            </div>

            {/* Navigation Tabs */}
            <div className="manage-loans-tabs">
                <button
                    type="button"
                    className={`tab-btn ${activeTab === "view" ? "active" : ""}`}
                    onClick={() => { setActiveTab("view"); setActionError(null); setActionSuccess(null); }}
                >
                    View Loan Stack
                </button>
                <button
                    type="button"
                    className={`tab-btn ${activeTab === "add" ? "active" : ""}`}
                    onClick={() => {
                        if (!isClosed && availableAmount > 0) {
                            setActiveTab("add");
                            setActionError(null);
                            setActionSuccess(null);
                        }
                    }}
                    disabled={isClosed || availableAmount <= 0}
                    title={isClosed ? "Loan is closed. Cannot add new kist." : availableAmount <= 0 ? "No available limit for kist" : "Add Kist / Child Loan"}
                >
                    + Borrow Additional (Kist) {isClosed ? "(Closed)" : ""}
                </button>
                <button
                    type="button"
                    className={`tab-btn ${activeTab === "pay" ? "active" : ""}`}
                    onClick={() => {
                        if (totalOutstanding > 0) {
                            setActiveTab("pay");
                            setActionError(null);
                            setActionSuccess(null);
                        }
                    }}
                    disabled={totalOutstanding <= 0}
                    title={totalOutstanding <= 0 ? "Loan is already fully repaid" : "Make Repayment"}
                >
                    Repay / Payment {totalOutstanding <= 0 ? "(Paid)" : ""}
                </button>
                {activeTab === "edit" && (
                    <button type="button" className="tab-btn active">
                        Edit Loan Account
                    </button>
                )}
            </div>

            {/* Error notifications */}
            {error && (
                <div className="loan-notify-box notify-error">
                    ⚠️ {error}
                </div>
            )}

            {actionError && (
                <div className="loan-notify-box notify-error">
                    ⚠️ {actionError}
                </div>
            )}

            {actionSuccess && (
                <div className="loan-notify-box notify-success">
                    ✓ {actionSuccess}
                </div>
            )}

            {loading ? (
                <div style={{ display: "flex", justifyContent: "center", padding: "50px" }}>
                    <span style={{ fontSize: "0.95rem", color: "#c5a059" }}>Loading loan portfolio data...</span>
                </div>
            ) : (
                <>
                    {/* VIEW TAB */}
                    {activeTab === "view" && loanStack && (
                        <div>
                            {/* 2x2 Compact Summary Grid */}
                            <div className="summary-cards-grid">
                                {/* Row 1 - Col 1: Total Loan Given */}
                                <div className="summary-card card-principal">
                                    <div className="summary-card-header">
                                        <span className="summary-card-label">Total Loan Given</span>
                                        <span className="summary-card-badge badge-neutral">Given</span>
                                    </div>
                                    <div className="summary-card-value val-neutral">
                                        <SplitNumber prefix="₹" value={Number(loanStack.total_principal || 0).toFixed(2)} useGrouping={true} padDecimals={2} />
                                    </div>
                                    <span className="summary-card-sub">Total Disbursed Amount</span>
                                </div>

                                {/* Row 1 - Col 2: Remaining Loan Amount */}
                                <div className="summary-card card-outstanding">
                                    <div className="summary-card-header">
                                        <span className="summary-card-label">Remaining Loan Amount</span>
                                        <span className={`summary-card-badge ${loanStack.total_outstanding > 0 ? "badge-pending" : "badge-settled"}`}>
                                            {loanStack.total_outstanding > 0 ? "Remaining" : "Paid"}
                                        </span>
                                    </div>
                                    <div className="summary-card-value val-neutral">
                                        <SplitNumber prefix="₹" value={Number(loanStack.total_outstanding || 0).toFixed(2)} useGrouping={true} padDecimals={2} />
                                    </div>
                                    <span className="summary-card-sub">Remaining Principal</span>
                                </div>

                                {/* Row 2 - Col 1: Total Interest Due */}
                                <div className="summary-card card-interest">
                                    <div className="summary-card-header">
                                        <span className="summary-card-label">Total Interest Due</span>
                                        <span className="summary-card-badge badge-amber">Interest</span>
                                    </div>
                                    <div className="summary-card-value val-neutral">
                                        <SplitNumber prefix="₹" value={Number(loanStack.total_interest || 0).toFixed(2)} useGrouping={true} padDecimals={2} />
                                    </div>
                                    <span className="summary-card-sub">Unpaid Interest Amount</span>
                                </div>

                                {/* Row 2 - Col 2: HIGHLIGHTED Final Amount Card */}
                                <div className="summary-card card-total-highlight">
                                    <div className="summary-card-header">
                                        <span className="summary-card-label highlight-label">Final Amount</span>
                                        <span className={`summary-card-badge ${isSilver ? "badge-silver" : "badge-gold"}`}>
                                            <img src={metalSymbol} alt="" className="summary-metal-icon" />
                                            Total Due
                                        </span>
                                    </div>
                                    <div className="summary-card-value val-highlight">
                                        <SplitNumber prefix="₹" value={Number(loanStack.total_payable || 0).toFixed(2)} useGrouping={true} padDecimals={2} />
                                    </div>
                                    <span className="summary-card-sub" style={{ color: "#a1a1aa" }}>Loan + Interest Total</span>
                                </div>
                            </div>

                            {/* Loans Table (One View - Zero Side Scroll) */}
                            <div className="table-container-card">
                                <table className="loan-stack-table">
                                    <thead>
                                        <tr>
                                            <th>Type / Seq</th>
                                            <th>Loan Given</th>
                                            <th>Remaining</th>
                                            <th>Rate</th>
                                            <th>Start Date</th>
                                            <th>Elapsed</th>
                                            <th>Interest</th>
                                            <th>Final Amount</th>
                                            <th>Status</th>
                                            <th style={{ textAlign: "center" }}>Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {loanStack.loans.map((loan) => {
                                            const isLoanClosed = loan.status === "CLOSED";
                                            return (
                                                <tr key={loan.id} className={isLoanClosed ? "row-closed" : ""}>
                                                    <td>
                                                        <span className={`loan-type-tag ${loan.loan_type === "PARENT" ? "parent" : "child"}`}>
                                                            {loan.loan_type} {loan.sequence_no > 0 ? `#${loan.sequence_no}` : ""}
                                                        </span>
                                                    </td>
                                                    <td className="cell-num">
                                                        ₹{loan.principal_amount.toLocaleString("en-IN")}
                                                    </td>
                                                    <td className="cell-num">
                                                        ₹{loan.outstanding_principal.toLocaleString("en-IN")}
                                                    </td>
                                                    <td className="cell-gold">{loan.interest_rate}%</td>
                                                    <td className="cell-muted">{loan.start_date}</td>
                                                    <td className="cell-muted-sm">
                                                        {loan.status === "OPEN"
                                                            ? formatLoanDuration(loan)
                                                            : "-"}
                                                    </td>
                                                    <td className="cell-num">
                                                        ₹{loan.total_interest.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                    </td>
                                                    <td className="cell-num cell-payable">
                                                        ₹{loan.recoverable_amount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                    </td>
                                                    <td>
                                                        <span className={`status-pill ${isLoanClosed ? "paid-closed" : "pending-open"}`}>
                                                            <span className="status-dot"></span>
                                                            {isLoanClosed ? "PAID" : "PENDING"}
                                                        </span>
                                                    </td>
                                                    <td style={{ textAlign: "center" }}>
                                                        {isLoanClosed ? (
                                                            <span title="Closed loan cannot be edited" style={{ opacity: 0.4, cursor: "not-allowed" }}>
                                                                🔒
                                                            </span>
                                                        ) : (
                                                            <div style={{ display: "inline-flex", gap: "6px", alignItems: "center" }}>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleStartEdit(loan)}
                                                                    className="btn-table-edit"
                                                                    title="Edit Loan Details"
                                                                >
                                                                    Edit
                                                                </button>
                                                                {loan.loan_type === "CHILD" && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleDeleteChildLoan(loan)}
                                                                        className="btn-table-edit"
                                                                        style={{ backgroundColor: "rgba(239, 68, 68, 0.14)", color: "#ef4444", borderColor: "rgba(239, 68, 68, 0.35)" }}
                                                                        title="Soft delete child loan (moves to History)"
                                                                    >
                                                                        Delete
                                                                    </button>
                                                                )}
                                                            </div>
                                                        )}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* ADD KIST TAB */}
                    {activeTab === "add" && loanStack && (
                        <form onSubmit={handleAddKist} onKeyDown={handleFormEnterNavigation} className="manage-form-card">
                            <h3 className="form-header-title kist">
                                <img src={metalSymbol} alt="" className="form-title-metal-icon" />
                                Borrow Additional Amount (Kist / Child Loan)
                            </h3>

                            {/* Loan Limits Info Banner */}
                            <div className="info-banner" style={{ borderLeft: "4px solid #c5a059" }}>
                                <div className="info-banner-row">
                                    <span>Maximum Eligible Loan Limit:</span>
                                    <strong style={{ color: "#ffffff" }}>₹{loanStack.max_eligible_loan.toLocaleString("en-IN")}</strong>
                                </div>
                                <div className="info-banner-row">
                                    <span>Remaining Loan Amount:</span>
                                    <strong style={{ color: "#ffffff" }}>₹{loanStack.total_outstanding.toLocaleString("en-IN")}</strong>
                                </div>
                                <hr style={{ borderColor: "rgba(255,255,255,0.08)", margin: "4px 0" }} />
                                <div className="info-banner-row">
                                    <span style={{ fontWeight: "700" }}>Available Additional Limit:</span>
                                    <strong style={{ color: "#c5a059", fontSize: "1.05rem" }}>₹{loanStack.available_amount.toLocaleString("en-IN")}</strong>
                                </div>
                            </div>

                            <div className="form-grid-2">
                                <div className="form-group-custom">
                                    <label className="form-label-custom">Additional Amount (₹)</label>
                                    <input
                                        type="text"
                                        inputMode="decimal"
                                        placeholder="e.g. 20000"
                                        value={kistAmount}
                                        onChange={(e) => setKistAmount(sanitizeDecimal(e.target.value, 2))}
                                        className="form-input-custom"
                                        required
                                    />
                                </div>
                                <div className="form-group-custom">
                                    <label className="form-label-custom">Monthly Interest Rate (%)</label>
                                    <input
                                        type="text"
                                        inputMode="decimal"
                                        placeholder="2.0"
                                        value={kistRate}
                                        onChange={(e) => setKistRate(sanitizeDecimal(e.target.value, 2))}
                                        className="form-input-custom"
                                        required
                                    />
                                </div>
                            </div>

                            <div className="form-group-custom" style={{ marginBottom: "20px" }}>
                                <label className="form-label-custom">Start Date</label>
                                <input
                                    type="date"
                                    value={kistDate}
                                    onChange={(e) => setKistDate(e.target.value)}
                                    className="form-input-custom"
                                    required
                                />
                            </div>

                            <div className="form-actions-bar">
                                <button
                                    type="button"
                                    className="btn-secondary-custom"
                                    onClick={() => setActiveTab("view")}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="btn-primary-kist"
                                    disabled={loanStack.total_outstanding <= 0 || loanStack.available_amount <= 0}
                                >
                                    Confirm Kist Loan
                                </button>
                            </div>
                        </form>
                    )}

                    {/* REPAY TAB */}
                    {activeTab === "pay" && loanStack && (
                        <form onSubmit={handlePayment} onKeyDown={handleFormEnterNavigation} className="manage-form-card" noValidate>
                            <h3 className="form-header-title repay">
                                <img src={metalSymbol} alt="" className="form-title-metal-icon" />
                                Make Loan Repayment
                            </h3>

                            {/* Outstanding Debt Info Banner */}
                            <div className="info-banner" style={{ borderLeft: "4px solid #ef4444" }}>
                                <div className="info-banner-row">
                                    <span>Total Interest Due (To clear first):</span>
                                    <strong style={{ color: "#ffffff" }}>₹{loanStack.total_interest.toLocaleString("en-IN")}</strong>
                                </div>
                                <div className="info-banner-row">
                                    <span>Remaining Loan Amount:</span>
                                    <strong style={{ color: "#ffffff" }}>₹{loanStack.total_outstanding.toLocaleString("en-IN")}</strong>
                                </div>
                                <hr style={{ borderColor: "rgba(255,255,255,0.08)", margin: "4px 0" }} />
                                <div className="info-banner-row">
                                    <span style={{ fontWeight: "700" }}>Final Amount Payable:</span>
                                    <strong style={{ color: "#ef4444", fontSize: "1.12rem", fontWeight: "800" }}>₹{loanStack.total_payable.toLocaleString("en-IN")}</strong>
                                </div>
                            </div>

                            <div className="form-grid-2">
                                <div className="form-group-custom">
                                    <label className="form-label-custom">Amount to Pay (₹)</label>
                                    <input
                                        type="text"
                                        inputMode="decimal"
                                        placeholder={`Min: ₹${loanStack.total_interest}`}
                                        value={payAmount}
                                        onChange={(e) => setPayAmount(sanitizeDecimal(e.target.value, 2))}
                                        className="form-input-custom"
                                        required
                                    />
                                    <span style={{ fontSize: "0.78rem", color: "#f59e0b", marginTop: "4px" }}>
                                        Must clear interest first (₹{loanStack.total_interest.toLocaleString("en-IN")})
                                    </span>
                                </div>
                                <div className="form-group-custom">
                                    <label className="form-label-custom">Payment Date</label>
                                    <input
                                        type="date"
                                        value={payDate}
                                        onChange={(e) => setPayDate(e.target.value)}
                                        className="form-input-custom"
                                        required
                                    />
                                </div>
                            </div>

                            <div className="form-actions-bar">
                                <button
                                    type="button"
                                    className="btn-secondary-custom"
                                    onClick={() => setActiveTab("view")}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="btn-primary-repay"
                                    disabled={loanStack.total_payable <= 0}
                                >
                                    Confirm Repayment
                                </button>
                            </div>
                        </form>
                    )}

                    {/* EDIT TAB (Aligned with Create Customer UI + Anti-Confusion Edit Mode) */}
                    {activeTab === "edit" && editingLoan && (
                        <div className="add-customer-container edit-loan-container" style={{ padding: "1.5rem", marginTop: "0.75rem" }}>
                            <div className="edit-loan-header">
                                <div className="edit-loan-title-row">
                                    <h2 className="form-title">Edit Loan Account</h2>
                                    <span className="edit-mode-badge">
                                        EDIT MODE &bull; {editingLoan.loan_type} {editingLoan.sequence_no > 0 ? `#${editingLoan.sequence_no}` : ""} &bull; #{editingLoan.id}
                                    </span>
                                </div>
                                <p className="edit-loan-subtitle">
                                    Editing individual loan account entry. Customer identity and pledged item details are read-only.
                                </p>
                            </div>

                            <form onSubmit={handleUpdateLoan} onKeyDown={handleFormEnterNavigation} noValidate>
                                {/* Customer Basic Details (Visible, Read-Only / Locked) */}
                                <div className="form-grid-2">
                                    <div className="form-group">
                                        <div className="form-label-wrapper">
                                            <label className="form-label">Customer Name</label>
                                            <span className="form-locked-hint">Read-only (Cannot change)</span>
                                        </div>
                                        <input
                                            type="text"
                                            readOnly
                                            disabled
                                            tabIndex={-1}
                                            className="form-input form-input-locked"
                                            value={resolvedCustomer.name || "—"}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <div className="form-label-wrapper">
                                            <label className="form-label">Mobile Number (10 Digits)</label>
                                            <span className="form-locked-hint">Read-only (Cannot change)</span>
                                        </div>
                                        <input
                                            type="tel"
                                            readOnly
                                            disabled
                                            tabIndex={-1}
                                            className="form-input form-input-locked"
                                            value={resolvedCustomer.mobile || "—"}
                                        />
                                    </div>
                                </div>

                                <div className="form-group form-group-full">
                                    <div className="form-label-wrapper">
                                        <label className="form-label">Address</label>
                                        <span className="form-locked-hint">Read-only (Cannot change)</span>
                                    </div>
                                    <input
                                        type="text"
                                        readOnly
                                        disabled
                                        tabIndex={-1}
                                        className="form-input form-input-locked"
                                        value={resolvedCustomer.address || "—"}
                                    />
                                </div>

                                {/* Asset Type (Visible & Locked) */}
                                <div className="form-group form-group-full" style={{ marginBottom: "1rem" }}>
                                    <div className="form-label-wrapper">
                                        <label className="form-label">Asset Type</label>
                                        <span className="form-locked-hint">Locked to pledged item</span>
                                    </div>
                                    <div style={{ display: "flex", gap: "1rem", opacity: 0.85 }}>
                                        <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", cursor: "not-allowed", color: !isSilver && !isGoldSilver ? "#eab308" : "#9ca3af", fontWeight: "600" }}>
                                            <input type="radio" name="editLoanAssetType" value="gold" checked={!isSilver && !isGoldSilver} disabled readOnly />
                                            Gold Loan
                                        </label>
                                        <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", cursor: "not-allowed", color: isSilver ? "#cbd5e1" : "#9ca3af", fontWeight: "600" }}>
                                            <input type="radio" name="editLoanAssetType" value="silver" checked={isSilver} disabled readOnly />
                                            Silver Loan
                                        </label>
                                        <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", cursor: "not-allowed", color: isGoldSilver ? "#38bdf8" : "#9ca3af", fontWeight: "600" }}>
                                            <input type="radio" name="editLoanAssetType" value="gold_silver" checked={isGoldSilver} disabled readOnly />
                                            Gold &amp; Silver
                                        </label>
                                    </div>
                                </div>

                                <h3 className="form-section-title">
                                    {metalLabel} Item Summary &amp; Loan Account Details
                                </h3>

                                {/* Item Reference Row (Locked) */}
                                <div className="form-grid-4">
                                    <div className="form-group">
                                        <label className="form-label">Item Name</label>
                                        <input type="text" readOnly disabled tabIndex={-1} className="form-input form-input-locked" value={item.item_name || "—"} />
                                    </div>
                                    <div className="form-group">
                                        <label className="form-label">Gross Weight (g)</label>
                                        <input type="text" readOnly disabled tabIndex={-1} className="form-input form-input-locked" value={item.gross_weight !== undefined ? `${item.gross_weight}g` : "—"} />
                                    </div>
                                    <div className="form-group">
                                        <label className="form-label">Purity (%)</label>
                                        <input type="text" readOnly disabled tabIndex={-1} className="form-input form-input-locked" value={item.purity_percentage !== undefined ? `${item.purity_percentage}%` : "—"} />
                                    </div>
                                    <div className="form-group">
                                        <label className="form-label">Locker Location</label>
                                        <input type="text" readOnly disabled tabIndex={-1} className="form-input form-input-locked" value={item.locker || "Locker A"} />
                                    </div>
                                </div>

                                {/* Editable Loan Account Parameters */}
                                <div className="form-grid-4">
                                    <div className="form-group">
                                        <label className="form-label">Principal Amount (₹)</label>
                                        <input
                                            type="text"
                                            inputMode="decimal"
                                            value={editPrincipal}
                                            onChange={(e) => setEditPrincipal(sanitizeDecimal(e.target.value, 2))}
                                            className="form-input form-input-highlight"
                                            required
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label className="form-label">Outstanding Principal (₹)</label>
                                        <input
                                            type="text"
                                            inputMode="decimal"
                                            value={editOutstanding}
                                            onChange={(e) => setEditOutstanding(sanitizeDecimal(e.target.value, 2))}
                                            className="form-input form-input-highlight"
                                            required
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label className="form-label">Monthly Interest (%)</label>
                                        <input
                                            type="text"
                                            inputMode="decimal"
                                            value={editRate}
                                            onChange={(e) => setEditRate(sanitizeDecimal(e.target.value, 2))}
                                            className="form-input"
                                            required
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label className="form-label">Start Date</label>
                                        <input
                                            type="date"
                                            value={editStartDate}
                                            onChange={(e) => setEditStartDate(e.target.value)}
                                            className="form-input"
                                            required
                                        />
                                    </div>
                                </div>

                                {/* Live Calculations Preview Box (matching Create Customer) */}
                                <div className="calc-preview-box">
                                    <div className="calc-row">
                                        <span className="calc-label">Account Entry:</span>
                                        <span className="calc-val">
                                            {editingLoan.loan_type} {editingLoan.sequence_no > 0 ? `#${editingLoan.sequence_no}` : ""}
                                        </span>
                                    </div>
                                    <div className="calc-row">
                                        <span className="calc-label">Monthly Interest ({editRate || 0}%):</span>
                                        <span className="calc-val calc-gold-value">
                                            <SplitNumber prefix="₹" value={editPreview.monthlyInt} />
                                        </span>
                                    </div>
                                    <div className="calc-row">
                                        <span className="calc-label">Estimated Accrued Interest ({editPreview.effectiveDays} eff. days):</span>
                                        <span className="calc-val calc-security-value">
                                            <SplitNumber prefix="₹" value={editPreview.accruedInt} />
                                        </span>
                                    </div>
                                    <div className="calc-row">
                                        <span className="calc-label">Estimated Total Recoverable:</span>
                                        <span className="calc-val calc-suggested-value">
                                            <SplitNumber prefix="₹" value={editPreview.recoverable} />
                                        </span>
                                    </div>
                                </div>

                                <div className="form-group form-group-full">
                                    <label className="form-label">Loan Status</label>
                                    <select
                                        value={editStatus}
                                        onChange={(e) => setEditStatus(e.target.value)}
                                        className="form-input"
                                    >
                                        <option value="OPEN">OPEN (Pending)</option>
                                        <option value="CLOSED">CLOSED (Paid &amp; Settled)</option>
                                    </select>
                                </div>

                                <div className="edit-loan-actions">
                                    <button type="submit" className="btn-submit-gold edit-submit-btn">
                                        Update Loan Account
                                    </button>
                                    <button
                                        type="button"
                                        className="btn-cancel-edit"
                                        onClick={() => { setActiveTab("view"); setEditingLoan(null); }}
                                    >
                                        Cancel
                                    </button>
                                </div>
                            </form>
                        </div>
                    )}
                </>
            )}

            <div className="form-actions-bar manage-footer-actions" style={{ borderTop: "none", paddingTop: "12px", justifyContent: onDeleteItem ? "space-between" : "flex-end" }}>
                {onDeleteItem && (
                    <button
                        type="button"
                        className="btn-delete-item-inside"
                        onClick={handleDeleteParentItem}
                        title="Soft delete this item and move it to History (Recoverable)"
                    >
                        Delete Item
                    </button>
                )}
                <button
                    type="button"
                    className="btn-secondary-custom"
                    onClick={onClose}
                >
                    Close Window
                </button>
            </div>
        </div>
    );
}

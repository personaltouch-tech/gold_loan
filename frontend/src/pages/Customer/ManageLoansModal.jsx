import { useState, useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import {
    getLoanStackApi,
    addChildLoanApi,
    makeLoanPaymentApi,
    updateLoanApi
} from "../../service/customerService";
import "./ManageLoansModal.css";

export default function ManageLoansModal({ item, onClose, onSuccess, isDummyMode }) {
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

    const fetchLoanStack = async () => {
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
                const data = await getLoanStackApi(item.item_type || "gold", item.id, simulationDate);
                setLoanStack(data);
            }
        } catch (err) {
            console.error("Failed to load loan stack:", err);
            setError(err.response?.data?.detail || "Failed to load loan stack details.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchLoanStack();
    }, [item, simulationDate]);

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

    const isClosed = loanStack && (loanStack.total_outstanding <= 0 || loanStack.loans?.every(l => l.status === "CLOSED"));
    const availableAmount = loanStack?.available_amount || 0;
    const totalOutstanding = loanStack?.total_outstanding || 0;

    return (
        <div className="manage-loans-container">
            {/* Header */}
            <div className="manage-loans-header">
                <div className="manage-loans-title-group">
                    <h2 className="manage-loans-title">
                        <span>Loan Management: {item.item_name}</span>
                        <span className={`item-type-badge ${item.item_type === "silver" ? "silver" : "gold"}`}>
                            {item.item_type === "silver" ? "Silver Item" : "Gold Item"}
                        </span>
                    </h2>
                </div>
            </div>

            {/* Spaced Navigation Tabs */}
            <div className="manage-loans-tabs">
                <button
                    type="button"
                    className={`tab-btn ${activeTab === "view" ? "active" : ""}`}
                    onClick={() => { setActiveTab("view"); setActionError(null); setActionSuccess(null); }}
                >
                    📊 View Loan Stack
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
                    ➕ Borrow Additional (Kist) {isClosed ? "(Closed)" : ""}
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
                    💰 Repay / Payment {totalOutstanding <= 0 ? "(Paid)" : ""}
                </button>
                {activeTab === "edit" && (
                    <button type="button" className="tab-btn active">
                        ✏️ Edit Loan Account
                    </button>
                )}
            </div>

            {/* Error notifications */}
            {error && (
                <div style={{ backgroundColor: "rgba(239, 68, 68, 0.15)", border: "1px solid #ef4444", borderRadius: "8px", padding: "14px", color: "#fca5a5", marginBottom: "20px" }}>
                    ⚠️ {error}
                </div>
            )}

            {actionError && (
                <div style={{ backgroundColor: "rgba(239, 68, 68, 0.15)", border: "1px solid #ef4444", borderRadius: "8px", padding: "14px", color: "#fca5a5", marginBottom: "20px" }}>
                    ⚠️ {actionError}
                </div>
            )}

            {actionSuccess && (
                <div style={{ backgroundColor: "rgba(16, 185, 129, 0.15)", border: "1px solid #10b981", borderRadius: "8px", padding: "14px", color: "#a7f3d0", marginBottom: "20px" }}>
                    ✓ {actionSuccess}
                </div>
            )}

            {loading ? (
                <div style={{ display: "flex", justifyContent: "center", padding: "50px" }}>
                    <span style={{ fontSize: "1.1rem", color: "#d4af37" }}>Loading loan portfolio data...</span>
                </div>
            ) : (
                <>
                    {/* VIEW TAB */}
                    {activeTab === "view" && loanStack && (
                        <div>
                            {/* Summary Metrics with Field-based Color Coding */}
                            <div className="summary-cards-grid">
                                <div className="summary-card principal">
                                    <span className="summary-card-label">Total Principal Given</span>
                                    <span className="summary-card-value blue">₹{loanStack.total_principal.toLocaleString("en-IN")}</span>
                                </div>
                                <div className={`summary-card ${loanStack.total_outstanding > 0 ? "outstanding-pending" : "payable-settled"}`}>
                                    <span className="summary-card-label">Outstanding Principal (Debt)</span>
                                    <span className={`summary-card-value ${loanStack.total_outstanding > 0 ? "red" : "green"}`}>
                                        ₹{loanStack.total_outstanding.toLocaleString("en-IN")}
                                    </span>
                                </div>
                                <div className="summary-card interest">
                                    <span className="summary-card-label">Accrued Interest Dues</span>
                                    <span className="summary-card-value amber">₹{loanStack.total_interest.toLocaleString("en-IN")}</span>
                                </div>
                                <div className={`summary-card ${loanStack.total_payable > 0 ? "payable-pending" : "payable-settled"}`}>
                                    <span className="summary-card-label">Final Total Outstanding</span>
                                    <span className={`summary-card-value ${loanStack.total_payable > 0 ? "red" : "green"}`}>
                                        ₹{loanStack.total_payable.toLocaleString("en-IN")}
                                    </span>
                                </div>
                            </div>

                            {/* Loans Table */}
                            <div className="table-container-card">
                                <table className="loan-stack-table">
                                    <thead>
                                        <tr>
                                            <th>Type / Seq</th>
                                            <th>Principal</th>
                                            <th>Outstanding</th>
                                            <th>Rate</th>
                                            <th>Start Date</th>
                                            <th>Elapsed</th>
                                            <th>Interest</th>
                                            <th>Total Payable</th>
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
                                                    <td style={{ fontWeight: "600" }}>₹{loan.principal_amount.toLocaleString("en-IN")}</td>
                                                    <td style={{ fontWeight: "700", color: loan.outstanding_principal > 0 ? "#ef4444" : "#10b981" }}>
                                                        ₹{loan.outstanding_principal.toLocaleString("en-IN")}
                                                    </td>
                                                    <td style={{ color: "#d4af37", fontWeight: "600" }}>{loan.interest_rate}%</td>
                                                    <td>{loan.start_date}</td>
                                                    <td style={{ color: "#94a3b8" }}>
                                                        {loan.status === "OPEN"
                                                            ? ((loan.completed_months > 0 || (loan.days_elapsed || 0) >= 30)
                                                                ? `${loan.completed_months ?? Math.floor((loan.days_elapsed || 0) / 30)}m ${loan.remaining_days ?? ((loan.days_elapsed || 0) % 30)}d (${loan.days_elapsed || 0}d)`
                                                                : (loan.days_elapsed || 0) <= 15
                                                                    ? `${loan.days_elapsed || 0}d (Min 15d)`
                                                                    : `${loan.days_elapsed || 0}d`)
                                                            : "-"}
                                                    </td>
                                                    <td style={{ color: "#f59e0b", fontWeight: "600" }}>₹{loan.total_interest.toLocaleString("en-IN")}</td>
                                                    <td style={{ fontWeight: "700", color: loan.recoverable_amount > 0 ? "#ef4444" : "#10b981" }}>
                                                        ₹{loan.recoverable_amount.toLocaleString("en-IN")}
                                                    </td>
                                                    <td>
                                                        <span className={`status-pill ${isLoanClosed ? "paid-closed" : "pending-open"}`}>
                                                            {isLoanClosed ? "🟢 PAID" : "🔴 PENDING"}
                                                        </span>
                                                    </td>
                                                    <td style={{ textAlign: "center" }}>
                                                        {isLoanClosed ? (
                                                            <span title="Closed loan cannot be edited" style={{ opacity: 0.4, cursor: "not-allowed" }}>
                                                                🔒
                                                            </span>
                                                        ) : (
                                                            <button
                                                                type="button"
                                                                onClick={() => handleStartEdit(loan)}
                                                                style={{
                                                                    background: "rgba(212, 175, 55, 0.15)",
                                                                    border: "1px solid rgba(212, 175, 55, 0.3)",
                                                                    color: "#d4af37",
                                                                    borderRadius: "6px",
                                                                    cursor: "pointer",
                                                                    fontSize: "0.85rem",
                                                                    padding: "4px 8px"
                                                                }}
                                                                title="Edit Loan Details"
                                                            >
                                                                ✏️ Edit
                                                            </button>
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
                        <form onSubmit={handleAddKist} className="manage-form-card">
                            <h3 className="form-header-title kist">
                                ➕ Borrow Additional Amount (Kist / Child Loan)
                            </h3>

                            {/* Loan Limits Info Banner */}
                            <div className="info-banner" style={{ borderLeft: "4px solid #d4af37" }}>
                                <div className="info-banner-row">
                                    <span>Maximum Eligible Loan Limit:</span>
                                    <strong style={{ color: "#10b981" }}>₹{loanStack.max_eligible_loan.toLocaleString("en-IN")}</strong>
                                </div>
                                <div className="info-banner-row">
                                    <span>Current Outstanding Debt:</span>
                                    <strong style={{ color: "#ef4444" }}>₹{loanStack.total_outstanding.toLocaleString("en-IN")}</strong>
                                </div>
                                <hr style={{ borderColor: "rgba(255,255,255,0.08)", margin: "4px 0" }} />
                                <div className="info-banner-row">
                                    <span style={{ fontWeight: "700" }}>Available Additional Loan Limit:</span>
                                    <strong style={{ color: "#d4af37", fontSize: "1.1rem" }}>₹{loanStack.available_amount.toLocaleString("en-IN")}</strong>
                                </div>
                            </div>

                            <div className="form-grid-2">
                                <div className="form-group-custom">
                                    <label className="form-label-custom">Additional Amount (₹)</label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        placeholder="e.g. 20000"
                                        value={kistAmount}
                                        onChange={(e) => setKistAmount(e.target.value)}
                                        className="form-input-custom"
                                        required
                                    />
                                </div>
                                <div className="form-group-custom">
                                    <label className="form-label-custom">Monthly Interest Rate (%)</label>
                                    <input
                                        type="number"
                                        step="0.1"
                                        placeholder="2.0"
                                        value={kistRate}
                                        onChange={(e) => setKistRate(e.target.value)}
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
                        <form onSubmit={handlePayment} className="manage-form-card">
                            <h3 className="form-header-title repay">
                                💰 Make Loan Repayment
                            </h3>

                            {/* Outstanding Debt Info Banner */}
                            <div className="info-banner" style={{ borderLeft: "4px solid #ef4444" }}>
                                <div className="info-banner-row">
                                    <span>Accrued Interest Dues (Interest to clear first):</span>
                                    <strong style={{ color: "#f59e0b" }}>₹{loanStack.total_interest.toLocaleString("en-IN")}</strong>
                                </div>
                                <div className="info-banner-row">
                                    <span>Outstanding Principal:</span>
                                    <strong style={{ color: "#ef4444" }}>₹{loanStack.total_outstanding.toLocaleString("en-IN")}</strong>
                                </div>
                                <hr style={{ borderColor: "rgba(255,255,255,0.08)", margin: "4px 0" }} />
                                <div className="info-banner-row">
                                    <span style={{ fontWeight: "700" }}>Total Outstanding Payable:</span>
                                    <strong style={{ color: "#ef4444", fontSize: "1.1rem" }}>₹{loanStack.total_payable.toLocaleString("en-IN")}</strong>
                                </div>
                            </div>

                            <div className="form-grid-2">
                                <div className="form-group-custom">
                                    <label className="form-label-custom">Amount to Pay (₹)</label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        placeholder={`Min: ₹${loanStack.total_interest}`}
                                        value={payAmount}
                                        onChange={(e) => setPayAmount(e.target.value)}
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

                    {/* EDIT TAB */}
                    {activeTab === "edit" && editingLoan && (
                        <form onSubmit={handleUpdateLoan} className="manage-form-card">
                            <h3 className="form-header-title edit">
                                ✏️ Edit Loan Account: {editingLoan.loan_type} {editingLoan.sequence_no > 0 ? `#${editingLoan.sequence_no}` : ""}
                            </h3>

                            <div className="form-grid-2">
                                <div className="form-group-custom">
                                    <label className="form-label-custom">Principal Amount (₹)</label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        value={editPrincipal}
                                        onChange={(e) => setEditPrincipal(e.target.value)}
                                        className="form-input-custom"
                                        required
                                    />
                                </div>
                                <div className="form-group-custom">
                                    <label className="form-label-custom">Outstanding Principal (₹)</label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        value={editOutstanding}
                                        onChange={(e) => setEditOutstanding(e.target.value)}
                                        className="form-input-custom"
                                        required
                                    />
                                </div>
                            </div>

                            <div className="form-grid-2">
                                <div className="form-group-custom">
                                    <label className="form-label-custom">Interest Rate (%)</label>
                                    <input
                                        type="number"
                                        step="0.1"
                                        value={editRate}
                                        onChange={(e) => setEditRate(e.target.value)}
                                        className="form-input-custom"
                                        required
                                    />
                                </div>
                                <div className="form-group-custom">
                                    <label className="form-label-custom">Start Date</label>
                                    <input
                                        type="date"
                                        value={editStartDate}
                                        onChange={(e) => setEditStartDate(e.target.value)}
                                        className="form-input-custom"
                                        required
                                    />
                                </div>
                            </div>

                            <div className="form-group-custom" style={{ marginBottom: "20px" }}>
                                <label className="form-label-custom">Status</label>
                                <select
                                    value={editStatus}
                                    onChange={(e) => setEditStatus(e.target.value)}
                                    className="form-input-custom"
                                >
                                    <option value="OPEN">OPEN (Pending)</option>
                                    <option value="CLOSED">CLOSED (Paid & Settled)</option>
                                </select>
                            </div>

                            <div className="form-actions-bar">
                                <button
                                    type="button"
                                    className="btn-secondary-custom"
                                    onClick={() => { setActiveTab("view"); setEditingLoan(null); }}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="btn-primary-edit"
                                >
                                    Save Changes
                                </button>
                            </div>
                        </form>
                    )}
                </>
            )}

            <div className="form-actions-bar" style={{ borderTop: "none", paddingTop: "0" }}>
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

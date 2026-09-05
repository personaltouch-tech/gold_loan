import { useState, useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import {
    getLoanStackApi,
    addChildLoanApi,
    makeLoanPaymentApi,
    updateLoanApi
} from "../../service/customerService";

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

        // We target the Parent Loan or any loan in stack;
        // make_loan_payment in backend resolves all loans for the physical item stack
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

    return (
        <div className="manage-loans-modal" style={{ color: "#fff", padding: "10px" }}>
            <h2 style={{ color: "#eab308", marginBottom: "15px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span>Manage Loans: {item.item_name}</span>
                <span style={{ fontSize: "0.9rem", color: "#9ca3af" }}>
                    ({item.item_type === "silver" ? "Silver" : "Gold"})
                </span>
            </h2>

            {/* Navigation Tabs */}
            <div style={{ display: "flex", gap: "10px", marginBottom: "20px", borderBottom: "1px solid #4b5563", paddingBottom: "10px" }}>
                <button
                    onClick={() => { setActiveTab("view"); setActionError(null); setActionSuccess(null); }}
                    style={{
                        padding: "8px 16px",
                        borderRadius: "6px",
                        border: "none",
                        backgroundColor: activeTab === "view" ? "#eab308" : "#374151",
                        color: activeTab === "view" ? "#000" : "#fff",
                        cursor: "pointer",
                        fontWeight: "6px",
                        transition: "all 0.2s ease"
                    }}
                >
                    View Loan Stack
                </button>
                <button
                    onClick={() => {
                        const isClosed = loanStack && (loanStack.total_outstanding <= 0 || loanStack.loans?.every(l => l.status === "CLOSED"));
                        if (!isClosed && (loanStack?.available_amount || 0) > 0) {
                            setActiveTab("add");
                            setActionError(null);
                            setActionSuccess(null);
                        }
                    }}
                    disabled={loanStack && (loanStack.total_outstanding <= 0 || loanStack.loans?.every(l => l.status === "CLOSED") || (loanStack?.available_amount || 0) <= 0)}
                    style={{
                        padding: "8px 16px",
                        borderRadius: "6px",
                        border: "none",
                        backgroundColor: activeTab === "add" ? "#eab308" : "#374151",
                        color: activeTab === "add" ? "#000" : "#fff",
                        cursor: (loanStack && (loanStack.total_outstanding <= 0 || loanStack.loans?.every(l => l.status === "CLOSED") || (loanStack?.available_amount || 0) <= 0)) ? "not-allowed" : "pointer",
                        opacity: (loanStack && (loanStack.total_outstanding <= 0 || loanStack.loans?.every(l => l.status === "CLOSED") || (loanStack?.available_amount || 0) <= 0)) ? 0.45 : 1,
                        fontWeight: "6px",
                        transition: "all 0.2s ease"
                    }}
                    title={loanStack && (loanStack.total_outstanding <= 0 || loanStack.loans?.every(l => l.status === "CLOSED")) ? "Loan is closed. Cannot add new kist." : (loanStack?.available_amount || 0) <= 0 ? "No available limit for kist" : "Add Kist / Child Loan"}
                >
                    Add Kist / Child Loan {loanStack && (loanStack.total_outstanding <= 0 || loanStack.loans?.every(l => l.status === "CLOSED")) ? "(Closed)" : ""}
                </button>
                <button
                    onClick={() => {
                        if (loanStack?.total_outstanding > 0) {
                            setActiveTab("pay");
                            setActionError(null);
                            setActionSuccess(null);
                        }
                    }}
                    disabled={loanStack?.total_outstanding <= 0}
                    style={{
                        padding: "8px 16px",
                        borderRadius: "6px",
                        border: "none",
                        backgroundColor: activeTab === "pay" ? "#eab308" : "#374151",
                        color: activeTab === "pay" ? "#000" : "#fff",
                        cursor: loanStack?.total_outstanding <= 0 ? "not-allowed" : "pointer",
                        opacity: loanStack?.total_outstanding <= 0 ? 0.45 : 1,
                        fontWeight: "6px",
                        transition: "all 0.2s ease"
                    }}
                    title={loanStack?.total_outstanding <= 0 ? "Loan is already fully repaid" : "Make Repayment"}
                >
                    Repay / Payment {loanStack?.total_outstanding <= 0 ? "(Paid)" : ""}
                </button>
                {activeTab === "edit" && (
                    <button
                        style={{
                            padding: "8px 16px",
                            borderRadius: "6px",
                            border: "none",
                            backgroundColor: "#eab308",
                            color: "#000",
                            cursor: "default",
                            fontWeight: "6px"
                        }}
                    >
                        Edit Loan
                    </button>
                )}
            </div>

            {/* Error notifications */}
            {error && (
                <div style={{ backgroundColor: "#ef444433", border: "1px solid #ef4444", borderRadius: "6px", padding: "12px", color: "#fca5a5", marginBottom: "15px" }}>
                    {error}
                </div>
            )}

            {actionError && (
                <div style={{ backgroundColor: "#ef444433", border: "1px solid #ef4444", borderRadius: "6px", padding: "12px", color: "#fca5a5", marginBottom: "15px" }}>
                    {actionError}
                </div>
            )}

            {actionSuccess && (
                <div style={{ backgroundColor: "#10b98133", border: "1px solid #10b981", borderRadius: "6px", padding: "12px", color: "#a7f3d0", marginBottom: "15px" }}>
                    {actionSuccess}
                </div>
            )}

            {loading ? (
                <div style={{ display: "flex", justifyContent: "center", padding: "40px" }}>
                    <span style={{ fontSize: "1.2rem", color: "#eab308" }}>Loading loan stack data...</span>
                </div>
            ) : (
                <>
                    {/* VIEW TAB */}
                    {activeTab === "view" && loanStack && (
                        <div>
                            {/* Summary Metrics */}
                            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "10px", marginBottom: "20px" }}>
                                <div style={{ backgroundColor: "#1f2937", padding: "12px", borderRadius: "8px", borderLeft: "4px solid #38bdf8" }}>
                                    <div style={{ fontSize: "0.85rem", color: "#9ca3af" }}>Total Principal Given</div>
                                    <div style={{ fontSize: "1.3rem", fontWeight: "bold", color: "#38bdf8" }}>₹{loanStack.total_principal.toLocaleString("en-IN")}</div>
                                </div>
                                <div style={{ backgroundColor: "#1f2937", padding: "12px", borderRadius: "8px", borderLeft: "4px solid #ef4444" }}>
                                    <div style={{ fontSize: "0.85rem", color: "#9ca3af" }}>Total Outstanding Principal</div>
                                    <div style={{ fontSize: "1.3rem", fontWeight: "bold", color: "#f87171" }}>₹{loanStack.total_outstanding.toLocaleString("en-IN")}</div>
                                </div>
                                <div style={{ backgroundColor: "#1f2937", padding: "12px", borderRadius: "8px", borderLeft: "4px solid #fbbf24" }}>
                                    <div style={{ fontSize: "0.85rem", color: "#9ca3af" }}>Accrued Interest (All Open Loans)</div>
                                    <div style={{ fontSize: "1.3rem", fontWeight: "bold", color: "#fbbf24" }}>₹{loanStack.total_interest.toLocaleString("en-IN")}</div>
                                </div>
                                <div style={{ backgroundColor: "#1f2937", padding: "12px", borderRadius: "8px", borderLeft: "4px solid #34d399" }}>
                                    <div style={{ fontSize: "0.85rem", color: "#9ca3af" }}>Total Outstanding Payable</div>
                                    <div style={{ fontSize: "1.3rem", fontWeight: "bold", color: "#34d399" }}>₹{loanStack.total_payable.toLocaleString("en-IN")}</div>
                                </div>
                            </div>

                            {/* Loans Table */}
                            <div style={{ overflowX: "auto" }}>
                                <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "0.9rem" }}>
                                    <thead>
                                        <tr style={{ borderBottom: "2px solid #4b5563" }}>
                                            <th style={{ padding: "10px 5px", color: "#fbbf24" }}>Type / Seq</th>
                                            <th style={{ padding: "10px 5px" }}>Principal</th>
                                            <th style={{ padding: "10px 5px" }}>Outstanding</th>
                                            <th style={{ padding: "10px 5px" }}>Rate</th>
                                            <th style={{ padding: "10px 5px" }}>Start Date</th>
                                            <th style={{ padding: "10px 5px" }}>Elapsed</th>
                                            <th style={{ padding: "10px 5px" }}>Interest</th>
                                            <th style={{ padding: "10px 5px" }}>Payable</th>
                                            <th style={{ padding: "10px 5px" }}>Status</th>
                                            <th style={{ padding: "10px 5px", textAlign: "center" }}>Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {loanStack.loans.map((loan) => (
                                            <tr key={loan.id} style={{ borderBottom: "1px solid #374151", backgroundColor: loan.status === "CLOSED" ? "#111827" : "transparent" }}>
                                                <td style={{ padding: "10px 5px", fontWeight: "bold", color: loan.loan_type === "PARENT" ? "#fbbf24" : "#cbd5e1" }}>
                                                    {loan.loan_type} {loan.sequence_no > 0 ? `#${loan.sequence_no}` : ""}
                                                </td>
                                                <td style={{ padding: "10px 5px" }}>₹{loan.principal_amount.toLocaleString("en-IN")}</td>
                                                <td style={{ padding: "10px 5px", color: loan.outstanding_principal > 0 ? "#f87171" : "#9ca3af" }}>
                                                    ₹{loan.outstanding_principal.toLocaleString("en-IN")}
                                                </td>
                                                <td style={{ padding: "10px 5px" }}>{loan.interest_rate}%</td>
                                                <td style={{ padding: "10px 5px" }}>{loan.start_date}</td>
                                                <td style={{ padding: "10px 5px" }}>
                                                    {loan.status === "OPEN" ? `${loan.elapsed_months}mo (${loan.days_elapsed}d)` : "-"}
                                                </td>
                                                <td style={{ padding: "10px 5px" }}>₹{loan.total_interest.toLocaleString("en-IN")}</td>
                                                <td style={{ padding: "10px 5px", fontWeight: "bold" }}>₹{loan.recoverable_amount.toLocaleString("en-IN")}</td>
                                                <td style={{ padding: "10px 5px" }}>
                                                    <span style={{
                                                        padding: "2px 8px",
                                                        borderRadius: "4px",
                                                        fontSize: "0.75rem",
                                                        fontWeight: "bold",
                                                        backgroundColor: loan.status === "CLOSED" ? "#374151" : "#065f46",
                                                        color: loan.status === "CLOSED" ? "#9ca3af" : "#34d399"
                                                    }}>
                                                        {loan.status}
                                                    </span>
                                                </td>
                                                <td style={{ padding: "10px 5px", textAlign: "center" }}>
                                                    {loan.status === "CLOSED" ? (
                                                        <span title="Closed loan cannot be edited" style={{ opacity: 0.4, cursor: "not-allowed", fontSize: "0.9rem" }}>
                                                            🔒
                                                        </span>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleStartEdit(loan)}
                                                            style={{
                                                                background: "none",
                                                                border: "none",
                                                                color: "#fbbf24",
                                                                cursor: "pointer",
                                                                fontSize: "1rem",
                                                                padding: "2px 6px"
                                                            }}
                                                            title="Edit Loan Details"
                                                        >
                                                            ✏️
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* ADD KIST TAB */}
                    {activeTab === "add" && loanStack && (
                        <form onSubmit={handleAddKist} style={{ backgroundColor: "#1f2937", padding: "15px", borderRadius: "8px" }}>
                            <h3 style={{ color: "#fbbf24", marginBottom: "15px" }}>Borrow Additional Amount (Kist)</h3>

                            {/* Loan Limits Info */}
                            <div style={{ backgroundColor: "#111827", padding: "12px", borderRadius: "6px", marginBottom: "15px", fontSize: "0.85rem" }}>
                                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "5px" }}>
                                    <span>Maximum Eligible Loan (Total):</span>
                                    <strong style={{ color: "#34d399" }}>₹{loanStack.max_eligible_loan.toLocaleString("en-IN")}</strong>
                                </div>
                                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "5px" }}>
                                    <span>Current Outstanding Debt:</span>
                                    <strong style={{ color: "#f87171" }}>₹{loanStack.total_outstanding.toLocaleString("en-IN")}</strong>
                                </div>
                                <hr style={{ borderColor: "#374151", margin: "8px 0" }} />
                                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.95rem" }}>
                                    <span style={{ fontWeight: "bold" }}>Available Additional Loan:</span>
                                    <strong style={{ color: "#fbbf24" }}>₹{loanStack.available_amount.toLocaleString("en-IN")}</strong>
                                </div>
                            </div>

                            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "15px", marginBottom: "15px" }}>
                                <div>
                                    <label style={{ display: "block", fontSize: "0.85rem", color: "#9ca3af", marginBottom: "5px" }}>Amount (₹)</label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        placeholder="e.g. 20000"
                                        value={kistAmount}
                                        onChange={(e) => setKistAmount(e.target.value)}
                                        style={{ width: "100%", padding: "8px", borderRadius: "4px", border: "1px solid #4b5563", backgroundColor: "#374151", color: "#fff" }}
                                        required
                                    />
                                </div>
                                <div>
                                    <label style={{ display: "block", fontSize: "0.85rem", color: "#9ca3af", marginBottom: "5px" }}>Monthly Interest Rate (%)</label>
                                    <input
                                        type="number"
                                        step="0.1"
                                        placeholder="2.0"
                                        value={kistRate}
                                        onChange={(e) => setKistRate(e.target.value)}
                                        style={{ width: "100%", padding: "8px", borderRadius: "4px", border: "1px solid #4b5563", backgroundColor: "#374151", color: "#fff" }}
                                        required
                                    />
                                </div>
                            </div>

                            <div style={{ marginBottom: "20px" }}>
                                <label style={{ display: "block", fontSize: "0.85rem", color: "#9ca3af", marginBottom: "5px" }}>Start Date</label>
                                <input
                                    type="date"
                                    value={kistDate}
                                    onChange={(e) => setKistDate(e.target.value)}
                                    style={{ width: "100%", padding: "8px", borderRadius: "4px", border: "1px solid #4b5563", backgroundColor: "#374151", color: "#fff" }}
                                    required
                                />
                            </div>

                            <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
                                <button
                                    type="button"
                                    onClick={() => setActiveTab("view")}
                                    style={{ padding: "8px 16px", borderRadius: "4px", border: "1px solid #4b5563", backgroundColor: "transparent", color: "#fff", cursor: "pointer" }}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    style={{
                                        padding: "8px 16px",
                                        borderRadius: "4px",
                                        border: "none",
                                        backgroundColor: (loanStack.total_outstanding <= 0 || loanStack.available_amount <= 0) ? "#4b5563" : "#eab308",
                                        color: (loanStack.total_outstanding <= 0 || loanStack.available_amount <= 0) ? "#9ca3af" : "#000",
                                        fontWeight: "bold",
                                        cursor: (loanStack.total_outstanding <= 0 || loanStack.available_amount <= 0) ? "not-allowed" : "pointer",
                                        opacity: (loanStack.total_outstanding <= 0 || loanStack.available_amount <= 0) ? 0.45 : 1
                                    }}
                                    disabled={loanStack.total_outstanding <= 0 || loanStack.available_amount <= 0}
                                >
                                    Confirm Kist Loan
                                </button>
                            </div>
                        </form>
                    )}

                    {/* REPAY TAB */}
                    {activeTab === "pay" && loanStack && (
                        <form onSubmit={handlePayment} style={{ backgroundColor: "#1f2937", padding: "15px", borderRadius: "8px" }}>
                            <h3 style={{ color: "#34d399", marginBottom: "15px" }}>Make Loan Repayment</h3>

                            {/* Outstanding Debt Info */}
                            <div style={{ backgroundColor: "#111827", padding: "12px", borderRadius: "6px", marginBottom: "15px", fontSize: "0.85rem" }}>
                                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "5px" }}>
                                    <span>Accrued Interest (Interest to clear first):</span>
                                    <strong style={{ color: "#fbbf24" }}>₹{loanStack.total_interest.toLocaleString("en-IN")}</strong>
                                </div>
                                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "5px" }}>
                                    <span>Outstanding Principal:</span>
                                    <strong style={{ color: "#f87171" }}>₹{loanStack.total_outstanding.toLocaleString("en-IN")}</strong>
                                </div>
                                <hr style={{ borderColor: "#374151", margin: "8px 0" }} />
                                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.95rem" }}>
                                    <span style={{ fontWeight: "bold" }}>Total Outstanding Payable:</span>
                                    <strong style={{ color: "#34d399" }}>₹{loanStack.total_payable.toLocaleString("en-IN")}</strong>
                                </div>
                            </div>

                            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "15px", marginBottom: "20px" }}>
                                <div>
                                    <label style={{ display: "block", fontSize: "0.85rem", color: "#9ca3af", marginBottom: "5px" }}>Amount to Pay (₹)</label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        placeholder={`Min: ₹${loanStack.total_interest}`}
                                        value={payAmount}
                                        onChange={(e) => setPayAmount(e.target.value)}
                                        style={{ width: "100%", padding: "8px", borderRadius: "4px", border: "1px solid #4b5563", backgroundColor: "#374151", color: "#fff" }}
                                        required
                                    />
                                    <span style={{ fontSize: "0.75rem", color: "#fbbf24", marginTop: "4px", display: "block" }}>
                                        Must clear interest first (₹{loanStack.total_interest.toLocaleString("en-IN")})
                                    </span>
                                </div>
                                <div>
                                    <label style={{ display: "block", fontSize: "0.85rem", color: "#9ca3af", marginBottom: "5px" }}>Payment Date</label>
                                    <input
                                        type="date"
                                        value={payDate}
                                        onChange={(e) => setPayDate(e.target.value)}
                                        style={{ width: "100%", padding: "8px", borderRadius: "4px", border: "1px solid #4b5563", backgroundColor: "#374151", color: "#fff" }}
                                        required
                                    />
                                </div>
                            </div>

                            <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
                                <button
                                    type="button"
                                    onClick={() => setActiveTab("view")}
                                    style={{ padding: "8px 16px", borderRadius: "4px", border: "1px solid #4b5563", backgroundColor: "transparent", color: "#fff", cursor: "pointer" }}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    style={{ padding: "8px 16px", borderRadius: "4px", border: "none", backgroundColor: "#34d399", color: "#000", fontWeight: "bold", cursor: "pointer" }}
                                    disabled={loanStack.total_payable <= 0}
                                >
                                    Confirm Repayment
                                </button>
                            </div>
                        </form>
                    )}

                    {/* EDIT TAB */}
                    {activeTab === "edit" && editingLoan && (
                        <form onSubmit={handleUpdateLoan} style={{ backgroundColor: "#1f2937", padding: "15px", borderRadius: "8px" }}>
                            <h3 style={{ color: "#fbbf24", marginBottom: "15px" }}>
                                Edit Loan Details: {editingLoan.loan_type} {editingLoan.sequence_no > 0 ? `#${editingLoan.sequence_no}` : ""}
                            </h3>

                            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "15px", marginBottom: "15px" }}>
                                <div>
                                    <label style={{ display: "block", fontSize: "0.85rem", color: "#9ca3af", marginBottom: "5px" }}>Principal Amount (₹)</label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        value={editPrincipal}
                                        onChange={(e) => setEditPrincipal(e.target.value)}
                                        style={{ width: "100%", padding: "8px", borderRadius: "4px", border: "1px solid #4b5563", backgroundColor: "#374151", color: "#fff" }}
                                        required
                                    />
                                </div>
                                <div>
                                    <label style={{ display: "block", fontSize: "0.85rem", color: "#9ca3af", marginBottom: "5px" }}>Outstanding Principal (₹)</label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        value={editOutstanding}
                                        onChange={(e) => setEditOutstanding(e.target.value)}
                                        style={{ width: "100%", padding: "8px", borderRadius: "4px", border: "1px solid #4b5563", backgroundColor: "#374151", color: "#fff" }}
                                        required
                                    />
                                </div>
                            </div>

                            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "15px", marginBottom: "15px" }}>
                                <div>
                                    <label style={{ display: "block", fontSize: "0.85rem", color: "#9ca3af", marginBottom: "5px" }}>Interest Rate (%)</label>
                                    <input
                                        type="number"
                                        step="0.1"
                                        value={editRate}
                                        onChange={(e) => setEditRate(e.target.value)}
                                        style={{ width: "100%", padding: "8px", borderRadius: "4px", border: "1px solid #4b5563", backgroundColor: "#374151", color: "#fff" }}
                                        required
                                    />
                                </div>
                                <div>
                                    <label style={{ display: "block", fontSize: "0.85rem", color: "#9ca3af", marginBottom: "5px" }}>Start Date</label>
                                    <input
                                        type="date"
                                        value={editStartDate}
                                        onChange={(e) => setEditStartDate(e.target.value)}
                                        style={{ width: "100%", padding: "8px", borderRadius: "4px", border: "1px solid #4b5563", backgroundColor: "#374151", color: "#fff" }}
                                        required
                                    />
                                </div>
                            </div>

                            <div style={{ marginBottom: "20px" }}>
                                <label style={{ display: "block", fontSize: "0.85rem", color: "#9ca3af", marginBottom: "5px" }}>Status</label>
                                <select
                                    value={editStatus}
                                    onChange={(e) => setEditStatus(e.target.value)}
                                    style={{ width: "100%", padding: "8px", borderRadius: "4px", border: "1px solid #4b5563", backgroundColor: "#374151", color: "#fff" }}
                                >
                                    <option value="OPEN">OPEN</option>
                                    <option value="CLOSED">CLOSED</option>
                                </select>
                            </div>

                            <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
                                <button
                                    type="button"
                                    onClick={() => { setActiveTab("view"); setEditingLoan(null); }}
                                    style={{ padding: "8px 16px", borderRadius: "4px", border: "1px solid #4b5563", backgroundColor: "transparent", color: "#fff", cursor: "pointer" }}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    style={{ padding: "8px 16px", borderRadius: "4px", border: "none", backgroundColor: "#eab308", color: "#000", fontWeight: "bold", cursor: "pointer" }}
                                >
                                    Save Changes
                                </button>
                            </div>
                        </form>
                    )}
                </>
            )}

            <div style={{ marginTop: "20px", display: "flex", justifyContent: "flex-end" }}>
                <button
                    onClick={onClose}
                    style={{
                        padding: "10px 20px",
                        backgroundColor: "#374151",
                        border: "none",
                        color: "#fff",
                        borderRadius: "6px",
                        cursor: "pointer",
                        fontWeight: "6px",
                        transition: "all 0.2s ease"
                    }}
                >
                    Close Modal
                </button>
            </div>
        </div>
    );
}

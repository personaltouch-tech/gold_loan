import { useState, useEffect, useCallback, useRef } from "react";
import { useTranslation } from "react-i18next";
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
    const { t } = useTranslation();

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
    const [submitting, setSubmitting] = useState(false);
    const [deletingLoanId, setDeletingLoanId] = useState(null);
    const submitLockRef = useRef(false);

    const fetchLoanStack = useCallback(async ({ silent = false, targetDateOverride = null } = {}) => {
        if (!silent) {
            setLoading(true);
        }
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
                const targetDate = targetDateOverride || ((activeTab === "pay" && /^\d{4}-\d{2}-\d{2}$/.test(payDate)) ? payDate : simulationDate);
                const data = await getLoanStackApi(item.item_type || "gold", item.id, targetDate);
                setLoanStack(data);
            }
        } catch (err) {
            console.error("Failed to load loan stack:", err);
            setError(err.response?.data?.detail || "Failed to load loan stack details.");
        } finally {
            if (!silent) {
                setLoading(false);
            }
        }
    }, [isDummyMode, item, simulationDate, activeTab, payDate]);

    // Initial load & when switching items/simulationDate
    useEffect(() => {
        fetchLoanStack({ silent: false });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isDummyMode, item?.id, item?.item_type, simulationDate]);

    // Silently recalculate interest when Payment Date is edited (only after complete 4-digit year YYYY-MM-DD, debounced so typing doesn't lose focus or flicker)
    useEffect(() => {
        if (activeTab !== "pay") return;
        if (!/^(19|20)\d{2}-\d{2}-\d{2}$/.test(payDate)) return;

        const timer = setTimeout(() => {
            fetchLoanStack({ silent: true, targetDateOverride: payDate });
        }, 350);

        return () => clearTimeout(timer);
    }, [activeTab, payDate, fetchLoanStack]);

    // Make sure dates update if simulationDate changes
    useEffect(() => {
        if (simulationDate) {
            setKistDate(simulationDate);
            setPayDate(simulationDate);
        }
    }, [simulationDate]);

    const handleAddKist = async (e) => {
        e.preventDefault();
        if (submitLockRef.current) return;
        setActionError(null);
        setActionSuccess(null);

        if (!kistAmount || parseFloat(kistAmount) <= 0) {
            setActionError(t("loanModal.messages.invalidAmount", "Please enter a valid loan amount."));
            return;
        }

        submitLockRef.current = true;
        setSubmitting(true);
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
                setActionSuccess(t("loanModal.messages.kistAdded", "Kist / Child loan added successfully!"));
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
                setActionSuccess(t("loanModal.messages.kistAdded", "Kist / Child loan added successfully!"));
                setKistAmount("");
                await fetchLoanStack();
                setActiveTab("view");
                if (onSuccess) onSuccess();
            }
        } catch (err) {
            console.error("Failed to add child loan:", err);
            setActionError(err.response?.data?.detail || "Failed to add child loan.");
        } finally {
            submitLockRef.current = false;
            setSubmitting(false);
        }
    };

    const handlePayment = async (e) => {
        e.preventDefault();
        if (submitLockRef.current) return;
        setActionError(null);
        setActionSuccess(null);

        if (!payAmount || parseFloat(payAmount) <= 0) {
            setActionError(t("loanModal.messages.invalidPayAmount", "Please enter a valid payment amount."));
            return;
        }

        const targetLoan = loanStack?.loans?.find(l => l.loan_type === "PARENT");
        if (!targetLoan) {
            setActionError(t("loanModal.messages.parentNotFound", "Parent loan not found in stack to apply payment."));
            return;
        }

        submitLockRef.current = true;
        setSubmitting(true);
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
        } finally {
            submitLockRef.current = false;
            setSubmitting(false);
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
        if (submitLockRef.current) return;
        setActionError(null);
        setActionSuccess(null);

        if (!editPrincipal || parseFloat(editPrincipal) <= 0) {
            setActionError(t("loanModal.messages.invalidPrincipal", "Please enter a valid principal amount."));
            return;
        }
        if (parseFloat(editOutstanding) < 0) {
            setActionError(t("loanModal.messages.negativeOutstanding", "Outstanding principal cannot be negative."));
            return;
        }

        submitLockRef.current = true;
        setSubmitting(true);
        try {
            if (isDummyMode) {
                setActionSuccess(t("loanModal.messages.updated", "Loan account updated successfully!"));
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
                setActionSuccess(t("loanModal.messages.updated", "Loan account updated successfully!"));
                setEditingLoan(null);
                await fetchLoanStack();
                setActiveTab("view");
                if (onSuccess) onSuccess();
            }
        } catch (err) {
            console.error("Failed to update loan account:", err);
            setActionError(err.response?.data?.detail || "Failed to update loan account.");
        } finally {
            submitLockRef.current = false;
            setSubmitting(false);
        }
    };

    const handleDeleteChildLoan = async (loan) => {
        if (submitLockRef.current) return;
        const confirmMsg = t(
            "loanModal.messages.confirmDeleteChild",
            {
                seq: loan.sequence_no,
                amount: Number(loan.principal_amount || 0).toLocaleString("en-IN"),
                defaultValue: `Move Child Loan #${loan.sequence_no} (₹${Number(loan.principal_amount || 0).toLocaleString("en-IN")}) to History? You can recover it later from Customer History.`
            }
        );
        if (!window.confirm(confirmMsg)) {
            return;
        }
        submitLockRef.current = true;
        setDeletingLoanId(loan.id);
        setActionError(null);
        setActionSuccess(null);
        try {
            if (isDummyMode) {
                setLoanStack(prev => ({
                    ...prev,
                    loans: prev.loans.filter(l => l.id !== loan.id)
                }));
                setActionSuccess(t("loanModal.messages.childDeleted", { seq: loan.sequence_no, defaultValue: `Child Loan #${loan.sequence_no} moved to History. You can recover it anytime from History.` }));
            } else {
                await deleteChildLoanApi(loan.id);
                setActionSuccess(t("loanModal.messages.childDeleted", { seq: loan.sequence_no, defaultValue: `Child Loan #${loan.sequence_no} moved to History. You can recover it anytime from History.` }));
                await fetchLoanStack();
                if (onSuccess) onSuccess();
            }
        } catch (err) {
            console.error("Failed to soft-delete child loan:", err);
            setActionError(err.response?.data?.detail || "Failed to delete child loan.");
        } finally {
            submitLockRef.current = false;
            setDeletingLoanId(null);
        }
    };

    const isClosed = loanStack && (loanStack.total_outstanding <= 0 || loanStack.loans?.every(l => l.status === "CLOSED"));
    const availableAmount = loanStack?.available_amount || 0;
    const totalOutstanding = loanStack?.total_outstanding || 0;
    const isGoldSilver = item.item_type === "gold_silver";
    const isSilver = item.item_type === "silver";
    const metalSymbol = isSilver ? silverSymbolImg : goldSymbolImg;
    const metalLabel = isGoldSilver
        ? t("loanModal.goldSilver", "Gold & Silver")
        : isSilver
            ? t("loanModal.silver", "Silver")
            : t("loanModal.gold", "Gold");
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
        const confirmMsg = t("loanModal.messages.confirmDeleteParent", {
            itemName: item.item_name,
            defaultValue: `Move "${item.item_name}" to History (soft delete)? You can recover it anytime from Customer History.`
        });
        if (window.confirm(confirmMsg)) {
            onDeleteItem(item);
        }
    };

    return (
        <div className="manage-loans-container">
            {/* Header */}
            <div className="manage-loans-header">
                <div className="manage-loans-title-group">
                    <div className="manage-loans-title-row">
                        <div className={`manage-loans-metal-avatar ${isSilver ? "silver" : "gold"}`} title={`${metalLabel}`}>
                            <img 
                                src={metalSymbol} 
                                alt={`${metalLabel} Symbol`} 
                                className="manage-loans-metal-img"
                            />
                        </div>
                        <div className="manage-loans-title-text-wrap">
                            <h2 className="manage-loans-title">
                                <span>{t("loanModal.title", "Loan Management")}: {item.item_name}</span>
                                <span className={`item-type-badge ${isSilver ? "silver" : "gold"}`}>
                                    <img 
                                        src={metalSymbol} 
                                        alt="" 
                                        className="item-type-badge-icon" 
                                    />
                                    {isGoldSilver
                                        ? t("loanModal.goldSilverItem", "Gold & Silver Item")
                                        : isSilver
                                            ? t("loanModal.silverItem", "Silver Item")
                                            : t("loanModal.goldItem", "Gold Item")}
                                </span>
                            </h2>
                            <p className="manage-loans-desc">
                                {t("loanModal.subtitlePrefix", "Pledge Account & Sub-Loan (Kist) Stack Ledger")} &bull;{" "}
                                {isGoldSilver
                                    ? t("loanModal.goldSilverLoanDesc", "Combined Gold & Silver Loan")
                                    : isSilver
                                        ? t("loanModal.silverLoanDesc", "Silver Collateral Loan")
                                        : t("loanModal.goldLoanDesc", "Gold Collateral Loan")}
                            </p>
                        </div>
                    </div>
                </div>
                <button type="button" className="modal-top-close-btn" onClick={onClose} title={t("loanModal.close", "Close")}>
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
                    {t("loanModal.tabs.view", "View Loan Stack")}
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
                    {t("loanModal.tabs.add", "+ Borrow Additional (Kist)")} {isClosed ? t("loanModal.tabs.closedTag", "(Closed)") : ""}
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
                    {t("loanModal.tabs.pay", "Repay / Payment")} {totalOutstanding <= 0 ? t("loanModal.tabs.paidTag", "(Paid)") : ""}
                </button>
                {activeTab === "edit" && (
                    <button type="button" className="tab-btn active">
                        {t("loanModal.tabs.edit", "Edit Loan Account")}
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

            {loading && !loanStack ? (
                <div style={{ display: "flex", justifyContent: "center", padding: "50px" }}>
                    <span style={{ fontSize: "0.95rem", color: "#c5a059" }}>{t("loanModal.loading", "Loading loan portfolio data...")}</span>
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
                                        <span className="summary-card-label">{t("loanModal.summary.totalGiven", "Total Loan Given")}</span>
                                        <span className="summary-card-badge badge-neutral">{t("loanModal.summary.givenBadge", "Given")}</span>
                                    </div>
                                    <div className="summary-card-value val-neutral">
                                        <SplitNumber prefix="₹" value={Number(loanStack.total_principal || 0).toFixed(2)} useGrouping={true} padDecimals={2} />
                                    </div>
                                    <span className="summary-card-sub">{t("loanModal.summary.totalDisbursedSub", "Total Disbursed Amount")}</span>
                                </div>

                                {/* Row 1 - Col 2: Remaining Loan Amount */}
                                <div className="summary-card card-outstanding">
                                    <div className="summary-card-header">
                                        <span className="summary-card-label">{t("loanModal.summary.remainingLoan", "Remaining Loan Amount")}</span>
                                        <span className={`summary-card-badge ${loanStack.total_outstanding > 0 ? "badge-pending" : "badge-settled"}`}>
                                            {loanStack.total_outstanding > 0
                                                ? t("loanModal.summary.remainingBadge", "Remaining")
                                                : t("loanModal.summary.paidBadge", "Paid")}
                                        </span>
                                    </div>
                                    <div className="summary-card-value val-neutral">
                                        <SplitNumber prefix="₹" value={Number(loanStack.total_outstanding || 0).toFixed(2)} useGrouping={true} padDecimals={2} />
                                    </div>
                                    <span className="summary-card-sub">{t("loanModal.summary.remainingPrincipalSub", "Remaining Principal")}</span>
                                </div>

                                {/* Row 2 - Col 1: Total Interest Due */}
                                <div className="summary-card card-interest">
                                    <div className="summary-card-header">
                                        <span className="summary-card-label">{t("loanModal.summary.totalInterest", "Total Interest Due")}</span>
                                        <span className="summary-card-badge badge-amber">{t("loanModal.summary.interestBadge", "Interest")}</span>
                                    </div>
                                    <div className="summary-card-value val-neutral">
                                        <SplitNumber prefix="₹" value={Number(loanStack.total_interest || 0).toFixed(2)} useGrouping={true} padDecimals={2} />
                                    </div>
                                    <span className="summary-card-sub">{t("loanModal.summary.unpaidInterestSub", "Unpaid Interest Amount")}</span>
                                </div>

                                {/* Row 2 - Col 2: HIGHLIGHTED Final Amount Card */}
                                <div className="summary-card card-total-highlight">
                                    <div className="summary-card-header">
                                        <span className="summary-card-label highlight-label">{t("loanModal.summary.finalAmount", "Final Amount")}</span>
                                        <span className={`summary-card-badge ${isSilver ? "badge-silver" : "badge-gold"}`}>
                                            <img src={metalSymbol} alt="" className="summary-metal-icon" />
                                            {t("loanModal.summary.totalDueBadge", "Total Due")}
                                        </span>
                                    </div>
                                    <div className="summary-card-value val-highlight">
                                        <SplitNumber prefix="₹" value={Number(loanStack.total_payable || 0).toFixed(2)} useGrouping={true} padDecimals={2} />
                                    </div>
                                    <span className="summary-card-sub" style={{ color: "#a1a1aa" }}>{t("loanModal.summary.loanPlusInterestSub", "Loan + Interest Total")}</span>
                                </div>
                            </div>

                            {/* Loans Table (Scrollable) */}
                            <div className="table-container-card">
                                <table className="loan-stack-table">
                                    <thead>
                                        <tr>
                                            <th>{t("loanModal.table.typeSeq", "Type / Seq")}</th>
                                            <th>{t("loanModal.table.loanGiven", "Loan Given")}</th>
                                            <th>{t("loanModal.table.remaining", "Remaining")}</th>
                                            <th>{t("loanModal.table.rate", "Rate")}</th>
                                            <th>{t("loanModal.table.startDate", "Start Date")}</th>
                                            <th>{t("loanModal.table.elapsed", "Elapsed")}</th>
                                            <th>{t("loanModal.table.interest", "Interest")}</th>
                                            <th>{t("loanModal.table.finalAmount", "Final Amount")}</th>
                                            <th>{t("loanModal.table.status", "Status")}</th>
                                            <th style={{ textAlign: "center" }}>{t("loanModal.table.actions", "Actions")}</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {loanStack.loans.map((loan) => {
                                            const isLoanClosed = loan.status === "CLOSED";
                                            return (
                                                <tr key={loan.id} className={isLoanClosed ? "row-closed" : ""}>
                                                    <td>
                                                        <span className={`loan-type-tag ${loan.loan_type === "PARENT" ? "parent" : "child"}`}>
                                                            {loan.loan_type === "PARENT"
                                                                ? t("loanModal.table.parent", "PARENT")
                                                                : t("loanModal.table.child", "CHILD")}{" "}
                                                            {loan.sequence_no > 0 ? `#${loan.sequence_no}` : ""}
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
                                                            {isLoanClosed
                                                                ? t("loanModal.table.paid", "PAID")
                                                                : t("loanModal.table.pending", "PENDING")}
                                                        </span>
                                                    </td>
                                                    <td style={{ textAlign: "center" }}>
                                                        <div style={{ display: "inline-flex", gap: "6px", alignItems: "center", justifyContent: "center" }}>
                                                            {isLoanClosed ? (
                                                                <span title={t("loanModal.table.closedLockedTitle", "Closed loan cannot be edited")} style={{ opacity: 0.4, cursor: "not-allowed" }}>
                                                                    🔒
                                                                </span>
                                                            ) : (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleStartEdit(loan)}
                                                                    className="btn-table-edit"
                                                                    title={t("loanModal.table.editTitle", "Edit Loan Details")}
                                                                >
                                                                    {t("loanModal.table.edit", "Edit")}
                                                                </button>
                                                            )}
                                                            {loan.loan_type === "CHILD" ? (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleDeleteChildLoan(loan)}
                                                                    disabled={deletingLoanId === loan.id || submitting}
                                                                    className="btn-table-delete"
                                                                    title={t("loanModal.table.deleteChildTitle", "Soft delete child loan (moves to History)")}
                                                                >
                                                                    {deletingLoanId === loan.id ? "..." : t("loanModal.table.delete", "Delete")}
                                                                </button>
                                                            ) : (
                                                                onDeleteItem && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={handleDeleteParentItem}
                                                                        className="btn-table-delete"
                                                                        title={t("loanModal.table.deleteParentTitle", "Soft delete parent pledge item & loan stack (moves to History)")}
                                                                    >
                                                                        {t("loanModal.table.delete", "Delete")}
                                                                    </button>
                                                                )
                                                            )}
                                                        </div>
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
                                {t("loanModal.addForm.title", "Borrow Additional Amount (Kist / Child Loan)")}
                            </h3>

                            {/* Loan Limits Info Banner */}
                            <div className="info-banner" style={{ borderLeft: "4px solid #c5a059" }}>
                                <div className="info-banner-row">
                                    <span>{t("loanModal.addForm.maxLimit", "Maximum Eligible Loan Limit:")}</span>
                                    <strong style={{ color: "#ffffff" }}>₹{loanStack.max_eligible_loan.toLocaleString("en-IN")}</strong>
                                </div>
                                <div className="info-banner-row">
                                    <span>{t("loanModal.addForm.remainingLoan", "Remaining Loan Amount:")}</span>
                                    <strong style={{ color: "#ffffff" }}>₹{loanStack.total_outstanding.toLocaleString("en-IN")}</strong>
                                </div>
                                <hr style={{ borderColor: "rgba(255,255,255,0.08)", margin: "4px 0" }} />
                                <div className="info-banner-row">
                                    <span style={{ fontWeight: "700" }}>{t("loanModal.addForm.availableLimit", "Available Additional Limit:")}</span>
                                    <strong style={{ color: "#c5a059", fontSize: "1.05rem" }}>₹{loanStack.available_amount.toLocaleString("en-IN")}</strong>
                                </div>
                            </div>

                            <div className="form-grid-2">
                                <div className="form-group-custom">
                                    <label className="form-label-custom">{t("loanModal.addForm.additionalAmount", "Additional Amount (₹)")}</label>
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
                                    <label className="form-label-custom">{t("loanModal.addForm.monthlyInterest", "Monthly Interest Rate (%)")}</label>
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
                                <label className="form-label-custom">{t("loanModal.addForm.startDate", "Start Date")}</label>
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
                                    {t("loanModal.addForm.cancel", "Cancel")}
                                </button>
                                <button
                                    type="submit"
                                    className="btn-primary-kist"
                                    disabled={submitting || loanStack.total_outstanding <= 0 || loanStack.available_amount <= 0}
                                >
                                    {submitting ? t("common.loading", "Saving...") : t("loanModal.addForm.submit", "Confirm Kist Loan")}
                                </button>
                            </div>
                        </form>
                    )}

                    {/* REPAY TAB */}
                    {activeTab === "pay" && loanStack && (
                        <form onSubmit={handlePayment} onKeyDown={handleFormEnterNavigation} className="manage-form-card" noValidate>
                            <h3 className="form-header-title repay">
                                <img src={metalSymbol} alt="" className="form-title-metal-icon" />
                                {t("loanModal.payForm.title", "Make Loan Repayment")}
                            </h3>

                            {/* Outstanding Debt Info Banner */}
                            <div className="info-banner" style={{ borderLeft: "4px solid #ef4444" }}>
                                <div className="info-banner-row">
                                    <span>{t("loanModal.payForm.interestDue", "Total Interest Due (To clear first):")}</span>
                                    <strong style={{ color: "#ffffff" }}>₹{loanStack.total_interest.toLocaleString("en-IN")}</strong>
                                </div>
                                <div className="info-banner-row">
                                    <span>{t("loanModal.payForm.remainingLoan", "Remaining Loan Amount:")}</span>
                                    <strong style={{ color: "#ffffff" }}>₹{loanStack.total_outstanding.toLocaleString("en-IN")}</strong>
                                </div>
                                <hr style={{ borderColor: "rgba(255,255,255,0.08)", margin: "4px 0" }} />
                                <div className="info-banner-row">
                                    <span style={{ fontWeight: "700" }}>{t("loanModal.payForm.finalPayable", "Final Amount Payable:")}</span>
                                    <strong style={{ color: "#ef4444", fontSize: "1.12rem", fontWeight: "800" }}>₹{loanStack.total_payable.toLocaleString("en-IN")}</strong>
                                </div>
                            </div>

                            <div className="form-grid-2">
                                <div className="form-group-custom">
                                    <label className="form-label-custom">{t("loanModal.payForm.amountToPay", "Amount to Pay (₹)")}</label>
                                    <input
                                        type="text"
                                        inputMode="decimal"
                                        placeholder={`${t("loanModal.payForm.minPrefix", "Min")}: ₹${loanStack.total_interest}`}
                                        value={payAmount}
                                        onChange={(e) => setPayAmount(sanitizeDecimal(e.target.value, 2))}
                                        className="form-input-custom"
                                        required
                                    />
                                    <span style={{ fontSize: "0.78rem", color: "#f59e0b", marginTop: "4px" }}>
                                        {t("loanModal.payForm.interestHint", "Must clear interest first")} (₹{loanStack.total_interest.toLocaleString("en-IN")})
                                    </span>
                                </div>
                                <div className="form-group-custom">
                                    <label className="form-label-custom">{t("loanModal.payForm.paymentDate", "Payment Date")}</label>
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
                                    {t("loanModal.payForm.cancel", "Cancel")}
                                </button>
                                <button
                                    type="submit"
                                    className="btn-primary-repay"
                                    disabled={submitting || loanStack.total_payable <= 0}
                                >
                                    {submitting ? t("common.loading", "Processing...") : t("loanModal.payForm.submit", "Confirm Repayment")}
                                </button>
                            </div>
                        </form>
                    )}

                    {/* EDIT TAB (Aligned with Create Customer UI + Anti-Confusion Edit Mode) */}
                    {activeTab === "edit" && editingLoan && (
                        <div className="add-customer-container edit-loan-container" style={{ padding: "1.5rem", marginTop: "0.75rem" }}>
                            <div className="edit-loan-header">
                                <div className="edit-loan-title-row">
                                    <h2 className="form-title">{t("loanModal.editForm.title", "Edit Loan Account")}</h2>
                                    <span className="edit-mode-badge">
                                        {t("loanModal.editForm.editMode", "EDIT MODE")} &bull;{" "}
                                        {editingLoan.loan_type === "PARENT"
                                            ? t("loanModal.table.parent", "PARENT")
                                            : t("loanModal.table.child", "CHILD")}{" "}
                                        {editingLoan.sequence_no > 0 ? `#${editingLoan.sequence_no}` : ""} &bull; #{editingLoan.id}
                                    </span>
                                </div>
                                <p className="edit-loan-subtitle">
                                    {t("loanModal.editForm.subtitle", "Editing individual loan account entry. Customer identity and pledged item details are read-only.")}
                                </p>
                            </div>

                            <form onSubmit={handleUpdateLoan} onKeyDown={handleFormEnterNavigation} noValidate>
                                {/* Customer Basic Details (Visible, Read-Only / Locked) */}
                                <div className="form-grid-2">
                                    <div className="form-group">
                                        <div className="form-label-wrapper">
                                            <label className="form-label">{t("loanModal.editForm.customerName", "Customer Name")}</label>
                                            <span className="form-locked-hint">{t("loanModal.editForm.readOnlyHint", "Read-only (Cannot change)")}</span>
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
                                            <label className="form-label">{t("loanModal.editForm.mobileNumber", "Mobile Number (10 Digits)")}</label>
                                            <span className="form-locked-hint">{t("loanModal.editForm.readOnlyHint", "Read-only (Cannot change)")}</span>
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
                                        <label className="form-label">{t("loanModal.editForm.address", "Address")}</label>
                                        <span className="form-locked-hint">{t("loanModal.editForm.readOnlyHint", "Read-only (Cannot change)")}</span>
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
                                        <label className="form-label">{t("loanModal.editForm.assetType", "Asset Type")}</label>
                                        <span className="form-locked-hint">{t("loanModal.editForm.lockedToItem", "Locked to pledged item")}</span>
                                    </div>
                                    <div style={{ display: "flex", gap: "1rem", opacity: 0.85 }}>
                                        <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", cursor: "not-allowed", color: !isSilver && !isGoldSilver ? "#eab308" : "#9ca3af", fontWeight: "600" }}>
                                            <input type="radio" name="editLoanAssetType" value="gold" checked={!isSilver && !isGoldSilver} disabled readOnly />
                                            {t("loanModal.editForm.goldLoan", "Gold Loan")}
                                        </label>
                                        <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", cursor: "not-allowed", color: isSilver ? "#cbd5e1" : "#9ca3af", fontWeight: "600" }}>
                                            <input type="radio" name="editLoanAssetType" value="silver" checked={isSilver} disabled readOnly />
                                            {t("loanModal.editForm.silverLoan", "Silver Loan")}
                                        </label>
                                        <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", cursor: "not-allowed", color: isGoldSilver ? "#38bdf8" : "#9ca3af", fontWeight: "600" }}>
                                            <input type="radio" name="editLoanAssetType" value="gold_silver" checked={isGoldSilver} disabled readOnly />
                                            {t("loanModal.editForm.goldSilver", "Gold & Silver")}
                                        </label>
                                    </div>
                                </div>

                                <h3 className="form-section-title">
                                    {metalLabel} - {t("loanModal.editForm.sectionTitle", "Item Summary & Loan Account Details")}
                                </h3>

                                {/* Item Reference Row (Locked) */}
                                <div className="form-grid-4">
                                    <div className="form-group">
                                        <label className="form-label">{t("loanModal.editForm.itemName", "Item Name")}</label>
                                        <input type="text" readOnly disabled tabIndex={-1} className="form-input form-input-locked" value={item.item_name || "—"} />
                                    </div>
                                    <div className="form-group">
                                        <label className="form-label">{t("loanModal.editForm.grossWeight", "Gross Weight (g)")}</label>
                                        <input type="text" readOnly disabled tabIndex={-1} className="form-input form-input-locked" value={item.gross_weight !== undefined ? `${item.gross_weight}g` : "—"} />
                                    </div>
                                    <div className="form-group">
                                        <label className="form-label">{t("loanModal.editForm.purity", "Purity (%)")}</label>
                                        <input type="text" readOnly disabled tabIndex={-1} className="form-input form-input-locked" value={item.purity_percentage !== undefined ? `${item.purity_percentage}%` : "—"} />
                                    </div>
                                    <div className="form-group">
                                        <label className="form-label">{t("loanModal.editForm.lockerLocation", "Locker Location")}</label>
                                        <input type="text" readOnly disabled tabIndex={-1} className="form-input form-input-locked" value={item.locker || "Locker A"} />
                                    </div>
                                </div>

                                {/* Editable Loan Account Parameters */}
                                <div className="form-grid-4">
                                    <div className="form-group">
                                        <label className="form-label">{t("loanModal.editForm.principalAmount", "Principal Amount (₹)")}</label>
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
                                        <label className="form-label">{t("loanModal.editForm.outstandingPrincipal", "Outstanding Principal (₹)")}</label>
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
                                        <label className="form-label">{t("loanModal.editForm.monthlyInterest", "Monthly Interest (%)")}</label>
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
                                        <label className="form-label">{t("loanModal.editForm.startDate", "Start Date")}</label>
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
                                        <span className="calc-label">{t("loanModal.editForm.accountEntry", "Account Entry:")}</span>
                                        <span className="calc-val">
                                            {editingLoan.loan_type === "PARENT"
                                                ? t("loanModal.table.parent", "PARENT")
                                                : t("loanModal.table.child", "CHILD")}{" "}
                                            {editingLoan.sequence_no > 0 ? `#${editingLoan.sequence_no}` : ""}
                                        </span>
                                    </div>
                                    <div className="calc-row">
                                        <span className="calc-label">{t("loanModal.editForm.monthlyInterestLabel", "Monthly Interest")} ({editRate || 0}%):</span>
                                        <span className="calc-val calc-gold-value">
                                            <SplitNumber prefix="₹" value={editPreview.monthlyInt} />
                                        </span>
                                    </div>
                                    <div className="calc-row">
                                        <span className="calc-label">{t("loanModal.editForm.accruedInterestLabel", "Estimated Accrued Interest")} ({editPreview.effectiveDays} {t("loanModal.editForm.effDays", "eff. days")}):</span>
                                        <span className="calc-val calc-security-value">
                                            <SplitNumber prefix="₹" value={editPreview.accruedInt} />
                                        </span>
                                    </div>
                                    <div className="calc-row">
                                        <span className="calc-label">{t("loanModal.editForm.recoverableLabel", "Estimated Total Recoverable:")}</span>
                                        <span className="calc-val calc-suggested-value">
                                            <SplitNumber prefix="₹" value={editPreview.recoverable} />
                                        </span>
                                    </div>
                                </div>

                                <div className="form-group form-group-full">
                                    <label className="form-label">{t("loanModal.editForm.loanStatus", "Loan Status")}</label>
                                    <select
                                        value={editStatus}
                                        onChange={(e) => setEditStatus(e.target.value)}
                                        className="form-input"
                                    >
                                        <option value="OPEN">{t("loanModal.editForm.statusOpen", "OPEN (Pending)")}</option>
                                        <option value="CLOSED">{t("loanModal.editForm.statusClosed", "CLOSED (Paid & Settled)")}</option>
                                    </select>
                                </div>

                                <div className="edit-loan-actions">
                                    <button type="submit" disabled={submitting} className="btn-submit-gold edit-submit-btn">
                                        {submitting ? t("common.loading", "Updating...") : t("loanModal.editForm.submit", "Update Loan Account")}
                                    </button>
                                    <button
                                        type="button"
                                        className="btn-cancel-edit"
                                        onClick={() => { setActiveTab("view"); setEditingLoan(null); }}
                                    >
                                        {t("loanModal.editForm.cancel", "Cancel")}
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
                        title={t("loanModal.footer.deleteItemTitle", "Soft delete this item and move it to History (Recoverable)")}
                    >
                        {t("loanModal.footer.deleteItem", "Delete Item")}
                    </button>
                )}
                <button
                    type="button"
                    className="btn-secondary-custom"
                    onClick={onClose}
                >
                    {t("loanModal.footer.closeWindow", "Close Window")}
                </button>
            </div>
        </div>
    );
}

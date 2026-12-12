import React, { useState, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { addKishtApi } from "../../service/unsecuredLoanService";
import { useAuth } from "../../context/AuthContext";
import { sanitizeDecimal } from "../../utils/validation";
import { handleFormEnterNavigation } from "../../utils/formKeyboardNav";

export default function AddKishtModal({ loan, customer, initialPaymentType = "interest", onClose, onSuccess }) {
    const { simulationDate } = useAuth();
    const { t } = useTranslation();
    const today = simulationDate || new Date().toISOString().split("T")[0];

    const totalPayable = loan?.total_payable_amount ?? ((loan?.loan_amount || 0) + (loan?.total_interest || 0));
    const totalKishtPaid = (loan?.kisht_history || []).reduce((sum, k) => sum + (k.amount || 0), 0);
    const currentPending = loan?.remaining_amount !== undefined ? loan.remaining_amount : Math.max(0, totalPayable - totalKishtPaid);
    const remainingPrincipal = loan?.calculation_amount ?? loan?.loan_amount ?? 0;

    const [paymentType, setPaymentType] = useState(initialPaymentType); // "interest" or "principal"
    const [amount, setAmount] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const submitLockRef = useRef(false);

    useEffect(() => {
        const handleEsc = (e) => {
            if (e.key === "Escape" && !loading && onClose) onClose();
        };
        window.addEventListener("keydown", handleEsc);
        return () => window.removeEventListener("keydown", handleEsc);
    }, [loading, onClose]);

    const maxAllowed = paymentType === "principal" ? remainingPrincipal : currentPending;
    const interestDueVal = Math.max(0, Number(loan?.total_interest || 0));

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (submitLockRef.current) return;
        setError("");

        const numAmount = parseFloat(amount);
        if (isNaN(numAmount) || numAmount <= 0) {
            setError(t("unsecuredModals.payKisht.errInvalidAmount", "Please enter a valid amount greater than 0."));
            return;
        }
        if (numAmount > maxAllowed + 0.01) {
            const limitLabel = paymentType === "principal"
                ? t("unsecuredModals.payKisht.limitPrincipal", "remaining principal balance")
                : t("unsecuredModals.payKisht.limitPending", "remaining pending amount");
            setError(
                t("unsecuredModals.payKisht.errExceedsLimit", {
                    limitLabel,
                    amount: Math.round(maxAllowed).toLocaleString("en-IN"),
                    defaultValue: `Payment amount cannot exceed ${limitLabel} (₹${Math.round(maxAllowed).toLocaleString("en-IN")}).`
                })
            );
            return;
        }

        let didSucceed = false;
        try {
            submitLockRef.current = true;
            setLoading(true);
            const res = await addKishtApi(loan.id, {
                customer_id: customer.id,
                loan_id: loan.id,
                amount_of_kishat: numAmount,
                today_date: today,
                pendding_amount: currentPending - numAmount,
                payment_type: paymentType
            });
            didSucceed = true;
            if (onSuccess) {
                onSuccess(res, {
                    loanId: loan.id,
                    customerId: customer.id,
                    amount: numAmount,
                    paymentType: paymentType,
                    date: today
                });
            }
        } catch (err) {
            console.error("Failed to process payment:", err);
            setError(err.response?.data?.detail || t("unsecuredModals.payKisht.errFailed", "Failed to process payment."));
        } finally {
            if (!didSucceed) {
                submitLockRef.current = false;
                setLoading(false);
            }
        }
    };

    const quickFillValue = paymentType === "principal"
        ? remainingPrincipal
        : (interestDueVal > 0 && interestDueVal <= currentPending ? interestDueVal : currentPending);

    return (
        <div className="pay-kisht-modal">
            <h2 className="unsecured-modal-title">
                {paymentType === "principal"
                    ? t("unsecuredModals.payKisht.titlePrincipal", "Pay Loan Amount (Principal)")
                    : t("unsecuredModals.payKisht.titleInterest", "Pay Kisht (Interest)")}
            </h2>
            <p className="unsecured-modal-subtitle">
                {t("unsecuredModals.payKisht.loanTag", "Loan")} #{loan.id} &bull; <strong>{customer?.name}</strong>
            </p>

            {/* Payment Type Selection Tabs */}
            <div className="payment-type-toggle">
                <button
                    type="button"
                    className={`payment-toggle-btn ${paymentType === "interest" ? "active-interest" : ""}`}
                    onClick={() => {
                        setPaymentType("interest");
                        setError("");
                    }}
                >
                    {t("unsecuredModals.payKisht.tabInterest", "Pay Kisht (Interest Only)")}
                </button>
                <button
                    type="button"
                    className={`payment-toggle-btn ${paymentType === "principal" ? "active-principal" : ""}`}
                    onClick={() => {
                        setPaymentType("principal");
                        setError("");
                    }}
                >
                    {t("unsecuredModals.payKisht.tabPrincipal", "Pay Principal (Reduce Loan)")}
                </button>
            </div>

            {error && (
                <div className="unsecured-alert-error">
                    ⚠️ {error}
                </div>
            )}

            {/* Metrics Breakdown Grid */}
            <div className="unsecured-metrics-grid">
                <div className="unsecured-metric-box">
                    <span className="unsecured-metric-label">{t("unsecuredModals.payKisht.remainingPrincipal", "Remaining Principal")}</span>
                    <strong className="unsecured-metric-value" style={{ color: "#ef4444" }}>
                        ₹{Math.round(remainingPrincipal).toLocaleString("en-IN")}
                    </strong>
                </div>

                <div className="unsecured-metric-box">
                    <span className="unsecured-metric-label">{t("unsecuredModals.payKisht.interestRate", "Interest Rate")}</span>
                    <strong className="unsecured-metric-value highlight-gold">
                        {loan.monthly_interest_rate ?? 0}% / {t("unsecuredModals.payKisht.perMonth", "month")}
                    </strong>
                </div>

                <div className="unsecured-metric-box">
                    <span className="unsecured-metric-label">{t("unsecuredModals.payKisht.currentInterestDue", "Current Interest Due")}</span>
                    <strong className="unsecured-metric-value highlight-gold">
                        ₹{Math.round(loan.total_interest || 0).toLocaleString("en-IN")}
                    </strong>
                </div>

                <div className="unsecured-metric-box">
                    <span className="unsecured-metric-label">{t("unsecuredModals.payKisht.currentPendingDues", "Current Pending Dues")}</span>
                    <strong className="unsecured-metric-value highlight-green">
                        ₹{Math.round(currentPending).toLocaleString("en-IN")}
                    </strong>
                </div>
            </div>

            <form onSubmit={handleSubmit} onKeyDown={handleFormEnterNavigation} className="unsecured-form" noValidate>
                <div className="unsecured-form-group">
                    <div className="kisht-label-row">
                        <label className="unsecured-form-label">
                            {paymentType === "principal"
                                ? t("unsecuredModals.payKisht.labelPrincipalAmt", "Principal Paid Amount (₹) *")
                                : t("unsecuredModals.payKisht.labelInterestAmt", "Interest Kisht Amount (₹) *")}
                        </label>
                        {quickFillValue > 0 && (
                            <button
                                type="button"
                                className="kisht-quick-fill-btn"
                                onClick={() => {
                                    setAmount(String(Math.round(quickFillValue * 100) / 100));
                                    setError("");
                                }}
                            >
                                {paymentType === "principal"
                                    ? t("unsecuredModals.payKisht.fillFullPrincipal", { amount: Math.round(quickFillValue).toLocaleString("en-IN"), defaultValue: `Fill Full: ₹${Math.round(quickFillValue).toLocaleString("en-IN")}` })
                                    : t("unsecuredModals.payKisht.fillInterest", { amount: Math.round(quickFillValue).toLocaleString("en-IN"), defaultValue: `Fill Due: ₹${Math.round(quickFillValue).toLocaleString("en-IN")}` })}
                            </button>
                        )}
                    </div>
                    <input
                        type="text"
                        inputMode="decimal"
                        placeholder={paymentType === "principal"
                            ? t("unsecuredModals.payKisht.placeholderPrincipal", "Enter principal amount to reduce")
                            : t("unsecuredModals.payKisht.placeholderInterest", "Enter interest amount to pay")}
                        value={amount}
                        onChange={(e) => {
                            setAmount(sanitizeDecimal(e.target.value, 2));
                            setError("");
                        }}
                        autoFocus
                        required
                        className="unsecured-form-input"
                    />
                    <span className="kisht-helper-note">
                        {paymentType === "principal"
                            ? t("unsecuredModals.payKisht.hintPrincipal", "This amount will reduce the principal loan amount directly and recalculate future interest on remaining balance.")
                            : t("unsecuredModals.payKisht.hintInterest", "This amount pays interest dues without affecting the principal loan amount.")}
                    </span>
                </div>

                <div className="unsecured-form-group">
                    <label className="unsecured-form-label">
                        {t("unsecuredModals.payKisht.paymentDate", "Payment Date")}
                    </label>
                    <input
                        type="date"
                        value={today}
                        disabled
                        className="unsecured-form-input"
                    />
                </div>

                <div className="unsecured-modal-actions">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={loading}
                        className="btn-unsecured-cancel"
                    >
                        {t("common.cancel", "Cancel")}
                    </button>
                    <button
                        type="submit"
                        disabled={loading}
                        className={`btn-unsecured-submit ${paymentType === "principal" ? "btn-principal" : "btn-interest"}`}
                    >
                        {loading
                            ? t("unsecuredModals.payKisht.processing", "Processing...")
                            : paymentType === "principal"
                                ? t("unsecuredModals.payKisht.submitPrincipal", "Pay Principal Amount")
                                : t("unsecuredModals.payKisht.submitInterest", "Pay Kisht Interest")}
                    </button>
                </div>
            </form>
        </div>
    );
}

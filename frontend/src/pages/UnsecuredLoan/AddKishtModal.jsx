import React, { useState } from "react";
import { addKishtApi } from "../../service/unsecuredLoanService";
import { useAuth } from "../../context/AuthContext";
import { sanitizeDecimal } from "../../utils/validation";

export default function AddKishtModal({ loan, customer, initialPaymentType = "interest", onClose, onSuccess }) {
    const { simulationDate } = useAuth();
    const today = simulationDate || new Date().toISOString().split("T")[0];

    const totalPayable = loan?.total_payable_amount ?? ((loan?.loan_amount || 0) + (loan?.total_interest || 0));
    const totalKishtPaid = (loan?.kisht_history || []).reduce((sum, k) => sum + (k.amount || 0), 0);
    const currentPending = loan?.remaining_amount !== undefined ? loan.remaining_amount : Math.max(0, totalPayable - totalKishtPaid);

    const [paymentType, setPaymentType] = useState(initialPaymentType); // "interest" or "principal"
    const [amount, setAmount] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");

        const numAmount = parseFloat(amount);
        if (isNaN(numAmount) || numAmount <= 0) {
            setError("Please enter a valid amount greater than 0.");
            return;
        }
        if (paymentType === "principal" && loan.total_interest !== 0) {
            setError("Please pay all the interest first.");
            return;
        }
        const maxAllowed = paymentType === "principal" ? (loan.loan_amount || 0) : currentPending;
        if (numAmount > maxAllowed + 0.01) {
            const limitLabel = paymentType === "principal" ? "total principal loan amount" : "remaining pending amount";
            setError(`Payment amount cannot exceed ${limitLabel} (₹${Math.round(maxAllowed).toLocaleString("en-IN")}).`);
            return;
        }

        try {
            setLoading(true);
            const res = await addKishtApi(loan.id, {
                customer_id: customer.id,
                loan_id: loan.id,
                amount_of_kishat: numAmount,
                today_date: today,
                pendding_amount: currentPending - numAmount,
                payment_type: paymentType
            });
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
            setError(err.response?.data?.detail || "Failed to process payment.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="pay-kisht-modal">
            <h2 className="unsecured-modal-title">
                {paymentType === "principal" ? "💰 Pay Loan Amount (Principal)" : "💳 Pay Kisht (Interest)"}
            </h2>
            <p className="unsecured-modal-subtitle">
                Loan #{loan.id} &bull; <strong>{customer?.name}</strong>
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
                    🟢 Pay Kisht (Interest Only)
                </button>
                <button
                    type="button"
                    className={`payment-toggle-btn ${paymentType === "principal" ? "active-principal" : ""}`}
                    onClick={() => {
                        setPaymentType("principal");
                        setError("");
                    }}
                >
                    🔴 Pay Loan Amount (Reduce Principal)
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
                    <span className="unsecured-metric-label">Principal Loan Amount</span>
                    <strong className="unsecured-metric-value" style={{ color: "#ef4444" }}>
                        ₹{Math.round(loan.loan_amount || 0).toLocaleString("en-IN")}
                    </strong>
                </div>

                <div className="unsecured-metric-box">
                    <span className="unsecured-metric-label">Interest Rate</span>
                    <strong className="unsecured-metric-value highlight-gold">
                        {loan.monthly_interest_rate ?? 0}% / month
                    </strong>
                </div>

                <div className="unsecured-metric-box">
                    <span className="unsecured-metric-label">Current Interest Due</span>
                    <strong className="unsecured-metric-value highlight-gold">
                        ₹{Math.round(loan.total_interest || 0).toLocaleString("en-IN")}
                    </strong>
                </div>

                <div className="unsecured-metric-box">
                    <span className="unsecured-metric-label">Current Pending Dues</span>
                    <strong className="unsecured-metric-value highlight-green">
                        ₹{Math.round(currentPending).toLocaleString("en-IN")}
                    </strong>
                </div>
            </div>

            <form onSubmit={handleSubmit} className="unsecured-form" noValidate>
                <div className="unsecured-form-group">
                    <label className="unsecured-form-label">
                        {paymentType === "principal" ? "Principal Paid Amount (₹) *" : "Interest Kisht Amount (₹) *"}
                    </label>
                    <input
                        type="text"
                        inputMode="decimal"
                        max={paymentType === "interest" ? `${loan.total_interest}` : `${loan.loan_amount}`}
                        placeholder={paymentType === "principal" ? "Enter principal amount to reduce" : "Enter interest amount to pay"}
                        value={amount}
                        onChange={(e) => {
                            setAmount(sanitizeDecimal(e.target.value, 2));
                            setError("");
                        }}
                        autoFocus
                        required
                        className="unsecured-form-input"
                    />
                    <small style={{ color: "var(--text-muted)", fontSize: "0.75rem", marginTop: "4px" }}>
                        {paymentType === "principal"
                            ? "ℹ️ This amount will reduce the principal loan amount directly and recalculate future interest on remaining balance."
                            : "ℹ️ This amount pays interest dues without affecting the principal loan amount."}
                    </small>
                </div>

                <div className="unsecured-form-group">
                    <label className="unsecured-form-label">
                        Payment Date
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
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={loading}
                        className={`btn-unsecured-submit ${paymentType === "principal" ? "btn-principal" : "btn-interest"}`}
                    >
                        {loading ? "Processing..." : paymentType === "principal" ? "Pay Principal Amount" : "Pay Kisht Interest"}
                    </button>
                </div>
            </form>
        </div>
    );
}

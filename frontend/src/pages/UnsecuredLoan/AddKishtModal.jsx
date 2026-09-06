import React, { useState } from "react";
import { addKishtApi } from "../../service/unsecuredLoanService";
import { useAuth } from "../../context/AuthContext";

export default function AddKishtModal({ loan, customer, onClose, onSuccess }) {
    const { simulationDate } = useAuth();
    const today = simulationDate || new Date().toISOString().split("T")[0];

    const totalPayable = loan?.total_payable_amount ?? ((loan?.loan_amount || 0) + (loan?.total_interest || 0));
    const totalKishtPaid = (loan?.kisht_history || []).reduce((sum, k) => sum + (k.amount || 0), 0);
    const currentPending = loan?.remaining_amount !== undefined ? loan.remaining_amount : Math.max(0, totalPayable - totalKishtPaid);

    const [amount, setAmount] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");

        const numAmount = parseFloat(amount);
        if (isNaN(numAmount) || numAmount <= 0) {
            setError("Please enter a valid installment amount greater than 0.");
            return;
        }

        if (numAmount > currentPending) {
            setError(`Installment amount cannot exceed remaining pending amount (₹${Math.round(currentPending).toLocaleString("en-IN")}).`);
            return;
        }

        try {
            setLoading(true);
            await addKishtApi(loan.id, {
                customer_id: customer.id,
                loan_id: loan.id,
                amount_of_kishat: numAmount,
                today_date: today,
                pendding_amount: currentPending - numAmount
            });
            onSuccess();
        } catch (err) {
            console.error("Failed to add kisht:", err);
            setError(err.response?.data?.detail || "Failed to add installment.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="pay-kisht-modal">
            <h2 className="unsecured-modal-title">
                💳 Pay Installment (Kisht)
            </h2>
            <p className="unsecured-modal-subtitle">
                Loan #{loan.id} &bull; <strong>{customer?.name}</strong>
            </p>

            {error && (
                <div className="unsecured-alert-error">
                    ⚠️ {error}
                </div>
            )}

            {/* Metrics Breakdown Grid */}
            <div className="unsecured-metrics-grid">
                <div className="unsecured-metric-box">
                    <span className="unsecured-metric-label">Total Loan Amount</span>
                    <strong className="unsecured-metric-value">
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
                    <span className="unsecured-metric-label">Interest Amount</span>
                    <strong className="unsecured-metric-value highlight-gold">
                        ₹{Math.round(loan.total_interest || 0).toLocaleString("en-IN")}
                    </strong>
                </div>

                <div className="unsecured-metric-box">
                    <span className="unsecured-metric-label">Current Pending</span>
                    <strong className="unsecured-metric-value highlight-green">
                        ₹{Math.round(currentPending).toLocaleString("en-IN")}
                    </strong>
                </div>
            </div>

            <form onSubmit={handleSubmit} className="unsecured-form">
                <div className="unsecured-form-group">
                    <label className="unsecured-form-label">
                        Installment Amount (₹) *
                    </label>
                    <input
                        type="number"
                        min="1"
                        max={currentPending}
                        step="any"
                        placeholder="Enter amount to pay"
                        value={amount}
                        onChange={(e) => {
                            setAmount(e.target.value);
                            setError("");
                        }}
                        autoFocus
                        required
                        className="unsecured-form-input"
                    />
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
                        className="btn-unsecured-submit"
                    >
                        {loading ? "Processing..." : "Submit Installment"}
                    </button>
                </div>
            </form>
        </div>
    );
}


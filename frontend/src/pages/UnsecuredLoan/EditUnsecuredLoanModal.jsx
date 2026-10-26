import React, { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { updateUnsecuredLoanApi } from "../../service/unsecuredLoanService";
import { sanitizeDecimal, validateInterestRate } from "../../utils/validation";

export default function EditUnsecuredLoanModal({ loan, customerId, onClose, onSuccess }) {
    const { simulationDate } = useAuth();
    const todayStr = simulationDate || new Date().toISOString().split("T")[0];

    const [formData, setFormData] = useState({
        customer_id: customerId || loan.customer_id,
        loan_id: loan.id,
        loan_amount: loan.loan_amount !== undefined ? loan.loan_amount.toString() : "",
        monthly_interest_rate: loan.monthly_interest_rate !== undefined ? loan.monthly_interest_rate.toString() : "",
        pledge_date: loan.pledge_date || todayStr,
        today_date: loan.today_date || todayStr,
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const handleDecimalChange = (field) => (e) => {
        const clean = sanitizeDecimal(e.target.value, 2);
        setFormData(prev => ({ ...prev, [field]: clean }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");

        const loanAmount = parseFloat(formData.loan_amount);
        if (!formData.loan_amount || isNaN(loanAmount) || loanAmount <= 0) {
            setError("Loan amount must be greater than 0.");
            return;
        }

        const rateErr = validateInterestRate(formData.monthly_interest_rate);
        if (rateErr) {
            setError(rateErr);
            return;
        }

        try {
            setLoading(true);
            const payload = {
                customer_id: parseInt(formData.customer_id, 10),
                loan_id: parseInt(formData.loan_id, 10),
                loan_amount: parseFloat(formData.loan_amount),
                monthly_interest_rate: parseFloat(formData.monthly_interest_rate),
                pledge_date: formData.pledge_date,
                today_date: formData.today_date,
            };

            const res = await updateUnsecuredLoanApi(payload);
            setLoading(false);
            if (onSuccess) onSuccess(payload, res);
        } catch (err) {
            setLoading(false);
            console.error("Failed to update unsecured loan:", err);
            setError(
                err.response?.data?.detail || "Failed to update unsecured loan. Please check inputs."
            );
        }
    };

    return (
        <div className="add-unsecured-modal">
            <h2 className="unsecured-modal-title">
                ✏️ Edit Unsecured Loan #{loan.id}
            </h2>

            {error && (
                <div className="unsecured-alert-error">
                    ⚠️ {error}
                </div>
            )}

            <form onSubmit={handleSubmit} className="unsecured-form" noValidate>
                <div className="unsecured-form-grid-2">
                    <div className="unsecured-form-group">
                        <label className="unsecured-form-label">
                            Loan Amount (₹) *
                        </label>
                        <input
                            type="text"
                            inputMode="decimal"
                            name="loan_amount"
                            value={formData.loan_amount}
                            onChange={handleDecimalChange("loan_amount")}
                            placeholder="e.g. 50000"
                            required
                            className="unsecured-form-input"
                        />
                    </div>

                    <div className="unsecured-form-group">
                        <label className="unsecured-form-label">
                            Monthly Interest Rate (%) *
                        </label>
                        <input
                            type="text"
                            inputMode="decimal"
                            name="monthly_interest_rate"
                            value={formData.monthly_interest_rate}
                            onChange={handleDecimalChange("monthly_interest_rate")}
                            placeholder="e.g. 2.5"
                            required
                            className="unsecured-form-input"
                        />
                    </div>
                </div>

                <div className="unsecured-form-grid-2">
                    <div className="unsecured-form-group">
                        <label className="unsecured-form-label">
                            Pledge Date *
                        </label>
                        <input
                            type="date"
                            name="pledge_date"
                            value={formData.pledge_date}
                            onChange={(e) => setFormData(p => ({ ...p, pledge_date: e.target.value }))}
                            required
                            className="unsecured-form-input"
                        />
                    </div>

                    <div className="unsecured-form-group">
                        <label className="unsecured-form-label">
                            Calculation Date (Today)
                        </label>
                        <input
                            type="date"
                            name="today_date"
                            value={formData.today_date}
                            onChange={(e) => setFormData(p => ({ ...p, today_date: e.target.value }))}
                            className="unsecured-form-input"
                        />
                    </div>
                </div>

                <div className="unsecured-modal-actions">
                    <button
                        type="button"
                        onClick={onClose}
                        className="btn-unsecured-cancel"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={loading}
                        className="btn-unsecured-submit"
                    >
                        {loading ? "Updating..." : "Save Changes"}
                    </button>
                </div>
            </form>
        </div>
    );
}

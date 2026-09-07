import React, { useState } from "react";
import { addUnsecuredLoanToCustomerApi } from "../../service/unsecuredLoanService";
import { useAuth } from "../../context/AuthContext";

export default function AddUnsecuredLoanModal({ customer, onClose, onSuccess }) {
    const { simulationDate } = useAuth();
    const todayStr = simulationDate || new Date().toISOString().split("T")[0];

    const [formData, setFormData] = useState({
        loan_amount: "",
        monthly_interest_rate: "",
        pledge_date: todayStr,
        today_date: todayStr,
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData((prev) => ({
            ...prev,
            [name]: value,
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");

        if (!formData.loan_amount || parseFloat(formData.loan_amount) <= 0) {
            setError("Loan amount must be greater than 0.");
            return;
        }

        if (formData.monthly_interest_rate === "" || parseFloat(formData.monthly_interest_rate) < 0) {
            setError("Please enter a valid monthly interest rate.");
            return;
        }

        try {
            setLoading(true);
            const payload = {
                customer_id: customer.id,
                loan_amount: parseFloat(formData.loan_amount),
                monthly_interest_rate: parseFloat(formData.monthly_interest_rate),
                pledge_date: formData.pledge_date,
                today_date: formData.today_date,
            };

            await addUnsecuredLoanToCustomerApi(payload);
            setLoading(false);
            if (onSuccess) onSuccess();
        } catch (err) {
            setLoading(false);
            console.error("Failed to add unsecured loan to customer:", err);
            setError(
                err.response?.data?.detail || "Failed to add loan. Please check inputs."
            );
        }
    };

    return (
        <div className="add-unsecured-modal">
            <h2 className="unsecured-modal-title">
                ➕ Add New Loan for {customer.name}
            </h2>
            <p className="unsecured-modal-subtitle">
                Issue another loan to <strong>{customer.name}</strong> ({customer.mobile || "N/A"})
            </p>

            {error && (
                <div className="unsecured-alert-error">
                    ⚠️ {error}
                </div>
            )}

            <form onSubmit={handleSubmit} className="unsecured-form">
                <div className="unsecured-form-grid-2">
                    <div className="unsecured-form-group">
                        <label className="unsecured-form-label">
                            Loan Amount (₹) *
                        </label>
                        <input
                            type="number"
                            step="any"
                            name="loan_amount"
                            value={formData.loan_amount}
                            onChange={handleChange}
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
                            type="number"
                            step="any"
                            name="monthly_interest_rate"
                            value={formData.monthly_interest_rate}
                            onChange={handleChange}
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
                            onChange={handleChange}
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
                            onChange={handleChange}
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
                        {loading ? "Adding..." : "Add Loan"}
                    </button>
                </div>
            </form>
        </div>
    );
}

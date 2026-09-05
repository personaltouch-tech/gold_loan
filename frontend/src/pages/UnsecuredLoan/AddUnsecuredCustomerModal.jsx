import React, { useState } from "react";
import { createUnsecuredLoanApi } from "../../service/unsecuredLoanService";

export default function AddUnsecuredCustomerModal({ onClose, onSuccess }) {
    const todayStr = new Date().toISOString().split("T")[0];

    const [formData, setFormData] = useState({
        customer_name: "",
        customer_mobile_number: "",
        customer_address: "",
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

        if (!formData.customer_name || !formData.customer_mobile_number || !formData.customer_address) {
            setError("Please fill out all customer details.");
            return;
        }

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
                customer_name: formData.customer_name,
                customer_mobile_number: formData.customer_mobile_number,
                customer_address: formData.customer_address,
                loan_amount: parseFloat(formData.loan_amount),
                monthly_interest_rate: parseFloat(formData.monthly_interest_rate),
                pledge_date: formData.pledge_date,
                today_date: formData.today_date,
            };

            await createUnsecuredLoanApi(payload);
            setLoading(false);
            if (onSuccess) onSuccess();
        } catch (err) {
            setLoading(false);
            console.error("Failed to add unsecured loan:", err);
            setError(
                err.response?.data?.detail || "Failed to create unsecured loan. Please check inputs."
            );
        }
    };

    return (
        <div className="add-unsecured-modal">
            <h2 className="unsecured-modal-title">
                ➕ Add Unsecured Loan / Customer
            </h2>
            <p className="unsecured-modal-subtitle">
                Fill in customer information and loan parameters below.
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
                            Customer Name *
                        </label>
                        <input
                            type="text"
                            name="customer_name"
                            value={formData.customer_name}
                            onChange={handleChange}
                            placeholder="e.g. Ramesh Kumar"
                            required
                            className="unsecured-form-input"
                        />
                    </div>

                    <div className="unsecured-form-group">
                        <label className="unsecured-form-label">
                            Mobile Number *
                        </label>
                        <input
                            type="number"
                            name="customer_mobile_number"
                            value={formData.customer_mobile_number}
                            onChange={handleChange}
                            placeholder="e.g. 9876543210"
                            required
                            className="unsecured-form-input"
                        />
                    </div>
                </div>

                <div className="unsecured-form-group">
                    <label className="unsecured-form-label">
                        Address *
                    </label>
                    <input
                        type="text"
                        name="customer_address"
                        value={formData.customer_address}
                        onChange={handleChange}
                        placeholder="e.g. Main Market, City"
                        required
                        className="unsecured-form-input"
                    />
                </div>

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
                        {loading ? "Saving..." : "Add Unsecured Loan"}
                    </button>
                </div>
            </form>
        </div>
    );
}


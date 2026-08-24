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
        <div className="add-unsecured-modal" style={{ padding: "1.5rem", color: "var(--text-white, #fff)" }}>
            <h2 style={{ marginBottom: "1.2rem", color: "var(--gold-primary, #c5a028)", fontSize: "1.4rem" }}>
                ➕ Add Unsecured Loan / Customer
            </h2>

            {error && (
                <div style={{
                    backgroundColor: "rgba(220, 38, 38, 0.2)",
                    border: "1px solid #dc2626",
                    color: "#f87171",
                    padding: "0.75rem",
                    borderRadius: "6px",
                    marginBottom: "1rem",
                    fontSize: "0.9rem"
                }}>
                    {error}
                </div>
            )}

            <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
                    <div>
                        <label style={{ display: "block", marginBottom: "0.3rem", fontSize: "0.85rem", color: "var(--text-muted, #9ca3af)" }}>
                            Customer Name *
                        </label>
                        <input
                            type="text"
                            name="customer_name"
                            value={formData.customer_name}
                            onChange={handleChange}
                            placeholder="e.g. Ramesh Kumar"
                            required
                            style={{
                                width: "100%",
                                padding: "0.6rem 0.8rem",
                                borderRadius: "6px",
                                border: "1px solid var(--border-color, #374151)",
                                backgroundColor: "var(--emerald-card, #1e293b)",
                                color: "#fff"
                            }}
                        />
                    </div>

                    <div>
                        <label style={{ display: "block", marginBottom: "0.3rem", fontSize: "0.85rem", color: "var(--text-muted, #9ca3af)" }}>
                            Mobile Number *
                        </label>
                        <input
                            type="number"
                            name="customer_mobile_number"
                            value={formData.customer_mobile_number}
                            onChange={handleChange}
                            placeholder="e.g. 9876543210"
                            required
                            style={{
                                width: "100%",
                                padding: "0.6rem 0.8rem",
                                borderRadius: "6px",
                                border: "1px solid var(--border-color, #374151)",
                                backgroundColor: "var(--emerald-card, #1e293b)",
                                color: "#fff"
                            }}
                        />
                    </div>
                </div>

                <div>
                    <label style={{ display: "block", marginBottom: "0.3rem", fontSize: "0.85rem", color: "var(--text-muted, #9ca3af)" }}>
                        Address *
                    </label>
                    <input
                        type="text"
                        name="customer_address"
                        value={formData.customer_address}
                        onChange={handleChange}
                        placeholder="e.g. Main Market, City"
                        required
                        style={{
                            width: "100%",
                            padding: "0.6rem 0.8rem",
                            borderRadius: "6px",
                            border: "1px solid var(--border-color, #374151)",
                            backgroundColor: "var(--emerald-card, #1e293b)",
                            color: "#fff"
                        }}
                    />
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
                    <div>
                        <label style={{ display: "block", marginBottom: "0.3rem", fontSize: "0.85rem", color: "var(--text-muted, #9ca3af)" }}>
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
                            style={{
                                width: "100%",
                                padding: "0.6rem 0.8rem",
                                borderRadius: "6px",
                                border: "1px solid var(--border-color, #374151)",
                                backgroundColor: "var(--emerald-card, #1e293b)",
                                color: "#fff"
                            }}
                        />
                    </div>

                    <div>
                        <label style={{ display: "block", marginBottom: "0.3rem", fontSize: "0.85rem", color: "var(--text-muted, #9ca3af)" }}>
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
                            style={{
                                width: "100%",
                                padding: "0.6rem 0.8rem",
                                borderRadius: "6px",
                                border: "1px solid var(--border-color, #374151)",
                                backgroundColor: "var(--emerald-card, #1e293b)",
                                color: "#fff"
                            }}
                        />
                    </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
                    <div>
                        <label style={{ display: "block", marginBottom: "0.3rem", fontSize: "0.85rem", color: "var(--text-muted, #9ca3af)" }}>
                            Pledge Date *
                        </label>
                        <input
                            type="date"
                            name="pledge_date"
                            value={formData.pledge_date}
                            onChange={handleChange}
                            required
                            style={{
                                width: "100%",
                                padding: "0.6rem 0.8rem",
                                borderRadius: "6px",
                                border: "1px solid var(--border-color, #374151)",
                                backgroundColor: "var(--emerald-card, #1e293b)",
                                color: "#fff"
                            }}
                        />
                    </div>

                    <div>
                        <label style={{ display: "block", marginBottom: "0.3rem", fontSize: "0.85rem", color: "var(--text-muted, #9ca3af)" }}>
                            Calculation Date (Today)
                        </label>
                        <input
                            type="date"
                            name="today_date"
                            value={formData.today_date}
                            onChange={handleChange}
                            style={{
                                width: "100%",
                                padding: "0.6rem 0.8rem",
                                borderRadius: "6px",
                                border: "1px solid var(--border-color, #374151)",
                                backgroundColor: "var(--emerald-card, #1e293b)",
                                color: "#fff"
                            }}
                        />
                    </div>
                </div>

                <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.8rem", marginTop: "1rem" }}>
                    <button
                        type="button"
                        onClick={onClose}
                        style={{
                            padding: "0.6rem 1.2rem",
                            borderRadius: "6px",
                            border: "1px solid var(--border-color, #4b5563)",
                            backgroundColor: "transparent",
                            color: "#d1d5db",
                            cursor: "pointer"
                        }}
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={loading}
                        style={{
                            padding: "0.6rem 1.4rem",
                            borderRadius: "6px",
                            border: "none",
                            backgroundColor: "var(--gold-primary, #c5a028)",
                            color: "#000",
                            fontWeight: "bold",
                            cursor: loading ? "not-allowed" : "pointer",
                            opacity: loading ? 0.7 : 1
                        }}
                    >
                        {loading ? "Saving..." : "Add Unsecured Loan"}
                    </button>
                </div>
            </form>
        </div>
    );
}

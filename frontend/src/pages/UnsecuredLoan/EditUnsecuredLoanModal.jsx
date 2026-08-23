import React, { useState } from "react";
import { updateUnsecuredLoanApi } from "../../service/unsecuredLoanService";

export default function EditUnsecuredLoanModal({ loan, customerId, onClose, onSuccess }) {
    const todayStr = new Date().toISOString().split("T")[0];

    const [formData, setFormData] = useState({
        customer_id: customerId || loan.customer_id,
        loan_id: loan.id,
        loan_amount: loan.loan_amount || "",
        monthly_interest_rate: loan.monthly_interest_rate || "",
        pledge_date: loan.pledge_date || todayStr,
        today_date: loan.today_date || todayStr,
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
                customer_id: parseInt(formData.customer_id, 10),
                loan_id: parseInt(formData.loan_id, 10),
                loan_amount: parseFloat(formData.loan_amount),
                monthly_interest_rate: parseFloat(formData.monthly_interest_rate),
                pledge_date: formData.pledge_date,
                today_date: formData.today_date,
            };

            await updateUnsecuredLoanApi(payload);
            setLoading(false);
            if (onSuccess) onSuccess();
        } catch (err) {
            setLoading(false);
            console.error("Failed to update unsecured loan:", err);
            setError(
                err.response?.data?.detail || "Failed to update unsecured loan. Please check inputs."
            );
        }
    };

    return (
        <div className="edit-unsecured-modal" style={{ padding: "1.5rem", color: "var(--text-white, #fff)" }}>
            <h2 style={{ marginBottom: "1.2rem", color: "var(--gold-primary, #c5a028)", fontSize: "1.4rem" }}>
                ✏️ Edit Unsecured Loan #{loan.id}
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
                        {loading ? "Updating..." : "Save Changes"}
                    </button>
                </div>
            </form>
        </div>
    );
}

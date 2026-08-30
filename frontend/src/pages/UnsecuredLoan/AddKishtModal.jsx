import React, { useState } from "react";
import { addKishtApi } from "../../service/unsecuredLoanService";
import { useAuth } from "../../context/AuthContext";

export default function AddKishtModal({ loan, customer, onClose, onSuccess }) {
    const { simulationDate } = useAuth();
    const today = simulationDate || new Date().toISOString().split("T")[0];

    const currentPending = loan.remaining_amount ?? 0;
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
        <div style={{ padding: "1.5rem", color: "var(--text-white, #fff)", width: "100%", maxWidth: "480px" }}>
            <h2 style={{ marginBottom: "0.4rem", color: "var(--gold-primary, #c5a028)", fontSize: "1.4rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                💳 Pay Installment (Kisht)
            </h2>
            <p style={{ color: "var(--text-muted, #9ca3af)", fontSize: "0.85rem", marginBottom: "1.2rem" }}>
                Loan #{loan.id} &bull; <span style={{ color: "#fff", fontWeight: "600" }}>{customer?.name}</span>
            </p>

            {error && (
                <div style={{
                    backgroundColor: "rgba(220, 38, 38, 0.2)",
                    border: "1px solid #dc2626",
                    color: "#f87171",
                    padding: "0.75rem",
                    borderRadius: "6px",
                    marginBottom: "1rem",
                    fontSize: "0.85rem"
                }}>
                    {error}
                </div>
            )}

            <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                <div style={{
                    backgroundColor: "rgba(255, 255, 255, 0.03)",
                    border: "1px solid var(--border-color, rgba(255, 255, 255, 0.1))",
                    padding: "1rem",
                    borderRadius: "8px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.6rem"
                }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.9rem" }}>
                        <span style={{ color: "var(--text-muted, #9ca3af)" }}>Total Loan Amount:</span>
                        <strong style={{ color: "#fff" }}>₹{Math.round(loan.loan_amount || 0).toLocaleString("en-IN")}</strong>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.9rem" }}>
                        <span style={{ color: "var(--text-muted, #9ca3af)" }}>Current Pending Amount:</span>
                        <strong style={{ color: "var(--gold-primary, #c5a028)", fontSize: "1.05rem" }}>₹{Math.round(currentPending).toLocaleString("en-IN")}</strong>
                    </div>
                </div>

                <div>
                    <label style={{ display: "block", marginBottom: "0.3rem", fontSize: "0.85rem", color: "var(--text-muted, #9ca3af)" }}>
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
                        style={{
                            width: "100%",
                            padding: "0.65rem 0.85rem",
                            borderRadius: "6px",
                            border: "1px solid var(--border-color, #374151)",
                            backgroundColor: "var(--emerald-card, #1e293b)",
                            color: "#fff",
                            fontSize: "0.95rem",
                            boxSizing: "border-box"
                        }}
                    />
                </div>

                <div>
                    <label style={{ display: "block", marginBottom: "0.3rem", fontSize: "0.85rem", color: "var(--text-muted, #9ca3af)" }}>
                        Payment Date
                    </label>
                    <input
                        type="date"
                        value={today}
                        disabled
                        style={{
                            width: "100%",
                            padding: "0.65rem 0.85rem",
                            borderRadius: "6px",
                            border: "1px solid var(--border-color, #374151)",
                            backgroundColor: "rgba(30, 41, 59, 0.5)",
                            color: "var(--text-muted, #9ca3af)",
                            cursor: "not-allowed",
                            fontSize: "0.95rem",
                            boxSizing: "border-box"
                        }}
                    />
                </div>

                <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.8rem", marginTop: "1rem" }}>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={loading}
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
                        {loading ? "Processing..." : "Submit Installment"}
                    </button>
                </div>
            </form>
        </div>
    );
}

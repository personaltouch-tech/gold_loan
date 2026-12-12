import React, { useState, useRef } from "react";
import { useTranslation } from "react-i18next";
import { addUnsecuredLoanToCustomerApi } from "../../service/unsecuredLoanService";
import { useAuth } from "../../context/AuthContext";
import { sanitizeDecimal, validateInterestRate } from "../../utils/validation";
import { handleFormEnterNavigation } from "../../utils/formKeyboardNav";

export default function AddUnsecuredLoanModal({ customer, onClose, onSuccess }) {
    const { simulationDate } = useAuth();
    const { t } = useTranslation();
    const todayStr = simulationDate || new Date().toISOString().split("T")[0];

    const [formData, setFormData] = useState({
        loan_amount: "",
        monthly_interest_rate: "",
        pledge_date: todayStr,
        today_date: todayStr,
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const submitLockRef = useRef(false);

    const handleDecimalChange = (field) => (e) => {
        const clean = sanitizeDecimal(e.target.value, 2);
        setFormData(prev => ({ ...prev, [field]: clean }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (submitLockRef.current) return;
        setError("");

        const loan = parseFloat(formData.loan_amount);
        if (!formData.loan_amount || isNaN(loan) || loan <= 0) {
            setError(t("unsecuredModals.addLoan.errLoan", "Loan amount must be greater than 0."));
            return;
        }

        const rateErr = validateInterestRate(formData.monthly_interest_rate);
        if (rateErr) {
            setError(rateErr);
            return;
        }

        let didSucceed = false;
        try {
            submitLockRef.current = true;
            setLoading(true);
            const payload = {
                customer_id: customer.id,
                loan_amount: parseFloat(formData.loan_amount),
                monthly_interest_rate: parseFloat(formData.monthly_interest_rate),
                pledge_date: formData.pledge_date,
                today_date: formData.today_date,
            };

            const res = await addUnsecuredLoanToCustomerApi(payload);
            didSucceed = true;
            if (onSuccess) onSuccess(res, payload);
        } catch (err) {
            console.error("Failed to add unsecured loan to customer:", err);
            setError(
                err.response?.data?.detail || t("unsecuredModals.addLoan.errFailed", "Failed to add loan. Please check inputs.")
            );
        } finally {
            if (!didSucceed) {
                submitLockRef.current = false;
                setLoading(false);
            }
        }
    };

    return (
        <div className="add-unsecured-modal">
            <h2 className="unsecured-modal-title">
                {t("unsecuredModals.addLoan.title", { name: customer.name, defaultValue: `Add New Loan for ${customer.name}` })}
            </h2>
            <p className="unsecured-modal-subtitle">
                {t("unsecuredModals.addLoan.subtitle", "Issue another loan to")} <strong>{customer.name}</strong> ({customer.mobile || "N/A"})
            </p>

            {error && (
                <div className="unsecured-alert-error">
                    ⚠️ {error}
                </div>
            )}

            <form onSubmit={handleSubmit} onKeyDown={handleFormEnterNavigation} className="unsecured-form" noValidate>
                <div className="unsecured-form-grid-2">
                    <div className="unsecured-form-group">
                        <label className="unsecured-form-label">
                            {t("unsecuredModals.addLoan.loanAmount", "Loan Amount (₹) *")}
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
                            {t("unsecuredModals.addLoan.monthlyInterestRate", "Monthly Interest Rate (%) *")}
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
                            {t("unsecuredModals.addLoan.pledgeDate", "Pledge Date *")}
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
                            {t("unsecuredModals.addLoan.calcDate", "Calculation Date (Today)")}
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
                        {t("common.cancel", "Cancel")}
                    </button>
                    <button
                        type="submit"
                        disabled={loading}
                        className="btn-unsecured-submit"
                    >
                        {loading ? t("unsecuredModals.addLoan.adding", "Adding...") : t("unsecuredModals.addLoan.submitBtn", "Add Loan")}
                    </button>
                </div>
            </form>
        </div>
    );
}

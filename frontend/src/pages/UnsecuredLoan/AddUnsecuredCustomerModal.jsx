import React, { useState, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../context/AuthContext";
import { createUnsecuredLoanApi } from "../../service/unsecuredLoanService";
import { handleFormEnterNavigation } from "../../utils/formKeyboardNav";
import {
    sanitizeCustomerName,
    sanitizeMobile,
    sanitizeAddress,
    sanitizeDecimal,
    validateCustomerName,
    validateMobileNumber,
    validateAddress,
    validateInterestRate
} from "../../utils/validation";

export default function AddUnsecuredCustomerModal({ onClose, onSuccess }) {
    const { simulationDate } = useAuth();
    const { t } = useTranslation();
    const todayStr = simulationDate || new Date().toISOString().split("T")[0];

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
    const [fieldErrors, setFieldErrors] = useState({});
    const submitLockRef = useRef(false);

    const handleNameChange = (e) => {
        const clean = sanitizeCustomerName(e.target.value);
        setFormData(prev => ({ ...prev, customer_name: clean }));
    };

    const handleMobileChange = (e) => {
        const clean = sanitizeMobile(e.target.value);
        setFormData(prev => ({ ...prev, customer_mobile_number: clean }));
    };

    const handleAddressChange = (e) => {
        const clean = sanitizeAddress(e.target.value);
        setFormData(prev => ({ ...prev, customer_address: clean }));
    };

    const handleDecimalChange = (field, maxDecimals = 2) => (e) => {
        const clean = sanitizeDecimal(e.target.value, maxDecimals);
        setFormData(prev => ({ ...prev, [field]: clean }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (submitLockRef.current) return;
        setError("");
        const errs = {};

        const nameErr = validateCustomerName(formData.customer_name);
        if (nameErr) errs.customer_name = nameErr;

        const mobileErr = validateMobileNumber(formData.customer_mobile_number);
        if (mobileErr) errs.customer_mobile_number = mobileErr;

        const addrErr = validateAddress(formData.customer_address);
        if (addrErr) errs.customer_address = addrErr;

        const loan = parseFloat(formData.loan_amount);
        if (!formData.loan_amount || isNaN(loan) || loan <= 0) {
            errs.loan_amount = t("unsecuredModals.addCustomer.errLoan", "Loan amount must be greater than 0.");
        }

        const rateErr = validateInterestRate(formData.monthly_interest_rate);
        if (rateErr) errs.monthly_interest_rate = rateErr;

        setFieldErrors(errs);

        if (Object.keys(errs).length > 0) {
            setError(Object.values(errs)[0]);
            return;
        }

        let didSucceed = false;
        try {
            submitLockRef.current = true;
            setLoading(true);
            const payload = {
                customer_name: formData.customer_name.trim(),
                customer_mobile_number: formData.customer_mobile_number.trim(),
                customer_address: formData.customer_address.trim(),
                loan_amount: parseFloat(formData.loan_amount),
                monthly_interest_rate: parseFloat(formData.monthly_interest_rate),
                pledge_date: formData.pledge_date,
                today_date: formData.today_date,
            };

            await createUnsecuredLoanApi(payload);
            didSucceed = true;
            if (onSuccess) onSuccess();
        } catch (err) {
            console.error("Failed to add unsecured loan:", err);
            setError(
                err.response?.data?.detail || t("unsecuredModals.addCustomer.errFailed", "Failed to create unsecured loan. Please check inputs.")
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
                {t("unsecuredModals.addCustomer.title", "Add Unsecured Loan / Customer")}
            </h2>
            <p className="unsecured-modal-subtitle">
                {t("unsecuredModals.addCustomer.subtitle", "Fill in customer information and loan parameters below.")}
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
                            {t("unsecuredModals.addCustomer.customerName", "Customer Name * (Letters only)")}
                        </label>
                        <input
                            type="text"
                            name="customer_name"
                            value={formData.customer_name}
                            onChange={handleNameChange}
                            placeholder={t("unsecuredModals.addCustomer.namePlaceholder", "e.g. Ramesh Kumar")}
                            required
                            className={`unsecured-form-input ${fieldErrors.customer_name ? "form-input-error" : ""}`}
                        />
                        {fieldErrors.customer_name && (
                            <span className="form-error-text">⚠️ {fieldErrors.customer_name}</span>
                        )}
                    </div>

                    <div className="unsecured-form-group">
                        <label className="unsecured-form-label">
                            {t("unsecuredModals.addCustomer.mobileNumber", "Mobile Number *")} ({formData.customer_mobile_number.length}/10 {t("unsecuredModals.addCustomer.digitsSuffix", "digits")})
                        </label>
                        <input
                            type="tel"
                            maxLength={10}
                            name="customer_mobile_number"
                            value={formData.customer_mobile_number}
                            onChange={handleMobileChange}
                            placeholder="e.g. 9876543210"
                            required
                            className={`unsecured-form-input ${fieldErrors.customer_mobile_number ? "form-input-error" : ""}`}
                        />
                        {fieldErrors.customer_mobile_number && (
                            <span className="form-error-text">⚠️ {fieldErrors.customer_mobile_number}</span>
                        )}
                    </div>
                </div>

                <div className="unsecured-form-group">
                    <label className="unsecured-form-label">
                        {t("unsecuredModals.addCustomer.address", "Address *")}
                    </label>
                    <input
                        type="text"
                        name="customer_address"
                        value={formData.customer_address}
                        onChange={handleAddressChange}
                        placeholder={t("unsecuredModals.addCustomer.addressPlaceholder", "e.g. Main Market, City")}
                        required
                        className={`unsecured-form-input ${fieldErrors.customer_address ? "form-input-error" : ""}`}
                    />
                    {fieldErrors.customer_address && (
                        <span className="form-error-text">⚠️ {fieldErrors.customer_address}</span>
                    )}
                </div>

                <div className="unsecured-form-grid-2">
                    <div className="unsecured-form-group">
                        <label className="unsecured-form-label">
                            {t("unsecuredModals.addCustomer.loanAmount", "Loan Amount (₹) *")}
                        </label>
                        <input
                            type="text"
                            inputMode="decimal"
                            name="loan_amount"
                            value={formData.loan_amount}
                            onChange={handleDecimalChange("loan_amount", 2)}
                            placeholder="e.g. 50000"
                            required
                            className={`unsecured-form-input ${fieldErrors.loan_amount ? "form-input-error" : ""}`}
                        />
                        {fieldErrors.loan_amount && (
                            <span className="form-error-text">⚠️ {fieldErrors.loan_amount}</span>
                        )}
                    </div>

                    <div className="unsecured-form-group">
                        <label className="unsecured-form-label">
                            {t("unsecuredModals.addCustomer.monthlyInterestRate", "Monthly Interest Rate (%) *")}
                        </label>
                        <input
                            type="text"
                            inputMode="decimal"
                            name="monthly_interest_rate"
                            value={formData.monthly_interest_rate}
                            onChange={handleDecimalChange("monthly_interest_rate", 2)}
                            placeholder="e.g. 2.5"
                            required
                            className={`unsecured-form-input ${fieldErrors.monthly_interest_rate ? "form-input-error" : ""}`}
                        />
                        {fieldErrors.monthly_interest_rate && (
                            <span className="form-error-text">⚠️ {fieldErrors.monthly_interest_rate}</span>
                        )}
                    </div>
                </div>

                <div className="unsecured-form-grid-2">
                    <div className="unsecured-form-group">
                        <label className="unsecured-form-label">
                            {t("unsecuredModals.addCustomer.pledgeDate", "Pledge Date *")}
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
                            {t("unsecuredModals.addCustomer.calcDate", "Calculation Date (Today)")}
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
                        {loading ? t("unsecuredModals.addCustomer.saving", "Saving...") : t("unsecuredModals.addCustomer.submitBtn", "Add Unsecured Loan")}
                    </button>
                </div>
            </form>
        </div>
    );
}

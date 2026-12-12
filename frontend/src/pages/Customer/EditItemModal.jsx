import { useState, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../context/AuthContext";
import { updateGoldItemApi, getLockersApi } from "../../service/customerService";
import SplitNumber from "../../components/Common/SplitNumber";
import GoldSilverLoanFields, {
    computeGoldSilverCalculations,
    validateGoldSilverFields
} from "../../components/Customer/GoldSilverLoanFields";
import { handleFormEnterNavigation } from "../../utils/formKeyboardNav";
import {
    sanitizeItemName,
    sanitizeDecimal,
    sanitizeInteger,
    sanitizeLockerName,
    validateItemName,
    validateGrossWeight,
    validateStoneWeight,
    validatePurity,
    validateSecurityMargin,
    validateInterestRate,
    validateTenure,
    validateLoanAmount
} from "../../utils/validation";
import {
    getGoldItemPresets,
    getSilverItemPresets,
    getPurityPresets,
    getPurityLabel
} from "../../service/presetService";
import "../addcustomer/AddCustomer.css";

const getLocalTodayStr = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export default function EditItemModal({ item, customer, onClose, onSuccess, isSecureFolder = false }) {
    const { todayGoldRate, todaySilverRate, simulationDate } = useAuth();
    const { t } = useTranslation();
    const [lockers, setLockers] = useState([]);

    const assetType = item.item_type === "gold_silver"
        ? "gold_silver"
        : (item.item_type === "silver" ? "silver" : "gold");
    const isSilver = assetType === "silver";
    const isGoldSilver = assetType === "gold_silver";

    // Read-only customer identity fields (visible, never modifiable in Edit Loan)
    const resolvedCustomer = customer || item.customer || {};
    const customerDetails = {
        name: resolvedCustomer.name || "—",
        mobile: resolvedCustomer.mobile || "—",
        address: resolvedCustomer.address || "—"
    };

    const [goldPresets, setGoldPresets] = useState(() => getGoldItemPresets());
    const [silverPresets, setSilverPresets] = useState(() => getSilverItemPresets());
    const [purityPresets, setPurityPresets] = useState(() => getPurityPresets());

    const initialItemPresets = isSilver ? getSilverItemPresets() : getGoldItemPresets();
    const initialPurityStr = item.purity_percentage !== undefined ? item.purity_percentage.toString() : "75.0";

    const [isCustomItemName, setIsCustomItemName] = useState(() => {
        const name = item.item_name || "";
        return Boolean(name) && !initialItemPresets.includes(name);
    });
    const [isCustomPurity, setIsCustomPurity] = useState(() => {
        const presets = getPurityPresets();
        return Boolean(initialPurityStr) && !presets.some(p => parseFloat(p) === parseFloat(initialPurityStr));
    });

    useEffect(() => {
        const handlePresetsUpdated = () => {
            setGoldPresets(getGoldItemPresets());
            setSilverPresets(getSilverItemPresets());
            setPurityPresets(getPurityPresets());
        };
        window.addEventListener("presetsUpdated", handlePresetsUpdated);
        return () => window.removeEventListener("presetsUpdated", handlePresetsUpdated);
    }, []);

    const currentItemPresets = isSilver ? silverPresets : goldPresets;

    const [form, setForm] = useState({
        item_name: item.item_name || "",
        gross_weight: item.gross_weight !== undefined ? item.gross_weight.toString() : "0.000",
        stone_weight: item.stone_weight !== undefined ? item.stone_weight.toString() : "0.000",
        purity_percentage: item.purity_percentage !== undefined ? item.purity_percentage.toString() : "75.0",
        gold_item_name: item.gold_item_name || "",
        gold_gross_weight: item.gold_gross_weight !== undefined ? item.gold_gross_weight.toString() : "0.000",
        gold_stone_weight: item.gold_stone_weight !== undefined ? item.gold_stone_weight.toString() : "0.000",
        gold_purity_percentage: item.gold_purity_percentage !== undefined ? item.gold_purity_percentage.toString() : "75.0",
        silver_item_name: item.silver_item_name || "",
        silver_gross_weight: item.silver_gross_weight !== undefined ? item.silver_gross_weight.toString() : "0.000",
        silver_stone_weight: item.silver_stone_weight !== undefined ? item.silver_stone_weight.toString() : "0.000",
        silver_purity_percentage: item.silver_purity_percentage !== undefined ? item.silver_purity_percentage.toString() : "75.0",
        security_percentage: item.security_percentage !== undefined ? item.security_percentage.toString() : "20.0",
        monthly_interest_rate: item.monthly_interest_rate !== undefined ? item.monthly_interest_rate.toString() : "2.0",
        pledge_date: item.pledge_date ? String(item.pledge_date).split("T")[0] : (simulationDate || getLocalTodayStr()),
        months: item.months !== undefined ? item.months.toString() : "12",
        actual_loan_amount: item.actual_loan_amount !== undefined ? item.actual_loan_amount.toString() : "",
        locker: item.locker || "Locker A",
        buy_gold_rate: item.buy_gold_rate ? item.buy_gold_rate.toString() : "",
        buy_silver_rate: item.buy_silver_rate ? item.buy_silver_rate.toString() : "",
        is_privet: isSecureFolder ? true : (item.is_privet || false)
    });

    const [errors, setErrors] = useState({});
    const [submitted, setSubmitted] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const submitLockRef = useRef(false);

    useEffect(() => {
        const fetchLockers = async () => {
            try {
                const data = await getLockersApi();
                setLockers(data || []);
            } catch (err) {
                console.error("Failed to fetch lockers:", err);
            }
        };
        fetchLockers();
    }, []);

    useEffect(() => {
        setForm(prev => {
            const next = { ...prev };
            if (todayGoldRate && !prev.buy_gold_rate && (!isSilver || isGoldSilver)) {
                next.buy_gold_rate = todayGoldRate.toString();
            }
            if (todaySilverRate && (isSilver || isGoldSilver)) {
                if (!prev.buy_silver_rate || prev.buy_silver_rate === "233000" || prev.buy_silver_rate === "240000") {
                    next.buy_silver_rate = todaySilverRate.toString();
                }
            }
            return next;
        });
    }, [todayGoldRate, todaySilverRate, isSilver, isGoldSilver]);

    const [calc, setCalc] = useState({
        assetValue: 0,
        securityAmount: 0,
        suggestedMaxLoan: 0,
        maxLoanTime: 0
    });

    useEffect(() => {
        if (isGoldSilver) {
            setCalc(computeGoldSilverCalculations(form, todayGoldRate, todaySilverRate));
            return;
        }
        const pricePerGram = isSilver
            ? ((parseFloat(form.buy_silver_rate) || parseFloat(todaySilverRate) || 233000) / 1000.0)
            : ((parseFloat(form.buy_gold_rate) || parseFloat(todayGoldRate) || 145000) / 10.0);
        const netWeight = Math.max(0, (parseFloat(form.gross_weight) || 0) - (parseFloat(form.stone_weight) || 0));
        const pureWeight = netWeight * ((parseFloat(form.purity_percentage) || 0) / 100);
        const assetValue = pureWeight * pricePerGram;
        const securityAmount = assetValue * ((parseFloat(form.security_percentage) || 0) / 100);
        const maxLoan = assetValue - securityAmount;
        const monthlyRate = parseFloat(form.monthly_interest_rate) || 0;
        const maxmonth = (maxLoan > 0 && monthlyRate > 0)
            ? (securityAmount / (maxLoan * (monthlyRate / 100)))
            : 0;

        setCalc({
            assetValue: assetValue.toFixed(3),
            securityAmount: securityAmount.toFixed(3),
            suggestedMaxLoan: maxLoan.toFixed(3),
            maxLoanTime: Number.isFinite(maxmonth) ? maxmonth.toFixed(0) : "0"
        });
        // NOTE: actual_loan_amount keeps its saved DB value on open until edited or "Apply Suggested" is clicked.
    }, [form, isSilver, isGoldSilver, todayGoldRate, todaySilverRate]);

    const runValidation = (currentForm = form) => {
        const errs = {};
        if (isGoldSilver) {
            Object.assign(errs, validateGoldSilverFields(currentForm));
        } else {
            const itemErr = validateItemName(currentForm.item_name);
            if (itemErr) errs.item_name = itemErr;

            const grossErr = validateGrossWeight(currentForm.gross_weight, currentForm.stone_weight);
            if (grossErr) errs.gross_weight = grossErr;

            const stoneErr = validateStoneWeight(currentForm.stone_weight, currentForm.gross_weight);
            if (stoneErr) errs.stone_weight = stoneErr;

            const purityErr = validatePurity(currentForm.purity_percentage);
            if (purityErr) errs.purity_percentage = purityErr;
        }

        const secErr = validateSecurityMargin(currentForm.security_percentage);
        if (secErr) errs.security_percentage = secErr;

        const intErr = validateInterestRate(currentForm.monthly_interest_rate);
        if (intErr) errs.monthly_interest_rate = intErr;

        const tenureErr = validateTenure(currentForm.months);
        if (tenureErr) errs.months = tenureErr;

        if (!currentForm.pledge_date) {
            errs.pledge_date = "Pledge date is required.";
        }

        const loanErr = validateLoanAmount(currentForm.actual_loan_amount);
        if (loanErr) errs.actual_loan_amount = loanErr;

        return errs;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (submitLockRef.current) return;
        setSubmitted(true);

        const currentErrors = runValidation(form);
        setErrors(currentErrors);

        if (Object.keys(currentErrors).length > 0) {
            alert(`Please fix item validation errors:\n• ${Object.values(currentErrors).join("\n• ")}`);
            return;
        }

        submitLockRef.current = true;
        setSubmitting(true);
        try {
            const grossWeight = parseFloat(form.gross_weight) || 0.0;
            const stoneWeight = parseFloat(form.stone_weight) || 0.0;
            const purityPct = parseFloat(form.purity_percentage) || 0.0;
            const securityPct = parseFloat(form.security_percentage) || 20.0;
            const interestRate = parseFloat(form.monthly_interest_rate) || 2.0;
            const monthsTenure = parseInt(form.months, 10) || 12;

            const suggestedLoan = parseFloat(calc.suggestedMaxLoan) || 0.0;
            const finalLoan = (form.actual_loan_amount !== "" && !isNaN(parseFloat(form.actual_loan_amount)))
                ? parseFloat(form.actual_loan_amount)
                : suggestedLoan;

            const payload = isGoldSilver
                ? {
                    asset_type: "gold_silver",
                    gold_item_name: form.gold_item_name.trim() || "Gold Item",
                    gold_gross_weight: parseFloat(form.gold_gross_weight) || 0.0,
                    gold_stone_weight: parseFloat(form.gold_stone_weight) || 0.0,
                    gold_purity_percentage: parseFloat(form.gold_purity_percentage) || 0.0,
                    silver_item_name: form.silver_item_name.trim() || "Silver Item",
                    silver_gross_weight: parseFloat(form.silver_gross_weight) || 0.0,
                    silver_stone_weight: parseFloat(form.silver_stone_weight) || 0.0,
                    silver_purity_percentage: parseFloat(form.silver_purity_percentage) || 0.0,
                    security_percentage: securityPct,
                    monthly_interest_rate: interestRate,
                    pledge_date: form.pledge_date || undefined,
                    months: monthsTenure,
                    actual_loan_amount: finalLoan,
                    locker: form.locker ? form.locker.trim() : "Locker A",
                    buy_gold_rate: parseFloat(form.buy_gold_rate) || parseFloat(todayGoldRate) || 145000,
                    buy_silver_rate: parseFloat(form.buy_silver_rate) || parseFloat(todaySilverRate) || 233000,
                    is_privet: isSecureFolder ? true : Boolean(form.is_privet)
                }
                : {
                    asset_type: assetType,
                    item_name: form.item_name.trim() || (isSilver ? "Silver Item" : "Gold Item"),
                    gross_weight: grossWeight,
                    stone_weight: stoneWeight,
                    purity_percentage: purityPct,
                    security_percentage: securityPct,
                    monthly_interest_rate: interestRate,
                    pledge_date: form.pledge_date || undefined,
                    months: monthsTenure,
                    actual_loan_amount: finalLoan,
                    locker: form.locker ? form.locker.trim() : "Locker A",
                    buy_gold_rate: parseFloat(form.buy_gold_rate) || parseFloat(todayGoldRate) || 145000,
                    buy_silver_rate: parseFloat(form.buy_silver_rate) || parseFloat(todaySilverRate) || 233000,
                    is_privet: isSecureFolder ? true : Boolean(form.is_privet)
                };

            let didSucceed = false;
            try {
                await updateGoldItemApi(item.id, payload);

                didSucceed = true;
                onSuccess();
            } finally {
                if (!didSucceed) {
                    submitLockRef.current = false;
                    setSubmitting(false);
                }
            }
        } catch (err) {
            submitLockRef.current = false;
            setSubmitting(false);
            let errorMsg = "Error updating loan details. Please verify inputs.";
            const detail = err.response?.data?.detail;
            if (typeof detail === "string") {
                errorMsg = detail;
            } else if (Array.isArray(detail)) {
                errorMsg = detail.map(d => `${d.loc.slice(-1)}: ${d.msg}`).join("\n");
            }
            alert(`Error Updating Loan:\n${errorMsg}`);
        }
    };

    return (
        <div className="add-customer-container edit-loan-container">
            <div className="edit-loan-header">
                <div className="edit-loan-title-row">
                    <h2 className="form-title">{t("collateralForm.editLoanTitle", "Edit Loan Details")}</h2>
                    <span className="edit-mode-badge">
                        {t("collateralForm.editMode", "EDIT MODE")} &bull; {isGoldSilver ? t("common.goldSilver", "GOLD & SILVER") : isSilver ? t("common.silver", "SILVER") : t("common.gold", "GOLD")} #{item.id}
                    </span>
                </div>
                <p className="edit-loan-subtitle">
                    {t("collateralForm.editSubtitle", "Modifying an existing loan record. Customer Name, Mobile Number, and Address are read-only and cannot be changed.")}
                </p>
            </div>

            <form onSubmit={handleSubmit} onKeyDown={handleFormEnterNavigation} noValidate>

                {/* Customer Basic Details (Visible, Read-Only / Locked) */}
                <div className="form-grid-2">
                    <div className="form-group">
                        <div className="form-label-wrapper">
                            <label className="form-label">{t("collateralForm.customerName", "Customer Name")}</label>
                            <span className="form-locked-hint">{t("collateralForm.readOnlyHint", "Read-only (Cannot change)")}</span>
                        </div>
                        <input
                            type="text"
                            readOnly
                            disabled
                            tabIndex={-1}
                            className="form-input form-input-locked"
                            value={customerDetails.name}
                        />
                    </div>

                    <div className="form-group">
                        <div className="form-label-wrapper">
                            <label className="form-label">{t("collateralForm.mobileNumber", "Mobile Number (10 Digits)")}</label>
                            <span className="form-locked-hint">{t("collateralForm.readOnlyHint", "Read-only (Cannot change)")}</span>
                        </div>
                        <input
                            type="tel"
                            readOnly
                            disabled
                            tabIndex={-1}
                            className="form-input form-input-locked"
                            value={customerDetails.mobile}
                        />
                    </div>
                </div>

                <div className="form-group form-group-full">
                    <div className="form-label-wrapper">
                        <label className="form-label">{t("collateralForm.address", "Address")}</label>
                        <span className="form-locked-hint">{t("collateralForm.readOnlyHint", "Read-only (Cannot change)")}</span>
                    </div>
                    <input
                        type="text"
                        readOnly
                        disabled
                        tabIndex={-1}
                        className="form-input form-input-locked"
                        value={customerDetails.address}
                    />
                </div>

                {/* Asset Type Selector (Visible, Locked to Existing Loan Metal) */}
                <div className="form-group form-group-full" style={{ marginBottom: "1rem" }}>
                    <div className="form-label-wrapper">
                        <label className="form-label">{t("collateralForm.assetType", "Asset Type")}</label>
                        <span className="form-locked-hint">{t("collateralForm.lockedTypeHint", "Locked to existing loan type")}</span>
                    </div>
                    <div style={{ display: "flex", gap: "1rem", opacity: 0.85 }}>
                        <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", cursor: "not-allowed", color: assetType === "gold" ? "#eab308" : "#9ca3af", fontWeight: "600" }}>
                            <input
                                type="radio"
                                name="editAssetType"
                                value="gold"
                                checked={assetType === "gold"}
                                disabled
                                readOnly
                            />
                            {t("collateralForm.goldLoan", "Gold Loan")}
                        </label>
                        <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", cursor: "not-allowed", color: assetType === "silver" ? "#cbd5e1" : "#9ca3af", fontWeight: "600" }}>
                            <input
                                type="radio"
                                name="editAssetType"
                                value="silver"
                                checked={assetType === "silver"}
                                disabled
                                readOnly
                            />
                            {t("collateralForm.silverLoan", "Silver Loan")}
                        </label>
                        <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", cursor: "not-allowed", color: assetType === "gold_silver" ? "#38bdf8" : "#9ca3af", fontWeight: "600" }}>
                            <input
                                type="radio"
                                name="editAssetType"
                                value="gold_silver"
                                checked={assetType === "gold_silver"}
                                disabled
                                readOnly
                            />
                            {t("collateralForm.goldSilver", "Gold & Silver")}
                        </label>
                    </div>
                </div>

                <h3 className="form-section-title">
                    {t("collateralForm.detailsCalcTitle", {
                        metal: isGoldSilver ? t("common.goldSilver", "Gold & Silver") : isSilver ? t("common.silver", "Silver") : t("common.gold", "Gold"),
                        defaultValue: `${isGoldSilver ? "Gold & Silver" : isSilver ? "Silver" : "Gold"} Details & Live Calculations`
                    })}
                </h3>

                {isGoldSilver ? (
                    <GoldSilverLoanFields
                        form={form}
                        setForm={setForm}
                        errors={errors}
                        setErrors={setErrors}
                        submitted={submitted}
                        goldPresets={goldPresets}
                        silverPresets={silverPresets}
                        purityPresets={purityPresets}
                        calc={calc}
                        rateEditable={true}
                    />
                ) : (
                <>

                {/* Weights, Item Name & Customer Buy Price */}
                <div className="form-grid-4">
                    <div className="form-group">
                        <div className="form-label-wrapper">
                            <label className="form-label">{t("collateralForm.itemName", "Item Name")}</label>
                            <button
                                type="button"
                                className="preset-mode-toggle-link"
                                onClick={() => setIsCustomItemName(prev => !prev)}
                            >
                                {isCustomItemName ? t("collateralForm.selectList", "📋 Select List ▾") : t("collateralForm.typeCustom", "✍️ Type Custom")}
                            </button>
                        </div>

                        {!isCustomItemName ? (
                            <select
                                className={`form-input form-select ${submitted && errors.item_name ? "form-input-error" : ""}`}
                                value={currentItemPresets.includes(form.item_name) ? form.item_name : (form.item_name ? "__custom__" : "")}
                                onChange={(e) => {
                                    const val = e.target.value;
                                    if (val === "__custom__") {
                                        setIsCustomItemName(true);
                                    } else {
                                        const clean = sanitizeItemName(val);
                                        setForm(prev => ({ ...prev, item_name: clean }));
                                        if (submitted) {
                                            const err = validateItemName(clean);
                                            setErrors(prev => ({ ...prev, item_name: err }));
                                        }
                                    }
                                }}
                            >
                                <option value="">{t("collateralForm.selectItem", { metal: isSilver ? t("common.silver", "Silver") : t("common.gold", "Gold"), defaultValue: `-- Select ${isSilver ? "Silver" : "Gold"} Item --` })}</option>
                                {currentItemPresets.map(preset => (
                                    <option key={preset} value={preset}>
                                        {preset}
                                    </option>
                                ))}
                                <option value="__custom__">{t("collateralForm.otherCustom", "✍️ + Other (Type custom)...")}</option>
                            </select>
                        ) : (
                            <div className="custom-input-wrap">
                                <input
                                    type="text"
                                    autoFocus
                                    maxLength={30}
                                    placeholder={isSilver ? "e.g. Silver Ring, Bracelet..." : "e.g. Ring, Chain..."}
                                    className={`form-input ${submitted && errors.item_name ? "form-input-error" : ""}`}
                                    value={form.item_name}
                                    onChange={e => {
                                        const clean = sanitizeItemName(e.target.value);
                                        setForm(prev => ({ ...prev, item_name: clean }));
                                        if (submitted) {
                                            const err = validateItemName(clean);
                                            setErrors(prev => ({ ...prev, item_name: err }));
                                        }
                                    }}
                                />
                                <button
                                    type="button"
                                    className="btn-input-switch"
                                    onClick={() => setIsCustomItemName(false)}
                                    title="Switch back to dropdown list"
                                >
                                    ▾
                                </button>
                            </div>
                        )}
                        {submitted && errors.item_name && (
                            <span className="form-error-text">⚠️ {errors.item_name}</span>
                        )}
                    </div>

                    <div className="form-group">
                        <label className="form-label">{t("collateralForm.grossWeight", "Gross Weight (g)")}</label>
                        <input
                            type="text"
                            inputMode="decimal"
                            required
                            maxLength={8}
                            placeholder="0.000"
                            className={`form-input ${submitted && errors.gross_weight ? "form-input-error" : ""}`}
                            value={form.gross_weight}
                            onChange={e => {
                                const clean = sanitizeDecimal(e.target.value, 3);
                                setForm(prev => ({ ...prev, gross_weight: clean }));
                                if (submitted) {
                                    const err = validateGrossWeight(clean, form.stone_weight);
                                    setErrors(prev => ({ ...prev, gross_weight: err }));
                                }
                            }}
                        />
                        {submitted && errors.gross_weight && (
                            <span className="form-error-text">⚠️ {errors.gross_weight}</span>
                        )}
                    </div>

                    <div className="form-group">
                        <label className="form-label">{t("collateralForm.stoneWeight", "Stone Weight (g)")}</label>
                        <input
                            type="text"
                            inputMode="decimal"
                            maxLength={8}
                            placeholder="0.000"
                            className={`form-input ${submitted && errors.stone_weight ? "form-input-error" : ""}`}
                            value={form.stone_weight}
                            onChange={e => {
                                const clean = sanitizeDecimal(e.target.value, 3);
                                setForm(prev => ({ ...prev, stone_weight: clean }));
                                if (submitted) {
                                    const err = validateStoneWeight(clean, form.gross_weight);
                                    setErrors(prev => ({ ...prev, stone_weight: err }));
                                }
                            }}
                        />
                        {submitted && errors.stone_weight && (
                            <span className="form-error-text">⚠️ {errors.stone_weight}</span>
                        )}
                    </div>

                    <div className="form-group">
                        <label className="form-label">
                            {isSilver ? t("collateralForm.buySilverRate", "Buy Silver Rate (₹/1kg)") : t("collateralForm.buyGoldRate", "Buy Gold Rate (₹/10g)")}
                        </label>
                        <input
                            type="text"
                            inputMode="decimal"
                            required
                            className="form-input"
                            value={isSilver ? form.buy_silver_rate : form.buy_gold_rate}
                            onChange={e => {
                                const clean = sanitizeDecimal(e.target.value, 2);
                                setForm(prev => ({
                                    ...prev,
                                    [isSilver ? "buy_silver_rate" : "buy_gold_rate"]: clean
                                }));
                            }}
                        />
                    </div>
                </div>

                {/* Margins, Rates & Tenure */}
                <div className="form-grid-4">
                    <div className="form-group">
                        <div className="form-label-wrapper">
                            <label className="form-label">{t("collateralForm.purity", "Purity (%)")}</label>
                            <button
                                type="button"
                                className="preset-mode-toggle-link"
                                onClick={() => setIsCustomPurity(prev => !prev)}
                            >
                                {isCustomPurity ? t("collateralForm.selectPct", "📋 Select % ▾") : t("collateralForm.customPct", "✍️ Custom %")}
                            </button>
                        </div>

                        {!isCustomPurity ? (
                            <select
                                className={`form-input form-select ${submitted && errors.purity_percentage ? "form-input-error" : ""}`}
                                value={
                                    purityPresets.find(p => parseFloat(p) === parseFloat(form.purity_percentage))
                                        ? purityPresets.find(p => parseFloat(p) === parseFloat(form.purity_percentage))
                                        : (form.purity_percentage ? "__custom__" : "")
                                }
                                onChange={(e) => {
                                    const val = e.target.value;
                                    if (val === "__custom__") {
                                        setIsCustomPurity(true);
                                    } else {
                                        const clean = sanitizeDecimal(val, 2);
                                        setForm(prev => ({ ...prev, purity_percentage: clean }));
                                        if (submitted) {
                                            const err = validatePurity(clean);
                                            setErrors(prev => ({ ...prev, purity_percentage: err }));
                                        }
                                    }
                                }}
                            >
                                <option value="">{t("collateralForm.selectPurity", "-- Select Purity % --")}</option>
                                {purityPresets.map(p => {
                                    const label = getPurityLabel(p);
                                    return (
                                        <option key={p} value={p}>
                                            {p}% {label}
                                        </option>
                                    );
                                })}
                                <option value="__custom__">{t("collateralForm.customPurity", "✍️ + Custom Purity %...")}</option>
                            </select>
                        ) : (
                            <div className="custom-input-wrap">
                                <input
                                    type="text"
                                    autoFocus
                                    inputMode="decimal"
                                    maxLength={5}
                                    placeholder="e.g. 84.0"
                                    className={`form-input ${submitted && errors.purity_percentage ? "form-input-error" : ""}`}
                                    value={form.purity_percentage}
                                    onChange={e => {
                                        const clean = sanitizeDecimal(e.target.value, 2);
                                        setForm(prev => ({ ...prev, purity_percentage: clean }));
                                        if (submitted) {
                                            const err = validatePurity(clean);
                                            setErrors(prev => ({ ...prev, purity_percentage: err }));
                                        }
                                    }}
                                />
                                <button
                                    type="button"
                                    className="btn-input-switch"
                                    onClick={() => setIsCustomPurity(false)}
                                    title="Switch back to dropdown list"
                                >
                                    ▾
                                </button>
                            </div>
                        )}
                        {submitted && errors.purity_percentage && (
                            <span className="form-error-text">⚠️ {errors.purity_percentage}</span>
                        )}
                    </div>

                    <div className="form-group">
                        <label className="form-label">{t("collateralForm.securityMargin", "Security Margin (%)")}</label>
                        <input
                            type="text"
                            inputMode="decimal"
                            required
                            maxLength={6}
                            placeholder="e.g. 20.0"
                            className={`form-input ${submitted && errors.security_percentage ? "form-input-error" : ""}`}
                            value={form.security_percentage}
                            onChange={e => {
                                const clean = sanitizeDecimal(e.target.value, 2);
                                setForm(prev => ({ ...prev, security_percentage: clean }));
                                if (submitted) {
                                    const err = validateSecurityMargin(clean);
                                    setErrors(prev => ({ ...prev, security_percentage: err }));
                                }
                            }}
                        />
                        {submitted && errors.security_percentage && (
                            <span className="form-error-text">⚠️ {errors.security_percentage}</span>
                        )}
                    </div>

                    <div className="form-group">
                        <label className="form-label">{t("collateralForm.monthlyInterest", "Monthly Interest (%)")}</label>
                        <input
                            type="text"
                            inputMode="decimal"
                            required
                            maxLength={4}
                            placeholder="e.g. 3.0"
                            className={`form-input ${submitted && errors.monthly_interest_rate ? "form-input-error" : ""}`}
                            value={form.monthly_interest_rate}
                            onChange={e => {
                                const clean = sanitizeDecimal(e.target.value, 2);
                                setForm(prev => ({ ...prev, monthly_interest_rate: clean }));
                                if (submitted) {
                                    const err = validateInterestRate(clean);
                                    setErrors(prev => ({ ...prev, monthly_interest_rate: err }));
                                }
                            }}
                        />
                        {submitted && errors.monthly_interest_rate && (
                            <span className="form-error-text">⚠️ {errors.monthly_interest_rate}</span>
                        )}
                    </div>

                    <div className="form-group">
                        <label className="form-label">{t("collateralForm.tenureMonths", "Tenure (Months)")}</label>
                        <input
                            type="text"
                            inputMode="numeric"
                            required
                            maxLength={3}
                            placeholder="e.g. 12"
                            className={`form-input ${submitted && errors.months ? "form-input-error" : ""}`}
                            value={form.months}
                            onChange={e => {
                                const clean = sanitizeInteger(e.target.value, 3);
                                setForm(prev => ({ ...prev, months: clean }));
                                if (submitted) {
                                    const err = validateTenure(clean);
                                    setErrors(prev => ({ ...prev, months: err }));
                                }
                            }}
                        />
                        {submitted && errors.months && (
                            <span className="form-error-text">⚠️ {errors.months}</span>
                        )}
                    </div>
                </div>

                {/* Live Suggestions Preview Box */}
                <div className="calc-preview-box">
                    <div className="calc-row">
                        <span className="calc-label">{t("collateralForm.netWeight", "Net Weight:")}</span>
                        <span className="calc-val" style={{ fontWeight: "600" }}>
                            <SplitNumber
                                value={Math.max(0, (parseFloat(form.gross_weight) || 0) - (parseFloat(form.stone_weight) || 0)).toFixed(3)}
                                suffix=" g"
                            />
                        </span>
                    </div>
                    <div className="calc-row">
                        <span className="calc-label">{t("collateralForm.pledgeValueMetal", { metal: isSilver ? t("common.silver", "Silver") : t("common.gold", "Gold"), defaultValue: `Pledge ${isSilver ? "Silver" : "Gold"} Value:` })}</span>
                        <span className="calc-val calc-gold-value" style={{ color: isSilver ? "#cbd5e1" : "#eab308" }}>
                            <SplitNumber prefix="₹" value={calc.assetValue} />
                        </span>
                    </div>
                    <div className="calc-row">
                        <span className="calc-label">{t("collateralForm.securityAmount", { pct: form.security_percentage, defaultValue: `Security Amount (${form.security_percentage}%):` })}</span>
                        <span className="calc-val calc-security-value">
                            <SplitNumber prefix="-₹" value={calc.securityAmount} />
                        </span>
                    </div>
                    <div className="calc-row">
                        <span className="calc-label">{t("collateralForm.suggestedMaxLoan", "Suggested Max Loan:")}</span>
                        <span className="calc-val calc-suggested-value">
                            <SplitNumber prefix="₹" value={calc.suggestedMaxLoan} />
                        </span>
                    </div>
                    <div className="calc-row">
                        <span className="calc-label">{t("collateralForm.maxLoanTime", "Maximum Loan Time:")}</span>
                        <span className="calc-val calc-security-value">
                            <SplitNumber value={calc.maxLoanTime} suffix={` ${t("common.months", "months")}`} />
                        </span>
                    </div>
                </div>
                </>
                )}

                {/* Actual Loan Given, Locker Location & Pledge Date */}
                <div className="form-grid-3">
                    <div className="form-group">
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.25rem" }}>
                            <label className="form-label" style={{ marginBottom: 0 }}>{t("collateralForm.actualLoanGiven", "Actual Loan Given (₹)")}</label>
                            <button
                                type="button"
                                onClick={() => setForm(prev => ({ ...prev, actual_loan_amount: calc.suggestedMaxLoan }))}
                                style={{
                                    background: "none",
                                    border: "none",
                                    color: "#eab308",
                                    cursor: "pointer",
                                    fontSize: "0.75rem",
                                    padding: 0,
                                    textDecoration: "underline",
                                    fontWeight: "600"
                                }}
                            >
                                {t("collateralForm.applySuggested", "Apply Suggested")}
                            </button>
                        </div>
                        <input
                            type="text"
                            inputMode="decimal"
                            maxLength={10}
                            placeholder={`${t("collateralForm.suggestedPrefix", "Suggested: ₹")}${calc.suggestedMaxLoan}`}
                            className={`form-input form-input-highlight ${submitted && errors.actual_loan_amount ? "form-input-error" : ""}`}
                            value={form.actual_loan_amount}
                            onChange={e => {
                                const clean = sanitizeDecimal(e.target.value, 3);
                                setForm(prev => ({ ...prev, actual_loan_amount: clean }));
                                if (submitted) {
                                    const err = validateLoanAmount(clean);
                                    setErrors(prev => ({ ...prev, actual_loan_amount: err }));
                                }
                            }}
                        />
                        {submitted && errors.actual_loan_amount && (
                            <span className="form-error-text">⚠️ {errors.actual_loan_amount}</span>
                        )}
                    </div>

                    <div className="form-group">
                        <label className="form-label">{t("collateralForm.lockerLocation", "Locker Location")}</label>
                        {lockers.length > 0 ? (
                            <select
                                className="form-input"
                                value={form.locker}
                                onChange={e => setForm({ ...form, locker: e.target.value })}
                            >
                                {form.locker && !lockers.some(l => l.name === form.locker) && (
                                    <option value={form.locker}>{form.locker}</option>
                                )}
                                {lockers.map(l => (
                                    <option key={l.id} value={l.name}>
                                        {l.name}
                                    </option>
                                ))}
                            </select>
                        ) : (
                            <input
                                type="text"
                                className="form-input"
                                required
                                value={form.locker}
                                onChange={e => {
                                    const clean = sanitizeLockerName(e.target.value);
                                    setForm({ ...form, locker: clean });
                                }}
                            />
                        )}
                    </div>

                    <div className="form-group">
                        <label className="form-label">{t("collateralForm.pledgeDate", "Pledge Date")}</label>
                        <input
                            type="date"
                            required
                            className={`form-input ${submitted && errors.pledge_date ? "form-input-error" : ""}`}
                            value={form.pledge_date}
                            onChange={e => {
                                const val = e.target.value;
                                setForm(prev => ({ ...prev, pledge_date: val }));
                                if (submitted) {
                                    setErrors(prev => ({ ...prev, pledge_date: val ? null : "Pledge date is required." }));
                                }
                            }}
                        />
                        {submitted && errors.pledge_date && (
                            <span className="form-error-text">⚠️ {errors.pledge_date}</span>
                        )}
                    </div>
                </div>

                <div className="form-group" style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginTop: "1rem", marginBottom: "1rem" }}>
                    <input
                        type="checkbox"
                        id="editItemIsPrivet"
                        checked={isSecureFolder ? true : Boolean(form.is_privet)}
                        disabled={isSecureFolder}
                        onChange={e => !isSecureFolder && setForm({ ...form, is_privet: e.target.checked })}
                        style={{ width: "18px", height: "18px", cursor: isSecureFolder ? "default" : "pointer" }}
                    />
                    <label htmlFor="editItemIsPrivet" className="form-label" style={{ marginBottom: 0, cursor: isSecureFolder ? "default" : "pointer" }}>
                        {t("collateralForm.isOldCustomer", "Is old Customer")} {isSecureFolder && <span style={{ color: "#7c3aed", fontWeight: "bold" }}>{t("collateralForm.privateRecordTag", "(Private Record — Secure Folder)")}</span>}
                    </label>
                </div>

                <div className="edit-loan-actions">
                    <button type="submit" disabled={submitting} className="btn-submit-gold edit-submit-btn">
                        {submitting ? t("common.loading", "Updating...") : t("collateralForm.updateLoan", "Update Loan Details")}
                    </button>
                    <button
                        type="button"
                        disabled={submitting}
                        onClick={onClose}
                        className="btn-cancel-edit"
                    >
                        {t("common.cancel", "Cancel")}
                    </button>
                </div>
            </form>
        </div>
    );
}

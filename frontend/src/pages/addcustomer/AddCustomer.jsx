import { useState, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../context/AuthContext";
import { createCustomerApi, getLockersApi } from "../../service/customerService";
import SplitNumber from "../../components/Common/SplitNumber";
import GoldSilverLoanFields, {
    computeGoldSilverCalculations,
    validateGoldSilverFields
} from "../../components/Customer/GoldSilverLoanFields";
import { handleFormEnterNavigation } from "../../utils/formKeyboardNav";
import {
    sanitizeCustomerName,
    sanitizeMobile,
    sanitizeItemName,
    sanitizeAddress,
    sanitizeDecimal,
    sanitizeInteger,
    sanitizeLockerName,
    validateCustomerName,
    validateMobileNumber,
    validateAddress,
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
import "./AddCustomer.css";

const getLocalTodayStr = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export default function AddCustomer({ onComplete, isSecureFolder = false }) {
    const [lockers, setLockers] = useState([]);
    const { todayGoldRate, todaySilverRate, simulationDate } = useAuth();
    const { t } = useTranslation();

    const [assetType, setAssetType] = useState("gold"); // "gold" | "silver" | "gold_silver"
    const [goldPresets, setGoldPresets] = useState([]);
    const [silverPresets, setSilverPresets] = useState([]);
    const [purityPresets, setPurityPresets] = useState([]);
    const [isCustomItemName, setIsCustomItemName] = useState(false);
    const [isCustomPurity, setIsCustomPurity] = useState(false);

    useEffect(() => {
        const loadPresets = () => {
            setGoldPresets(getGoldItemPresets());
            setSilverPresets(getSilverItemPresets());
            setPurityPresets(getPurityPresets());
        };
        loadPresets();
        window.addEventListener("presetsUpdated", loadPresets);
        return () => window.removeEventListener("presetsUpdated", loadPresets);
    }, []);

    const currentItemPresets = assetType === "silver" ? silverPresets : goldPresets;
    const [form, setForm] = useState({
        name: "",
        mobile: "",
        address: "",
        item_name: "",
        gross_weight: "5.000",
        stone_weight: "0.000",
        purity_percentage: "84.0",
        gold_item_name: "",
        gold_gross_weight: "5.000",
        gold_stone_weight: "0.000",
        gold_purity_percentage: "84.0",
        silver_item_name: "",
        silver_gross_weight: "50.000",
        silver_stone_weight: "0.000",
        silver_purity_percentage: "84.0",
        security_percentage: "20.0",
        monthly_interest_rate: "3.0",
        pledge_date: simulationDate || getLocalTodayStr(),
        months: "12",
        actual_loan_amount: "",
        locker: "",
        buy_gold_rate: "",
        buy_silver_rate: "",
        is_privet: isSecureFolder ? true : false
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
                if (data && data.length > 0) {
                    setForm(prev => ({ ...prev, locker: data[0].name }));
                }
            } catch (err) {
                console.error("Failed to fetch lockers:", err);
            }
        };
        fetchLockers();
    }, []);

    useEffect(() => {
        setForm(prev => ({
            ...prev,
            buy_gold_rate: todayGoldRate && !prev.buy_gold_rate
                ? todayGoldRate.toString()
                : prev.buy_gold_rate,
            buy_silver_rate: todaySilverRate && !prev.buy_silver_rate
                ? todaySilverRate.toString()
                : (prev.buy_silver_rate || (todayGoldRate ? (Math.round(parseFloat(todayGoldRate) * 1.6)).toString() : ""))
        }));
    }, [todayGoldRate, todaySilverRate]);

    const [calc, setCalc] = useState({
        assetValue: 0,
        securityAmount: 0,
        suggestedMaxLoan: 0,
        maxLoanTime: 0
    });

    useEffect(() => {
        if (assetType === "gold_silver") {
            setCalc(computeGoldSilverCalculations(form, todayGoldRate, todaySilverRate));
            return;
        }
        const isSilver = assetType === "silver";
        const pricePerGram = isSilver
            ? ((parseFloat(form.buy_silver_rate) || parseFloat(todaySilverRate) || 233000) / 1000.0)
            : ((parseFloat(form.buy_gold_rate) || parseFloat(todayGoldRate) || 145000) / 10.0);
        const netWeight = Math.max(0, (parseFloat(form.gross_weight) || 0) - (parseFloat(form.stone_weight) || 0));
        const pureWeight = netWeight * ((parseFloat(form.purity_percentage) || 0) / 100);
        const assetValue = pureWeight * pricePerGram;
        const securityAmount = assetValue * ((parseFloat(form.security_percentage) || 0) / 100);
        const maxLoan = assetValue - securityAmount;
        const maxmonth = securityAmount / (maxLoan * (parseFloat(form.monthly_interest_rate)) / 100) || 0;

        setCalc({
            assetValue: assetValue.toFixed(3),
            securityAmount: securityAmount.toFixed(3),
            suggestedMaxLoan: maxLoan.toFixed(3),
            maxLoanTime: maxmonth.toFixed(0)
        });
    }, [form, assetType, todayGoldRate, todaySilverRate]);

    // Validation check function
    const runValidation = (currentForm = form) => {
        const errs = {};
        const nameErr = validateCustomerName(currentForm.name);
        if (nameErr) errs.name = nameErr;

        const mobileErr = validateMobileNumber(currentForm.mobile);
        if (mobileErr) errs.mobile = mobileErr;

        const addrErr = validateAddress(currentForm.address);
        if (addrErr) errs.address = addrErr;

        if (assetType === "gold_silver") {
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
            alert(`Please fix validation errors:\n• ${Object.values(currentErrors).join("\n• ")}`);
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
            const finalLoan = form.actual_loan_amount !== "" ? (parseFloat(form.actual_loan_amount) || suggestedLoan) : suggestedLoan;

            const itemPayload = assetType === "gold_silver"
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
                    item_name: form.item_name.trim() || (assetType === "silver" ? "Silver Item" : "Gold Item"),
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
                await createCustomerApi({
                    name: form.name.trim(),
                    mobile: form.mobile.trim(),
                    address: form.address.trim(),
                    gold_item: itemPayload
                });

                didSucceed = true;
                if (onComplete) onComplete();
            } finally {
                if (!didSucceed) {
                    submitLockRef.current = false;
                    setSubmitting(false);
                }
            }
        } catch (err) {
            submitLockRef.current = false;
            setSubmitting(false);
            let errorMsg = "Failed to save customer. Please check inputs.";
            const detail = err.response?.data?.detail;

            if (typeof detail === "string") {
                errorMsg = detail;
            } else if (Array.isArray(detail)) {
                errorMsg = detail.map(d => `${d.loc.slice(-1)}: ${d.msg}`).join("\n");
            }

            alert(`Error Saving Customer:\n${errorMsg}`);
        }
    };

    return (
        <div className="add-customer-container">
            <h2 className="form-title">{t("collateralForm.addCustomerTitle", "Add Customer & Loan")}</h2>
            <form onSubmit={handleSubmit} onKeyDown={handleFormEnterNavigation} noValidate>

                {/* Customer Basic Details */}
                <div className="form-grid-2">
                    <div className="form-group">
                        <div className="form-label-wrapper">
                            <label className="form-label">{t("collateralForm.customerName", "Customer Name")}</label>
                            <span className="form-field-hint">{t("collateralForm.lettersSpacesHint", "Letters & spaces only")}</span>
                        </div>
                        <input
                            type="text"
                            required
                            placeholder="e.g. Ramesh Kumar"
                            maxLength={50}
                            className={`form-input ${submitted && errors.name ? "form-input-error" : ""}`}
                            value={form.name}
                            onChange={e => {
                                const clean = sanitizeCustomerName(e.target.value);
                                setForm(prev => ({ ...prev, name: clean }));
                                if (submitted) {
                                    const err = validateCustomerName(clean);
                                    setErrors(prev => ({ ...prev, name: err }));
                                }
                            }}
                        />
                        {submitted && errors.name && (
                            <span className="form-error-text">⚠️ {errors.name}</span>
                        )}
                    </div>

                    <div className="form-group">
                        <div className="form-label-wrapper">
                            <label className="form-label">{t("collateralForm.mobileNumber", "Mobile Number (10 Digits)")}</label>
                            <span className="form-field-hint">{form.mobile.length}/10 {t("collateralForm.digitsCount", "digits")}</span>
                        </div>
                        <input
                            type="tel"
                            maxLength={10}
                            required
                            placeholder="e.g. 9876543210"
                            className={`form-input ${submitted && errors.mobile ? "form-input-error" : ""}`}
                            value={form.mobile}
                            onChange={e => {
                                const clean = sanitizeMobile(e.target.value);
                                setForm(prev => ({ ...prev, mobile: clean }));
                                if (submitted) {
                                    const err = validateMobileNumber(clean);
                                    setErrors(prev => ({ ...prev, mobile: err }));
                                }
                            }}
                        />
                        {submitted && errors.mobile && (
                            <span className="form-error-text">⚠️ {errors.mobile}</span>
                        )}
                    </div>
                </div>

                <div className="form-group form-group-full">
                    <div className="form-label-wrapper">
                        <label className="form-label">{t("collateralForm.address", "Address")}</label>
                        <span className="form-field-hint">{t("collateralForm.addressHint", "No symbols like ` ' ; < >")}</span>
                    </div>
                    <input
                        type="text"
                        required
                        maxLength={70}
                        placeholder="e.g. 12 Main Bazaar, City"
                        className={`form-input ${submitted && errors.address ? "form-input-error" : ""}`}
                        value={form.address}
                        onChange={e => {
                            const clean = sanitizeAddress(e.target.value);
                            setForm(prev => ({ ...prev, address: clean }));
                            if (submitted) {
                                const err = validateAddress(clean);
                                setErrors(prev => ({ ...prev, address: err }));
                            }
                        }}
                    />
                    {submitted && errors.address && (
                        <span className="form-error-text">⚠️ {errors.address}</span>
                    )}
                </div>

                {/* Asset Type Selector */}
                <div className="form-group form-group-full" style={{ marginBottom: "1rem" }}>
                    <label className="form-label">{t("collateralForm.assetType", "Asset Type")}</label>
                    <div style={{ display: "flex", gap: "1rem" }}>
                        <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", cursor: "pointer", color: assetType === "gold" ? "#eab308" : "#9ca3af", fontWeight: "600" }}>
                            <input
                                type="radio"
                                name="assetType"
                                value="gold"
                                checked={assetType === "gold"}
                                onChange={() => setAssetType("gold")}
                            />
                            {t("collateralForm.goldLoan", "Gold Loan")}
                        </label>
                        <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", cursor: "pointer", color: assetType === "silver" ? "#cbd5e1" : "#9ca3af", fontWeight: "600" }}>
                            <input
                                type="radio"
                                name="assetType"
                                value="silver"
                                checked={assetType === "silver"}
                                onChange={() => setAssetType("silver")}
                            />
                            {t("collateralForm.silverLoan", "Silver Loan")}
                        </label>
                        <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", cursor: "pointer", color: assetType === "gold_silver" ? "#38bdf8" : "#9ca3af", fontWeight: "600" }}>
                            <input
                                type="radio"
                                name="assetType"
                                value="gold_silver"
                                checked={assetType === "gold_silver"}
                                onChange={() => setAssetType("gold_silver")}
                            />
                            {t("collateralForm.goldSilver", "Gold & Silver")}
                        </label>
                    </div>
                </div>

                <h3 className="form-section-title">
                    {t("collateralForm.detailsCalcTitle", {
                        metal: assetType === "gold_silver" ? t("common.goldSilver", "Gold & Silver") : assetType === "silver" ? t("common.silver", "Silver") : t("common.gold", "Gold"),
                        defaultValue: `${assetType === "gold_silver" ? "Gold & Silver" : assetType === "silver" ? "Silver" : "Gold"} Details & Live Calculations`
                    })}
                </h3>

                {assetType === "gold_silver" ? (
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
                        rateEditable={false}
                    />
                ) : (
                <>

                {/* Weights, Purity & Customer Buy Price */}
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
                                <option value="">{t("collateralForm.selectItem", { metal: assetType === "silver" ? t("common.silver", "Silver") : t("common.gold", "Gold"), defaultValue: `-- Select ${assetType === "silver" ? "Silver" : "Gold"} Item --` })}</option>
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
                                    placeholder={assetType === "silver" ? "e.g. Silver Ring, Bracelet..." : "e.g. Ring, Chain..."}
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
                            maxLength={6}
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
                            maxLength={6}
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
                            {assetType === "silver" ? t("collateralForm.buySilverRate", "Buy Silver Rate (₹/1kg)") : t("collateralForm.buyGoldRate", "Buy Gold Rate (₹/10g)")}
                        </label>
                        <input
                            type="text"
                            inputMode="decimal"
                            required
                            maxLength={6}
                            disabled
                            className="form-input"
                            value={assetType === "silver" ? form.buy_silver_rate : form.buy_gold_rate}
                            onChange={e => {
                                const clean = sanitizeDecimal(e.target.value, 2);
                                setForm(prev => ({
                                    ...prev,
                                    [assetType === "silver" ? "buy_silver_rate" : "buy_gold_rate"]: clean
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
                        <span className="calc-label">{t("collateralForm.pledgeValueMetal", { metal: assetType === "silver" ? t("common.silver", "Silver") : t("common.gold", "Gold"), defaultValue: `Pledge ${assetType === "silver" ? "Silver" : "Gold"} Value:` })}</span>
                        <span className="calc-val calc-gold-value" style={{ color: assetType === "silver" ? "#cbd5e1" : "#eab308" }}>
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

                {/* Locker, Pledge Date & Actual Loan Given */}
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
                        id="addCustomerIsPrivet"
                        checked={isSecureFolder ? true : Boolean(form.is_privet)}
                        disabled={isSecureFolder}
                        onChange={e => !isSecureFolder && setForm({ ...form, is_privet: e.target.checked })}
                        style={{ width: "18px", height: "18px", cursor: isSecureFolder ? "default" : "pointer" }}
                    />
                    <label htmlFor="addCustomerIsPrivet" className="form-label" style={{ marginBottom: 0, cursor: isSecureFolder ? "default" : "pointer" }}>
                        {t("collateralForm.isOldCustomer", "Is old Customer")} {isSecureFolder && <span style={{ color: "#7c3aed", fontWeight: "bold" }}>{t("collateralForm.privateRecordTag", "(Private Record — Secure Folder)")}</span>}
                    </label>
                </div>

                <button type="submit" disabled={submitting} className="btn-submit-gold">
                    {submitting ? t("common.loading", "Saving...") : t("collateralForm.saveCustomerItem", "Save Customer & Item")}
                </button>
            </form>
        </div>
    );
}
import { useState, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../context/AuthContext";
import { addItemToCustomerApi, getLockersApi } from "../../service/customerService";
import { getGoldItemPresets, getSilverItemPresets, getPurityPresets, getPurityLabel } from "../../service/presetService";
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
import "../addcustomer/AddCustomer.css";

const getLocalTodayStr = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export default function AddItemModal({ customerId, onClose, onSuccess, isSecureFolder = false }) {
    const { todayGoldRate, todaySilverRate, simulationDate } = useAuth();
    const { t } = useTranslation();
    const [lockers, setLockers] = useState([]);

    const [assetType, setAssetType] = useState("gold"); // "gold" | "silver" | "gold_silver"
    const [goldPresets, setGoldPresets] = useState(getGoldItemPresets());
    const [silverPresets, setSilverPresets] = useState(getSilverItemPresets());
    const [purityPresets, setPurityPresets] = useState(getPurityPresets());
    const [isCustomItemName, setIsCustomItemName] = useState(false);
    const [isCustomPurity, setIsCustomPurity] = useState(false);

    useEffect(() => {
        const handlePresetsUpdated = () => {
            setGoldPresets(getGoldItemPresets());
            setSilverPresets(getSilverItemPresets());
            setPurityPresets(getPurityPresets());
        };
        window.addEventListener("presetsUpdated", handlePresetsUpdated);
        return () => window.removeEventListener("presetsUpdated", handlePresetsUpdated);
    }, []);

    const [item, setItem] = useState({
        item_name: "",
        gross_weight: "4.000",
        stone_weight: "0.000",
        purity_percentage: "75.0",
        gold_item_name: "",
        gold_gross_weight: "4.000",
        gold_stone_weight: "0.000",
        gold_purity_percentage: "75.0",
        silver_item_name: "",
        silver_gross_weight: "50.000",
        silver_stone_weight: "0.000",
        silver_purity_percentage: "75.0",
        security_percentage: "20.0",
        monthly_interest_rate: "2.0",
        pledge_date: simulationDate || getLocalTodayStr(),
        months: "12",
        actual_loan_amount: "",
        locker: "Locker B",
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
                    setItem(prev => ({ ...prev, locker: data[0].name }));
                }
            } catch (err) {
                console.error("Failed to fetch lockers:", err);
            }
        };
        fetchLockers();
    }, []);

    useEffect(() => {
        setItem(prev => ({
            ...prev,
            buy_gold_rate: todayGoldRate
                ? todayGoldRate.toString()
                : prev.buy_gold_rate,

            buy_silver_rate: todaySilverRate
                ? todaySilverRate.toString()
                : prev.buy_silver_rate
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
            setCalc(computeGoldSilverCalculations(item, todayGoldRate, todaySilverRate));
            return;
        }
        const isSilver = assetType === "silver";
        const pricePerGram = isSilver
            ? ((parseFloat(item.buy_silver_rate) || parseFloat(todaySilverRate) || (parseFloat(todayGoldRate) ? parseFloat(todayGoldRate) * 1.6 : 233000)) / 1000.0)
            : ((parseFloat(item.buy_gold_rate) || parseFloat(todayGoldRate) || 145000) / 10.0);
        const netWeight = Math.max(0, (parseFloat(item.gross_weight) || 0) - (parseFloat(item.stone_weight) || 0));
        const pureWeight = netWeight * ((parseFloat(item.purity_percentage) || 0) / 100);
        const assetValue = pureWeight * pricePerGram;
        const securityAmount = assetValue * ((parseFloat(item.security_percentage) || 0) / 100);
        const maxLoan = assetValue - securityAmount;
        const monthlyRate = parseFloat(item.monthly_interest_rate) || 0;
        const maxmonth = (maxLoan > 0 && monthlyRate > 0) ? (securityAmount / (maxLoan * (monthlyRate / 100))) : 0;

        setCalc({
            assetValue: assetValue.toFixed(3),
            securityAmount: securityAmount.toFixed(3),
            suggestedMaxLoan: maxLoan.toFixed(3),
            maxLoanTime: Number.isFinite(maxmonth) ? maxmonth.toFixed(0) : "0"
        });
    }, [item, assetType, todayGoldRate, todaySilverRate]);

    const runValidation = (currentItem = item) => {
        const errs = {};
        if (assetType === "gold_silver") {
            Object.assign(errs, validateGoldSilverFields(currentItem));
        } else {
            const nameErr = validateItemName(currentItem.item_name);
            if (nameErr) errs.item_name = nameErr;

            const grossErr = validateGrossWeight(currentItem.gross_weight, currentItem.stone_weight);
            if (grossErr) errs.gross_weight = grossErr;

            const stoneErr = validateStoneWeight(currentItem.stone_weight, currentItem.gross_weight);
            if (stoneErr) errs.stone_weight = stoneErr;

            const purityErr = validatePurity(currentItem.purity_percentage);
            if (purityErr) errs.purity_percentage = purityErr;
        }

        const secErr = validateSecurityMargin(currentItem.security_percentage);
        if (secErr) errs.security_percentage = secErr;

        const intErr = validateInterestRate(currentItem.monthly_interest_rate);
        if (intErr) errs.monthly_interest_rate = intErr;

        const tenureErr = validateTenure(currentItem.months);
        if (tenureErr) errs.months = tenureErr;

        if (!currentItem.pledge_date) {
            errs.pledge_date = "Pledge date is required.";
        }

        const loanErr = validateLoanAmount(currentItem.actual_loan_amount);
        if (loanErr) errs.actual_loan_amount = loanErr;

        return errs;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (submitLockRef.current) return;
        setSubmitted(true);

        const currentErrors = runValidation(item);
        setErrors(currentErrors);

        if (Object.keys(currentErrors).length > 0) {
            alert(`Please fix item errors:\n• ${Object.values(currentErrors).join("\n• ")}`);
            return;
        }

        submitLockRef.current = true;
        setSubmitting(true);
        try {
            const grossWeight = parseFloat(item.gross_weight) || 0.0;
            const stoneWeight = parseFloat(item.stone_weight) || 0.0;
            const purityPct = parseFloat(item.purity_percentage) || 0.0;
            const securityPct = parseFloat(item.security_percentage) || 20.0;
            const interestRate = parseFloat(item.monthly_interest_rate) || 2.0;
            const monthsTenure = parseInt(item.months, 10) || 12;

            const suggestedLoan = parseFloat(calc.suggestedMaxLoan) || 0.0;
            const finalLoan = item.actual_loan_amount !== "" ? (parseFloat(item.actual_loan_amount) || suggestedLoan) : suggestedLoan;

            const payload = assetType === "gold_silver"
                ? {
                    asset_type: "gold_silver",
                    gold_item_name: item.gold_item_name.trim() || "Gold Item",
                    gold_gross_weight: parseFloat(item.gold_gross_weight) || 0.0,
                    gold_stone_weight: parseFloat(item.gold_stone_weight) || 0.0,
                    gold_purity_percentage: parseFloat(item.gold_purity_percentage) || 0.0,
                    silver_item_name: item.silver_item_name.trim() || "Silver Item",
                    silver_gross_weight: parseFloat(item.silver_gross_weight) || 0.0,
                    silver_stone_weight: parseFloat(item.silver_stone_weight) || 0.0,
                    silver_purity_percentage: parseFloat(item.silver_purity_percentage) || 0.0,
                    security_percentage: securityPct,
                    monthly_interest_rate: interestRate,
                    pledge_date: item.pledge_date || undefined,
                    months: monthsTenure,
                    actual_loan_amount: finalLoan,
                    locker: item.locker ? item.locker.trim() : "Locker B",
                    buy_gold_rate: parseFloat(item.buy_gold_rate) || parseFloat(todayGoldRate) || 145000,
                    buy_silver_rate: parseFloat(item.buy_silver_rate) || parseFloat(todaySilverRate) || 233000,
                    is_privet: isSecureFolder ? true : Boolean(item.is_privet)
                }
                : {
                    asset_type: assetType,
                    item_name: item.item_name.trim() || (assetType === "silver" ? "Silver Item" : "Gold Item"),
                    gross_weight: grossWeight,
                    stone_weight: stoneWeight,
                    purity_percentage: purityPct,
                    security_percentage: securityPct,
                    monthly_interest_rate: interestRate,
                    pledge_date: item.pledge_date || undefined,
                    months: monthsTenure,
                    actual_loan_amount: finalLoan,
                    locker: item.locker ? item.locker.trim() : "Locker B",
                    buy_gold_rate: parseFloat(item.buy_gold_rate) || parseFloat(todayGoldRate) || 145000,
                    buy_silver_rate: parseFloat(item.buy_silver_rate) || parseFloat(todaySilverRate) || 233000,
                    is_privet: isSecureFolder ? true : Boolean(item.is_privet)
                };

            let didSucceed = false;
            try {
                await addItemToCustomerApi(customerId, payload);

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
            let errorMsg = "Error adding item. Check server logs.";
            const detail = err.response?.data?.detail;
            if (typeof detail === "string") {
                errorMsg = detail;
            } else if (Array.isArray(detail)) {
                errorMsg = detail.map(d => `${d.loc.slice(-1)}: ${d.msg}`).join("\n");
            }
            alert(`Error Adding Item:\n${errorMsg}`);
        }
    };

    return (
        <div className="add-customer-container" style={{ padding: "1.5rem", maxHeight: "85vh", overflowY: "auto" }}>
            <h3 className="form-title">{t("collateralForm.addItemTitle", "Add Additional Item")}</h3>
            <form onSubmit={handleSubmit} onKeyDown={handleFormEnterNavigation} noValidate>

                {/* Asset Type Selector */}
                <div className="form-group form-group-full" style={{ marginBottom: "1rem" }}>
                    <label className="form-label">{t("collateralForm.assetType", "Asset Type")}</label>
                    <div style={{ display: "flex", gap: "1rem" }}>
                        <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", cursor: "pointer", color: assetType === "gold" ? "#eab308" : "#9ca3af", fontWeight: "600" }}>
                            <input
                                type="radio"
                                name="addItemAssetType"
                                value="gold"
                                checked={assetType === "gold"}
                                onChange={() => setAssetType("gold")}
                            />
                            {t("collateralForm.goldItemOpt", "Gold Item")}
                        </label>
                        <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", cursor: "pointer", color: assetType === "silver" ? "#cbd5e1" : "#9ca3af", fontWeight: "600" }}>
                            <input
                                type="radio"
                                name="addItemAssetType"
                                value="silver"
                                checked={assetType === "silver"}
                                onChange={() => setAssetType("silver")}
                            />
                            {t("collateralForm.silverItemOpt", "Silver Item")}
                        </label>
                        <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", cursor: "pointer", color: assetType === "gold_silver" ? "#38bdf8" : "#9ca3af", fontWeight: "600" }}>
                            <input
                                type="radio"
                                name="addItemAssetType"
                                value="gold_silver"
                                checked={assetType === "gold_silver"}
                                onChange={() => setAssetType("gold_silver")}
                            />
                            {t("collateralForm.goldSilver", "Gold & Silver")}
                        </label>
                    </div>
                </div>

                {assetType === "gold_silver" ? (
                    <>
                        <GoldSilverLoanFields
                            form={item}
                            setForm={setItem}
                            errors={errors}
                            setErrors={setErrors}
                            submitted={submitted}
                            goldPresets={goldPresets}
                            silverPresets={silverPresets}
                            purityPresets={purityPresets}
                            calc={calc}
                            rateEditable={false}
                        />
                        <div className="form-group form-group-full">
                            <label className="form-label">{t("collateralForm.pledgeDate", "Pledge Date")}</label>
                            <input
                                type="date"
                                required
                                className={`form-input ${submitted && errors.pledge_date ? "form-input-error" : ""}`}
                                value={item.pledge_date}
                                onChange={e => {
                                    const val = e.target.value;
                                    setItem(prev => ({ ...prev, pledge_date: val }));
                                    if (submitted) {
                                        setErrors(prev => ({ ...prev, pledge_date: val ? null : "Pledge date is required." }));
                                    }
                                }}
                            />
                            {submitted && errors.pledge_date && (
                                <span className="form-error-text">⚠️ {errors.pledge_date}</span>
                            )}
                        </div>
                    </>
                ) : (
                <>

                <div className="form-group form-group-full">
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
                            value={(assetType === "silver" ? silverPresets : goldPresets).includes(item.item_name) ? item.item_name : (item.item_name ? "__custom__" : "")}
                            onChange={(e) => {
                                const val = e.target.value;
                                if (val === "__custom__") {
                                    setIsCustomItemName(true);
                                } else {
                                    const clean = sanitizeItemName(val);
                                    setItem(prev => ({ ...prev, item_name: clean }));
                                    if (submitted) {
                                        const err = validateItemName(clean);
                                        setErrors(prev => ({ ...prev, item_name: err }));
                                    }
                                }
                            }}
                        >
                            <option value="">{t("collateralForm.selectItem", { metal: assetType === "silver" ? t("common.silver", "Silver") : t("common.gold", "Gold"), defaultValue: `-- Select ${assetType === "silver" ? "Silver" : "Gold"} Item --` })}</option>
                            {(assetType === "silver" ? silverPresets : goldPresets).map(preset => (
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
                                value={item.item_name}
                                onChange={e => {
                                    const clean = sanitizeItemName(e.target.value);
                                    setItem(prev => ({ ...prev, item_name: clean }));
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

                <div className="form-grid-4">
                    <div className="form-group">
                        <label className="form-label">Gross Wt (g)</label>
                        <input
                            type="text"
                            inputMode="decimal"
                            required
                            placeholder="0.000"
                            className={`form-input ${submitted && errors.gross_weight ? "form-input-error" : ""}`}
                            value={item.gross_weight}
                            onChange={e => {
                                const clean = sanitizeDecimal(e.target.value, 3);
                                setItem(prev => ({ ...prev, gross_weight: clean }));
                                if (submitted) {
                                    const err = validateGrossWeight(clean, item.stone_weight);
                                    setErrors(prev => ({ ...prev, gross_weight: err }));
                                }
                            }}
                        />
                        {submitted && errors.gross_weight && (
                            <span className="form-error-text">⚠️ {errors.gross_weight}</span>
                        )}
                    </div>
                    <div className="form-group">
                        <label className="form-label">Stone Wt (g)</label>
                        <input
                            type="text"
                            inputMode="decimal"
                            placeholder="0.000"
                            className={`form-input ${submitted && errors.stone_weight ? "form-input-error" : ""}`}
                            value={item.stone_weight}
                            onChange={e => {
                                const clean = sanitizeDecimal(e.target.value, 3);
                                setItem(prev => ({ ...prev, stone_weight: clean }));
                                if (submitted) {
                                    const err = validateStoneWeight(clean, item.gross_weight);
                                    setErrors(prev => ({ ...prev, stone_weight: err }));
                                }
                            }}
                        />
                        {submitted && errors.stone_weight && (
                            <span className="form-error-text">⚠️ {errors.stone_weight}</span>
                        )}
                    </div>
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
                                    purityPresets.find(p => parseFloat(p) === parseFloat(item.purity_percentage))
                                        ? purityPresets.find(p => parseFloat(p) === parseFloat(item.purity_percentage))
                                        : (item.purity_percentage ? "__custom__" : "")
                                }
                                onChange={(e) => {
                                    const val = e.target.value;
                                    if (val === "__custom__") {
                                        setIsCustomPurity(true);
                                    } else {
                                        const clean = sanitizeDecimal(val, 2);
                                        setItem(prev => ({ ...prev, purity_percentage: clean }));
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
                                    placeholder="e.g. 75.0"
                                    className={`form-input ${submitted && errors.purity_percentage ? "form-input-error" : ""}`}
                                    value={item.purity_percentage}
                                    onChange={e => {
                                        const clean = sanitizeDecimal(e.target.value, 2);
                                        setItem(prev => ({ ...prev, purity_percentage: clean }));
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
                        <label className="form-label">
                            {assetType === "silver" ? t("collateralForm.buySilverRate", "Buy Silver Rate (₹/1kg)") : t("collateralForm.buyGoldRate", "Buy Gold Rate (₹/10g)")}
                        </label>
                        <input
                            type="text"
                            inputMode="decimal"
                            disabled
                            required
                            className="form-input"
                            value={assetType === "silver" ? item.buy_silver_rate : item.buy_gold_rate}
                        />
                    </div>
                </div>

                <div className="form-grid-4">
                    <div className="form-group">
                        <label className="form-label">{t("collateralForm.securityMargin", "Security Margin (%)")}</label>
                        <input
                            type="text"
                            inputMode="decimal"
                            required
                            placeholder="e.g. 20.0"
                            className={`form-input ${submitted && errors.security_percentage ? "form-input-error" : ""}`}
                            value={item.security_percentage}
                            onChange={e => {
                                const clean = sanitizeDecimal(e.target.value, 2);
                                setItem(prev => ({ ...prev, security_percentage: clean }));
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
                            placeholder="e.g. 2.0"
                            className={`form-input ${submitted && errors.monthly_interest_rate ? "form-input-error" : ""}`}
                            value={item.monthly_interest_rate}
                            onChange={e => {
                                const clean = sanitizeDecimal(e.target.value, 2);
                                setItem(prev => ({ ...prev, monthly_interest_rate: clean }));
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
                            placeholder="e.g. 12"
                            className={`form-input ${submitted && errors.months ? "form-input-error" : ""}`}
                            value={item.months}
                            onChange={e => {
                                const clean = sanitizeInteger(e.target.value, 3);
                                setItem(prev => ({ ...prev, months: clean }));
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
                    <div className="form-group">
                        <label className="form-label">{t("collateralForm.pledgeDate", "Pledge Date")}</label>
                        <input
                            type="date"
                            required
                            className={`form-input ${submitted && errors.pledge_date ? "form-input-error" : ""}`}
                            value={item.pledge_date}
                            onChange={e => {
                                const val = e.target.value;
                                setItem(prev => ({ ...prev, pledge_date: val }));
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

                {/* Live Suggestions Preview Box */}
                <div className="calc-preview-box" style={{ margin: "1rem 0" }}>
                    <div className="calc-row">
                        <span className="calc-label">{t("collateralForm.netWeight", "Net Weight:")}</span>
                        <span className="calc-val" style={{ fontWeight: "600" }}>
                            <SplitNumber
                                value={Math.max(0, (parseFloat(item.gross_weight) || 0) - (parseFloat(item.stone_weight) || 0)).toFixed(3)}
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
                        <span className="calc-label">{t("collateralForm.securityAmount", { pct: item.security_percentage, defaultValue: `Security Amount (${item.security_percentage}%):` })}</span>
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
                </div>
                </>
                )}

                <div className="form-grid-2">
                    <div className="form-group">
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.25rem" }}>
                            <label className="form-label" style={{ marginBottom: 0 }}>{t("collateralForm.actualLoanGiven", "Actual Loan Given (₹)")}</label>
                            <button
                                type="button"
                                onClick={() => setItem(prev => ({ ...prev, actual_loan_amount: calc.suggestedMaxLoan }))}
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
                            placeholder={`${t("collateralForm.suggestedPrefix", "Suggested: ₹")}${calc.suggestedMaxLoan}`}
                            className={`form-input form-input-highlight ${submitted && errors.actual_loan_amount ? "form-input-error" : ""}`}
                            value={item.actual_loan_amount}
                            onChange={e => {
                                const clean = sanitizeDecimal(e.target.value, 3);
                                setItem(prev => ({ ...prev, actual_loan_amount: clean }));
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
                                value={item.locker}
                                onChange={e => setItem({ ...item, locker: e.target.value })}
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
                                value={item.locker}
                                onChange={e => {
                                    const clean = sanitizeLockerName(e.target.value);
                                    setItem(prev => ({ ...prev, locker: clean }));
                                }}
                            />
                        )}
                    </div>
                </div>

                <div className="form-group" style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginTop: "1rem" }}>
                    <input
                        type="checkbox"
                        id="addItemIsPrivet"
                        checked={isSecureFolder ? true : Boolean(item.is_privet)}
                        disabled={isSecureFolder}
                        onChange={e => !isSecureFolder && setItem({ ...item, is_privet: e.target.checked })}
                        style={{ width: "18px", height: "18px", cursor: isSecureFolder ? "default" : "pointer" }}
                    />
                    <label htmlFor="addItemIsPrivet" className="form-label" style={{ marginBottom: 0, cursor: isSecureFolder ? "default" : "pointer" }}>
                        {t("collateralForm.isOldCustomer", "Is old Customer")} {isSecureFolder && <span style={{ color: "#7c3aed", fontWeight: "bold" }}>{t("collateralForm.privateRecordTag", "(Private Record — Secure Folder)")}</span>}
                    </label>
                </div>

                <div className="flex space-x-2 pt-4" style={{ display: "flex", gap: "0.5rem" }}>
                    <button type="submit" disabled={submitting} className="btn-submit-gold" style={{ flex: 1, marginTop: 0 }}>
                        {submitting ? t("common.loading", "Saving...") : t("collateralForm.saveItem", "Save Item")}
                    </button>
                    <button type="button" disabled={submitting} onClick={onClose} className="bg-gray-300 text-gray-800 px-4 py-2 rounded font-bold" style={{ height: "48px", marginTop: "0px", borderRadius: "4px" }}>{t("common.cancel", "Cancel")}</button>
                </div>
            </form>
        </div>
    );
}
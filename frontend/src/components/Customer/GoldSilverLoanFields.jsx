import { useState } from "react";
import { useTranslation } from "react-i18next";
import SplitNumber from "../Common/SplitNumber";
import {
    sanitizeItemName,
    sanitizeDecimal,
    sanitizeInteger,
    validateItemName,
    validateGrossWeight,
    validateStoneWeight,
    validatePurity,
    validateSecurityMargin,
    validateInterestRate,
    validateTenure
} from "../../utils/validation";
import { getPurityLabel } from "../../service/presetService";

export function computeGoldSilverCalculations(form, todayGoldRate, todaySilverRate) {
    const goldPerGram = (parseFloat(form.buy_gold_rate) || parseFloat(todayGoldRate) || 145000) / 10.0;
    const silverPerGram = (parseFloat(form.buy_silver_rate) || parseFloat(todaySilverRate) || 233000) / 1000.0;

    const goldNet = Math.max(0, (parseFloat(form.gold_gross_weight) || 0) - (parseFloat(form.gold_stone_weight) || 0));
    const goldPure = goldNet * ((parseFloat(form.gold_purity_percentage) || 0) / 100);
    const pledgeGoldValue = goldPure * goldPerGram;

    const silverNet = Math.max(0, (parseFloat(form.silver_gross_weight) || 0) - (parseFloat(form.silver_stone_weight) || 0));
    const silverPure = silverNet * ((parseFloat(form.silver_purity_percentage) || 0) / 100);
    const pledgeSilverValue = silverPure * silverPerGram;

    const assetValue = pledgeGoldValue + pledgeSilverValue;
    const securityAmount = assetValue * ((parseFloat(form.security_percentage) || 0) / 100);
    const maxLoan = Math.max(0, assetValue - securityAmount);
    const monthlyRate = parseFloat(form.monthly_interest_rate) || 0;
    const maxmonth = (maxLoan > 0 && monthlyRate > 0)
        ? securityAmount / (maxLoan * (monthlyRate / 100))
        : 0;

    return {
        goldNetWeight: goldNet.toFixed(3),
        silverNetWeight: silverNet.toFixed(3),
        pledgeGoldValue: pledgeGoldValue.toFixed(3),
        pledgeSilverValue: pledgeSilverValue.toFixed(3),
        assetValue: assetValue.toFixed(3),
        securityAmount: securityAmount.toFixed(3),
        suggestedMaxLoan: maxLoan.toFixed(3),
        maxLoanTime: Number.isFinite(maxmonth) ? maxmonth.toFixed(0) : "0"
    };
}

export function validateGoldSilverFields(form) {
    const errs = {};

    const gNameErr = validateItemName(form.gold_item_name);
    if (gNameErr) errs.gold_item_name = `Gold ${gNameErr}`;
    const gGrossErr = validateGrossWeight(form.gold_gross_weight, form.gold_stone_weight);
    if (gGrossErr) errs.gold_gross_weight = gGrossErr;
    const gStoneErr = validateStoneWeight(form.gold_stone_weight, form.gold_gross_weight);
    if (gStoneErr) errs.gold_stone_weight = gStoneErr;
    const gPurityErr = validatePurity(form.gold_purity_percentage);
    if (gPurityErr) errs.gold_purity_percentage = gPurityErr;

    const sNameErr = validateItemName(form.silver_item_name);
    if (sNameErr) errs.silver_item_name = `Silver ${sNameErr}`;
    const sGrossErr = validateGrossWeight(form.silver_gross_weight, form.silver_stone_weight);
    if (sGrossErr) errs.silver_gross_weight = sGrossErr;
    const sStoneErr = validateStoneWeight(form.silver_stone_weight, form.silver_gross_weight);
    if (sStoneErr) errs.silver_stone_weight = sStoneErr;
    const sPurityErr = validatePurity(form.silver_purity_percentage);
    if (sPurityErr) errs.silver_purity_percentage = sPurityErr;

    return errs;
}

export default function GoldSilverLoanFields({
    form,
    setForm,
    errors,
    setErrors,
    submitted,
    goldPresets,
    silverPresets,
    purityPresets,
    calc,
    rateEditable = false
}) {
    const { t } = useTranslation();
    const [customGoldName, setCustomGoldName] = useState(
        () => Boolean(form.gold_item_name) && !goldPresets.includes(form.gold_item_name)
    );
    const [customSilverName, setCustomSilverName] = useState(
        () => Boolean(form.silver_item_name) && !silverPresets.includes(form.silver_item_name)
    );
    const [customGoldPurity, setCustomGoldPurity] = useState(
        () => Boolean(form.gold_purity_percentage) && !purityPresets.some(p => parseFloat(p) === parseFloat(form.gold_purity_percentage))
    );
    const [customSilverPurity, setCustomSilverPurity] = useState(
        () => Boolean(form.silver_purity_percentage) && !purityPresets.some(p => parseFloat(p) === parseFloat(form.silver_purity_percentage))
    );

    const renderMetalCard = ({
        metalLabel,
        accentColor,
        nameField,
        grossField,
        stoneField,
        purityField,
        rateField,
        rateLabel,
        presets,
        isCustomName,
        setIsCustomName,
        isCustomPurity,
        setIsCustomPurity,
        placeholderName
    }) => (
        <div className="gs-metal-subcard" style={{ borderLeft: `3px solid ${accentColor}` }}>
            <div className="gs-metal-subcard-title" style={{ color: accentColor }}>
                {metalLabel === "Gold"
                    ? t("collateralForm.goldDetails", "Gold Item Details")
                    : t("collateralForm.silverDetails", "Silver Item Details")}
            </div>
            <div className="form-grid-4">
                <div className="form-group">
                    <div className="form-label-wrapper">
                        <label className="form-label">
                            {metalLabel === "Gold"
                                ? t("collateralForm.goldItem", "Gold Item")
                                : t("collateralForm.silverItem", "Silver Item")}
                        </label>
                        <button
                            type="button"
                            className="preset-mode-toggle-link"
                            onClick={() => setIsCustomName(prev => !prev)}
                        >
                            {isCustomName
                                ? t("collateralForm.selectList", "📋 Select List ▾")
                                : t("collateralForm.typeCustom", "✍️ Type Custom")}
                        </button>
                    </div>
                    {!isCustomName ? (
                        <select
                            className={`form-input form-select ${submitted && errors[nameField] ? "form-input-error" : ""}`}
                            value={presets.includes(form[nameField]) ? form[nameField] : (form[nameField] ? "__custom__" : "")}
                            onChange={(e) => {
                                const val = e.target.value;
                                if (val === "__custom__") {
                                    setIsCustomName(true);
                                } else {
                                    const clean = sanitizeItemName(val);
                                    setForm(prev => ({ ...prev, [nameField]: clean }));
                                    if (submitted) {
                                        setErrors(prev => ({ ...prev, [nameField]: validateItemName(clean) }));
                                    }
                                }
                            }}
                        >
                            <option value="">{t("collateralForm.selectItem", { metal: metalLabel === "Gold" ? t("common.gold", "Gold") : t("common.silver", "Silver"), defaultValue: `-- Select ${metalLabel} Item --` })}</option>
                            {presets.map(preset => (
                                <option key={preset} value={preset}>{preset}</option>
                            ))}
                            <option value="__custom__">{t("collateralForm.otherCustom", "✍️ + Other (Type custom)...")}</option>
                        </select>
                    ) : (
                        <div className="custom-input-wrap">
                            <input
                                type="text"
                                autoFocus
                                maxLength={30}
                                placeholder={placeholderName}
                                className={`form-input ${submitted && errors[nameField] ? "form-input-error" : ""}`}
                                value={form[nameField]}
                                onChange={e => {
                                    const clean = sanitizeItemName(e.target.value);
                                    setForm(prev => ({ ...prev, [nameField]: clean }));
                                    if (submitted) {
                                        setErrors(prev => ({ ...prev, [nameField]: validateItemName(clean) }));
                                    }
                                }}
                            />
                            <button
                                type="button"
                                className="btn-input-switch"
                                onClick={() => setIsCustomName(false)}
                                title="Switch back to dropdown list"
                            >
                                ▾
                            </button>
                        </div>
                    )}
                    {submitted && errors[nameField] && (
                        <span className="form-error-text">⚠️ {errors[nameField]}</span>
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
                        className={`form-input ${submitted && errors[grossField] ? "form-input-error" : ""}`}
                        value={form[grossField]}
                        onChange={e => {
                            const clean = sanitizeDecimal(e.target.value, 3);
                            setForm(prev => ({ ...prev, [grossField]: clean }));
                            if (submitted) {
                                setErrors(prev => ({ ...prev, [grossField]: validateGrossWeight(clean, form[stoneField]) }));
                            }
                        }}
                    />
                    {submitted && errors[grossField] && (
                        <span className="form-error-text">⚠️ {errors[grossField]}</span>
                    )}
                </div>

                <div className="form-group">
                    <label className="form-label">{t("collateralForm.stoneWeight", "Stone Weight (g)")}</label>
                    <input
                        type="text"
                        inputMode="decimal"
                        maxLength={8}
                        placeholder="0.000"
                        className={`form-input ${submitted && errors[stoneField] ? "form-input-error" : ""}`}
                        value={form[stoneField]}
                        onChange={e => {
                            const clean = sanitizeDecimal(e.target.value, 3);
                            setForm(prev => ({ ...prev, [stoneField]: clean }));
                            if (submitted) {
                                setErrors(prev => ({ ...prev, [stoneField]: validateStoneWeight(clean, form[grossField]) }));
                            }
                        }}
                    />
                    {submitted && errors[stoneField] && (
                        <span className="form-error-text">⚠️ {errors[stoneField]}</span>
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
                            {isCustomPurity
                                ? t("collateralForm.selectPct", "📋 Select % ▾")
                                : t("collateralForm.customPct", "✍️ Custom %")}
                        </button>
                    </div>
                    {!isCustomPurity ? (
                        <select
                            className={`form-input form-select ${submitted && errors[purityField] ? "form-input-error" : ""}`}
                            value={
                                purityPresets.find(p => parseFloat(p) === parseFloat(form[purityField]))
                                    ? purityPresets.find(p => parseFloat(p) === parseFloat(form[purityField]))
                                    : (form[purityField] ? "__custom__" : "")
                            }
                            onChange={(e) => {
                                const val = e.target.value;
                                if (val === "__custom__") {
                                    setIsCustomPurity(true);
                                } else {
                                    const clean = sanitizeDecimal(val, 2);
                                    setForm(prev => ({ ...prev, [purityField]: clean }));
                                    if (submitted) {
                                        setErrors(prev => ({ ...prev, [purityField]: validatePurity(clean) }));
                                    }
                                }
                            }}
                        >
                            <option value="">{t("collateralForm.selectPurity", "-- Select Purity % --")}</option>
                            {purityPresets.map(p => (
                                <option key={p} value={p}>{p}% {getPurityLabel(p)}</option>
                            ))}
                            <option value="__custom__">{t("collateralForm.customPurity", "✍️ + Custom Purity %...")}</option>
                        </select>
                    ) : (
                        <div className="custom-input-wrap">
                            <input
                                type="text"
                                autoFocus
                                inputMode="decimal"
                                maxLength={5}
                                placeholder="e.g. 99.9"
                                className={`form-input ${submitted && errors[purityField] ? "form-input-error" : ""}`}
                                value={form[purityField]}
                                onChange={e => {
                                    const clean = sanitizeDecimal(e.target.value, 2);
                                    setForm(prev => ({ ...prev, [purityField]: clean }));
                                    if (submitted) {
                                        setErrors(prev => ({ ...prev, [purityField]: validatePurity(clean) }));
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
                    {submitted && errors[purityField] && (
                        <span className="form-error-text">⚠️ {errors[purityField]}</span>
                    )}
                </div>
            </div>

            <div className="form-group" style={{ maxWidth: "260px" }}>
                <label className="form-label">{rateLabel}</label>
                <input
                    type="text"
                    inputMode="decimal"
                    disabled={!rateEditable}
                    className="form-input"
                    value={form[rateField]}
                    onChange={e => {
                        const clean = sanitizeDecimal(e.target.value, 2);
                        setForm(prev => ({ ...prev, [rateField]: clean }));
                    }}
                />
            </div>
        </div>
    );

    return (
        <>
            {renderMetalCard({
                metalLabel: "Gold",
                accentColor: "#eab308",
                nameField: "gold_item_name",
                grossField: "gold_gross_weight",
                stoneField: "gold_stone_weight",
                purityField: "gold_purity_percentage",
                rateField: "buy_gold_rate",
                rateLabel: t("collateralForm.buyGoldRate", "Buy Gold Rate (₹/10g)"),
                presets: goldPresets,
                isCustomName: customGoldName,
                setIsCustomName: setCustomGoldName,
                isCustomPurity: customGoldPurity,
                setIsCustomPurity: setCustomGoldPurity,
                placeholderName: "e.g. Gold Chain, Ring..."
            })}

            {renderMetalCard({
                metalLabel: "Silver",
                accentColor: "#cbd5e1",
                nameField: "silver_item_name",
                grossField: "silver_gross_weight",
                stoneField: "silver_stone_weight",
                purityField: "silver_purity_percentage",
                rateField: "buy_silver_rate",
                rateLabel: t("collateralForm.buySilverRate", "Buy Silver Rate (₹/1kg)"),
                presets: silverPresets,
                isCustomName: customSilverName,
                setIsCustomName: setCustomSilverName,
                isCustomPurity: customSilverPurity,
                setIsCustomPurity: setCustomSilverPurity,
                placeholderName: "e.g. Silver Payal, Coin..."
            })}

            {/* Shared Loan Parameters */}
            <div className="form-grid-3">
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
                                setErrors(prev => ({ ...prev, security_percentage: validateSecurityMargin(clean) }));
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
                                setErrors(prev => ({ ...prev, monthly_interest_rate: validateInterestRate(clean) }));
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
                                setErrors(prev => ({ ...prev, months: validateTenure(clean) }));
                            }
                        }}
                    />
                    {submitted && errors.months && (
                        <span className="form-error-text">⚠️ {errors.months}</span>
                    )}
                </div>
            </div>

            {/* Live Combined Calculations Preview Box */}
            <div className="calc-preview-box">
                <div className="calc-row">
                    <span className="calc-label">{t("collateralForm.goldNetValue", "Gold Net Weight & Pledge Value:")}</span>
                    <span className="calc-val calc-gold-value">
                        <span>{calc.goldNetWeight} g &bull;&nbsp;</span>
                        <SplitNumber prefix="₹" value={calc.pledgeGoldValue} />
                    </span>
                </div>
                <div className="calc-row">
                    <span className="calc-label">{t("collateralForm.silverNetValue", "Silver Net Weight & Pledge Value:")}</span>
                    <span className="calc-val" style={{ color: "#cbd5e1" }}>
                        <span>{calc.silverNetWeight} g &bull;&nbsp;</span>
                        <SplitNumber prefix="₹" value={calc.pledgeSilverValue} />
                    </span>
                </div>
                <div className="calc-row">
                    <span className="calc-label">{t("collateralForm.combinedPledgeValue", "Combined Pledge Value (Gold + Silver):")}</span>
                    <span className="calc-val calc-gold-value">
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
    );
}

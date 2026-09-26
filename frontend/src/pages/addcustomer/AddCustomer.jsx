import { useState, useEffect } from "react";
// Change ../.. to ../../.. to reach the src/ folder
import { useAuth } from "../../context/AuthContext";
import { createCustomerApi, getLockersApi } from "../../service/customerService";
import SplitNumber from "../../components/Common/SplitNumber";
import "./AddCustomer.css";

export default function AddCustomer({ onComplete, isSecureFolder = false }) {
    const [lockers, setLockers] = useState([]);
    const { todayGoldRate, todaySilverRate } = useAuth();

    const [assetType, setAssetType] = useState("gold"); // "gold" | "silver"
    const [form, setForm] = useState({
        name: "",
        mobile: "",
        address: "",
        item_name: "",
        gross_weight: "5.000",
        stone_weight: "0.000",
        purity_percentage: "84.0",
        security_percentage: "20.0",
        monthly_interest_rate: "3.0",
        months: "12",
        actual_loan_amount: "",
        locker: "",
        buy_gold_rate: "",
        buy_silver_rate: "",
        is_privet: isSecureFolder ? true : false
    });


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
        suggestedMaxLoan: 0
    });

    useEffect(() => {
        const isSilver = assetType === "silver";
        const pricePerGram = isSilver
            ? ((parseFloat(form.buy_silver_rate) || parseFloat(todaySilverRate) || 233000) / 1000.0)
            : ((parseFloat(form.buy_gold_rate) || parseFloat(todayGoldRate) || 145000) / 10.0);
        const netWeight = Math.max(0, (parseFloat(form.gross_weight) || 0) - (parseFloat(form.stone_weight) || 0));
        const pureWeight = netWeight * ((parseFloat(form.purity_percentage) || 0) / 100);
        const assetValue = pureWeight * pricePerGram;
        const securityAmount = assetValue * ((parseFloat(form.security_percentage) || 0) / 100);
        const maxLoan = assetValue - securityAmount;

        setCalc({
            assetValue: assetValue.toFixed(3),
            securityAmount: securityAmount.toFixed(3),
            suggestedMaxLoan: maxLoan.toFixed(3)
        });
    }, [form.gross_weight, form.stone_weight, form.purity_percentage, form.security_percentage, form.buy_gold_rate, form.buy_silver_rate, assetType, todayGoldRate]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            const grossWeight = parseFloat(form.gross_weight) || 0.0;
            const stoneWeight = parseFloat(form.stone_weight) || 0.0;
            const purityPct = parseFloat(form.purity_percentage) || 0.0;
            const securityPct = parseFloat(form.security_percentage) || 20.0;
            const interestRate = parseFloat(form.monthly_interest_rate) || 2.0;
            const monthsTenure = parseInt(form.months) || 12;

            const suggestedLoan = parseFloat(calc.suggestedMaxLoan) || 0.0;
            const finalLoan = form.actual_loan_amount !== "" ? (parseFloat(form.actual_loan_amount) || suggestedLoan) : suggestedLoan;

            await createCustomerApi({
                name: form.name.trim(),
                mobile: form.mobile.trim(),
                address: form.address.trim(),
                gold_item: {
                    asset_type: assetType,
                    item_name: form.item_name || (assetType === "silver" ? "Silver Item" : "Gold Item"),
                    gross_weight: grossWeight,
                    stone_weight: stoneWeight,
                    purity_percentage: purityPct,
                    security_percentage: securityPct,
                    monthly_interest_rate: interestRate,
                    months: monthsTenure,
                    actual_loan_amount: finalLoan,
                    locker: form.locker || "Locker A",
                    buy_gold_rate: parseFloat(form.buy_gold_rate) || parseFloat(todayGoldRate) || 145000,
                    buy_silver_rate: parseFloat(form.buy_silver_rate) || parseFloat(todaySilverRate) || 233000,
                    is_privet: isSecureFolder ? true : Boolean(form.is_privet)
                }
            });

            if (onComplete) onComplete();
        } catch (err) {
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
            <h2 className="form-title">Add Customer & Loan</h2>
            <form onSubmit={handleSubmit}>

                {/* Customer Basic Details */}
                <div className="form-grid-2">
                    <div className="form-group">
                        <label className="form-label">Customer Name</label>
                        <input type="text" required className="form-input"
                            value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
                    </div>
                    <div className="form-group">
                        <label className="form-label">Mobile Number (Unique)</label>
                        <input type="text" required className="form-input"
                            value={form.mobile} onChange={e => setForm({ ...form, mobile: e.target.value })} />
                    </div>
                </div>

                <div className="form-group form-group-full">
                    <label className="form-label">Address</label>
                    <input type="text" required className="form-input"
                        value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} />
                </div>

                {/* Asset Type Selector */}
                <div className="form-group form-group-full" style={{ marginBottom: "1rem" }}>
                    <label className="form-label">Asset Type</label>
                    <div style={{ display: "flex", gap: "1rem" }}>
                        <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", cursor: "pointer", color: assetType === "gold" ? "#eab308" : "#9ca3af", fontWeight: "600" }}>
                            <input
                                type="radio"
                                name="assetType"
                                value="gold"
                                checked={assetType === "gold"}
                                onChange={() => setAssetType("gold")}
                            />
                            Gold Loan
                        </label>
                        <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", cursor: "pointer", color: assetType === "silver" ? "#cbd5e1" : "#9ca3af", fontWeight: "600" }}>
                            <input
                                type="radio"
                                name="assetType"
                                value="silver"
                                checked={assetType === "silver"}
                                onChange={() => setAssetType("silver")}
                            />
                            Silver Loan
                        </label>
                    </div>
                </div>

                <h3 className="form-section-title">
                    {assetType === "silver" ? "Silver" : "Gold"} Details & Live Calculations
                </h3>

                {/* Weights, Purity & Customer Buy Price */}
                <div className="form-grid-4">
                    <div className="form-group">
                        <label className="form-label">Item Name</label>
                        <input type="text" required className="form-input"
                            value={form.item_name} onChange={e => setForm({ ...form, item_name: e.target.value })} />
                    </div>
                    <div className="form-group">
                        <label className="form-label">Gross Weight (g)</label>
                        <input type="number" step="0.001" required className="form-input"
                            value={form.gross_weight} onChange={e => setForm({ ...form, gross_weight: e.target.value })} />
                    </div>
                    <div className="form-group">
                        <label className="form-label">Stone Weight (g)</label>
                        <input type="number" step="0.001" className="form-input"
                            value={form.stone_weight} onChange={e => setForm({ ...form, stone_weight: e.target.value })} />
                    </div>
                    <div className="form-group">
                        <label className="form-label">
                            {assetType === "silver" ? "Buy Silver Rate (₹/1kg)" : "Buy Gold Rate (₹/10g)"}
                        </label>
                        <input type="number" required className="form-input"
                            value={assetType === "silver" ? form.buy_silver_rate : form.buy_gold_rate}
                            onChange={e => setForm({ ...form, [assetType === "silver" ? "buy_silver_rate" : "buy_gold_rate"]: e.target.value })} />
                    </div>

                </div>

                {/* Margins, Rates & Tenure */}
                <div className="form-grid-4">
                    <div className="form-group">
                        <label className="form-label">Purity (%)</label>
                        <input type="number" step="0.01" required className="form-input"
                            value={form.purity_percentage} onChange={e => setForm({ ...form, purity_percentage: e.target.value })} />
                    </div>
                    <div className="form-group">
                        <label className="form-label">Security Margin (%)</label>
                        <input type="number" required className="form-input"
                            value={form.security_percentage} onChange={e => setForm({ ...form, security_percentage: e.target.value })} />
                    </div>
                    <div className="form-group">
                        <label className="form-label">Monthly Interest (%)</label>
                        <input type="number" step="0.1" required className="form-input"
                            value={form.monthly_interest_rate} onChange={e => setForm({ ...form, monthly_interest_rate: e.target.value })} />
                    </div>
                    <div className="form-group">
                        <label className="form-label">Tenure (Months)</label>
                        <input type="number" required className="form-input"
                            value={form.months} onChange={e => setForm({ ...form, months: e.target.value })} />
                    </div>
                </div>

                {/* Live Suggestions Preview Box */}
                <div className="calc-preview-box">
                    <div className="calc-row">
                        <span className="calc-label">Net Weight:</span>
                        <span className="calc-val" style={{ fontWeight: "600" }}>
                            <SplitNumber
                                value={Math.max(0, (parseFloat(form.gross_weight) || 0) - (parseFloat(form.stone_weight) || 0)).toFixed(3)}
                                suffix=" g"
                            />
                        </span>
                    </div>
                    <div className="calc-row">
                        <span className="calc-label">Pledge {assetType === "silver" ? "Silver" : "Gold"} Value:</span>
                        <span className="calc-val calc-gold-value" style={{ color: assetType === "silver" ? "#cbd5e1" : "#eab308" }}>
                            <SplitNumber prefix="₹" value={calc.assetValue} />
                        </span>
                    </div>
                    <div className="calc-row">
                        <span className="calc-label">Security Amount ({form.security_percentage}%):</span>
                        <span className="calc-val calc-security-value">
                            <SplitNumber prefix="-₹" value={calc.securityAmount} />
                        </span>
                    </div>
                    <div className="calc-row">
                        <span className="calc-label">Suggested Max Loan:</span>
                        <span className="calc-val calc-suggested-value">
                            <SplitNumber prefix="₹" value={calc.suggestedMaxLoan} />
                        </span>
                    </div>
                </div>

                {/* Locker & Actual Loan Given */}
                <div className="form-grid-2">
                    <div className="form-group">
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.25rem" }}>
                            <label className="form-label" style={{ marginBottom: 0 }}>Actual Loan Given (₹)</label>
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
                                Apply Suggested
                            </button>
                        </div>
                        <input
                            type="number"
                            step="0.001"
                            placeholder={`Suggested: ₹${calc.suggestedMaxLoan}`}
                            className="form-input form-input-highlight"
                            value={form.actual_loan_amount}
                            onChange={e => setForm({ ...form, actual_loan_amount: e.target.value })}
                        />
                    </div>
                    <div className="form-group">
                        <label className="form-label">Locker Location</label>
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
                                value={form.locker}
                                onChange={e => setForm({ ...form, locker: e.target.value })}
                            />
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
                        Is old Customer {isSecureFolder && <span style={{ color: "#7c3aed", fontWeight: "bold" }}>(Private Record — Secure Folder)</span>}
                    </label>
                </div>


                <button type="submit" className="btn-submit-gold">

                    Save Customer & Item
                </button>
            </form>
        </div>

    );
}
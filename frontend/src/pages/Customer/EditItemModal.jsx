import { useState, useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import { updateGoldItemApi, getLockersApi } from "../../service/customerService";
import SplitNumber from "../../components/Common/SplitNumber";
import "../addcustomer/AddCustomer.css";

export default function EditItemModal({ item, onClose, onSuccess, isSecureFolder = false }) {
    const { todayGoldRate, todaySilverRate } = useAuth();
    const [lockers, setLockers] = useState([]);

    const isSilver = item.item_type === "silver";

    const [form, setForm] = useState({
        item_name: item.item_name || "",
        gross_weight: item.gross_weight || "0.0",
        stone_weight: item.stone_weight || "0.0",
        purity_percentage: item.purity_percentage || "75.0",
        security_percentage: item.security_percentage || "20.0",
        monthly_interest_rate: item.monthly_interest_rate || "2.0",
        months: item.months || "12",
        actual_loan_amount: item.actual_loan_amount || "",
        locker: item.locker || "Locker A",
        buy_gold_rate: item.buy_gold_rate ? item.buy_gold_rate.toString() : "",
        buy_silver_rate: item.buy_silver_rate ? item.buy_silver_rate.toString() : "",
        is_privet: isSecureFolder ? true : (item.is_privet || false)
    });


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
        if (todayGoldRate && !form.buy_gold_rate && !isSilver) {
            setForm(prev => ({ ...prev, buy_gold_rate: todayGoldRate.toString() }));
        }
        if (todaySilverRate && isSilver) {
            if (!form.buy_silver_rate || form.buy_silver_rate === "233000" || form.buy_silver_rate === "240000") {
                setForm(prev => ({ ...prev, buy_silver_rate: todaySilverRate.toString() }));
            }
        }
    }, [todayGoldRate, todaySilverRate, isSilver]);

    const [calc, setCalc] = useState({
        goldValue: 0,
        securityAmount: 0,
        suggestedMaxLoan: 0
    });

    useEffect(() => {
        const pricePerGram = isSilver
            ? ((parseFloat(form.buy_silver_rate) || parseFloat(todaySilverRate) || 233000) / 1000.0)
            : ((parseFloat(form.buy_gold_rate) || parseFloat(todayGoldRate) || 145000) / 10.0);
        const netWeight = Math.max(0, (parseFloat(form.gross_weight) || 0) - (parseFloat(form.stone_weight) || 0));
        const pureWeight = netWeight * ((parseFloat(form.purity_percentage) || 0) / 100);
        const assetValue = pureWeight * pricePerGram;
        const securityAmount = assetValue * ((parseFloat(form.security_percentage) || 0) / 100);
        const maxLoan = assetValue - securityAmount;

        setCalc({
            goldValue: assetValue.toFixed(3),
            securityAmount: securityAmount.toFixed(3),
            suggestedMaxLoan: maxLoan.toFixed(3)
        });

        // Auto-update actual loan given if values changed
        const hasChanged =
            parseFloat(form.gross_weight) !== parseFloat(item.gross_weight) ||
            parseFloat(form.stone_weight) !== parseFloat(item.stone_weight) ||
            parseFloat(form.purity_percentage) !== parseFloat(item.purity_percentage) ||
            parseFloat(form.security_percentage) !== parseFloat(item.security_percentage) ||
            (isSilver ? parseFloat(form.buy_silver_rate) !== parseFloat(item.buy_silver_rate) : parseFloat(form.buy_gold_rate) !== parseFloat(item.buy_gold_rate));

        if (hasChanged) {
            setForm(prev => ({
                ...prev,
                actual_loan_amount: maxLoan.toFixed(3)
            }));
        }
    }, [form.gross_weight, form.stone_weight, form.purity_percentage, form.security_percentage, form.buy_gold_rate, form.buy_silver_rate, isSilver, todayGoldRate, todaySilverRate]);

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

            await updateGoldItemApi(item.id, {
                asset_type: isSilver ? "silver" : "gold",
                item_name: form.item_name || (isSilver ? "Silver Item" : "Gold Item"),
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
            });

            onSuccess();
        } catch (err) {
            let errorMsg = "Error updating item values. Please verify inputs.";
            const detail = err.response?.data?.detail;
            if (typeof detail === "string") {
                errorMsg = detail;
            } else if (Array.isArray(detail)) {
                errorMsg = detail.map(d => `${d.loc.slice(-1)}: ${d.msg}`).join("\n");
            }
            alert(`Error Updating Item:\n${errorMsg}`);
        }
    };

    return (
        <div className="add-customer-container" style={{ padding: "1.5rem" }}>
            <h3 className="form-title">Edit {isSilver ? "Silver" : "Gold"} Item Values</h3>
            <form onSubmit={handleSubmit}>
                <div className="form-group form-group-full">
                    <label className="form-label">Item Name</label>
                    <input type="text" required className="form-input"
                        value={form.item_name} onChange={e => setForm({ ...form, item_name: e.target.value })} />
                </div>

                <div className="form-grid-4">
                    <div className="form-group">
                        <label className="form-label">Gross Wt (g)</label>
                        <input type="number" step="0.001" required className="form-input" value={form.gross_weight}
                            onChange={e => setForm({ ...form, gross_weight: e.target.value })} />
                    </div>
                    <div className="form-group">
                        <label className="form-label">Stone Wt (g)</label>
                        <input type="number" step="0.001" className="form-input" value={form.stone_weight}
                            onChange={e => setForm({ ...form, stone_weight: e.target.value })} />
                    </div>
                    <div className="form-group">
                        <label className="form-label">Purity (%)</label>
                        <input type="number" step="0.01" required className="form-input" value={form.purity_percentage}
                            onChange={e => setForm({ ...form, purity_percentage: e.target.value })} />
                    </div>
                    <div className="form-group">
                        <label className="form-label">{isSilver ? "Buy Silver Rate (₹/1kg)" : "Buy Gold Rate (₹/10g)"}</label>
                        <input type="number" required className="form-input" value={isSilver ? form.buy_silver_rate : form.buy_gold_rate}
                            onChange={e => setForm({ ...form, [isSilver ? "buy_silver_rate" : "buy_gold_rate"]: e.target.value })} />
                    </div>
                </div>

                <div className="form-grid-3">
                    <div className="form-group">
                        <label className="form-label">Security Margin (%)</label>
                        <input type="number" required className="form-input" value={form.security_percentage}
                            onChange={e => setForm({ ...form, security_percentage: e.target.value })} />
                    </div>
                    <div className="form-group">
                        <label className="form-label">Monthly Interest (%)</label>
                        <input type="number" step="0.1" required className="form-input" value={form.monthly_interest_rate}
                            onChange={e => setForm({ ...form, monthly_interest_rate: e.target.value })} />
                    </div>
                    <div className="form-group">
                        <label className="form-label">Tenure (Months)</label>
                        <input type="number" required className="form-input" value={form.months}
                            onChange={e => setForm({ ...form, months: e.target.value })} />
                    </div>
                </div>

                {/* Live Suggestions Preview Box */}
                <div className="calc-preview-box" style={{ margin: "1rem 0" }}>
                    <div className="calc-row">
                        <span className="calc-label">Net {isSilver ? "Silver" : "Gold"} Weight:</span>
                        <span className="calc-val" style={{ fontWeight: "600" }}>
                            <SplitNumber
                                value={Math.max(0, (parseFloat(form.gross_weight) || 0) - (parseFloat(form.stone_weight) || 0)).toFixed(3)}
                                suffix=" g"
                            />
                        </span>
                    </div>
                    <div className="calc-row">
                        <span className="calc-label">Pledge {isSilver ? "Silver" : "Gold"} Value (Buy Price):</span>
                        <span className="calc-val calc-gold-value" style={{ color: isSilver ? "#cbd5e1" : "#eab308" }}>
                            <SplitNumber prefix="₹" value={calc.goldValue} />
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

                <div className="form-group" style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginTop: "1rem" }}>
                    <input
                        type="checkbox"
                        id="editItemIsPrivet"
                        checked={isSecureFolder ? true : Boolean(form.is_privet)}
                        disabled={isSecureFolder}
                        onChange={e => !isSecureFolder && setForm({ ...form, is_privet: e.target.checked })}
                        style={{ width: "18px", height: "18px", cursor: isSecureFolder ? "default" : "pointer" }}
                    />
                    <label htmlFor="editItemIsPrivet" className="form-label" style={{ marginBottom: 0, cursor: isSecureFolder ? "default" : "pointer" }}>
                        Is old Customer {isSecureFolder && <span style={{ color: "#7c3aed", fontWeight: "bold" }}>(Private Record — Secure Folder)</span>}
                    </label>
                </div>


                <div className="flex space-x-2 pt-4">

                    <button type="submit" className="btn-submit-gold" style={{ flex: 1, marginTop: 0 }}>Update Item</button>
                    <button type="button" onClick={onClose} className="bg-gray-300 text-gray-800 px-4 py-2 rounded font-bold" style={{ height: "48px", marginTop: "0px", borderRadius: "4px" }}>Cancel</button>
                </div>
            </form>
        </div>
    );
}
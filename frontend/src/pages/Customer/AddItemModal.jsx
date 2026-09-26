import { useState, useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import { addItemToCustomerApi, getLockersApi } from "../../service/customerService";
import SplitNumber from "../../components/Common/SplitNumber";
import "../addcustomer/AddCustomer.css";

export default function AddItemModal({ customerId, onClose, onSuccess, isSecureFolder = false }) {
    const { todayGoldRate, todaySilverRate } = useAuth();
    const [lockers, setLockers] = useState([]);

    const [assetType, setAssetType] = useState("gold"); // "gold" | "silver"
    const [item, setItem] = useState({
        item_name: "",
        gross_weight: "4.000",
        stone_weight: "0.000",
        purity_percentage: "75.0",
        security_percentage: "20.0",
        monthly_interest_rate: "2.0",
        months: "12",
        actual_loan_amount: "",
        locker: "Locker B",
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
        suggestedMaxLoan: 0
    });

    useEffect(() => {
        const isSilver = assetType === "silver";
        const pricePerGram = isSilver
            ? ((parseFloat(item.buy_silver_rate) || parseFloat(todaySilverRate) || (parseFloat(todayGoldRate) ? parseFloat(todayGoldRate) * 1.6 : 233000)) / 1000.0)
            : ((parseFloat(item.buy_gold_rate) || parseFloat(todayGoldRate) || 145000) / 10.0);
        const netWeight = Math.max(0, (parseFloat(item.gross_weight) || 0) - (parseFloat(item.stone_weight) || 0));
        const pureWeight = netWeight * ((parseFloat(item.purity_percentage) || 0) / 100);
        const assetValue = pureWeight * pricePerGram;
        const securityAmount = assetValue * ((parseFloat(item.security_percentage) || 0) / 100);
        const maxLoan = assetValue - securityAmount;

        setCalc({
            assetValue: assetValue.toFixed(3),
            securityAmount: securityAmount.toFixed(3),
            suggestedMaxLoan: maxLoan.toFixed(3)
        });
    }, [item.gross_weight, item.stone_weight, item.purity_percentage, item.security_percentage, item.buy_gold_rate, item.buy_silver_rate, assetType, todayGoldRate, todaySilverRate]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            const grossWeight = parseFloat(item.gross_weight) || 0.0;
            const stoneWeight = parseFloat(item.stone_weight) || 0.0;
            const purityPct = parseFloat(item.purity_percentage) || 0.0;
            const securityPct = parseFloat(item.security_percentage) || 20.0;
            const interestRate = parseFloat(item.monthly_interest_rate) || 2.0;
            const monthsTenure = parseInt(item.months) || 12;

            const suggestedLoan = parseFloat(calc.suggestedMaxLoan) || 0.0;
            const finalLoan = item.actual_loan_amount !== "" ? (parseFloat(item.actual_loan_amount) || suggestedLoan) : suggestedLoan;

            await addItemToCustomerApi(customerId, {
                asset_type: assetType,
                item_name: item.item_name || (assetType === "silver" ? "Silver Item" : "Gold Item"),
                gross_weight: grossWeight,
                stone_weight: stoneWeight,
                purity_percentage: purityPct,
                security_percentage: securityPct,
                monthly_interest_rate: interestRate,
                months: monthsTenure,
                actual_loan_amount: finalLoan,
                locker: item.locker || "Locker B",
                buy_gold_rate: parseFloat(item.buy_gold_rate) || parseFloat(todayGoldRate) || 145000,
                buy_silver_rate: parseFloat(item.buy_silver_rate) || parseFloat(todaySilverRate) || 233000,
                is_privet: isSecureFolder ? true : Boolean(item.is_privet)
            });

            onSuccess();
        } catch (err) {
            alert("Error adding item. Check server logs.");
        }
    };

    return (
        <div className="add-customer-container" style={{ padding: "1.5rem", maxHeight: "85vh", overflowY: "auto" }}>
            <h3 className="form-title">Add Additional Item</h3>
            <form onSubmit={handleSubmit}>

                {/* Asset Type Selector */}
                <div className="form-group form-group-full" style={{ marginBottom: "1rem" }}>
                    <label className="form-label">Asset Type</label>
                    <div style={{ display: "flex", gap: "1rem" }}>
                        <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", cursor: "pointer", color: assetType === "gold" ? "#eab308" : "#9ca3af", fontWeight: "600" }}>
                            <input
                                type="radio"
                                name="addItemAssetType"
                                value="gold"
                                checked={assetType === "gold"}
                                onChange={() => setAssetType("gold")}
                            />
                            Gold Item
                        </label>
                        <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", cursor: "pointer", color: assetType === "silver" ? "#cbd5e1" : "#9ca3af", fontWeight: "600" }}>
                            <input
                                type="radio"
                                name="addItemAssetType"
                                value="silver"
                                checked={assetType === "silver"}
                                onChange={() => setAssetType("silver")}
                            />
                            Silver Item
                        </label>
                    </div>
                </div>

                <div className="form-group form-group-full">
                    <label className="form-label">Item Name</label>
                    <input type="text" required className="form-input"
                        value={item.item_name} onChange={e => setItem({ ...item, item_name: e.target.value })} />
                </div>

                <div className="form-grid-4">
                    <div className="form-group">
                        <label className="form-label">Gross Wt (g)</label>
                        <input type="number" step="0.001" required className="form-input" value={item.gross_weight}
                            onChange={e => setItem({ ...item, gross_weight: e.target.value })} />
                    </div>
                    <div className="form-group">
                        <label className="form-label">Stone Wt (g)</label>
                        <input type="number" step="0.001" className="form-input" value={item.stone_weight}
                            onChange={e => setItem({ ...item, stone_weight: e.target.value })} />
                    </div>
                    <div className="form-group">
                        <label className="form-label">Purity (%)</label>
                        <input type="number" step="0.01" required className="form-input" value={item.purity_percentage}
                            onChange={e => setItem({ ...item, purity_percentage: e.target.value })} />
                    </div>
                    <div className="form-group">
                        <label className="form-label">
                            {assetType === "silver" ? "Buy Silver Rate (₹/1kg)" : "Buy Gold Rate (₹/10g)"}
                        </label>
                        <input type="number" disabled required className="form-input"
                            value={assetType === "silver" ? item.buy_silver_rate : item.buy_gold_rate}
                            onChange={e => setItem({ ...item, [assetType === "silver" ? "buy_silver_rate" : "buy_gold_rate"]: e.target.value })} />
                    </div>
                </div>

                <div className="form-grid-3">
                    <div className="form-group">
                        <label className="form-label">Security Margin (%)</label>
                        <input type="number" required className="form-input" value={item.security_percentage}
                            onChange={e => setItem({ ...item, security_percentage: e.target.value })} />
                    </div>
                    <div className="form-group">
                        <label className="form-label">Monthly Interest (%)</label>
                        <input type="number" step="0.1" required className="form-input" value={item.monthly_interest_rate}
                            onChange={e => setItem({ ...item, monthly_interest_rate: e.target.value })} />
                    </div>
                    <div className="form-group">
                        <label className="form-label">Tenure (Months)</label>
                        <input type="number" required className="form-input" value={item.months}
                            onChange={e => setItem({ ...item, months: e.target.value })} />
                    </div>
                </div>

                {/* Live Suggestions Preview Box */}
                <div className="calc-preview-box" style={{ margin: "1rem 0" }}>
                    <div className="calc-row">
                        <span className="calc-label">Net Weight:</span>
                        <span className="calc-val" style={{ fontWeight: "600" }}>
                            <SplitNumber
                                value={Math.max(0, (parseFloat(item.gross_weight) || 0) - (parseFloat(item.stone_weight) || 0)).toFixed(3)}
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
                        <span className="calc-label">Security Amount ({item.security_percentage}%):</span>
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
                                Apply Suggested
                            </button>
                        </div>
                        <input
                            type="number"
                            step="0.001"
                            placeholder={`Suggested: ₹${calc.suggestedMaxLoan}`}
                            className="form-input form-input-highlight"
                            value={item.actual_loan_amount}
                            onChange={e => setItem({ ...item, actual_loan_amount: e.target.value })}
                        />
                    </div>
                    <div className="form-group">
                        <label className="form-label">Locker Location</label>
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
                                onChange={e => setItem({ ...item, locker: e.target.value })}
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
                        Is old Customer {isSecureFolder && <span style={{ color: "#7c3aed", fontWeight: "bold" }}>(Private Record — Secure Folder)</span>}
                    </label>
                </div>


                <div className="flex space-x-2 pt-4">
                    <button type="submit" className="btn-submit-gold" style={{ flex: 1, marginTop: 0 }}>Save Item</button>
                    <button type="button" onClick={onClose} className="bg-gray-300 text-gray-800 px-4 py-2 rounded font-bold" style={{ height: "48px", marginTop: "0px", borderRadius: "4px" }}>Cancel</button>
                </div>
            </form>
        </div>
    );
}
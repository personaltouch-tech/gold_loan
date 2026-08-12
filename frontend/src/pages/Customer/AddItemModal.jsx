import { useState, useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import { addItemToCustomerApi } from "../../service/customerService";
import "./addcustomer/AddCustomer.css";

export default function AddItemModal({ customerId, onClose, onSuccess }) {
    const { todayGoldRate } = useAuth();

    const [item, setItem] = useState({
        item_name: "2nd Gold Ring",
        gross_weight: "4.0",
        stone_weight: "0.0",
        purity_percentage: "75.0",
        security_percentage: "20.0",
        monthly_interest_rate: "2.0",
        months: "12",
        actual_loan_amount: "",
        locker: "Locker B",
        buy_gold_rate: ""
    });

    useEffect(() => {
        if (todayGoldRate && !item.buy_gold_rate) {
            setItem(prev => ({ ...prev, buy_gold_rate: todayGoldRate.toString() }));
        }
    }, [todayGoldRate]);

    const [calc, setCalc] = useState({
        goldValue: 0,
        securityAmount: 0,
        suggestedMaxLoan: 0
    });

    useEffect(() => {
        const rate = parseFloat(item.buy_gold_rate) || parseFloat(todayGoldRate) || 145000;
        const pricePerGram = rate / 10;
        const netWeight = Math.max(0, (parseFloat(item.gross_weight) || 0) - (parseFloat(item.stone_weight) || 0));
        const pureGoldWeight = netWeight * ((parseFloat(item.purity_percentage) || 0) / 100);
        const goldValue = pureGoldWeight * pricePerGram;
        const securityAmount = goldValue * ((parseFloat(item.security_percentage) || 0) / 100);
        const maxLoan = goldValue - securityAmount;

        setCalc({
            goldValue: goldValue.toFixed(2),
            securityAmount: securityAmount.toFixed(2),
            suggestedMaxLoan: maxLoan.toFixed(2)
        });
    }, [item.gross_weight, item.stone_weight, item.purity_percentage, item.security_percentage, item.buy_gold_rate, todayGoldRate]);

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
                item_name: item.item_name || "Gold Item",
                gross_weight: grossWeight,
                stone_weight: stoneWeight,
                purity_percentage: purityPct,
                security_percentage: securityPct,
                monthly_interest_rate: interestRate,
                months: monthsTenure,
                actual_loan_amount: finalLoan,
                locker: item.locker || "Locker B",
                buy_gold_rate: parseFloat(item.buy_gold_rate) || parseFloat(todayGoldRate) || 145000
            });

            onSuccess();
        } catch (err) {
            alert("Error adding item. Check server logs.");
        }
    };

    return (
        <div className="add-customer-container" style={{ padding: "1.5rem", maxHeight: "85vh", overflowY: "auto" }}>
            <h3 className="form-title">Add Another Gold Item</h3>
            <form onSubmit={handleSubmit}>
                <div className="form-group form-group-full">
                    <label className="form-label">Item Name</label>
                    <input type="text" required className="form-input"
                        value={item.item_name} onChange={e => setItem({ ...item, item_name: e.target.value })} />
                </div>

                <div className="form-grid-4">
                    <div className="form-group">
                        <label className="form-label">Gross Wt (g)</label>
                        <input type="number" step="0.01" required className="form-input" value={item.gross_weight}
                            onChange={e => setItem({ ...item, gross_weight: e.target.value })} />
                    </div>
                    <div className="form-group">
                        <label className="form-label">Stone Wt (g)</label>
                        <input type="number" step="0.01" className="form-input" value={item.stone_weight}
                            onChange={e => setItem({ ...item, stone_weight: e.target.value })} />
                    </div>
                    <div className="form-group">
                        <label className="form-label">Purity (%)</label>
                        <input type="number" step="0.1" required className="form-input" value={item.purity_percentage}
                            onChange={e => setItem({ ...item, purity_percentage: e.target.value })} />
                    </div>
                    <div className="form-group">
                        <label className="form-label">Buy Gold Rate (₹/10g)</label>
                        <input type="number" required className="form-input" value={item.buy_gold_rate}
                            onChange={e => setItem({ ...item, buy_gold_rate: e.target.value })} />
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
                        <span className="calc-label">Net Gold Weight:</span>
                        <span className="calc-val" style={{ fontWeight: "600" }}>{Math.max(0, (parseFloat(item.gross_weight) || 0) - (parseFloat(item.stone_weight) || 0)).toFixed(2)} g</span>
                    </div>
                    <div className="calc-row">
                        <span className="calc-label">Pledge Gold Value (Buy Price):</span>
                        <span className="calc-val calc-gold-value">₹{calc.goldValue}</span>
                    </div>
                    <div className="calc-row">
                        <span className="calc-label">Security Amount ({item.security_percentage}%):</span>
                        <span className="calc-val calc-security-value">-₹{calc.securityAmount}</span>
                    </div>
                    <div className="calc-row">
                        <span className="calc-label">Suggested Max Loan:</span>
                        <span className="calc-val calc-suggested-value">₹{calc.suggestedMaxLoan}</span>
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
                            placeholder={`Suggested: ₹${calc.suggestedMaxLoan}`}
                            className="form-input form-input-highlight"
                            value={item.actual_loan_amount}
                            onChange={e => setItem({ ...item, actual_loan_amount: e.target.value })}
                        />
                    </div>
                    <div className="form-group">
                        <label className="form-label">Locker Location</label>
                        <input
                            type="text"
                            className="form-input"
                            value={item.locker}
                            onChange={e => setItem({ ...item, locker: e.target.value })}
                        />
                    </div>
                </div>

                <div className="flex space-x-2 pt-4">
                    <button type="submit" className="btn-submit-gold" style={{ flex: 1, marginTop: 0 }}>Save Item</button>
                    <button type="button" onClick={onClose} className="bg-gray-300 text-gray-800 px-4 py-2 rounded font-bold" style={{ height: "48px", marginTop: "0px", borderRadius: "4px" }}>Cancel</button>
                </div>
            </form>
        </div>
    );
}
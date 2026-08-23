import React, { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import Footer from "../../components/Footer/Footer";
import "./GoldCalculator.css";

export default function GoldCalculator() {
    const navigate = useNavigate();
    const location = useLocation();
    const [goldValue, setGoldValue] = useState("");
    const [purity, setPurity] = useState("");
    const [activeField, setActiveField] = useState("goldValue"); // 'goldValue' | 'purity'
    const [result, setResult] = useState(null);

    const handleDigitClick = (digit) => {
        if (activeField === "goldValue") {
            setGoldValue(prev => prev + digit);
        } else {
            setPurity(prev => prev + digit);
        }
    };

    const handleClear = () => {
        setGoldValue("");
        setPurity("");
        setResult(null);
    };

    const handleBackspace = () => {
        if (activeField === "goldValue") {
            setGoldValue(prev => prev.slice(0, -1));
        } else {
            setPurity(prev => prev.slice(0, -1));
        }
    };

    const handleCalculate = () => {
        // Twist Secret Check: If purity is "123", redirect to previous page or default to dashboard
        if (purity.trim() === "123") {
            setGoldValue("");
            setPurity("");
            setResult(null);

            const redirectTo = location.state?.lockedFrom || "/dashboard";
            navigate(redirectTo);
            return;
        }

        const val = parseFloat(goldValue);
        const pur = parseFloat(purity);

        if (isNaN(val) || isNaN(pur) || pur <= 0) {
            setResult("Invalid Input");
            return;
        }

        // Calculation: Original Price = (Gold Value * 100) / Purity
        const originalPrice = (val * 100) / pur;
        setResult(originalPrice);
    };

    const handleKeyDown = (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            handleCalculate();
        }
    };

    return (
        <div className="dashboard-container" style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
            <div style={{ flex: 1, display: "flex", justifyContent: "center", alignItems: "center", padding: "2rem 1rem" }}>
                <div className="calculator-card">
                    <h2 className="calculator-title">
                        ⚖️ Gold Purity & Price Calculator
                    </h2>
                    <p className="calculator-subtitle">
                        Calculate original 100% pure gold value based on current weight & purity rate.
                    </p>

                    <div className="calculator-inputs-group">
                        <div className={`input-field-wrapper ${activeField === "goldValue" ? "active-input" : ""}`}>
                            <label className="input-label">Gold Value (₹)</label>
                            <input
                                type="text"
                                className="calc-input"
                                placeholder="Enter Gold Value (e.g. 10000)"
                                value={goldValue}
                                onFocus={() => setActiveField("goldValue")}
                                onChange={(e) => setGoldValue(e.target.value)}
                                onKeyDown={handleKeyDown}
                            />
                        </div>

                        <div className={`input-field-wrapper ${activeField === "purity" ? "active-input" : ""}`}>
                            <label className="input-label">Purity Rate (%)</label>
                            <input
                                type="text"
                                className="calc-input"
                                placeholder="Enter Purity Rate (e.g. 80)"
                                value={purity}
                                onFocus={() => setActiveField("purity")}
                                onChange={(e) => setPurity(e.target.value)}
                                onKeyDown={handleKeyDown}
                            />
                        </div>
                    </div>

                    {/* Result Display */}
                    <div className="result-display-box">
                        <span className="result-label">Original Pure Gold Price:</span>
                        <span className="result-value">
                            {result === null
                                ? "₹0.00"
                                : typeof result === "number"
                                    ? `₹${result.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`
                                    : result}
                        </span>
                    </div>

                    {/* Keypad Buttons 0-9 */}
                    <div className="keypad-grid">
                        {["7", "8", "9", "4", "5", "6", "1", "2", "3", "0", "."].map((btn) => (
                            <button
                                key={btn}
                                type="button"
                                className="keypad-btn"
                                onClick={() => handleDigitClick(btn)}
                            >
                                {btn}
                            </button>
                        ))}
                        <button type="button" className="keypad-btn btn-backspace" onClick={handleBackspace}>
                            ⌫
                        </button>
                        <button type="button" className="keypad-btn btn-clear" onClick={handleClear}>
                            C
                        </button>
                        <button type="button" className="keypad-btn btn-equals" onClick={handleCalculate}>
                            =
                        </button>
                    </div>
                </div>
            </div>

            <Footer />
        </div>
    );
}

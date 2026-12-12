import { useEffect, useState, useRef } from "react";
import { useTranslation } from "react-i18next";
import { verifySettingsAccessApi } from "../../service/securityApi";
import { useAuth } from "../../context/AuthContext";
import "./SettingsAccessPopup.css";

export default function SettingsAccessPopup({
    isOpen,
    todayGoldRate: propGoldRate,
    onSuccess,
    onCancel,
}) {
    const { t } = useTranslation();
    const { todayGoldRate: authGoldRate, simulationDate: authSimDate } = useAuth();
    const [goldRate, setGoldRate] = useState("");
    const [showRate, setShowRate] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const verifyLockRef = useRef(false);

    useEffect(() => {
        if (isOpen) {
            setGoldRate("");
            setShowRate(false);
            setError("");
        }
    }, [isOpen]);

    if (!isOpen) {
        return null;
    }

    const handleVerify = async () => {
        if (verifyLockRef.current) return;
        const numericRate = parseFloat(goldRate);
        if (!goldRate.trim() || isNaN(numericRate)) {
            setError(t("modals.settingsAccess.errEmpty", "Please enter the password."));
            return;
        }

        verifyLockRef.current = true;
        try {
            setLoading(true);
            setError("");

            const simDate = authSimDate || sessionStorage.getItem("simulation_date") || null;
            const currentSessionRate = parseFloat(authGoldRate || propGoldRate || sessionStorage.getItem("today_gold_rate") || "0");

            // Instant match if entered rate equals the gold rate active in session
            if (currentSessionRate > 0 && Math.abs(numericRate - currentSessionRate) < 0.01) {
                onSuccess();
                return;
            }

            const result = await verifySettingsAccessApi(numericRate, simDate);

            if (result.verified) {
                onSuccess();
            }

        } catch (err) {
            setError(
                err.response?.data?.detail ||
                t("modals.settingsAccess.errInvalid", "Incorrect Password.")
            );
        } finally {
            verifyLockRef.current = false;
            setLoading(false);
        }
    };

    return (
        <div className="modal-backdrop">
            <div className="security-popup-container">
                <div className="security-header-shield">
                    <svg className="security-popup-lock-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                </div>

                <h3 className="security-popup-title">
                    {t("modals.settingsAccess.title", "Enter Gold Rate")}
                </h3>

                <p className="security-popup-message">
                    {t("modals.settingsAccess.message", "Enter password to open Settings.")}
                </p>

                <div className="security-popup-input-container">
                    <input
                        type={showRate ? "text" : "password"}
                        value={goldRate}
                        onChange={(e) => {
                            setGoldRate(e.target.value);
                            setError("");
                        }}
                        onKeyDown={(e) => {
                            if (e.key === "Enter") {
                                handleVerify();
                            }
                        }}
                        placeholder={t("modals.settingsAccess.placeholder", "Enter Password")}
                        autoFocus
                        className={`security-popup-input ${error ? "error" : ""}`}
                    />

                    <button
                        type="button"
                        onClick={() => setShowRate((prev) => !prev)}
                        className="security-popup-toggle-password"
                    >
                        {showRate ? "🙈" : "👁️"}
                    </button>
                </div>

                {error && (
                    <div className="security-popup-error-wrapper">
                        <svg className="security-popup-error-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="12" cy="12" r="10" />
                            <line x1="12" y1="8" x2="12" y2="12" />
                            <line x1="12" y1="16" x2="12.01" y2="16" />
                        </svg>
                        <p className="security-popup-error">
                            {error}
                        </p>
                    </div>
                )}

                <div className="security-popup-actions">
                    <button
                        type="button"
                        onClick={handleVerify}
                        disabled={loading}
                        className="security-popup-btn security-popup-btn-verify"
                    >
                        {loading ? t("modals.settingsAccess.checking", "Checking...") : t("modals.settingsAccess.verify", "Verify")}
                    </button>

                    <button
                        type="button"
                        onClick={onCancel}
                        disabled={loading}
                        className="security-popup-btn security-popup-btn-cancel"
                    >
                        {t("common.cancel", "Cancel")}
                    </button>
                </div>
            </div>
        </div>
    );
}
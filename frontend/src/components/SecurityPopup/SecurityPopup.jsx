import { useEffect, useState } from "react";
import { verifySecurityApi } from "../../service/securityApi";
import "./SecurityPopup.css";

export default function SecurityPopup({
    isOpen,
    action,
    title = "Security Verification",
    message = "Enter your security password to continue.",
    onSuccess,
    onCancel,
}) {
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [checkingProtection, setCheckingProtection] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        if (!isOpen || !action) {
            return;
        }

        setPassword("");
        setShowPassword(false);
        setError("");
        checkProtection();
    }, [isOpen, action]);

    const checkProtection = async () => {
        try {
            setCheckingProtection(true);
            setError("");

            /*
             * We intentionally send an empty password first.
             *
             * Backend behavior:
             *
             * Protection OFF:
             *   -> verified = true
             *
             * Protection ON:
             *   -> password required
             *   -> backend rejects empty password
             *
             * Therefore we can decide whether to show
             * the popup or directly continue.
             */

            const response = await verifySecurityApi(
                action,
                ""
            );

            if (response.verified) {
                // Protection is OFF
                onSuccess();
                return;
            }

        } catch (err) {

            // 401 here means protection is ON so show password popup
            if (err.response?.status === 401) {
                setError("");
                return;
            }

            // 404 means setting is unconfigured (protection OFF by default)
            if (err.response?.status === 404) {
                setError("");
                onSuccess();
                return;
            }

            setError(
                err.response?.data?.detail ||
                "Unable to check security settings."
            );
        } finally {
            setCheckingProtection(false);
        }
    };

    const handleVerify = async () => {

        if (!password.trim()) {
            setError(
                "Please enter the security password."
            );
            return;
        }

        try {
            setLoading(true);
            setError("");

            const response = await verifySecurityApi(
                action,
                password
            );

            if (response.verified) {
                setPassword("");
                setShowPassword(false);
                onSuccess();
            }

        } catch (err) {

            setError(
                err.response?.data?.detail ||
                "Invalid security password."
            );

        } finally {
            setLoading(false);
        }
    };

    const handleCancel = () => {
        setPassword("");
        setShowPassword(false);
        setError("");
        onCancel();
    };

    /*
     * While checking whether protection is enabled,
     * don't show the password popup yet.
     */
    if (
        !isOpen ||
        !action ||
        checkingProtection
    ) {
        return null;
    }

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
                    {title}
                </h3>

                <p className="security-popup-message">
                    {message}
                </p>

                <div className="security-popup-input-container">
                    <input
                        type={showPassword ? "text" : "password"}
                        autoFocus
                        value={password}
                        onChange={(e) => {
                            setPassword(e.target.value);
                            setError("");
                        }}
                        onKeyDown={(e) => {
                            if (e.key === "Enter") {
                                handleVerify();
                            }
                        }}
                        placeholder="Enter security password"
                        className={`security-popup-input ${error ? "error" : ""}`}
                    />
                    <button
                        type="button"
                        className="security-popup-toggle-password"
                        onClick={() => setShowPassword((prev) => !prev)}
                    >
                        {showPassword ? "view" : "hide"}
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
                        {loading ? "Checking..." : "Verify"}
                    </button>
                    <button
                        type="button"
                        onClick={handleCancel}
                        disabled={loading}
                        className="security-popup-btn security-popup-btn-cancel"
                    >
                        Cancel
                    </button>
                </div>
            </div>
        </div>
    );
}
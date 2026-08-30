import { Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useState, useEffect } from "react";
import { verifyUserPasswordApi } from "../service/api";
import "../components/SecurityPopup/SecurityPopup.css"; // Reuse verify styles

export default function ProtectedRoute() {
    const { user, logout } = useAuth();
    const location = useLocation();
    const navigate = useNavigate();

    const [unlocked, setUnlocked] = useState(() => {
        return sessionStorage.getItem("dashboard_unlocked") === "true";
    });
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [wrongAttempts, setWrongAttempts] = useState(0);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        setUnlocked(sessionStorage.getItem("dashboard_unlocked") === "true");
        setError("");
        setPassword("");
    }, [location]);

    if (!user) {
        return <Navigate to="/" replace />;
    }

    // Bypass cover lock screen if current path is the decoy calculator
    if (location.pathname === "/calculator") {
        sessionStorage.setItem("dashboard_unlocked", "false");
        return <Outlet />;
    }

    if (unlocked) {
        return <Outlet />;
    }

    const handleVerify = async (e) => {
        if (e) e.preventDefault();
        if (!password.trim()) {
            setError("Please enter the security password.");
            return;
        }

        try {
            setLoading(true);
            setError("");

            const response = await verifyUserPasswordApi(user, password);

            if (response.verified) {
                sessionStorage.setItem("dashboard_unlocked", "true");
                setUnlocked(true);
                setPassword("");
            }
        } catch (err) {
            const nextAttempts = wrongAttempts + 1;
            setWrongAttempts(nextAttempts);

            if (nextAttempts >= 3) {
                alert("Too many incorrect attempts. Redirecting to login...");
                logout();
                navigate("/", { replace: true });
            } else {
                setError(
                    err.response?.data?.detail ||
                    `Invalid security password. (${3 - nextAttempts} attempts remaining)`
                );
            }
        } finally {
            setLoading(false);
        }
    };

    const handleLockCover = () => {
        navigate("/calculator");
    };

    return (
        <div className="modal-backdrop" style={{ backgroundColor: "#060b09f2", zIndex: 9999 }}>
            <div className="security-popup-container" style={{ margin: "auto", position: "relative", top: "20%" }}>
                <div className="security-header-shield" style={{ backgroundColor: "#065f46" }}>
                    <svg className="security-popup-lock-icon" viewBox="0 0 24 24" fill="none" stroke="#34d399" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                </div>

                <h3 className="security-popup-title" style={{ color: "#eab308" }}>
                    Security Cover Lock
                </h3>

                <p className="security-popup-message" style={{ color: "#9ca3af" }}>
                    Enter security password to access app dashboard.
                </p>

                <div className="security-popup-input-container" style={{ display: "block" }}>
                    <div style={{ position: "relative" }}>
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
                            style={{
                                width: "100%",
                                paddingRight: "40px",
                                boxSizing: "border-box"
                            }}
                        />
                        <button
                            type="button"
                            className="security-popup-toggle-password"
                            onClick={() => setShowPassword((prev) => !prev)}
                            style={{
                                position: "absolute",
                                right: "10px",
                                top: "50%",
                                transform: "translateY(-50%)",
                                background: "none",
                                border: "none",
                                cursor: "pointer",
                                fontSize: "1.2rem"
                            }}
                        >
                            {showPassword ? "🙈" : "👁️"}
                        </button>
                    </div>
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
                        style={{
                            backgroundColor: "#eab308",
                            color: "#000"
                        }}
                    >
                        {loading ? "Checking..." : "Verify"}
                    </button>
                    <button
                        type="button"
                        onClick={handleLockCover}
                        disabled={loading}
                        className="security-popup-btn security-popup-btn-cancel"
                    >
                        Lock Cover
                    </button>
                </div>
            </div>
        </div>
    );
}
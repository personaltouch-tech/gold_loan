import { useEffect, useState } from "react";
import { verifySettingsAccessApi } from "../../service/securityApi";

export default function SettingsAccessPopup({
    isOpen,
    todayGoldRate,
    onSuccess,
    onCancel,
}) {
    const [goldRate, setGoldRate] = useState("");
    const [showRate, setShowRate] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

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
        if (!goldRate.trim()) {
            setError("Please enter today's gold rate.");
            return;
        }

        try {
            setLoading(true);
            setError("");

            const result = await verifySettingsAccessApi(
                parseFloat(goldRate)
            );

            if (result.verified) {
                onSuccess();
            }

        } catch (err) {
            setError(
                err.response?.data?.detail ||
                "Invalid password."
            );
            if (onCancel) {
                onCancel();
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="modal-backdrop">
            <div
                className="modal-container"
                style={{
                    maxWidth: "420px",
                    width: "90%",
                    padding: "24px",
                }}
            >
                <h3
                    style={{
                        fontSize: "20px",
                        fontWeight: "700",
                        marginBottom: "8px",
                    }}
                >
                    🔐 Settings Verification
                </h3>

                <p
                    style={{
                        fontSize: "14px",
                        color: "#555",
                        marginBottom: "18px",
                    }}
                >
                    Enter password to open Settings.
                </p>

                <div
                    style={{
                        position: "relative",
                    }}
                >
                    <input
                        type={
                            showRate
                                ? "text"
                                : "password"
                        }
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
                        placeholder="Enter Password"
                        autoFocus
                        style={{
                            width: "100%",
                            boxSizing: "border-box",
                            padding: "12px 45px 12px 12px",
                            border: error
                                ? "2px solid #ef4444"
                                : "2px solid #d4af37",
                            borderRadius: "6px",
                        }}
                    />

                    <button
                        type="button"
                        onClick={() =>
                            setShowRate(
                                (prev) => !prev
                            )
                        }
                        style={{
                            position: "absolute",
                            right: "10px",
                            top: "50%",
                            transform:
                                "translateY(-50%)",
                            border: "none",
                            background: "transparent",
                            cursor: "pointer",
                            fontSize: "18px",
                        }}
                    >
                        {showRate ? "🙈" : "👁️"}
                    </button>
                </div>

                {error && (
                    <p
                        style={{
                            color: "#ef4444",
                            marginTop: "8px",
                            fontSize: "13px",
                            fontWeight: "600",
                        }}
                    >
                        {error}
                    </p>
                )}

                <div
                    style={{
                        display: "flex",
                        gap: "10px",
                        marginTop: "18px",
                    }}
                >
                    <button
                        type="button"
                        onClick={handleVerify}
                        disabled={loading}
                        style={{
                            flex: 1,
                            padding: "10px",
                            border: "none",
                            borderRadius: "6px",
                            background: "#d4af37",
                            fontWeight: "700",
                            cursor: "pointer",
                        }}
                    >
                        {loading ? "Checking..." : "Verify"}
                    </button>

                    <button
                        type="button"
                        onClick={onCancel}
                        disabled={loading}
                        style={{
                            flex: 1,
                            padding: "10px",
                            border: "none",
                            borderRadius: "6px",
                            background: "#d1d5db",
                            fontWeight: "700",
                            cursor: "pointer",
                        }}
                    >
                        Cancel
                    </button>
                </div>
            </div>
        </div>
    );
}
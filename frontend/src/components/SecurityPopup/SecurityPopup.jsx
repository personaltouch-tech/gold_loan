import { useEffect, useState } from "react";
import { verifySecurityApi } from "../../service/securityApi";

export default function SecurityPopup({
    isOpen,
    action,
    title = "Security Verification",
    message = "Enter your security password to continue.",
    onSuccess,
    onCancel,
}) {
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [checkingProtection, setCheckingProtection] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        if (!isOpen || !action) {
            return;
        }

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

            // 401 here means protection is ON
            // so the password popup should be shown.

            if (err.response?.status === 401) {
                setError("");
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

            <div className="modal-container p-6 bg-white rounded-lg shadow-xl max-w-md mx-auto">

                <h3 className="text-xl font-bold text-yellow-600 mb-2">
                    🔐 {title}
                </h3>

                <p className="text-sm text-gray-700 mb-4">
                    {message}
                </p>

                <input
                    type="password"
                    autoFocus
                    value={password}
                    onChange={(e) =>
                        setPassword(e.target.value)
                    }
                    onKeyDown={(e) => {
                        if (e.key === "Enter") {
                            handleVerify();
                        }
                    }}
                    placeholder="Enter security password"
                    className="w-full p-3 border-2 border-yellow-300 rounded mb-2 text-center"
                />

                {error && (
                    <p className="text-red-600 text-sm mb-3 text-center">
                        {error}
                    </p>
                )}

                <div className="flex gap-2 mt-4">

                    <button
                        type="button"
                        onClick={handleVerify}
                        disabled={loading}
                        className="flex-1 bg-yellow-500 text-white font-bold py-2 rounded"
                    >
                        {loading
                            ? "Checking..."
                            : "Verify"}
                    </button>

                    <button
                        type="button"
                        onClick={handleCancel}
                        className="flex-1 bg-gray-300 text-gray-800 font-bold py-2 rounded"
                    >
                        Cancel
                    </button>

                </div>

            </div>

        </div>
    );
}
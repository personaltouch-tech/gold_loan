import { useEffect, useState, useCallback, useRef } from "react";
import { useTranslation } from "react-i18next";
import { verifySecurityApi, getSecuritySettingsApi } from "../../service/securityApi";
import { dataCache } from "../../service/dataCache";
import "./SecurityPopup.css";

const getCachedActionStatus = (actionName) => {
  const cached = dataCache.get("security_settings");
  if (!Array.isArray(cached) || !actionName) return null;
  const normalized = actionName.trim().toUpperCase();
  const match = cached.find((s) => s.action === normalized);
  return match ? Boolean(match.is_enabled) : false;
};

export default function SecurityPopup({
  isOpen,
  action,
  title,
  message,
  onSuccess,
  onCancel,
}) {
  const { t } = useTranslation();
  const resolvedTitle = title || t("modals.securityPopup.defaultTitle", "Security Verification");
  const resolvedMessage = message || t("modals.securityPopup.defaultMessage", "Enter your security password to continue.");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [checkingProtection, setCheckingProtection] = useState(() => {
    if (!isOpen || !action) return false;
    return getCachedActionStatus(action) === null;
  });
  const [error, setError] = useState("");
  const verifyLockRef = useRef(false);

  const checkProtection = useCallback(async () => {
    const cachedEnabled = getCachedActionStatus(action);
    if (cachedEnabled === false) {
      setCheckingProtection(false);
      onSuccess();
      return;
    }
    if (cachedEnabled === true) {
      setCheckingProtection(false);
      return;
    }

    try {
      setCheckingProtection(true);
      setError("");

      const settings = await getSecuritySettingsApi();
      const normalized = action.trim().toUpperCase();
      const match = Array.isArray(settings)
        ? settings.find((s) => s.action === normalized)
        : null;

      if (!match || !match.is_enabled) {
        onSuccess();
        return;
      }
    } catch {
      // Fallback to direct verify endpoint if settings list failed
      try {
        const response = await verifySecurityApi(action, "");
        if (response.verified) {
          onSuccess();
          return;
        }
      } catch (err) {
        if (err.response?.status === 401) {
          setError("");
          return;
        }
        if (err.response?.status === 404) {
          setError("");
          onSuccess();
          return;
        }
        setError(
          err.response?.data?.detail ||
            t("modals.securityPopup.errConfig", "Failed to verify security configuration.")
        );
      }
    } finally {
      setCheckingProtection(false);
    }
  }, [action, onSuccess, t]);

  useEffect(() => {
    if (!isOpen || !action) {
      return;
    }

    setPassword("");
    setShowPassword(false);
    setError("");
    checkProtection();
  }, [isOpen, action, checkProtection]);

  const handleVerify = async () => {
    if (verifyLockRef.current) return;

    if (!password.trim()) {
      setError(
        t("modals.securityPopup.errEmpty", "Please enter the security password.")
      );
      return;
    }

    try {
      verifyLockRef.current = true;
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
        t("modals.securityPopup.errInvalid", "Invalid security password.")
      );

    } finally {
      verifyLockRef.current = false;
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
          {resolvedTitle}
        </h3>

        <p className="security-popup-message">
          {resolvedMessage}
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
            placeholder={t("modals.securityPopup.placeholder", "Enter security password")}
            className={`security-popup-input ${error ? "error" : ""}`}
          />
          <button
            type="button"
            className="security-popup-toggle-password"
            onClick={() => setShowPassword((prev) => !prev)}
          >
            {showPassword ? t("modals.securityPopup.view", "view") : t("modals.securityPopup.hide", "hide")}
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
            {loading ? t("modals.securityPopup.checking", "Checking...") : t("modals.securityPopup.verify", "Verify")}
          </button>
          <button
            type="button"
            onClick={handleCancel}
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
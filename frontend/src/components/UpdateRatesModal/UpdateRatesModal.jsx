import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { dataCache } from "../../service/dataCache";
import { useAuth } from "../../context/AuthContext";
import { updateRatesApi } from "../../service/api";
import "./UpdateRatesModal.css";

export default function UpdateRatesModal({ isOpen, onClose, onSuccess }) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { todayGoldRate, todaySilverRate, simulationDate, updateAuthRates } = useAuth();

  const [dateVal, setDateVal] = useState("");
  const [goldRateVal, setGoldRateVal] = useState("");
  const [silverRateVal, setSilverRateVal] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const submitLockRef = useRef(false);

  useEffect(() => {
    if (isOpen) {
      const initialDate = simulationDate || sessionStorage.getItem("simulation_date") || new Date().toISOString().split("T")[0];
      const initialGold = todayGoldRate || sessionStorage.getItem("today_gold_rate") || "145000";
      const initialSilver = todaySilverRate || sessionStorage.getItem("today_silver_rate") || "233000";

      setDateVal(initialDate);
      setGoldRateVal(initialGold);
      setSilverRateVal(initialSilver);
      setError("");
      submitLockRef.current = false;
      setLoading(false);
    }
  }, [isOpen, simulationDate, todayGoldRate, todaySilverRate]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitLockRef.current) return;
    setError("");

    const parsedGold = parseFloat(goldRateVal);
    const parsedSilver = parseFloat(silverRateVal);

    if (!dateVal) {
      setError(t("modals.updateRates.errDate", "Please select a valid date."));
      return;
    }
    if (isNaN(parsedGold) || parsedGold <= 0) {
      setError(t("modals.updateRates.errGold", "Please enter a valid Gold price."));
      return;
    }
    if (isNaN(parsedSilver) || parsedSilver <= 0) {
      setError(t("modals.updateRates.errSilver", "Please enter a valid Silver price."));
      return;
    }

    let didSucceed = false;
    try {
      submitLockRef.current = true;
      setLoading(true);
      const payload = {
        simulation_date: dateVal,
        today_gold_rate: parsedGold,
        today_silver_rate: parsedSilver,
      };

      const response = await updateRatesApi(payload);

      // Invalidate all caches so that all dashboard calculations refresh
      dataCache.invalidate();

      // Update Auth Context & sessionStorage
      if (typeof updateAuthRates === "function") {
        updateAuthRates({
          today_gold_rate: response.today_gold_rate,
          today_silver_rate: response.today_silver_rate,
          simulation_date: response.simulation_date,
        });
      }

      didSucceed = true;
      if (onSuccess) {
        onSuccess(t("modals.updateRates.success", "Date, Gold & Silver prices updated successfully in database!"));
      }

      onClose();
      navigate("/dashboard", { state: { forceRefresh: true } });
    } catch (err) {
      console.error("Failed to update rates & date:", err);
      setError(
        err.response?.data?.detail ||
        t("modals.updateRates.errSave", "Failed to update rates and date in database. Please check your backend connection.")
      );
    } finally {
      if (!didSucceed) {
        submitLockRef.current = false;
        setLoading(false);
      }
    }
  };

  return (
    <div className="rates-modal-backdrop" onClick={onClose}>
      <div
        className="rates-modal-container"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="rates-modal-header">
          <div className="rates-modal-icon">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
          </div>
          <div>
            <h3 className="rates-modal-title">{t("modals.updateRates.title", "Update Date & Market Rates")}</h3>
            <p className="rates-modal-subtitle">
              {t("modals.updateRates.subtitle", "Modify today's business date and live gold/silver prices stored in database.")}
            </p>
          </div>
          <button
            className="rates-modal-close-btn"
            onClick={onClose}
            aria-label="Close"
          >
            &times;
          </button>
        </div>

        <form onSubmit={handleSubmit} className="rates-modal-form">
          {error && (
            <div className="rates-modal-error">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              <span>{error}</span>
            </div>
          )}

          <div className="rates-form-group">
            <label className="rates-form-label">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
              {t("modals.updateRates.dateLabel", "Today's / Simulation Date")}
            </label>
            <input
              type="date"
              className="rates-form-input"
              value={dateVal}
              onChange={(e) => setDateVal(e.target.value)}
              required
            />
          </div>

          <div className="rates-form-grid">
            <div className="rates-form-group">
              <label className="rates-form-label gold">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 6v12M6 12h12" />
                </svg>
                {t("modals.updateRates.goldRateLabel", "Gold Rate (₹ / 24K)")}
              </label>
              <input
                type="number"
                step="any"
                className="rates-form-input"
                placeholder="e.g. 145000"
                value={goldRateVal}
                onChange={(e) => setGoldRateVal(e.target.value)}
                required
              />
            </div>

            <div className="rates-form-group">
              <label className="rates-form-label silver">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 6v12M6 12h12" />
                </svg>
                {t("modals.updateRates.silverRateLabel", "Silver Rate (₹ / 1Kg)")}
              </label>
              <input
                type="number"
                step="any"
                className="rates-form-input"
                placeholder="e.g. 233000"
                value={silverRateVal}
                onChange={(e) => setSilverRateVal(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="rates-modal-actions">
            <button
              type="button"
              className="rates-btn rates-btn-cancel"
              onClick={onClose}
              disabled={loading}
            >
              {t("common.cancel", "Cancel")}
            </button>
            <button
              type="submit"
              className="rates-btn rates-btn-save"
              disabled={loading}
            >
              {loading ? (
                <>
                  <span className="rates-spinner"></span> {t("modals.updateRates.updating", "Updating DB...")}
                </>
              ) : (
                t("modals.updateRates.saveBtn", "Save & Update DB")
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

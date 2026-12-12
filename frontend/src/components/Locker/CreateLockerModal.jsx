import React, { useState, useRef } from "react";
import { useTranslation } from "react-i18next";
import { createLockerApi } from "../../service/customerService";
import { sanitizeLockerName, validateLockerName } from "../../utils/validation";

export default function CreateLockerModal({ onClose, onSuccess }) {
  const { t } = useTranslation();
  const [lockerName, setLockerName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const submitLockRef = useRef(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitLockRef.current) return;
    setError("");

    const lockErr = validateLockerName(lockerName);
    if (lockErr) {
      setError(lockErr);
      return;
    }

    submitLockRef.current = true;
    setLoading(true);
    let didSucceed = false;
    try {
      await createLockerApi({
        name: lockerName.trim(),
        status: "active",
        is_activate: true
      });
      didSucceed = true;
      if (onSuccess) onSuccess();
      if (onClose) onClose();
    } catch (err) {
      setError(err.response?.data?.detail || t("modals.createLocker.errFailed", "Failed to create locker"));
    } finally {
      if (!didSucceed) {
        submitLockRef.current = false;
        setLoading(false);
      }
    }
  };

  return (
    <div className="add-customer-container" style={{ padding: "1.5rem" }}>
      <h3 className="form-title">{t("modals.createLocker.title", "Create New Locker")}</h3>
      {error && <p style={{ color: "#ef4444", marginBottom: "1rem", fontWeight: "600" }}>⚠️ {error}</p>}
      <form onSubmit={handleSubmit} noValidate>
        <div className="form-group form-group-full">
          <label className="form-label">{t("modals.createLocker.nameLabel", "Locker Name / Number")}</label>
          <input
            type="text"
            required
            maxLength={10}
            placeholder={t("modals.createLocker.placeholder", "e.g. Locker A, Locker 101")}
            className="form-input"
            value={lockerName}
            onChange={(e) => setLockerName(sanitizeLockerName(e.target.value))}
          />
        </div>

        <div className="flex space-x-2 pt-4" style={{ display: "flex", gap: "0.5rem", marginTop: "1rem" }}>
          <button
            type="submit"
            disabled={loading}
            className="btn-submit-gold"
            style={{ flex: 1, marginTop: 0 }}
          >
            {loading ? t("modals.createLocker.creating", "Creating...") : t("modals.createLocker.createBtn", "Create Locker")}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="bg-gray-300 text-gray-800 px-4 py-2 rounded font-bold"
            style={{ height: "48px", marginTop: "0px", borderRadius: "4px" }}
          >
            {t("common.cancel", "Cancel")}
          </button>
        </div>
      </form>
    </div>
  );
}

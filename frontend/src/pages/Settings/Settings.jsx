import { useEffect, useState, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
    getSecuritySettingsApi,
    updateSecuritySettingApi,
} from "../../service/securityApi";
import {
    getAllCustomersForDangerZoneApi,
    hardDeleteCustomerApi,
    getLockersApi,
} from "../../service/customerService";
import Navbar from "../../components/Navbar/Navbar";
import UpdateRatesModal from "../../components/UpdateRatesModal/UpdateRatesModal";
import {
    getGoldItemPresets,
    getSilverItemPresets,
    getPurityPresets,
    addGoldItemPreset,
    removeGoldItemPreset,
    addSilverItemPreset,
    removeSilverItemPreset,
    addPurityPreset,
    removePurityPreset,
    resetPresetsToDefault
} from "../../service/presetService";
import { sanitizeItemName } from "../../utils/validation";
import "./Settings.css";

function getSettingsSections(t) {
    return [
        {
            id: "customer",
            title: t("settings.sections.customer", "Customer Protection"),
            iconType: "users",
            items: [
                { action: "ADD_CUSTOMER", name: t("settings.actions.ADD_CUSTOMER.label", "Add Customer"), iconType: "user-plus" },
                { action: "EDIT_CUSTOMER", name: t("settings.actions.EDIT_CUSTOMER.label", "Edit Customer"), iconType: "user-edit" },
                { action: "DELETE_CUSTOMER", name: t("settings.actions.DELETE_CUSTOMER.label", "Delete Customer"), iconType: "user-delete" },
            ],
        },
        {
            id: "inventory",
            title: t("settings.sections.inventory", "Gold & Silver Items"),
            iconType: "gem",
            items: [
                { action: "ADD_ITEM", name: t("settings.actions.ADD_ITEM.label", "Add Collateral Item"), iconType: "gem-plus" },
                { action: "EDIT_ITEM", name: t("settings.actions.EDIT_ITEM.label", "Edit Valuation & Weight"), iconType: "scale" },
                { action: "LOCKER_OPEN", name: t("settings.actions.LOCKER_OPEN.label", "Safe & Locker Access"), iconType: "safe-key" },
            ],
        },
        {
            id: "loans",
            title: t("settings.sections.loans", "Loan Portfolio"),
            iconType: "wallet",
            items: [
                { action: "EDIT_UNSECURED_LOAN", name: t("settings.actions.EDIT_UNSECURED_LOAN.label", "Edit Unsecured Loan"), iconType: "credit-card" },
                { action: "DELETE_UNSECURED_LOAN", name: t("settings.actions.DELETE_UNSECURED_LOAN.label", "Delete Unsecured Loan"), iconType: "trash-loan" },
                { action: "UNSECURED_LOAN_VIEW", name: t("settings.actions.UNSECURED_LOAN_VIEW.label", "Unsecured Loan Page Lock"), iconType: "shield-lock" },
                { action: "LOAN_SECURITY_VIEW", name: t("settings.actions.LOAN_SECURITY_VIEW.label", "View Loan Details Lock"), iconType: "eye-lock" },
            ],
        },
        {
            id: "system",
            title: t("settings.sections.system", "Reports & Analytics"),
            iconType: "chart",
            items: [
                { action: "ANALYTICS_VIEW", name: t("settings.actions.ANALYTICS_VIEW.label", "Analytics Dashboard Lock"), iconType: "bar-chart" },
                { action: "RISK_ASSESSMENT_VIEW", name: t("settings.actions.RISK_ASSESSMENT_VIEW.label", "Risk Assessment Lock"), iconType: "shield-alert" },
            ],
        },
    ];
}

// Premium SVG Icon Component (Zero Emojis, Pure Luxury)
function LuxuryIcon({ name, size = 18 }) {
    switch (name) {
        case "users":
            return (
                <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
            );
        case "user-plus":
            return (
                <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                    <circle cx="8.5" cy="7" r="4" />
                    <line x1="20" y1="8" x2="20" y2="14" />
                    <line x1="23" y1="11" x2="17" y2="11" />
                </svg>
            );
        case "user-edit":
            return (
                <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                    <circle cx="8.5" cy="7" r="4" />
                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                </svg>
            );
        case "user-delete":
            return (
                <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                    <circle cx="8.5" cy="7" r="4" />
                    <line x1="18" y1="8" x2="23" y2="13" />
                    <line x1="23" y1="8" x2="18" y2="13" />
                </svg>
            );
        case "gem":
        case "gem-plus":
            return (
                <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="6 3 18 3 22 9 12 22 2 9" />
                    <line x1="12" y1="8" x2="12" y2="14" />
                    <line x1="9" y1="11" x2="15" y2="11" />
                </svg>
            );
        case "scale":
            return (
                <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" />
                    <path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" />
                    <path d="M7 21h10" />
                    <path d="M12 3v18" />
                    <path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2" />
                </svg>
            );
        case "gem-delete":
            return (
                <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                </svg>
            );
        case "safe-key":
            return (
                <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    <circle cx="12" cy="16.5" r="1.5" />
                </svg>
            );
        case "wallet":
        case "credit-card":
            return (
                <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="2" y="5" width="20" height="14" rx="2" />
                    <line x1="2" y1="10" x2="22" y2="10" />
                </svg>
            );
        case "trash-loan":
            return (
                <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 6h18" />
                    <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                    <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                </svg>
            );
        case "shield-lock":
            return (
                <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    <rect x="9" y="10" width="6" height="5" rx="1" />
                </svg>
            );
        case "eye-lock":
            return (
                <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                </svg>
            );
        case "chart":
        case "bar-chart":
            return (
                <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="20" x2="18" y2="10" />
                    <line x1="12" y1="20" x2="12" y2="4" />
                    <line x1="6" y1="20" x2="6" y2="14" />
                </svg>
            );
        case "shield-alert":
            return (
                <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    <line x1="12" y1="8" x2="12" y2="12" />
                    <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
            );
        case "calendar":
            return (
                <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                    <line x1="16" y1="2" x2="16" y2="6" />
                    <line x1="8" y1="2" x2="8" y2="6" />
                    <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
            );
        case "vault":
            return (
                <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="3" width="18" height="18" rx="2" />
                    <circle cx="12" cy="12" r="4" />
                    <line x1="12" y1="8" x2="12" y2="12" />
                </svg>
            );
        case "sparkle":
            return (
                <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z" />
                </svg>
            );
        case "eye":
            return (
                <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                </svg>
            );
        case "eye-off":
            return (
                <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                </svg>
            );
        case "lock":
            return (
                <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
            );
        default:
            return (
                <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10" />
                </svg>
            );
    }
}

export default function Settings() {
    const { t } = useTranslation();
    const SETTINGS_SECTIONS = useMemo(() => getSettingsSections(t), [t]);
    const [settings, setSettings] = useState({});
    const [passwords, setPasswords] = useState({});
    const [editingPasswordFor, setEditingPasswordFor] = useState({});
    const [showPassword, setShowPassword] = useState({});
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState({});
    const [error, setError] = useState("");
    const [toast, setToast] = useState(null);

    // Modals
    const [isRatesModalOpen, setIsRatesModalOpen] = useState(false);
    const [isMasterPinModalOpen, setIsMasterPinModalOpen] = useState(false);
    const [masterPin, setMasterPin] = useState("");
    const [masterPinLoading, setMasterPinLoading] = useState(false);
    const actionLockRef = useRef(false);

    // Danger Zone state
    const [isDangerZoneOpen, setIsDangerZoneOpen] = useState(false);
    const [dangerCustomers, setDangerCustomers] = useState([]);
    const [dangerLoading, setDangerLoading] = useState(false);
    const [dangerSearch, setDangerSearch] = useState("");
    const [dangerLockerFilter, setDangerLockerFilter] = useState("all");
    const [lockers, setLockers] = useState([]);
    const [confirmDelete, setConfirmDelete] = useState(null); // { id, name }
    const [deleteLoading, setDeleteLoading] = useState(false);

    // Toast helper
    const showToast = (message, type = "success") => {
        setToast({ message, type, id: Date.now() });
        setTimeout(() => {
            setToast(null);
        }, 3500);
    };

    // Product & Purity Presets State
    const [isPresetsExpanded, setIsPresetsExpanded] = useState(false);
    const [goldPresets, setGoldPresets] = useState([]);
    const [silverPresets, setSilverPresets] = useState([]);
    const [purityPresets, setPurityPresets] = useState([]);
    const [newGoldInput, setNewGoldInput] = useState("");
    const [newSilverInput, setNewSilverInput] = useState("");
    const [newPurityInput, setNewPurityInput] = useState("");

    useEffect(() => {
        loadSettings();
        setGoldPresets(getGoldItemPresets());
        setSilverPresets(getSilverItemPresets());
        setPurityPresets(getPurityPresets());
    }, []);

    const handleAddGoldItem = (e) => {
        e?.preventDefault();
        const clean = newGoldInput.trim();
        if (!clean) return;
        const updated = addGoldItemPreset(clean);
        setGoldPresets(updated);
        setNewGoldInput("");
        showToast(`Added "${clean}" to Gold Items`, "success");
    };

    const handleRemoveGoldItem = (item) => {
        const updated = removeGoldItemPreset(item);
        setGoldPresets(updated);
        showToast(`Removed "${item}" from Gold Items`, "info");
    };

    const handleAddSilverItem = (e) => {
        e?.preventDefault();
        const clean = newSilverInput.trim();
        if (!clean) return;
        const updated = addSilverItemPreset(clean);
        setSilverPresets(updated);
        setNewSilverInput("");
        showToast(`Added "${clean}" to Silver Items`, "success");
    };

    const handleRemoveSilverItem = (item) => {
        const updated = removeSilverItemPreset(item);
        setSilverPresets(updated);
        showToast(`Removed "${item}" from Silver Items`, "info");
    };

    const handleAddPurity = (e) => {
        e?.preventDefault();
        const clean = newPurityInput.trim();
        if (!clean) return;
        const num = parseFloat(clean);
        if (isNaN(num) || num <= 0 || num > 100) {
            showToast("Enter a valid purity percentage between 1 and 100", "error");
            return;
        }
        const updated = addPurityPreset(clean);
        setPurityPresets(updated);
        setNewPurityInput("");
        showToast(`Added "${parseFloat(clean).toFixed(1)}%" to Purity Presets`, "success");
    };

    const handleRemovePurity = (val) => {
        const updated = removePurityPreset(val);
        setPurityPresets(updated);
        showToast(`Removed "${val}%" from Purity Presets`, "info");
    };

    const handleResetPresets = () => {
        if (window.confirm("Reset all Gold, Silver, and Purity presets to standard jeweller defaults?")) {
            const defaults = resetPresetsToDefault();
            setGoldPresets(defaults.goldItems);
            setSilverPresets(defaults.silverItems);
            setPurityPresets(defaults.purityList);
            showToast("Reset presets to standard defaults", "success");
        }
    };

    // Load customers + lockers when danger zone opens
    const handleOpenDangerZone = async () => {
        setIsDangerZoneOpen(true);
        if (dangerCustomers.length === 0) {
            setDangerLoading(true);
            try {
                const [custData, lockerData] = await Promise.all([
                    getAllCustomersForDangerZoneApi(),
                    getLockersApi(true),
                ]);
                // custData is from /all_record â€” shape: { customers: [...] } or array
                const list = Array.isArray(custData)
                    ? custData
                    : custData?.customers ?? custData?.data ?? [];
                setDangerCustomers(list);
                setLockers(Array.isArray(lockerData) ? lockerData : []);
            } catch {
                showToast("Failed to load customers for danger zone.", "error");
            } finally {
                setDangerLoading(false);
            }
        }
    };

    const handleHardDelete = async () => {
        if (!confirmDelete || actionLockRef.current) return;
        actionLockRef.current = true;
        setDeleteLoading(true);
        try {
            await hardDeleteCustomerApi(confirmDelete.id);
            setDangerCustomers((prev) => prev.filter((c) => c.id !== confirmDelete.id));
            showToast(`"${confirmDelete.name}" permanently deleted.`, "success");
            setConfirmDelete(null);
        } catch (err) {
            showToast(err?.response?.data?.detail || "Delete failed.", "error");
        } finally {
            actionLockRef.current = false;
            setDeleteLoading(false);
        }
    };

    // Filtered customer list for Danger Zone
    const filteredDangerCustomers = useMemo(() => {
        let list = dangerCustomers;
        if (dangerSearch.trim()) {
            const q = dangerSearch.toLowerCase();
            list = list.filter(
                (c) =>
                    (c.name || "").toLowerCase().includes(q) ||
                    (c.mobile || "").toLowerCase().includes(q)
            );
        }
        if (dangerLockerFilter !== "all") {
            list = list.filter((c) => {
                const allItems = [...(c.items || c.gold_items || []), ...(c.silver_items || [])];
                return allItems.some(
                    (item) =>
                        item.locker_id === parseInt(dangerLockerFilter) ||
                        (item.locker && String(item.locker).toLowerCase() === dangerLockerFilter.toLowerCase())
                );
            });
        }
        return list;
    }, [dangerCustomers, dangerSearch, dangerLockerFilter]);

    const loadSettings = async () => {
        try {
            setLoading(true);
            setError("");
            const data = await getSecuritySettingsApi();
            const settingsMap = {};
            data.forEach((item) => {
                settingsMap[item.action] = item.is_enabled;
            });
            setSettings(settingsMap);
        } catch (err) {
            console.error("Failed to load settings:", err);
            setError("Failed to load settings from server.");
        } finally {
            setLoading(false);
        }
    };

    // Toggle protection ON/OFF
    const handleToggle = async (action, name) => {
        const currentStatus = !!settings[action];
        const newStatus = !currentStatus;

        if (!newStatus) {
            // Turning OFF
            try {
                setSaving((prev) => ({ ...prev, [action]: true }));
                await updateSecuritySettingApi(action, {
                    is_enabled: false,
                    password: "",
                });

                setSettings((prev) => ({ ...prev, [action]: false }));
                setPasswords((prev) => ({ ...prev, [action]: "" }));
                setEditingPasswordFor((prev) => ({ ...prev, [action]: false }));
                showToast(`Protection turned OFF for: ${name}`, "info");
            } catch (err) {
                showToast(err.response?.data?.detail || "Failed to turn off protection.", "error");
            } finally {
                setSaving((prev) => ({ ...prev, [action]: false }));
            }
            return;
        }

        // Turning ON
        setSettings((prev) => ({ ...prev, [action]: true }));
        setEditingPasswordFor((prev) => ({ ...prev, [action]: true }));
        showToast(`Protection turned ON for ${name}. Enter PIN to save.`, "info");
    };

    const handleSavePassword = async (option) => {
        if (actionLockRef.current) return;
        const action = option.action;
        const password = passwords[action] || "";

        if (!password.trim()) {
            showToast(`Please enter a PIN for ${option.name}.`, "error");
            return;
        }

        actionLockRef.current = true;
        try {
            setSaving((prev) => ({ ...prev, [action]: true }));

            await updateSecuritySettingApi(action, {
                is_enabled: true,
                password: password.trim(),
            });

            setEditingPasswordFor((prev) => ({ ...prev, [action]: false }));
            showToast(`PIN saved for "${option.name}"!`, "success");
            await loadSettings();
        } catch (err) {
            showToast(err.response?.data?.detail || "Failed to save PIN.", "error");
        } finally {
            actionLockRef.current = false;
            setSaving((prev) => ({ ...prev, [action]: false }));
        }
    };

    // Apply Master PIN in 1 click
    const handleApplyMasterPin = async (e) => {
        e.preventDefault();
        if (actionLockRef.current) return;
        if (!masterPin.trim()) {
            showToast("Please enter a valid PIN.", "error");
            return;
        }

        const allActions = SETTINGS_SECTIONS.flatMap((s) => s.items);

        actionLockRef.current = true;
        try {
            setMasterPinLoading(true);
            for (const item of allActions) {
                await updateSecuritySettingApi(item.action, {
                    is_enabled: true,
                    password: masterPin.trim(),
                });
            }

            showToast("Master PIN applied to all 13 settings!", "success");
            setIsMasterPinModalOpen(false);
            setMasterPin("");
            setEditingPasswordFor({});
            await loadSettings();
        } catch {
            showToast("Failed to apply master PIN.", "error");
        } finally {
            actionLockRef.current = false;
            setMasterPinLoading(false);
        }
    };

    const protectedCount = useMemo(() => {
        const allActions = SETTINGS_SECTIONS.flatMap((s) => s.items);
        return allActions.filter((a) => !!settings[a.action]).length;
    }, [SETTINGS_SECTIONS, settings]);

    if (loading) {
        return (
            <div className="luxury-settings-page">
                <Navbar />
                <div className="luxury-settings-container loading-state">
                    <span className="gold-loading-spinner"></span>
                    <p className="loading-label">{t("settingsPage.loading", "Loading Settings...")}</p>
                </div>
            </div>
        );
    }

    return (
        <div className="luxury-settings-page">
            <Navbar />

            {/* Notification Toast */}
            {toast && (
                <div className={`luxury-toast ${toast.type}`}>
                    <span className="toast-text">{toast.message}</span>
                    <button className="toast-dismiss-btn" onClick={() => setToast(null)}>&times;</button>
                </div>
            )}

            <div className="luxury-settings-container">
                {/* 1. Header & Quick Actions Bar */}
                <div className="luxury-header-card">
                    <div className="header-meta">
                        <div className="header-status-badge">
                            <span className="badge-pulse-dot"></span>
                            <span>{t("settingsPage.badge", "SECURITY SETTINGS")}</span>
                        </div>
                        <h1 className="header-heading">{t("settingsPage.heading", "System Security & Rates")}</h1>
                        <span className="header-summary-count">
                            <strong className="text-gold-bright">{protectedCount} {t("settingsPage.of13", "of 13")}</strong> {t("settingsPage.opsProtected", "Operations Protected with PIN")}
                        </span>
                    </div>

                    {/* Action Hub Buttons */}
                    <div className="header-action-group">
                        <button
                            type="button"
                            className="btn-luxury btn-gold-action"
                            onClick={() => setIsRatesModalOpen(true)}
                        >
                            <LuxuryIcon name="calendar" size={16} />
                            <span>{t("settingsPage.updateDailyRates", "Update Daily Rates")}</span>
                        </button>
                        <Link to="/secure-folder" className="btn-luxury btn-dark-gold-action">
                            <LuxuryIcon name="vault" size={16} />
                            <span>{t("settingsPage.openSecureVault", "Open Secure Vault")}</span>
                        </Link>
                        <button
                            type="button"
                            className="btn-luxury btn-dark-gold-action"
                            onClick={() => setIsMasterPinModalOpen(true)}
                        >
                            <LuxuryIcon name="sparkle" size={16} />
                            <span>{t("settingsPage.setMasterPin", "Set Master PIN")}</span>
                        </button>
                    </div>
                </div>

                {error && (
                    <div className="luxury-error-box">
                        <LuxuryIcon name="shield-alert" size={18} />
                        <span>{error}</span>
                    </div>
                )}

                {/* 2. Structured 2x2 Partitioned Grid */}
                <div className="sections-partition-grid">
                    {SETTINGS_SECTIONS.map((section) => (
                        <div key={section.id} className="luxury-partition-card">
                            <div className="partition-header-bar">
                                <div className="partition-title-wrap">
                                    <div className="partition-icon-box">
                                        <LuxuryIcon name={section.iconType} size={16} />
                                    </div>
                                    <h2 className="partition-title-label">{section.title}</h2>
                                </div>
                                <span className="partition-count-tag">{section.items.length} {t("settingsPage.options", "Options")}</span>
                            </div>

                            <div className="partition-items-list">
                                {section.items.map((option) => {
                                    const isEnabled = !!settings[option.action];
                                    const isSaving = !!saving[option.action];
                                    const isEditing = !!editingPasswordFor[option.action];
                                    const isPassVisible = !!showPassword[option.action];

                                    return (
                                        <div
                                            key={option.action}
                                            className={`luxury-item-row ${isEnabled ? "item-active" : "item-inactive"}`}
                                        >
                                            {/* Column 1: Icon & Name */}
                                            <div className="item-name-cell">
                                                <div className={`row-item-icon ${isEnabled ? "icon-gold" : "icon-muted"}`}>
                                                    <LuxuryIcon name={option.iconType} size={15} />
                                                </div>
                                                <span className="row-item-name">{option.name}</span>
                                            </div>

                                            {/* Column 2: Status & PIN Interaction */}
                                            <div className="item-pin-cell">
                                                {isEnabled ? (
                                                    isEditing ? (
                                                        <div className="luxury-pin-form">
                                                            <div className="pin-input-field-wrap">
                                                                <LuxuryIcon name="lock" size={12} />
                                                                <input
                                                                    type={isPassVisible ? "text" : "password"}
                                                                    placeholder="PIN"
                                                                    value={passwords[option.action] || ""}
                                                                    onChange={(e) => setPasswords(prev => ({ ...prev, [option.action]: e.target.value }))}
                                                                    onKeyDown={(e) => {
                                                                        if (e.key === "Enter") handleSavePassword(option);
                                                                    }}
                                                                    className="pin-text-input"
                                                                    disabled={isSaving}
                                                                    autoFocus
                                                                />
                                                                <button
                                                                    type="button"
                                                                    className="pin-eye-toggle"
                                                                    onClick={() => setShowPassword(prev => ({ ...prev, [option.action]: !prev[option.action] }))}
                                                                    title={isPassVisible ? "Hide PIN" : "Show PIN"}
                                                                >
                                                                    <LuxuryIcon name={isPassVisible ? "eye-off" : "eye"} size={13} />
                                                                </button>
                                                            </div>
                                                            <button
                                                                type="button"
                                                                className="btn-pin-submit"
                                                                onClick={() => handleSavePassword(option)}
                                                                disabled={isSaving}
                                                            >
                                                                {isSaving ? "..." : t("settingsPage.saveBtn", "Save")}
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="btn-pin-discard"
                                                                onClick={() => setEditingPasswordFor(prev => ({ ...prev, [option.action]: false }))}
                                                                disabled={isSaving}
                                                            >
                                                                &times;
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <div className="luxury-pin-saved">
                                                            <span className="saved-pin-indicator">
                                                                <span className="pin-gold-dot"></span>
                                                                {t("settingsPage.pinProtected", "PIN Protected")}
                                                            </span>
                                                            <button
                                                                type="button"
                                                                className="btn-change-pin"
                                                                onClick={() => setEditingPasswordFor(prev => ({ ...prev, [option.action]: true }))}
                                                            >
                                                                {t("settingsPage.changePin", "Change PIN")}
                                                            </button>
                                                        </div>
                                                    )
                                                ) : (
                                                    <span className="unlocked-status-label">{t("settingsPage.noPin", "No PIN")}</span>
                                                )}
                                            </div>

                                            {/* Column 3: Switch */}
                                            <div className="item-switch-cell">
                                                <label className="luxury-switch">
                                                    <input
                                                        type="checkbox"
                                                        checked={isEnabled}
                                                        onChange={() => handleToggle(option.action, option.name)}
                                                        disabled={isSaving}
                                                    />
                                                    <span className="luxury-switch-slider"></span>
                                                </label>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </div>

                {/* 3. Dynamic Products & Purity Catalogue Presets (Compact / Expandable) */}
                <div className={`presets-management-card ${isPresetsExpanded ? "expanded" : "compact"}`}>
                    <div className="presets-card-header" onClick={() => setIsPresetsExpanded(!isPresetsExpanded)}>
                        <div className="presets-header-title-wrap">
                            <div className="presets-header-icon-box">
                                <LuxuryIcon name="gem" size={16} />
                            </div>
                            <div>
                                <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                                    <h3 className="presets-card-title">{t("settingsPage.presetsTitle", "Collateral Items & Purity Options")}</h3>
                                    {/* Compact summary badges - clean, professional, no emojis */}
                                    <div className="presets-summary-pills">
                                        <span className="summary-pill gold-summary">{goldPresets.length} {t("settingsPage.goldItemsCount", "Gold Items")}</span>
                                        <span className="summary-pill silver-summary">{silverPresets.length} {t("settingsPage.silverItemsCount", "Silver Items")}</span>
                                        <span className="summary-pill purity-summary">{purityPresets.length} {t("settingsPage.purityPresetsCount", "Purity Presets")}</span>
                                    </div>
                                </div>
                                <p className="presets-card-subtitle">
                                    {isPresetsExpanded
                                        ? t("settingsPage.presetsExpandedDesc", "Configure custom Gold/Silver products and purity options for loan calculations.")
                                        : t("settingsPage.presetsCollapsedDesc", "Click to expand and customize Gold/Silver items and purity percentages.")}
                                </p>
                            </div>
                        </div>

                        <div className="presets-header-actions" onClick={(e) => e.stopPropagation()}>
                            {isPresetsExpanded && (
                                <button
                                    type="button"
                                    className="btn-presets-reset"
                                    onClick={handleResetPresets}
                                    title="Reset presets to standard defaults"
                                >
                                    {t("settingsPage.resetDefaults", "Reset Defaults")}
                                </button>
                            )}
                            <button
                                type="button"
                                className={`btn-presets-toggle ${isPresetsExpanded ? "btn-expanded" : ""}`}
                                onClick={() => setIsPresetsExpanded(!isPresetsExpanded)}
                            >
                                {isPresetsExpanded ? t("settingsPage.collapse", "Collapse") : t("settingsPage.manageItems", "Manage Items")}
                            </button>
                        </div>
                    </div>

                    {/* Expandable Content Body */}
                    {isPresetsExpanded && (
                        <div className="presets-expanded-body">
                            <div className="presets-columns-grid">
                                {/* Column 1: Gold Items */}
                                <div className="preset-column-box">
                                    <div className="preset-col-head">
                                        <span className="preset-col-accent-bar gold-bar"></span>
                                        <h4 className="preset-col-title">{t("settingsPage.goldItems", "Gold Items")}</h4>
                                        <span className="partition-count-tag">{goldPresets.length}</span>
                                    </div>
                                    <p className="preset-col-desc">Shown when Asset Type is set to "Gold Loan"</p>

                                    <form onSubmit={handleAddGoldItem} className="preset-add-form">
                                        <input
                                            type="text"
                                            placeholder="Item name (e.g. Ring, Chain)..."
                                            value={newGoldInput}
                                            onChange={(e) => setNewGoldInput(sanitizeItemName(e.target.value))}
                                            className="preset-add-input"
                                        />
                                        <button type="submit" className="btn-preset-add">
                                            + Add
                                        </button>
                                    </form>

                                    <div className="presets-chips-container">
                                        {goldPresets.map((item) => (
                                            <div key={item} className="preset-tag-chip">
                                                <span>{item}</span>
                                                <button
                                                    type="button"
                                                    className="preset-chip-remove"
                                                    onClick={() => handleRemoveGoldItem(item)}
                                                    title={`Remove ${item}`}
                                                >
                                                    &times;
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Column 2: Silver Items */}
                                <div className="preset-column-box">
                                    <div className="preset-col-head">
                                        <span className="preset-col-accent-bar silver-bar"></span>
                                        <h4 className="preset-col-title">{t("settingsPage.silverItems", "Silver Items")}</h4>
                                        <span className="partition-count-tag">{silverPresets.length}</span>
                                    </div>
                                    <p className="preset-col-desc">Shown when Asset Type is set to "Silver Loan"</p>

                                    <form onSubmit={handleAddSilverItem} className="preset-add-form">
                                        <input
                                            type="text"
                                            placeholder="Item name (e.g. Bracelet, Payal)..."
                                            value={newSilverInput}
                                            onChange={(e) => setNewSilverInput(sanitizeItemName(e.target.value))}
                                            className="preset-add-input"
                                        />
                                        <button type="submit" className="btn-preset-add">
                                            + Add
                                        </button>
                                    </form>

                                    <div className="presets-chips-container">
                                        {silverPresets.map((item) => (
                                            <div key={item} className="preset-tag-chip">
                                                <span>{item}</span>
                                                <button
                                                    type="button"
                                                    className="preset-chip-remove"
                                                    onClick={() => handleRemoveSilverItem(item)}
                                                    title={`Remove ${item}`}
                                                >
                                                    &times;
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Column 3: Purity % Presets */}
                                <div className="preset-column-box">
                                    <div className="preset-col-head">
                                        <span className="preset-col-accent-bar purity-bar"></span>
                                        <h4 className="preset-col-title">{t("settingsPage.purityPresets", "Purity Presets")}</h4>
                                        <span className="partition-count-tag">{purityPresets.length}</span>
                                    </div>
                                    <p className="preset-col-desc">Purity % options for loan valuation</p>

                                    <form onSubmit={handleAddPurity} className="preset-add-form">
                                        <input
                                            type="number"
                                            step="0.1"
                                            min="1"
                                            max="100"
                                            placeholder="Purity % (e.g. 84.0)..."
                                            value={newPurityInput}
                                            onChange={(e) => setNewPurityInput(e.target.value)}
                                            className="preset-add-input"
                                        />
                                        <button type="submit" className="btn-preset-add">
                                            + Add
                                        </button>
                                    </form>

                                    <div className="presets-chips-container">
                                        {purityPresets.map((p) => (
                                            <div key={p} className="preset-tag-chip">
                                                <span>{p}%</span>
                                                <button
                                                    type="button"
                                                    className="preset-chip-remove"
                                                    onClick={() => handleRemovePurity(p)}
                                                    title={`Remove ${p}%`}
                                                >
                                                    &times;
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            {/* Compact Section Button at bottom */}
                            <div className="presets-footer-bar">
                                <button
                                    type="button"
                                    className="btn-presets-collapse-bottom"
                                    onClick={() => setIsPresetsExpanded(false)}
                                >
                                    {t("settingsPage.doneEditing", "Done Editing (Collapse Section)")}
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                {/* DANGER ZONE - Trigger Card (bottom center)                    */}
                {/* ============================================================ */}
                <div className="danger-zone-wrapper">
                    <div className="danger-zone-trigger-bar">
                        <div className="danger-zone-label-group">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="danger-zone-icon">
                                <polygon points="7.86 2 16.14 2 22 7.86 22 16.14 16.14 22 7.86 22 2 16.14 2 7.86 7.86 2" />
                                <line x1="12" y1="8" x2="12" y2="12" />
                                <line x1="12" y1="16" x2="12.01" y2="16" />
                            </svg>
                            <div>
                                <h3 className="danger-zone-title">{t("settingsPage.dangerZoneTitle", "Danger Zone")}</h3>
                                <p className="danger-zone-subtitle">{t("settingsPage.dangerZoneSub", "Permanently delete customers and all their data. This action cannot be undone.")}</p>
                            </div>
                        </div>
                        <button
                            type="button"
                            className="btn-danger-zone-toggle"
                            onClick={handleOpenDangerZone}
                        >
                            {t("settingsPage.openDangerZone", "Open Danger Zone")}
                        </button>
                    </div>
                </div>

            </div>


            {/* Rates Modal */}
            <UpdateRatesModal
                isOpen={isRatesModalOpen}
                onClose={() => setIsRatesModalOpen(false)}
                onSuccess={(msg) => showToast(msg, "success")}
            />

            {/* Master PIN Modal */}
            {isMasterPinModalOpen && (
                <div className="modal-backdrop">
                    <div className="luxury-modal-card">
                        <div className="modal-card-header">
                            <div className="modal-title-group">
                                <LuxuryIcon name="sparkle" size={18} />
                                <h3 className="modal-card-title">{t("settingsPage.masterPinTitle", "Set Master Security PIN")}</h3>
                            </div>
                            <button
                                type="button"
                                className="modal-close-cross"
                                onClick={() => setIsMasterPinModalOpen(false)}
                            >
                                &times;
                            </button>
                        </div>
                        <p className="modal-card-desc">
                            {t("settingsPage.masterPinDesc", "Applies this security PIN across all 13 operations instantly.")}
                        </p>

                        <form onSubmit={handleApplyMasterPin} className="modal-pin-form">
                            <div className="form-field-group">
                                <label className="form-field-label">{t("settingsPage.newPinLabel", "New Security PIN / Password")}</label>
                                <input
                                    type="text"
                                    placeholder="Enter 4-digit PIN (e.g. 1234)"
                                    value={masterPin}
                                    onChange={(e) => setMasterPin(e.target.value)}
                                    className="form-luxury-input"
                                    required
                                    autoFocus
                                />
                            </div>

                            <div className="modal-form-actions">
                                <button
                                    type="button"
                                    className="btn-modal-back"
                                    onClick={() => setIsMasterPinModalOpen(false)}
                                    disabled={masterPinLoading}
                                >
                                    {t("common.cancel", "Cancel")}
                                </button>
                                <button
                                    type="submit"
                                    className="btn-modal-apply"
                                    disabled={masterPinLoading}
                                >
                                    {masterPinLoading ? t("settingsPage.saving", "Saving...") : t("settingsPage.applyToAll", "Apply to All")}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Confirm Hard Delete Modal */}
            {confirmDelete && (
                <div className="modal-backdrop">
                    <div className="luxury-modal-card confirm-delete-modal">
                        <div className="modal-card-header">
                            <div className="modal-title-group">
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <polygon points="7.86 2 16.14 2 22 7.86 22 16.14 16.14 22 7.86 22 2 16.14 2 7.86 7.86 2" />
                                    <line x1="12" y1="8" x2="12" y2="12" />
                                    <line x1="12" y1="16" x2="12.01" y2="16" />
                                </svg>
                                <h3 className="modal-card-title" style={{ color: "#ef4444" }}>{t("settingsPage.confirmDeleteTitle", "Confirm Permanent Delete")}</h3>
                            </div>
                            <button
                                type="button"
                                className="modal-close-cross"
                                onClick={() => setConfirmDelete(null)}
                                disabled={deleteLoading}
                            >
                                &times;
                            </button>
                        </div>
                        <p className="modal-card-desc">
                            {t("settingsPage.confirmDeleteDesc", "You are about to permanently delete the customer:")}
                        </p>
                        <div className="confirm-delete-customer-name">
                            <span className="dz-avatar" style={{ width: 36, height: 36, fontSize: 16 }}>
                                {(confirmDelete.name || "?")[0].toUpperCase()}
                            </span>
                            <span>{confirmDelete.name}</span>
                        </div>
                        <p className="confirm-delete-warning">
                            {t("settingsPage.confirmDeleteWarn", "All gold items, silver items, loan accounts, and payment records for this customer will be removed. This cannot be undone.")}
                        </p>
                        <div className="modal-form-actions">
                            <button
                                type="button"
                                className="btn-modal-back"
                                onClick={() => setConfirmDelete(null)}
                                disabled={deleteLoading}
                            >
                                {t("common.cancel", "Cancel")}
                            </button>
                            <button
                                type="button"
                                className="btn-confirm-hard-delete"
                                onClick={handleHardDelete}
                                disabled={deleteLoading}
                            >
                                {deleteLoading ? t("settingsPage.deleting", "Deleting...") : t("settingsPage.yesDeletePerm", "Yes, Delete Permanently")}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ============================================================ */}
            {/* DANGER ZONE MODAL                                              */}
            {/* ============================================================ */}
            {isDangerZoneOpen && (
                <div className="modal-backdrop dz-modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) setIsDangerZoneOpen(false); }}>
                    <div className="dz-modal-card">
                        {/* Modal Header */}
                        <div className="dz-modal-header">
                            <div className="dz-modal-title-group">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <polygon points="7.86 2 16.14 2 22 7.86 22 16.14 16.14 22 7.86 22 2 16.14 2 7.86 7.86 2" />
                                    <line x1="12" y1="8" x2="12" y2="12" />
                                    <line x1="12" y1="16" x2="12.01" y2="16" />
                                </svg>
                                <div>
                                    <h2 className="dz-modal-title">{t("settingsPage.dzModalTitle", "Danger Zone — Permanent Delete")}</h2>
                                    <p className="dz-modal-subtitle">{t("settingsPage.dzModalSub", "All deletions are permanent and cannot be undone.")}</p>
                                </div>
                            </div>
                            <button className="modal-close-cross dz-modal-close" onClick={() => setIsDangerZoneOpen(false)}>&times;</button>
                        </div>

                        {/* Search & Filter Controls */}
                        <div className="dz-controls-bar">
                            <div className="dz-search-wrap">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                    <circle cx="11" cy="11" r="8" />
                                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                                </svg>
                                <input
                                    type="text"
                                    className="dz-search-input"
                                    placeholder={t("settingsPage.dzSearchPlaceholder", "Search by name or contact number...")}
                                    title="Search (Alt + R)"
                                    value={dangerSearch}
                                    onChange={(e) => setDangerSearch(e.target.value)}
                                    autoFocus
                                />
                                {dangerSearch && (
                                    <button className="dz-search-clear" onClick={() => setDangerSearch("")}>✕</button>
                                )}
                            </div>
                            <div className="dz-filter-wrap">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
                                </svg>
                                <select
                                    className="dz-locker-select"
                                    value={dangerLockerFilter}
                                    onChange={(e) => setDangerLockerFilter(e.target.value)}
                                >
                                    <option value="all">{t("settingsPage.allLockers", "All Lockers")}</option>
                                    {lockers.map((lk) => (
                                        <option key={lk.id} value={lk.id}>{lk.name}</option>
                                    ))}
                                </select>
                            </div>
                            <span className="dz-count-badge">
                                {filteredDangerCustomers.length} customer{filteredDangerCustomers.length !== 1 ? "s" : ""}
                            </span>
                        </div>

                        {/* Customer Table Body */}
                        <div className="dz-modal-body">
                            {dangerLoading ? (
                                <div className="dz-loading-state">
                                    <span className="gold-loading-spinner"></span>
                                    <p>{t("settingsPage.loadingCustomers", "Loading customers...")}</p>
                                </div>
                            ) : filteredDangerCustomers.length === 0 ? (
                                <div className="dz-empty-state">
                                    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.25 }}>
                                        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                                        <circle cx="9" cy="7" r="4" />
                                        <line x1="23" y1="11" x2="17" y2="11" />
                                    </svg>
                                    <p>{t("settingsPage.noCustomersFound", "No customers found")}</p>
                                </div>
                            ) : (
                                <div className="dz-table-wrapper">
                                    <table className="dz-customer-table">
                                        <thead>
                                            <tr>
                                                <th>#</th>
                                                <th>{t("settingsPage.colCustName", "Customer Name")}</th>
                                                <th>{t("settingsPage.colContact", "Contact Number")}</th>
                                                <th>{t("settingsPage.colActiveLoans", "Active Loans")}</th>
                                                <th>{t("settingsPage.colCompletedLoans", "Completed Loans")}</th>
                                                <th>{t("settingsPage.colAction", "Action")}</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {filteredDangerCustomers.map((cust, idx) => {
                                                const allItems = [...(cust.items || cust.gold_items || []), ...(cust.silver_items || [])];
                                                const activeLoans = allItems.filter((item) => item.is_active !== false).length;
                                                const completedLoans = allItems.filter((item) => item.is_active === false).length;
                                                return (
                                                    <tr key={cust.id} className="dz-customer-row">
                                                        <td className="dz-row-num">{idx + 1}</td>
                                                        <td>
                                                            <div className="dz-cust-name">
                                                                <span className="dz-avatar">{(cust.name || "?")[0].toUpperCase()}</span>
                                                                <span>{cust.name}</span>
                                                            </div>
                                                        </td>
                                                        <td className="dz-contact">{cust.mobile || "—"}</td>
                                                        <td>
                                                            <span className={`dz-loan-badge active ${activeLoans > 0 ? "has-loans" : ""}`}>
                                                                {activeLoans}
                                                            </span>
                                                        </td>
                                                        <td>
                                                            <span className="dz-loan-badge completed">
                                                                {completedLoans}
                                                            </span>
                                                        </td>
                                                        <td>
                                                            <button
                                                                className="btn-hard-delete"
                                                                onClick={() => setConfirmDelete({ id: cust.id, name: cust.name })}
                                                            >
                                                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                                    <polyline points="3 6 5 6 21 6" />
                                                                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                                                                </svg>
                                                                {t("common.delete", "Delete")}
                                                            </button>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

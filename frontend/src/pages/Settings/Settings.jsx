import { useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import {
    getSecuritySettingsApi,
    updateSecuritySettingApi,
} from "../../service/securityApi";
import Navbar from "../../components/Navbar/Navbar";
import UpdateRatesModal from "../../components/UpdateRatesModal/UpdateRatesModal";
import { useTranslation } from "react-i18next";
import "./Settings.css";

// Definitive Security Sections and Action Definitions
const SECURITY_SECTIONS = [
    {
        id: "customer",
        tabKey: "customer",
        titleKey: "settings.sections.customer",
        descKey: "settings.sections.customerDesc",
        iconType: "customer-section",
        badge: "3 Actions",
        actions: [
            {
                action: "ADD_CUSTOMER",
                label: "Add Customer",
                description: "Require a password before registering a new customer file.",
                icon: "user-plus",
                badge: "Registration"
            },
            {
                action: "EDIT_CUSTOMER",
                label: "Edit Customer",
                description: "Require a password before editing customer details and KYC.",
                icon: "user-check",
                badge: "KYC & Details"
            },
            {
                action: "DELETE_CUSTOMER",
                label: "Delete Customer",
                description: "Require a password before permanently removing a customer.",
                icon: "user-x",
                badge: "Destructive"
            },
        ],
    },
    {
        id: "inventory",
        tabKey: "inventory",
        titleKey: "settings.sections.inventory",
        descKey: "settings.sections.inventoryDesc",
        iconType: "inventory-section",
        badge: "4 Actions",
        actions: [
            {
                action: "ADD_ITEM",
                label: "Add Collateral Asset",
                description: "Require a password before adding new Gold or Silver item entries.",
                icon: "gem-plus",
                badge: "Asset Intake"
            },
            {
                action: "EDIT_ITEM",
                label: "Edit Collateral Asset",
                description: "Require a password before modifying appraised weights, purity, or values.",
                icon: "gem-edit",
                badge: "Valuation"
            },
            {
                action: "DELETE_ITEM",
                label: "Delete Collateral Asset",
                description: "Require a password before deleting a Gold/Silver item record.",
                icon: "gem-trash",
                badge: "Destructive"
            },
            {
                action: "LOCKER_OPEN",
                label: "Locker / Safe Access",
                description: "Require authorization before unlocking and opening safe inventory.",
                icon: "key-safe",
                badge: "Vault Physical"
            },
        ],
    },
    {
        id: "loans",
        tabKey: "loans",
        titleKey: "settings.sections.loans",
        descKey: "settings.sections.loansDesc",
        iconType: "loans-section",
        badge: "4 Actions",
        actions: [
            {
                action: "EDIT_UNSECURED_LOAN",
                label: "Edit Unsecured Loan",
                description: "Require a password before updating unsecured loan terms or rates.",
                icon: "credit-card",
                badge: "Principal & Rate"
            },
            {
                action: "DELETE_UNSECURED_LOAN",
                label: "Delete Unsecured Loan",
                description: "Require a password before deleting an unsecured loan record.",
                icon: "trash-loan",
                badge: "Destructive"
            },
            {
                action: "UNSECURED_LOAN_VIEW",
                label: "Unsecured Loan Page Lock",
                description: "Require password before accessing the unsecured loan portfolio.",
                icon: "shield-lock",
                badge: "Portal Gate"
            },
            {
                action: "LOAN_SECURITY_VIEW",
                label: "Loan Security View",
                description: "Require a password before viewing sensitive collateral valuation metrics.",
                icon: "eye-lock",
                badge: "Confidentiality"
            },
        ],
    },
    {
        id: "system",
        tabKey: "system",
        titleKey: "settings.sections.system",
        descKey: "settings.sections.systemDesc",
        iconType: "system-section",
        badge: "2 Actions",
        actions: [
            {
                action: "ANALYTICS_VIEW",
                label: "Analytics Page Lock",
                description: "Require password before accessing the analytics dashboard.",
                icon: "bar-chart",
                badge: "Executive Insight"
            },
            {
                action: "RISK_ASSESSMENT_VIEW",
                label: "Risk Assessment Lock",
                description: "Require password before accessing the risk assessment portal.",
                icon: "activity-alert",
                badge: "Risk Governance"
            },
        ],
    },
];

// Helper to render action SVGs
function ActionIcon({ name }) {
    switch (name) {
        case "user-plus":
            return (
                <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                    <circle cx="8.5" cy="7" r="4" />
                    <line x1="20" y1="8" x2="20" y2="14" />
                    <line x1="23" y1="11" x2="17" y2="11" />
                </svg>
            );
        case "user-check":
            return (
                <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                    <circle cx="8.5" cy="7" r="4" />
                    <polyline points="17 11 19 13 23 9" />
                </svg>
            );
        case "user-x":
            return (
                <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                    <circle cx="8.5" cy="7" r="4" />
                    <line x1="18" y1="8" x2="23" y2="13" />
                    <line x1="23" y1="8" x2="18" y2="13" />
                </svg>
            );
        case "gem-plus":
            return (
                <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="6 3 18 3 22 9 12 22 2 9" />
                    <line x1="12" y1="8" x2="12" y2="14" />
                    <line x1="9" y1="11" x2="15" y2="11" />
                </svg>
            );
        case "gem-edit":
            return (
                <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 20h9" />
                    <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                </svg>
            );
        case "gem-trash":
            return (
                <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                </svg>
            );
        case "key-safe":
            return (
                <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    <circle cx="12" cy="16" r="1.5" />
                </svg>
            );
        case "credit-card":
            return (
                <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="1" y="4" width="22" height="16" rx="2" ry="2" />
                    <line x1="1" y1="10" x2="23" y2="10" />
                </svg>
            );
        case "trash-loan":
            return (
                <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 6h18" />
                    <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                    <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                    <line x1="10" y1="11" x2="10" y2="17" />
                    <line x1="14" y1="11" x2="14" y2="17" />
                </svg>
            );
        case "shield-lock":
            return (
                <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    <rect x="9" y="10" width="6" height="5" rx="1" />
                </svg>
            );
        case "eye-lock":
            return (
                <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                </svg>
            );
        case "bar-chart":
            return (
                <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="20" x2="18" y2="10" />
                    <line x1="12" y1="20" x2="12" y2="4" />
                    <line x1="6" y1="20" x2="6" y2="14" />
                </svg>
            );
        case "activity-alert":
            return (
                <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
                </svg>
            );
        default:
            return (
                <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
            );
    }
}

// Section Header Icon Helper
function SectionHeaderIcon({ type }) {
    switch (type) {
        case "customer-section":
            return (
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
            );
        case "inventory-section":
            return (
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                    <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
                    <line x1="12" y1="22.08" x2="12" y2="12" />
                </svg>
            );
        case "loans-section":
            return (
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10" />
                    <path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8" />
                    <line x1="12" y1="6" x2="12" y2="8" />
                    <line x1="12" y1="16" x2="12" y2="18" />
                </svg>
            );
        case "system-section":
            return (
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="12 2 2 7 12 12 22 7 12 2" />
                    <polyline points="2 17 12 22 22 17" />
                    <polyline points="2 12 12 17 22 12" />
                </svg>
            );
        default:
            return (
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10" />
                </svg>
            );
    }
}

export default function Settings() {
    const { t } = useTranslation();

    const [settings, setSettings] = useState({});
    const [passwords, setPasswords] = useState({});
    const [showPassword, setShowPassword] = useState({});
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState({});
    const [error, setError] = useState("");
    const [searchQuery, setSearchQuery] = useState("");
    const [activeTab, setActiveTab] = useState("all");
    const [toast, setToast] = useState(null);
    const [isRatesModalOpen, setIsRatesModalOpen] = useState(false);


    // Show luxury feedback toast
    const showToast = (message, type = "success") => {
        setToast({ message, type, id: Date.now() });
        setTimeout(() => {
            setToast((prev) => (prev?.id === prev?.id ? null : prev));
        }, 4000);
    };

    // Load Settings on component mount
    useEffect(() => {
        loadSettings();
    }, []);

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
            console.error("Failed to load security settings:", err);
            setError(
                err.response?.data?.detail ||
                "Failed to load security settings. Please verify backend connectivity."
            );
        } finally {
            setLoading(false);
        }
    };

    // Toggle Protection status (Enable / Disable)
    const handleToggle = async (action, optionLabel) => {
        const currentStatus = !!settings[action];
        const newStatus = !currentStatus;

        // If disabling protection
        if (!newStatus) {
            try {
                setSaving((prev) => ({ ...prev, [action]: true }));
                await updateSecuritySettingApi(action, {
                    is_enabled: false,
                    password: "",
                });

                setSettings((prev) => ({ ...prev, [action]: false }));
                setPasswords((prev) => ({ ...prev, [action]: "" }));
                showToast(`Protection disabled for ${optionLabel}.`, "info");
            } catch (err) {
                console.error("Failed to disable protection:", err);
                showToast(
                    err.response?.data?.detail || "Failed to disable protection.",
                    "error"
                );
            } finally {
                setSaving((prev) => ({ ...prev, [action]: false }));
            }
            return;
        }

        // If enabling protection: set enabled in state to prompt for password entry
        setSettings((prev) => ({
            ...prev,
            [action]: true,
        }));
        showToast(`Protection enabled for ${optionLabel}. Please set a password.`, "info");
    };

    const handlePasswordChange = (action, value) => {
        setPasswords((prev) => ({
            ...prev,
            [action]: value,
        }));
    };

    const togglePasswordVisibility = (action) => {
        setShowPassword((prev) => ({
            ...prev,
            [action]: !prev[action],
        }));
    };

    // Save Password for Action
    const handleSave = async (option) => {
        const action = option.action;
        const password = passwords[action] || "";
        const label = t(`settings.actions.${action}.label`, option.label);

        if (!settings[action]) {
            return;
        }

        if (!password.trim()) {
            showToast(`Please enter a valid password for ${label}.`, "error");
            return;
        }

        try {
            setSaving((prev) => ({ ...prev, [action]: true }));

            await updateSecuritySettingApi(action, {
                is_enabled: true,
                password: password,
            });

            // Clear password input
            setPasswords((prev) => ({
                ...prev,
                [action]: "",
            }));

            showToast(`${label} security password updated successfully!`, "success");
            await loadSettings();
        } catch (err) {
            console.error("Failed to save security password:", err);
            showToast(
                err.response?.data?.detail || "Failed to save security password.",
                "error"
            );
        } finally {
            setSaving((prev) => ({ ...prev, [action]: false }));
        }
    };

    // Calculate Summary Metrics
    const metrics = useMemo(() => {
        const allActions = SECURITY_SECTIONS.flatMap((s) => s.actions);
        const total = allActions.length;
        const protectedCount = allActions.filter((a) => !!settings[a.action]).length;
        const unprotectedCount = total - protectedCount;
        return {
            total,
            protectedCount,
            unprotectedCount,
        };
    }, [settings]);

    // Filter Sections based on Active Tab and Search Query
    const filteredSections = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();

        return SECURITY_SECTIONS.map((section) => {
            // Tab filtering
            if (activeTab !== "all" && activeTab !== section.tabKey) {
                return null;
            }

            // Search query filtering
            const filteredActions = section.actions.filter((option) => {
                if (!query) return true;
                const translatedLabel = t(`settings.actions.${option.action}.label`, option.label).toLowerCase();
                const translatedDesc = t(`settings.actions.${option.action}.description`, option.description).toLowerCase();
                return (
                    translatedLabel.includes(query) ||
                    translatedDesc.includes(query) ||
                    option.action.toLowerCase().includes(query)
                );
            });

            if (filteredActions.length === 0) {
                return null;
            }

            return {
                ...section,
                actions: filteredActions,
            };
        }).filter(Boolean);
    }, [activeTab, searchQuery, t]);

    // Loading Shimmer Screen
    if (loading) {
        return (
            <div className="settings-page">
                <Navbar />
                <div className="settings-container loading-container">
                    <div className="settings-loading-card">
                        <div className="shimmer-circle"></div>
                        <div className="shimmer-line"></div>
                        <div className="shimmer-line short"></div>
                        <p className="loading-text">{t("settings.loading")}</p>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="settings-page">
            <Navbar />

            {/* Floating Toast Notification */}
            {toast && (
                <div className={`settings-toast ${toast.type}`}>
                    <div className="toast-icon">
                        {toast.type === "success" && (
                            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="20 6 9 17 4 12" />
                            </svg>
                        )}
                        {toast.type === "error" && (
                            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <circle cx="12" cy="12" r="10" />
                                <line x1="15" y1="9" x2="9" y2="15" />
                                <line x1="9" y1="9" x2="15" y2="15" />
                            </svg>
                        )}
                        {toast.type === "info" && (
                            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <circle cx="12" cy="12" r="10" />
                                <line x1="12" y1="16" x2="12" y2="12" />
                                <line x1="12" y1="8" x2="12.01" y2="8" />
                            </svg>
                        )}
                    </div>
                    <span className="toast-msg">{toast.message}</span>
                    <button
                        className="toast-close"
                        onClick={() => setToast(null)}
                        aria-label="Close notification"
                    >
                        &times;
                    </button>
                </div>
            )}

            <div className="settings-container">
                {/* Hero Header */}
                <div className="settings-hero">
                    <div className="hero-text-content">
                        <div className="hero-badge-tag">
                            <span className="badge-dot"></span>
                            AURUM SECURITY PROTOCOL
                        </div>
                        <h1 className="hero-title">{t("settings.title")}</h1>
                        <p className="hero-subtitle">{t("settings.subtitle")}</p>

                        <button
                            type="button"
                            className="update-rates-trigger-btn"
                            onClick={() => setIsRatesModalOpen(true)}
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                                <line x1="16" y1="2" x2="16" y2="6" />
                                <line x1="8" y1="2" x2="8" y2="6" />
                                <line x1="3" y1="10" x2="21" y2="10" />
                            </svg>
                            <span>Update Date & Metal Rates</span>
                        </button>
                    </div>


                    {/* Quick Metrics Bar */}
                    <div className="settings-metrics-grid">
                        <div className="metric-pill">
                            <span className="metric-label">{t("settings.stats.totalControls")}</span>
                            <span className="metric-value gold">{metrics.total}</span>
                        </div>
                        <div className="metric-pill">
                            <span className="metric-label">{t("settings.stats.protected")}</span>
                            <span className="metric-value green">{metrics.protectedCount}</span>
                        </div>
                        <div className="metric-pill">
                            <span className="metric-label">{t("settings.stats.unprotected")}</span>
                            <span className="metric-value slate">{metrics.unprotectedCount}</span>
                        </div>
                        <div className="metric-pill vault">
                            <span className="metric-label">{t("settings.stats.vaultStatus")}</span>
                            <span className="metric-value status-shield">
                                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                                </svg>
                                {t("settings.stats.vaultEncrypted")}
                            </span>
                        </div>
                    </div>
                </div>

                {/* System Error Message */}
                {error && (
                    <div className="settings-error">
                        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <circle cx="12" cy="12" r="10" />
                            <line x1="12" y1="8" x2="12" y2="12" />
                            <line x1="12" y1="16" x2="12.01" y2="16" />
                        </svg>
                        <span>{error}</span>
                    </div>
                )}

                {/* Filter and Search Bar */}
                <div className="settings-filter-bar">
                    {/* Category Tabs */}
                    <div className="settings-tabs-scroll">
                        <button
                            type="button"
                            className={`tab-pill ${activeTab === "all" ? "active" : ""}`}
                            onClick={() => setActiveTab("all")}
                        >
                            {t("settings.tabs.all")}
                        </button>
                        <button
                            type="button"
                            className={`tab-pill ${activeTab === "vault" ? "active" : ""}`}
                            onClick={() => setActiveTab("vault")}
                        >
                            {t("settings.tabs.vault")}
                        </button>
                        <button
                            type="button"
                            className={`tab-pill ${activeTab === "customer" ? "active" : ""}`}
                            onClick={() => setActiveTab("customer")}
                        >
                            {t("settings.tabs.customer")}
                        </button>
                        <button
                            type="button"
                            className={`tab-pill ${activeTab === "inventory" ? "active" : ""}`}
                            onClick={() => setActiveTab("inventory")}
                        >
                            {t("settings.tabs.inventory")}
                        </button>
                        <button
                            type="button"
                            className={`tab-pill ${activeTab === "loans" ? "active" : ""}`}
                            onClick={() => setActiveTab("loans")}
                        >
                            {t("settings.tabs.loans")}
                        </button>
                        <button
                            type="button"
                            className={`tab-pill ${activeTab === "system" ? "active" : ""}`}
                            onClick={() => setActiveTab("system")}
                        >
                            {t("settings.tabs.system")}
                        </button>
                    </div>

                    {/* Live Search Input */}
                    <div className="settings-search-box">
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="search-icon">
                            <circle cx="11" cy="11" r="8" />
                            <line x1="21" y1="21" x2="16.65" y2="16.65" />
                        </svg>
                        <input
                            type="text"
                            placeholder={t("settings.searchPlaceholder")}
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="search-input"
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                className="search-clear-btn"
                                onClick={() => setSearchQuery("")}
                                title="Clear Search"
                            >
                                &times;
                            </button>
                        )}
                    </div>
                </div>

                {/* Section 1: Customer Vault Banner */}
                {(activeTab === "all" || activeTab === "vault") && !searchQuery && (
                    <div className="settings-section vault-section">
                        <div className="secure-vault-card">
                            <div className="secure-vault-left">
                                <div className="secure-vault-icon-wrapper">
                                    <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                                        <circle cx="12" cy="16.5" r="1.5" />
                                    </svg>
                                </div>
                                <div className="secure-vault-info">
                                    <div className="secure-vault-header-group">
                                        <h2 className="secure-vault-title">
                                            {t("settings.secureFolder")}
                                        </h2>
                                        <span className="secure-vault-badge">
                                            <span className="live-pulse-dot"></span>
                                            {t("settings.vaultProtected")}
                                        </span>
                                    </div>
                                    <p className="secure-vault-description">
                                        {t("settings.vaultDesc")}
                                    </p>
                                </div>
                            </div>
                            <Link to="/secure-folder" className="secure-vault-btn">
                                <span>{t("settings.openFolder")}</span>
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                    <polyline points="9 18 15 12 9 6" />
                                </svg>
                            </Link>
                        </div>
                    </div>
                )}

                {/* Categorized Security Sections */}
                {filteredSections.length > 0 ? (
                    filteredSections.map((section) => (
                        <div key={section.id} className="settings-section">
                            {/* Section Header Card */}
                            <div className="section-card-header">
                                <div className="section-header-left">
                                    <div className="section-icon-bubble">
                                        <SectionHeaderIcon type={section.iconType} />
                                    </div>
                                    <div className="section-header-titles">
                                        <div className="section-title-row">
                                            <h2 className="section-title">{t(section.titleKey)}</h2>
                                            <span className="section-count-badge">{section.badge}</span>
                                        </div>
                                        <p className="section-subtitle">{t(section.descKey)}</p>
                                    </div>
                                </div>
                            </div>

                            {/* Section Grid */}
                            <div className="security-cards-grid">
                                {section.actions.map((option) => {
                                    const isEnabled = !!settings[option.action];
                                    const isSaving = !!saving[option.action];
                                    const optionLabel = t(`settings.actions.${option.action}.label`, option.label);
                                    const optionDesc = t(`settings.actions.${option.action}.description`, option.description);
                                    const isPassVisible = !!showPassword[option.action];

                                    return (
                                        <div
                                            key={option.action}
                                            className={`modern-security-card ${isEnabled ? "active-protection" : "inactive-protection"}`}
                                        >
                                            {/* Card Top Row */}
                                            <div className="card-top-row">
                                                <div className="card-identity">
                                                    <div className={`card-icon-box ${isEnabled ? "gold-active" : ""}`}>
                                                        <ActionIcon name={option.icon} />
                                                    </div>
                                                    <div className="card-text-group">
                                                        <div className="card-title-row">
                                                            <h3 className="card-title">{optionLabel}</h3>
                                                            {option.badge && (
                                                                <span className="card-category-tag">{option.badge}</span>
                                                            )}
                                                        </div>
                                                        <p className="card-description">{optionDesc}</p>
                                                    </div>
                                                </div>

                                                {/* Modern Toggle Switch */}
                                                <div className="card-switch-wrapper">
                                                    <label
                                                        className="modern-switch"
                                                        title={isEnabled ? "Disable Protection" : "Enable Protection"}
                                                    >
                                                        <input
                                                            type="checkbox"
                                                            checked={isEnabled}
                                                            onChange={() => handleToggle(option.action, optionLabel)}
                                                            disabled={isSaving}
                                                        />
                                                        <span className="switch-slider"></span>
                                                    </label>
                                                </div>
                                            </div>

                                            {/* Status Badge Line */}
                                            <div className="card-status-line">
                                                <div className={`status-badge-chip ${isEnabled ? "shield-on" : "shield-off"}`}>
                                                    <span className="chip-indicator"></span>
                                                    {isEnabled ? t("settings.controls.statusOn") : t("settings.controls.statusOff")}
                                                </div>
                                                {isSaving && (
                                                    <span className="saving-spinner-tag">
                                                        <span className="mini-spinner"></span>
                                                        Updating...
                                                    </span>
                                                )}
                                            </div>

                                            {/* Expandable Password Control Panel */}
                                            {isEnabled && (
                                                <div className="card-password-panel">
                                                    <div className="password-input-group">
                                                        <div className="input-with-icon">
                                                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="input-lock-icon">
                                                                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                                                                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                                                            </svg>
                                                            <input
                                                                type={isPassVisible ? "text" : "password"}
                                                                className="modern-password-input"
                                                                placeholder={t("settings.controls.passwordPlaceholder")}
                                                                value={passwords[option.action] || ""}
                                                                onChange={(e) => handlePasswordChange(option.action, e.target.value)}
                                                                onKeyDown={(e) => {
                                                                    if (e.key === "Enter") handleSave(option);
                                                                }}
                                                                disabled={isSaving}
                                                            />
                                                            <button
                                                                type="button"
                                                                className="password-eye-btn"
                                                                onClick={() => togglePasswordVisibility(option.action)}
                                                                title={isPassVisible ? "Hide password" : "Show password"}
                                                            >
                                                                {isPassVisible ? (
                                                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                                                                        <line x1="1" y1="1" x2="23" y2="23" />
                                                                    </svg>
                                                                ) : (
                                                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                                                                        <circle cx="12" cy="12" r="3" />
                                                                    </svg>
                                                                )}
                                                            </button>
                                                        </div>

                                                        <button
                                                            type="button"
                                                            className="modern-save-btn"
                                                            onClick={() => handleSave(option)}
                                                            disabled={isSaving}
                                                        >
                                                            {isSaving ? (
                                                                <>
                                                                    <span className="mini-spinner"></span>
                                                                    Saving...
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                                                        <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                                                                        <polyline points="17 21 17 13 7 13 7 21" />
                                                                        <polyline points="7 3 7 8 15 8" />
                                                                    </svg>
                                                                    {t("settings.controls.savePassword")}
                                                                </>
                                                            )}
                                                        </button>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    ))
                ) : (
                    <div className="settings-empty-state">
                        <div className="empty-icon-wrapper">
                            <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                                <circle cx="11" cy="11" r="8" />
                                <line x1="21" y1="21" x2="16.65" y2="16.65" />
                                <line x1="8" y1="11" x2="14" y2="11" />
                            </svg>
                        </div>
                        <h3>{t("settings.controls.noResults")}</h3>
                        <button
                            type="button"
                            className="clear-filters-btn"
                            onClick={() => {
                                setSearchQuery("");
                                setActiveTab("all");
                            }}
                        >
                            {t("settings.controls.clearSearch")}
                        </button>
                    </div>
                )}
            </div>

            <UpdateRatesModal
                isOpen={isRatesModalOpen}
                onClose={() => setIsRatesModalOpen(false)}
                onSuccess={(msg) => showToast(msg, "success")}
            />
        </div>
    );
}
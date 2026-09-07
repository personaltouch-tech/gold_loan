import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
    getSecuritySettingsApi,
    updateSecuritySettingApi,
} from "../../service/securityApi";
import Navbar from "../../components/Navbar/Navbar";
import { useTranslation } from "react-i18next";
import "./Settings.css";




const SECURITY_OPTIONS = [
    {
        action: "ADD_CUSTOMER",
        label: "Add Customer",
        description:
            "Require a password before adding a new customer.",
    },
    {
        action: "EDIT_CUSTOMER",
        label: "Edit Customer",
        description:
            "Require a password before editing customer details.",
    },
    // {
    //     action: "DELETE_CUSTOMER",
    //     label: "Delete Customer",
    //     description:
    //         "Require a password before deleting a customer.",
    // },
    {
        action: "ADD_ITEM",
        label: "Add Item",
        description:
            "Require a password before adding Gold/Silver items.",
    },
    {
        action: "EDIT_ITEM",
        label: "Edit Item",
        description:
            "Require a password before editing a Gold/Silver item.",
    },
    {
        action: "DELETE_ITEM",
        label: "Delete Item",
        description:
            "Require a password before deleting a Gold/Silver item.",
    },
    {
        action: "LOCKER_OPEN",
        label: "Locker Open",
        description:
            "Require a password before opening the locker.",
    },
    {
        action: "EDIT_UNSECURED_LOAN",
        label: "Edit Unsecured Loan",
        description:
            "Require a password before editing an unsecured loan.",
    },
    {
        action: "DELETE_UNSECURED_LOAN",
        label: "Delete Unsecured Loan",
        description:
            "Require a password before deleting an unsecured loan.",
    },
    {
        action: "LOAN_SECURITY_VIEW",
        label: "Loan Security View",
        description:
            "Require a password before viewing the loan security.",
    },
];


export default function Settings() {
    const { t } = useTranslation();

    const [settings, setSettings] = useState({});
    const [passwords, setPasswords] = useState({});
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState({});
    const [error, setError] = useState("");


    // =========================================
    // LOAD SETTINGS
    // =========================================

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

            console.error(
                "Failed to load security settings:",
                err
            );

            setError(
                err.response?.data?.detail ||
                "Failed to load security settings."
            );

        } finally {

            setLoading(false);
        }
    };


    // =========================================
    // ENABLE / DISABLE PROTECTION
    // =========================================

    const handleToggle = async (action) => {

        const currentStatus = !!settings[action];
        const newStatus = !currentStatus;


        // -----------------------------------------
        // DISABLE PROTECTION
        // -----------------------------------------

        if (!newStatus) {

            try {

                setSaving((prev) => ({
                    ...prev,
                    [action]: true,
                }));

                await updateSecuritySettingApi(
                    action,
                    {
                        is_enabled: false,
                        password: "",
                    }
                );

                setSettings((prev) => ({
                    ...prev,
                    [action]: false,
                }));

                setPasswords((prev) => ({
                    ...prev,
                    [action]: "",
                }));

            } catch (err) {

                console.error(
                    "Failed to disable protection:",
                    err
                );

                alert(
                    err.response?.data?.detail ||
                    "Failed to disable protection."
                );

            } finally {

                setSaving((prev) => ({
                    ...prev,
                    [action]: false,
                }));
            }

            return;
        }


        // -----------------------------------------
        // ENABLE PROTECTION
        // -----------------------------------------

        setSettings((prev) => ({
            ...prev,
            [action]: true,
        }));
    };


    // =========================================
    // PASSWORD INPUT
    // =========================================

    const handlePasswordChange = (
        action,
        value
    ) => {

        setPasswords((prev) => ({
            ...prev,
            [action]: value,
        }));
    };


    // =========================================
    // SAVE PASSWORD
    // =========================================

    const handleSave = async (option) => {

        const action = option.action;

        const password =
            passwords[action] || "";


        // Protection must be ON
        if (!settings[action]) {
            return;
        }


        // Password required when ON
        if (!password.trim()) {

            alert(
                `Please enter a password for ${option.label}.`
            );

            return;
        }


        try {

            setSaving((prev) => ({
                ...prev,
                [action]: true,
            }));


            await updateSecuritySettingApi(
                action,
                {
                    is_enabled: true,
                    password: password,
                }
            );


            // Clear password input
            setPasswords((prev) => ({
                ...prev,
                [action]: "",
            }));


            alert(
                `${option.label} security password saved successfully.`
            );


            // Reload backend state
            await loadSettings();

        } catch (err) {

            console.error(
                "Failed to save security password:",
                err
            );

            alert(
                err.response?.data?.detail ||
                "Failed to save security password."
            );

        } finally {

            setSaving((prev) => ({
                ...prev,
                [action]: false,
            }));
        }
    };


    // =========================================
    // LOADING
    // =========================================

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


    // =========================================
    // PAGE
    // =========================================

    return (
        <div className="settings-page">
            <Navbar />
            <div className="settings-container">

                {/* =====================================
                    HEADER
                ===================================== */}

                <div className="settings-header">

                    <div>

                        <h1>
                            {t("settings.title")}
                        </h1>

                        <p>
                            {t("settings.subtitle")}
                        </p>

                    </div>

                </div>


                {/* =====================================
                    ERROR
                ===================================== */}

                {error && (

                    <div className="settings-error">

                        {error}

                    </div>

                )}


                {/* =====================================
                    SECURE FOLDER SECTION
                ===================================== */}
                <div className="settings-section">
                    <div className="secure-vault-card">
                        <div className="secure-vault-content-wrapper">
                            <div className="secure-vault-icon-wrapper">
                                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                                </svg>
                            </div>
                            <div className="secure-vault-info">
                                <div className="secure-vault-header-group">
                                    <h2 className="secure-vault-title">
                                        {t("settings.secureFolder")}
                                    </h2>
                                    <span className="secure-vault-badge">
                                        {t("settings.vaultProtected")}
                                    </span>
                                </div>
                                <p className="secure-vault-description">
                                    {t("settings.vaultDesc")}
                                </p>
                            </div>
                        </div>
                        <Link
                            to="/secure-folder"
                            className="secure-vault-btn"
                        >
                            {t("settings.openFolder")}
                        </Link>
                    </div>
                </div>

                {/* =====================================
                    SECURITY SECTION
                ===================================== */}

                <div className="settings-section">

                    <div className="section-heading">

                        <h2>
                            {t("settings.actionSecurity")}
                        </h2>

                        <p>
                            {t("settings.actionSecurityDesc")}
                        </p>

                    </div>


                    {/* =================================
                        SECURITY LIST
                    ================================= */}

                    <div className="security-list">

                        {SECURITY_OPTIONS.map(
                            (option) => {

                                const isEnabled =
                                    !!settings[
                                    option.action
                                    ];

                                const isSaving =
                                    !!saving[
                                    option.action
                                    ];

                                return (

                                    <div
                                        key={option.action}
                                        className="security-card"
                                    >

                                        {/* ==========================
                                            INFORMATION
                                        ========================== */}

                                        <div className="security-info">

                                            <h3>
                                                {t(`settings.actions.${option.action}.label`, option.label)}
                                            </h3>

                                            <p>
                                                {t(`settings.actions.${option.action}.description`, option.description)}
                                            </p>

                                            <div className="security-status-wrapper">

                                                <span
                                                    className={
                                                        isEnabled
                                                            ? "security-status enabled"
                                                            : "security-status disabled"
                                                    }
                                                >
                                                    Protection:{" "}
                                                    {isEnabled
                                                        ? "ON"
                                                        : "OFF"}
                                                </span>

                                            </div>

                                        </div>


                                        {/* ==========================
                                            CONTROLS
                                        ========================== */}

                                        <div className="security-controls">

                                            {/* ---------------------------------
                                                OFF → ENABLE
                                            --------------------------------- */}

                                            {!isEnabled && (

                                                <button
                                                    type="button"
                                                    className="security-toggle-btn enable"
                                                    onClick={() =>
                                                        handleToggle(
                                                            option.action
                                                        )
                                                    }
                                                    disabled={
                                                        isSaving
                                                    }
                                                >
                                                    {isSaving
                                                        ? "Please wait..."
                                                        : "Enable Protection"}
                                                </button>

                                            )}


                                            {/* ---------------------------------
                                                ON → PASSWORD
                                            --------------------------------- */}

                                            {isEnabled && (

                                                <div className="security-controls-inner">

                                                    <div className="security-input-group">

                                                        <input
                                                            type="password"
                                                            className="settings-password"
                                                            placeholder="Enter new password"
                                                            value={
                                                                passwords[
                                                                option.action
                                                                ] || ""
                                                            }
                                                            onChange={(
                                                                e
                                                            ) =>
                                                                handlePasswordChange(
                                                                    option.action,
                                                                    e
                                                                        .target
                                                                        .value
                                                                )
                                                            }
                                                            disabled={
                                                                isSaving
                                                            }
                                                        />

                                                        <button
                                                            type="button"
                                                            className="settings-save-btn"
                                                            onClick={() =>
                                                                handleSave(
                                                                    option
                                                                )
                                                            }
                                                            disabled={
                                                                isSaving
                                                            }
                                                        >
                                                            {isSaving
                                                                ? "Saving..."
                                                                : "Save Password"}
                                                        </button>

                                                    </div>


                                                    {/* ---------------------------------
                                                        DISABLE
                                                    --------------------------------- */}

                                                    <button
                                                        type="button"
                                                        className="security-toggle-btn disable"
                                                        onClick={() =>
                                                            handleToggle(
                                                                option.action
                                                            )
                                                        }
                                                        disabled={
                                                            isSaving
                                                        }
                                                    >
                                                        Disable Protection
                                                    </button>

                                                </div>

                                            )}

                                        </div>

                                    </div>

                                );
                            }
                        )}

                    </div>

                </div>

            </div>

        </div>
    );
}
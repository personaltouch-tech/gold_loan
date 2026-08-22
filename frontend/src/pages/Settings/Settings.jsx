import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
    getSecuritySettingsApi,
    updateSecuritySettingApi,
} from "../../service/securityApi";
import Navbar from "../../components/Navbar/Navbar";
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
    {
        action: "DELETE_CUSTOMER",
        label: "Delete Customer",
        description:
            "Require a password before deleting a customer.",
    },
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
];


export default function Settings() {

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
                        <p className="loading-text">Loading security settings...</p>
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
                            Security Settings
                        </h1>

                        <p>
                            Manage password protection
                            for important actions.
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
                <div className="settings-section" style={{ marginBottom: "2rem" }}>
                    <div className="security-card" style={{ width: "100%", padding: "24px", borderRadius: "12px", display: "flex", justifyContent: "space-between", alignItems: "center", backgroundColor: "rgba(124, 58, 237, 0.08)", border: "1px solid #7c3aed" }}>
                        <div>
                            <h2 style={{ margin: 0, color: "#7c3aed", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                                🔒 Old Customer Folder
                            </h2>
                            <p style={{ margin: "4px 0 0 0", color: "#9ca3af" }}>
                                Access protected Old customer & pledged item records.
                            </p>
                        </div>
                        <Link
                            to="/secure-folder"
                            className="btn btn-add"
                            style={{ textDecoration: "none", backgroundColor: "#7c3aed", borderColor: "#6d28d9", fontWeight: "bold" }}
                        >
                            Open Old Customer Folder →
                        </Link>
                    </div>
                </div>

                {/* =====================================
                    SECURITY SECTION
                ===================================== */}

                <div className="settings-section">

                    <div className="section-heading">

                        <h2>
                            Action Security
                        </h2>

                        <p>
                            Enable protection for an action
                            and set a password.
                        </p>

                    </div>


                    {/* =================================
                        SECURITY LIST
                    ================================= */}

                    <div
                        className="security-list"
                        style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: "20px",
                        }}
                    >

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
                                        style={{
                                            width: "100%",
                                            padding: "24px",
                                            borderRadius: "12px",
                                            boxSizing: "border-box",
                                        }}
                                    >

                                        {/* ==========================
                                            INFORMATION
                                        ========================== */}

                                        <div className="security-info">

                                            <h3>
                                                {option.label}
                                            </h3>

                                            <p>
                                                {option.description}
                                            </p>

                                            <div
                                                style={{
                                                    marginTop:
                                                        "10px",
                                                }}
                                            >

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

                                        <div
                                            className="security-controls"
                                            style={{
                                                marginTop:
                                                    "18px",
                                                width:
                                                    "100%",
                                            }}
                                        >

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
                                                    style={{
                                                        cursor:
                                                            isSaving
                                                                ? "not-allowed"
                                                                : "pointer",
                                                    }}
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

                                                <div
                                                    style={{
                                                        display:
                                                            "flex",
                                                        flexDirection:
                                                            "column",
                                                        gap: "12px",
                                                        width:
                                                            "100%",
                                                    }}
                                                >

                                                    <div
                                                        style={{
                                                            display:
                                                                "flex",
                                                            flexWrap:
                                                                "wrap",
                                                            gap: "10px",
                                                            alignItems:
                                                                "center",
                                                        }}
                                                    >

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
                                                            style={{
                                                                width:
                                                                    "280px",
                                                                minWidth:
                                                                    "220px",
                                                                padding:
                                                                    "10px 12px",
                                                                border:
                                                                    "1px solid #777",
                                                                borderRadius:
                                                                    "6px",
                                                                boxSizing:
                                                                    "border-box",
                                                            }}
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
                                                            style={{
                                                                cursor:
                                                                    isSaving
                                                                        ? "not-allowed"
                                                                        : "pointer",
                                                            }}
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
                                                        style={{
                                                            width:
                                                                "fit-content",
                                                            cursor:
                                                                isSaving
                                                                    ? "not-allowed"
                                                                    : "pointer",
                                                        }}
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
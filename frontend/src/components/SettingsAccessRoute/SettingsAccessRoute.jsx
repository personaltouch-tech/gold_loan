import { useState } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import Navbar from "../Navbar/Navbar";
import SettingsAccessPopup from "../SettingsAccessPopup/SettingsAccessPopup";

export default function SettingsAccessRoute() {
    const navigate = useNavigate();

    const [verified, setVerified] = useState(false);
    const [accessDenied, setAccessDenied] = useState(false);

    // Password correct
    if (verified) {
        return <Outlet />;
    }

    // Access denied / wrong password entered
    if (accessDenied) {
        return (
            <div className="dashboard-container" style={{ minHeight: "100vh", padding: "20px" }}>
                <Navbar />
                <div style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    marginTop: "100px",
                    color: "var(--text-muted, #9ca3af)",
                    textAlign: "center"
                }}>
                    <div style={{ fontSize: "3rem", marginBottom: "1rem" }}>🔒</div>
                    <h2 style={{ fontSize: "1.5rem", fontWeight: "600", color: "var(--text-white, #fff)" }}>
                        No data here.
                    </h2>
                    <p style={{ marginTop: "8px", fontSize: "0.95rem" }}>
                        Incorrect password entered. Access to Settings is restricted.
                    </p>
                    <button
                        onClick={() => {
                            setAccessDenied(false);
                        }}
                        style={{
                            marginTop: "20px",
                            padding: "8px 20px",
                            backgroundColor: "var(--gold-primary, #c5a028)",
                            color: "#000",
                            border: "none",
                            borderRadius: "4px",
                            fontWeight: "600",
                            cursor: "pointer"
                        }}
                    >
                        Try Again
                    </button>
                </div>
            </div>
        );
    }

    return (
        <SettingsAccessPopup
            isOpen={true}
            onSuccess={() => {
                setVerified(true);
            }}
            onCancel={() => {
                setAccessDenied(true);
            }}
        />
    );
}
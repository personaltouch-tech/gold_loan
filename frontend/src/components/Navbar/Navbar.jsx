import React, { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useNavigate, NavLink, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import "./Navbar.css";

export default function Navbar({
    onAddNewCustomer,
    onCreateLocker,
    onSecurityAction,
    navLinks
}) {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const { t, i18n } = useTranslation();
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    const defaultNavLinks = [
        { label: t("navbar.dashboard"), path: "/dashboard" },
        { label: t("navbar.riskAssessment", "Risk Assessment"), path: "/risk-assessment" },
        { label: t("navbar.settings"), path: "/settings" },
        { label: t("navbar.unsecuredLoan"), path: "/unsecured-loan" }
    ];

    const linksToRender = navLinks || defaultNavLinks;

    return (
        <header className="obsidian-navbar-wrapper">
            <div className="obsidian-navbar-container">
                {/* First Row: Logo on Left, User & Action Controls on Right */}
                <div className="obsidian-navbar-top-row">
                    {/* Brand / Logo (Left) */}
                    <div className="obsidian-brand-group">
                        <div className="obsidian-logo-hex">
                            <span className="logo-sparkle">✦</span>
                        </div>
                        <div className="brand-text-container">
                            <h1 className="obsidian-title">{t("navbar.title")}</h1>
                            <span className="obsidian-subtitle-tag">EXECUTIVE SUITE v2.0</span>
                        </div>
                    </div>

                    {/* Actions Cluster (Right): User, Lock, Language, Logout */}
                    <div className="obsidian-actions-cluster">
                        <div className="user-obsidian-card">
                            <span className="pulse-indicator"></span>
                            <span className="user-label">{user}</span>
                        </div>

                        {onCreateLocker && (
                            <button
                                onClick={() => onSecurityAction({ action: "LOCKER_OPEN" })}
                                className="obsidian-btn obsidian-btn-gold"
                            >
                                + {t("navbar.createLocker")}
                            </button>
                        )}

                        {onAddNewCustomer && (
                            <button
                                onClick={() => {
                                    if (onSecurityAction) {
                                        onSecurityAction({ action: "ADD_CUSTOMER" });
                                    } else {
                                        onAddNewCustomer();
                                    }
                                }}
                                className="obsidian-btn obsidian-btn-gold"
                            >
                                + {t("navbar.addNewCustomer")}
                            </button>
                        )}

                        <button
                            onClick={() => navigate("/calculator", { state: { lockedFrom: location.pathname } })}
                            className="obsidian-btn obsidian-btn-icon"
                            title={t("navbar.lock")}
                        >
                            🔒
                        </button>

                        <select
                            className="obsidian-lang-dropdown"
                            onChange={(e) => {
                                i18n.changeLanguage(e.target.value);
                                localStorage.setItem("app_lang", e.target.value);
                            }}
                            value={i18n.language}
                        >
                            <option value="en">EN</option>
                            <option value="hi">HI</option>
                            <option value="gu">GU</option>
                        </select>

                        <button
                            onClick={() => {
                                logout();
                                navigate("/");
                            }}
                            className="obsidian-btn obsidian-btn-logout"
                        >
                            {t("navbar.logout")}
                        </button>

                        <button
                            className="obsidian-menu-trigger"
                            onClick={() => setMobileMenuOpen(prev => !prev)}
                        >
                            ☰
                        </button>
                    </div>
                </div>

                {/* Second Row: Navigation Links Bar */}
                <div className="obsidian-navbar-tabs-row">
                    <nav className="obsidian-nav-tabs">
                        {linksToRender.map((link, idx) => (
                            <NavLink
                                key={idx}
                                to={link.path}
                                className={({ isActive }) =>
                                    `obsidian-tab ${isActive ? "active" : ""}`
                                }
                            >
                                <span className="tab-label">{link.label}</span>
                                <span className="active-glow-bar"></span>
                            </NavLink>
                        ))}
                    </nav>
                </div>
            </div>

            {/* Mobile Navigation Panel */}
            {mobileMenuOpen && (
                <div className="obsidian-mobile-drawer">
                    {linksToRender.map((link, idx) => (
                        <NavLink
                            key={idx}
                            to={link.path}
                            onClick={() => setMobileMenuOpen(false)}
                            className={({ isActive }) =>
                                `obsidian-mobile-link ${isActive ? "active" : ""}`
                            }
                        >
                            {link.label}
                        </NavLink>
                    ))}
                </div>
            )}
        </header>
    );
}
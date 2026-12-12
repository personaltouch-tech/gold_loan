import React, { useState, useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import { useNavigate, NavLink, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../context/ThemeContext";
import { getDailySnapshotApi } from "../../service/customerService";
import { dataCache } from "../../service/dataCache";
import { prefetchRoute, scheduleIdlePrefetch } from "../../routes/routePrefetch";
import "./Navbar.css";

export default function Navbar({
    onAddNewCustomer,
    onCreateLocker,
    onSecurityAction,
    navLinks
}) {
    const { user, logout, simulationDate } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const { t, i18n } = useTranslation();
    const { theme, toggleTheme } = useTheme();
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [riskyCount, setRiskyCount] = useState(() => {
        try {
            const cached = dataCache.get(`daily_snapshot_${simulationDate || "default"}`);
            if (cached) {
                return (cached.original_risky_gold_item?.length || 0) + (cached.original_risky_silver_item?.length || 0) + (cached.original_risky_gold_silver_item?.length || 0);
            }
        } catch {
            // ignore cache error
        }
        return 0;
    });

    useEffect(() => {
        scheduleIdlePrefetch();
        let isMounted = true;
        const fetchRiskyCount = async () => {
            try {
                const data = await getDailySnapshotApi(simulationDate);
                if (isMounted && data) {
                    const goldCount = data.original_risky_gold_item?.length || 0;
                    const silverCount = data.original_risky_silver_item?.length || 0;
                    const goldSilverCount = data.original_risky_gold_silver_item?.length || 0;
                    setRiskyCount(goldCount + silverCount + goldSilverCount);
                }
            } catch (err) {
                console.error("Failed to fetch risky count for navbar badge:", err);
            }
        };
        fetchRiskyCount();
        return () => {
            isMounted = false;
        };
    }, [simulationDate]);

    const defaultNavLinks = [
        { label: t("navbar.dashboard"), path: "/dashboard", shortcut: "1" },
        { label: t("navbar.analytics", "Investment Analytics"), path: "/analytics", shortcut: "2" },
        { label: t("navbar.riskAssessment", "Risk Assessment"), path: "/risk-assessment", badge: riskyCount, shortcut: "3" },
        { label: t("navbar.settings"), path: "/settings", shortcut: "4" },
        { label: t("navbar.unsecuredLoan"), path: "/unsecured-loan", shortcut: "5" },
        { label: t("navbar.lockers", "Lockers"), path: "/lockers", shortcut: "6" }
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

                    {/* Actions Cluster (Right): User, Lock, Theme, Language, Logout */}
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
                                id="nav-add-customer-btn"
                                data-action="add-customer"
                                onClick={() => {
                                    if (onSecurityAction) {
                                        onSecurityAction({ action: "ADD_CUSTOMER" });
                                    } else {
                                        onAddNewCustomer();
                                    }
                                }}
                                className="obsidian-btn obsidian-btn-gold"
                                title={`${t("navbar.addNewCustomer")} (Ctrl + C)`}
                            >
                                + {t("navbar.addNewCustomer")}
                                <span className="nav-shortcut-pill">Ctrl+C</span>
                            </button>
                        )}

                        <button
                            onClick={toggleTheme}
                            className="obsidian-btn obsidian-btn-icon obsidian-theme-toggle"
                            title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
                            aria-label="Toggle theme"
                        >
                            {theme === "dark" ? "☀️" : "🌙"}
                        </button>

                        <button
                            onClick={() => navigate("/calculator", { state: { lockedFrom: location.pathname } })}
                            className="obsidian-btn obsidian-btn-icon"
                            title={`${t("navbar.lock")} (Ctrl + L)`}
                            aria-label="Lock screen"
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
                            aria-label="Toggle mobile menu"
                        >
                            {mobileMenuOpen ? "✕" : "☰"}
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
                                onMouseEnter={() => prefetchRoute(link.path, simulationDate)}
                                onFocus={() => prefetchRoute(link.path, simulationDate)}
                                className={({ isActive }) =>
                                    `obsidian-tab ${isActive ? "active" : ""}`
                                }
                                title={link.shortcut ? `${link.label} (${link.shortcut})` : link.label}
                            >
                                <span className="tab-label">{link.label}</span>
                                {link.shortcut && (
                                    <span className="nav-tab-shortcut-badge">{link.shortcut}</span>
                                )}
                                {Boolean(link.badge) && (
                                    <span className="navbar-risk-badge">{link.badge}</span>
                                )}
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
                            <span className="mobile-link-label">{link.label}</span>
                            {Boolean(link.badge) && (
                                <span className="navbar-risk-badge mobile-badge">{link.badge}</span>
                            )}
                        </NavLink>
                    ))}
                </div>
            )}
        </header>
    );
}
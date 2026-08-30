import React, { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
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
    const { theme, toggleTheme } = useTheme();
    const navigate = useNavigate();
    const location = useLocation();
    const { t, i18n } = useTranslation();
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    const defaultNavLinks = [
        {
            label: t("navbar.dashboard"),
            path: "/dashboard"
        },
        {
            label: t("navbar.settings"),
            path: "/settings"
        },
        {
            label: t("navbar.unsecuredLoan"),
            path: "/unsecured-loan"
        }
    ];

    const linksToRender = navLinks || defaultNavLinks;

    return (
        <header className="dashboard-header nav-component">

            <div className="header-info">
                <div className="title-row">
                    <h1 className="dashboard-title">
                        {t("navbar.title")}
                    </h1>

                    <button
                        className="mobile-menu-toggle"
                        onClick={() => setMobileMenuOpen(prev => !prev)}
                        aria-label="Toggle Navigation Menu"
                    >
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            {mobileMenuOpen ? (
                                <line x1="18" y1="6" x2="6" y2="18"></line>
                            ) : (
                                <line x1="3" y1="12" x2="21" y2="12"></line>
                            )}
                            {mobileMenuOpen ? (
                                <line x1="6" y1="6" x2="18" y2="18"></line>
                            ) : (
                                <>
                                    <line x1="3" y1="6" x2="21" y2="6"></line>
                                    <line x1="3" y1="18" x2="21" y2="18"></line>
                                </>
                            )}
                        </svg>
                    </button>
                </div>

                <div className={`nav-collapse ${mobileMenuOpen ? "mobile-open" : ""}`}>
                    <nav className="nav-navigation-links">
                        {linksToRender.map((link, idx) => (
                            <NavLink
                                key={idx}
                                to={link.path}
                                onClick={() => setMobileMenuOpen(false)}
                                className={({ isActive }) =>
                                    `nav-link ${isActive
                                        ? "nav-link-active"
                                        : ""
                                    }`
                                }
                            >
                                {link.label}
                            </NavLink>
                        ))}
                    </nav>

                    <p className="user-profile">
                        {t("navbar.loggedInAs")}{" "}
                        <strong className="username">
                            {user}
                        </strong>
                    </p>
                </div>
            </div>

            <div className={`header-actions ${mobileMenuOpen ? "mobile-actions-open" : ""}`}>

                {onCreateLocker && (
                    <button
                        onClick={() => {
                            setMobileMenuOpen(false);
                            onSecurityAction({
                                action: "LOCKER_OPEN"
                            });
                        }}
                        className="btn btn-add"
                    >
                        <span className="btn-icon">
                            +
                        </span>
                        {t("navbar.createLocker")}
                    </button>
                )}

                {onAddNewCustomer && (
                    <button
                        onClick={() => {
                            setMobileMenuOpen(false);
                            if (onSecurityAction) {
                                onSecurityAction({
                                    action: "ADD_CUSTOMER"
                                });
                            } else {
                                onAddNewCustomer();
                            }
                        }}
                        className="btn btn-add"
                    >
                        <span className="btn-icon">+</span>
                        {t("navbar.addNewCustomer")}
                    </button>
                )}

                <button
                    onClick={() => {
                        setMobileMenuOpen(false);
                        navigate("/calculator", { state: { lockedFrom: location.pathname } });
                    }}
                    className="btn-lock"
                    title="Lock Screen"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="btn-icon">
                        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                    {t("navbar.lock")}
                </button>

                <select
                    className="lang-select"
                    onChange={(e) => {
                        i18n.changeLanguage(e.target.value);
                        localStorage.setItem("app_lang", e.target.value);
                    }}
                    value={i18n.language}
                >
                    <option value="en">English</option>
                    <option value="hi">हिंदी (Hindi)</option>
                    <option value="gu">ગુજરાતી (Gujarati)</option>
                </select>

                <button
                    onClick={() => {
                        setMobileMenuOpen(false);
                        logout();
                        navigate("/");
                    }}
                    className="btn btn-logout"
                >
                    {t("navbar.logout")}
                </button>
            </div>

        </header>
    );
}
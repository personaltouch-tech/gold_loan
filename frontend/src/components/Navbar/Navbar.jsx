import React from "react";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { useNavigate, NavLink, useLocation } from "react-router-dom";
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

    const defaultNavLinks = [
        {
            label: "Dashboard",
            path: "/dashboard"
        },
        {
            label: "Settings",
            path: "/settings"
        }
    ];



    const linksToRender = navLinks || defaultNavLinks;

    return (
        <header className="dashboard-header nav-component">

            <div className="header-info">

                <h1 className="dashboard-title">
                    Gold Loan Risk Management
                </h1>

                <nav className="nav-navigation-links">

                    {linksToRender.map((link, idx) => (
                        <NavLink
                            key={idx}
                            to={link.path}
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
                    Logged in as:{" "}
                    <strong className="username">
                        {user}
                    </strong>
                </p>

            </div>

            <div className="header-actions">

                {onCreateLocker && (
                    <button
                        onClick={() => onSecurityAction({
                            action: "LOCKER_OPEN"
                        })}
                        className="btn btn-add"
                    >
                        <span className="btn-icon">
                            +
                        </span>
                        Create Locker
                    </button>
                )}

                {onAddNewCustomer && (
                    <button
                        onClick={() => {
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
                        Add New Customer
                    </button>
                )}

                <button
                    onClick={() => {
                        navigate("/calculator", { state: { lockedFrom: location.pathname } });
                    }}
                    className="btn-lock"
                    title="Lock Screen"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="btn-icon">
                        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                    Lock
                </button>

                <button
                    onClick={() => {
                        logout();
                        navigate("/");
                    }}
                    className="btn btn-logout"
                >
                    Logout
                </button>
            </div>

        </header>
    );
}
import React from "react";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { useNavigate, NavLink } from "react-router-dom";
import "./Navbar.css";

export default function Navbar({
    onAddNewCustomer,
    navLinks,
    onSecurityAction
}) {
    const { user, logout } = useAuth();
    const { theme, toggleTheme } = useTheme();
    const navigate = useNavigate();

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
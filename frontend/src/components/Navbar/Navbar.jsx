import React, { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useNavigate, NavLink } from "react-router-dom";
import SettingsAccessPopup from "../SettingsAccessPopup/SettingsAccessPopup";
import "./Navbar.css";

export default function Navbar({
    onAddNewCustomer,
    navLinks
}) {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    const [showSettingsAccess, setShowSettingsAccess] =
        useState(false);

    const defaultNavLinks = [
        {
            label: "Dashboard",
            path: "/dashboard"
        },
        {
            label: "Settings",
            path: "/settings",
            protected: true
        }
    ];

    const linksToRender = navLinks || defaultNavLinks;

    const handleNavigation = (link) => {
        if (link.protected && link.path === "/settings") {
            setShowSettingsAccess(true);
            return;
        }

        navigate(link.path);
    };

    return (
        <>
            <header className="dashboard-header nav-component">

                <div className="header-info">

                    <h1 className="dashboard-title">
                        Gold Loan Risk Management
                    </h1>

                    <nav className="nav-navigation-links">

                        {linksToRender.map((link, idx) => {

                            // Protected Settings button
                            if (link.protected) {
                                return (
                                    <button
                                        key={idx}
                                        type="button"
                                        onClick={() =>
                                            handleNavigation(link)
                                        }
                                        className="nav-link"
                                        style={{
                                            background: "none",
                                            border: "none",
                                            cursor: "pointer",
                                            font: "inherit"
                                        }}
                                    >
                                        {link.label}
                                    </button>
                                );
                            }

                            // Normal navigation
                            return (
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
                            );
                        })}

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
                            onClick={onAddNewCustomer}
                            className="btn btn-add"
                        >
                            <span className="btn-icon">
                                +
                            </span>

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

            {/* Settings verification popup */}
            <SettingsAccessPopup
                isOpen={showSettingsAccess}

                onSuccess={() => {
                    setShowSettingsAccess(false);
                    navigate("/settings");
                }}

                onCancel={() => {
                    setShowSettingsAccess(false);
                }}
            />
        </>
    );
}
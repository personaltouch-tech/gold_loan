import React from "react";
import "./Footer.css";

export default function Footer() {
    return (
        <footer className="footer-container">
            <div className="footer-content">
                <p className="footer-copyright">
                    © {new Date().getFullYear()} Gold Loan Risk Management System. All rights reserved.
                </p>
                <div className="footer-links">
                    <span className="footer-tag">Secure Enterprise Risk Engine</span>
                </div>
            </div>
        </footer>
    );
}

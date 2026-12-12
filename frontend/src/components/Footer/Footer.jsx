import React from "react";
import { useTranslation } from "react-i18next";
import "./Footer.css";

export default function Footer() {
    const { t } = useTranslation();
    return (
        <footer className="footer-container">
            <div className="footer-content">
                <p className="footer-copyright">
                    © {new Date().getFullYear()} {t("footer.rights", "Gold Loan Risk Management System. All rights reserved.")}
                </p>
                <div className="footer-links">
                    <span className="footer-tag">{t("footer.poweredBy", "Power By SystemNirmata")}</span>
                </div>
            </div>
        </footer>
    );
}

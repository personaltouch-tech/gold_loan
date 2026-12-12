import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import API, { loginApi } from "../../service/api";
import { getSecuritySettingsApi } from "../../service/securityApi";
import { prefetchRoute } from "../../routes/routePrefetch";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { useTranslation } from "react-i18next";
import "./Login.css";

const getTodayString = () => {
  const d = new Date();
  const month = '' + (d.getMonth() + 1);
  const day = '' + d.getDate();
  const year = d.getFullYear();
  return [year, month.padStart(2, '0'), day.padStart(2, '0')].join('-');
};

export default function Login() {
  const [formData, setFormData] = useState({
    username: "",
    password: "",
    today_gold_rate: "",
    today_silver_rate: "",
    simulation_date: getTodayString()
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false); // Added loading state
  const submitLockRef = useRef(false);
  const [showPassword, setShowPassword] = useState(false);
  const { login } = useAuth();
  const { setTheme } = useTheme();
  const navigate = useNavigate();
  const { t } = useTranslation();

  useEffect(() => {
    if (setTheme) {
      setTheme("light");
    }
    document.documentElement.setAttribute("data-theme", "light");
    localStorage.setItem("app_theme", "light");

    // Wake up backend container on mount
    API.get("/").catch(() => {
      // Quietly ignore if offline; request wakes container
    });
    // Preload Dashboard chunk while user enters credentials
    prefetchRoute("/dashboard");
  }, [setTheme]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitLockRef.current) return;
    submitLockRef.current = true;
    setError("");
    setLoading(true); // Start loading state

    try {
      const payload = {
        username: formData.username,
        password: formData.password,
        today_gold_rate: parseFloat(formData.today_gold_rate),
        today_silver_rate: parseFloat(formData.today_silver_rate),
        simulation_date: formData.simulation_date
      };

      const res = await loginApi(payload);

      login(res);
      getSecuritySettingsApi().catch(() => { });

      setTheme("light");
      localStorage.setItem("app_theme", "light");

      navigate("/dashboard");

    } catch (err) {
      setError(
        err.response?.data?.detail ||
        "Login failed. Server is starting up, please try again in a few seconds."
      );
    } finally {
      submitLockRef.current = false;
      setLoading(false); // Stop loading state
    }
  };

  return (
    <div className="login-page-container">
      {/* Fullscreen Gold Loan Background Layer */}
      <div className="fullscreen-bg-wrapper">
        <img
          src="/gold_loan_vault.jpg"
          alt="Gold Loan Bullion and Valuation"
          className="fullscreen-bg-image"
        />
        <div className="fullscreen-bg-scrim"></div>
      </div>

      {/* Left Section: Branding & Trust */}
      <div className="branding-section">
        <div className="branding-logo-wrapper">
          <div className="branding-logo-icon">M</div>
          <div className="branding-logo-text-group">
            <div className="branding-logo-text">{t("login.brandTitle")}</div>
            <div className="branding-logo-sub">PRECISION APPRAISAL & VAULT</div>
          </div>
        </div>

        <div className="branding-hero-content">
          <h1 className="branding-hero-title">
            <span>{t("login.heroTitle1")}</span>
            <span className="gold-text-highlight">{t("login.heroTitle2")}</span>
          </h1>
          <p className="branding-hero-subtitle">
            {t("login.heroSubtitle")}
          </p>
        </div>

        <div className="branding-footer">
          <div className="system-status">
            <span className="status-live-pulse"></span>
            <svg viewBox="0 0 24 24" className="status-shield-icon">
              <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-2 16l-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z" />
            </svg>
            {t("login.systemSecure")}
          </div>
        </div>
      </div>

      {/* Right Section: Translucent Frosted Glass Login Panel */}
      <div className="login-section">
        <div className="login-card">
          <div className="login-header">
            <div className="login-brand-crest">
              <span className="crest-line"></span>
              <span className="login-title-prefix">{t("login.prefix")}</span>
              <span className="crest-line"></span>
            </div>
            <h2 className="login-title">{t("login.signIn")}</h2>
            <p className="login-greeting">Please authenticate to access the vault system</p>
          </div>

          {error && (
            <div className="error-banner">
              <span className="error-icon">⚠️</span>
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="form-elements">
            {/* Username Field */}
            <div className="login-field-box">
              <label htmlFor="username" className="login-field-label">
                <svg className="field-icon" viewBox="0 0 24 24">
                  <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                </svg>
                {t("login.username")}
              </label>
              <div className="login-input-wrapper">
                <input
                  type="text"
                  name="username"
                  id="username"
                  placeholder="Enter username"
                  value={formData.username}
                  onChange={handleChange}
                  className="login-input-field"
                  disabled={loading}
                  required
                />
              </div>
            </div>

            {/* Password Field */}
            <div className="login-field-box">
              <label htmlFor="password" className="login-field-label">
                <svg className="field-icon" viewBox="0 0 24 24">
                  <path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z" />
                </svg>
                {t("login.password")}
              </label>
              <div className="login-input-wrapper">
                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  id="password"
                  placeholder="Enter password"
                  value={formData.password}
                  onChange={handleChange}
                  className="login-input-field"
                  disabled={loading}
                  required
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <svg viewBox="0 0 24 24">
                      <path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24">
                      <path d="M12 7c2.76 0 5 2.24 5 5 0 .65-.13 1.26-.36 1.83l2.92 2.92c1.51-1.26 2.7-2.89 3.43-4.75-1.73-4.39-6-7.5-11-7.5-1.4 0-2.74.25-3.98.7l2.16 2.16C10.74 7.13 11.35 7 12 7zM2 4.27l2.28 2.28.46.46C3.08 8.3 1.78 10.02 1 12c1.73 4.39 6 7.5 11 7.5 2.2 0 4.27-.61 6.04-1.66l.46.46 2.28 2.28 1.27-1.27L3.27 3 2 4.27zM12 17c-2.76 0-5-2.24-5-5 0-.77.18-1.5.49-2.14l1.57 1.57c-.03.18-.06.37-.06.57 0 1.66 1.34 3 3 3 .2 0 .39-.03.57-.06l1.57 1.57c-.64.31-1.37.49-2.14.49zm-.45-8.54l3.99 3.99c-.06-.8-.38-1.52-.92-2.06-.54-.54-1.26-.86-2.06-.92-.01-.01-.01-.01-.01-.01z" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {/* Rates Grid */}
            <div className="login-rates-grid">
              <div className="gold-rate-card">
                <div className="gold-rate-header">
                  <h3 className="gold-rate-title">
                    <svg viewBox="0 0 24 24">
                      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 17h-2v-2h2v2zm2.07-7.75l-.9.92C13.45 12.9 13 13.5 13 15h-2v-.5c0-1.1.45-2.1 1.17-2.83l1.24-1.26c.37-.36.59-.86.59-1.41 0-1.1-.9-2-2-2s-2 .9-2 2H7c0-2.76 2.24-5 5-5s5 2.24 5 5c0 1.04-.42 1.99-1.07 2.75z" />
                    </svg>
                    {t("Enter Gold Rate")}
                  </h3>
                </div>
                <div className="gold-rate-input-group">
                  <input
                    type="number"
                    name="today_gold_rate"
                    id="today_gold_rate"
                    value={formData.today_gold_rate}
                    onChange={handleChange}
                    className="gold-rate-input"
                    placeholder="0.00"
                    disabled={loading}
                    required
                  />
                </div>
              </div>

              <div className="gold-rate-card">
                <div className="gold-rate-header">
                  <h3 className="gold-rate-title">
                    <svg viewBox="0 0 24 24">
                      <path d="M12 17c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm6-9h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zM9 6c0-1.66 1.34-3 3-3s3 1.34 3 3v2H9V6z" />
                    </svg>
                    {t("Enter Silver Rate")}
                  </h3>
                </div>
                <div className="gold-rate-input-group">
                  <input
                    type="number"
                    name="today_silver_rate"
                    id="today_silver_rate"
                    value={formData.today_silver_rate}
                    onChange={handleChange}
                    className="gold-rate-input"
                    placeholder="0.00"
                    disabled={loading}
                    required
                  />
                </div>
              </div>
            </div>

            {/* Simulation / Today's Date Card */}
            <div className="gold-rate-card date-compact-card">
              <div className="gold-rate-header">
                <h3 className="gold-rate-title">
                  <svg viewBox="0 0 24 24" className="gold-icon-svg">
                    <path d="M19 4h-1V2h-2v2H8V2H6v2H5c-1.11 0-1.99.9-1.99 2L3 20c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V10h14v10zm0-12H5V6h14v2zm-7 5H7v2h5v-2z" />
                  </svg>
                  {t("login.simulationDate")}
                </h3>
              </div>
              <div className="gold-rate-input-group">
                <input
                  type="date"
                  name="simulation_date"
                  id="simulation_date"
                  value={formData.simulation_date}
                  onChange={handleChange}
                  className="simulation-date-input"
                  disabled={loading}
                  required
                />
              </div>
            </div>

            <button type="submit" className="submit-btn" disabled={loading}>
              <span>{loading ? "Connecting to Vault..." : t("login.loginBtn")}</span>
              <svg viewBox="0 0 24 24" className="submit-arrow-icon">
                <path d="M5 12h14M12 5l7 7-7 7" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
              </svg>
            </button>

            <div className="login-card-footer">
              <svg viewBox="0 0 24 24" className="footer-lock-icon">
                <path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z" />
              </svg>
              <span>Bank-Grade 256-Bit SSL Encrypted Session</span>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
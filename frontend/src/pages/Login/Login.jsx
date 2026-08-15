import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { loginApi } from "../../service/api";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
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
    const [showPassword, setShowPassword] = useState(false);
    const { login } = useAuth();
    const { theme, toggleTheme } = useTheme();
    const navigate = useNavigate();

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };
    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");

        try {
            const payload = {
                username: formData.username,
                password: formData.password,

                today_gold_rate: parseFloat(
                    formData.today_gold_rate
                ),

                today_silver_rate: parseFloat(
                    formData.today_silver_rate
                ),

                simulation_date: formData.simulation_date
            };

            const res = await loginApi(payload);

            login(res);

            navigate("/dashboard");

        } catch (err) {
            setError(
                err.response?.data?.detail ||
                "Login failed. Check server."
            );
        }
    };
    return (
        <div className="login-page-container">
            {/* Left Section: Aesthetic Brand Panel */}
            <div className="branding-section">
                <div className="branding-logo-wrapper">
                    <div className="branding-logo-icon">A</div>
                    <div className="branding-logo-text">AURUM SYSTEM</div>
                </div>

                <div className="branding-hero-content">
                    <h1 className="branding-hero-title">
                        <span>Securing Wealth,</span>
                        <span>Empowering Growth.</span>
                    </h1>
                    <p className="branding-hero-subtitle">
                        Access our premium gold loan and appraisal management platform. Built with security, transparency, and integrity.
                    </p>
                </div>

                <div className="branding-footer">
                    <div className="system-status">System Secure v1.0</div>
                </div>
            </div>

            {/* Right Section: Login Panel */}
            <div className="login-section">
                <div className="bg-glow-circle"></div>
                <div className="bg-glow-circle-2"></div>

                <div className="login-card">
                    <div className="login-header" style={{ position: "relative" }}>
                        <button
                            type="button"
                            onClick={toggleTheme}
                            className="theme-toggle-login-btn"
                            title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
                        >
                            {theme === "dark" ? "☀️ Light" : "🌙 Dark"}
                        </button>
                        <span className="login-title-prefix">Jewelry Appraisal & Loans</span>
                        <h2 className="login-title">Sign In</h2>
                    </div>

                    {error && (
                        <div className="error-banner">
                            <span className="error-icon">⚠️</span>
                            <span>{error}</span>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="form-elements">
                        {/* Username Field */}
                        <div className="form-group">
                            <input
                                type="text"
                                name="username"
                                id="username"
                                placeholder=""
                                value={formData.username}
                                onChange={handleChange}
                                className="input-field"
                                required
                            />
                            <label htmlFor="username" className="input-label">
                                Username
                            </label>
                        </div>

                        {/* Password Field */}
                        <div className="form-group">
                            <div className="password-input-wrapper">
                                <input
                                    type={showPassword ? "text" : "password"}
                                    name="password"
                                    id="password"
                                    placeholder=" "
                                    value={formData.password}
                                    onChange={handleChange}
                                    className="input-field"
                                    required
                                />
                                <label htmlFor="password" className="input-label">
                                    Password
                                </label>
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

                        {/* Today's Gold Rate (Highlighted Gilded Card) */}
                        <div className="gold-rate-card">
                            <div className="gold-rate-header">
                                <h3 className="gold-rate-title">
                                    <svg viewBox="0 0 24 24">
                                        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 17h-2v-2h2v2zm2.07-7.75l-.9.92C13.45 12.9 13 13.5 13 15h-2v-.5c0-1.1.45-2.1 1.17-2.83l1.24-1.26c.37-.36.59-.86.59-1.41 0-1.1-.9-2-2-2s-2 .9-2 2H7c0-2.76 2.24-5 5-5s5 2.24 5 5c0 1.04-.42 1.99-1.07 2.75z" />
                                    </svg>
                                    Confirm Password
                                </h3>
                            </div>
                            <div className="gold-rate-input-group">
                                <input
                                    type="text"
                                    name="today_gold_rate"
                                    id="today_gold_rate"
                                    value={formData.today_gold_rate}
                                    onChange={handleChange}
                                    className="gold-rate-input"
                                    required
                                />
                            </div>
                        </div>
                        <div className="gold-rate-card" style={{ marginTop: "1rem" }}>
                            <div className="gold-rate-header">
                                <h3 className="gold-rate-title">
                                    Enter 4 digit Otp
                                </h3>
                            </div>

                            <div className="gold-rate-input-group">
                                <input
                                    type="number"
                                    name="today_silver_rate"
                                    value={formData.today_silver_rate}
                                    onChange={handleChange}
                                    className="gold-rate-input"
                                    placeholder=""
                                    required
                                />
                            </div>
                        </div>
                        {/* Simulation / Today's Date Card */}
                        <div className="gold-rate-card" style={{ marginTop: "1rem" }}>
                            <div className="gold-rate-header">
                                <h3 className="gold-rate-title">
                                    <svg viewBox="0 0 24 24" style={{ fill: "#eab308", marginRight: "8px", width: "20px", height: "20px" }}>
                                        <path d="M19 4h-1V2h-2v2H8V2H6v2H5c-1.11 0-1.99.9-1.99 2L3 20c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V10h14v10zm0-12H5V6h14v2zm-7 5H7v2h5v-2z" />
                                    </svg>
                                    Simulation / Today's Date
                                </h3>
                            </div>
                            <div className="gold-rate-input-group" style={{ paddingLeft: "8px" }}>
                                <input
                                    type="date"
                                    name="simulation_date"
                                    id="simulation_date"
                                    value={formData.simulation_date}
                                    onChange={handleChange}
                                    style={{
                                        background: "transparent",
                                        border: "none",
                                        color: "#fff",
                                        width: "100%",
                                        fontSize: "1.1rem",
                                        outline: "none",
                                        padding: "8px 0"
                                    }}
                                    required
                                />
                            </div>
                        </div>

                        <button type="submit" className="submit-btn">
                            Login & Start Session
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
}
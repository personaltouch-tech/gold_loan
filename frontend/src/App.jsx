import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import ProtectedRoute from "./routes/ProtectedRoute";

import Login from "./pages/Login/Login.jsx";
const Dashboard = lazy(() => import("./pages/Dashboard/Dashboard.jsx"));
const Settings = lazy(() => import("./pages/Settings/Settings.jsx"));
const SecureFolder = lazy(() => import("./pages/SecureFolder/SecureFolder.jsx"));
const AllRecords = lazy(() => import("./pages/AllRecords/AllRecords.jsx"));
const GoldCalculator = lazy(() => import("./pages/GoldCalculator/GoldCalculator.jsx"));
const UnsecuredLoan = lazy(() => import("./pages/UnsecuredLoan/UnsecuredLoan.jsx"));
const Lockers = lazy(() => import("./pages/Lockers/Lockers.jsx"));
const RiskAssessment = lazy(() => import("./pages/RiskAssessment/RiskAssessment.jsx"));
const Analytics = lazy(() => import("./pages/Analytics/Analytics.jsx"));

import SettingsAccessRoute from "./components/SettingsAccessRoute/SettingsAccessRoute";
import KeyboardShortcuts from "./components/Common/KeyboardShortcuts";

const PageLoader = () => (
    <div style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "var(--bg-main, #060606)",
        color: "var(--gold-primary, #d4af37)",
        fontFamily: "Inter, sans-serif",
        fontSize: "0.85rem",
        letterSpacing: "0.5px"
    }}>
        <div style={{ textAlign: "center" }}>
            <div style={{
                width: "26px",
                height: "26px",
                border: "2px solid rgba(212, 175, 55, 0.2)",
                borderTop: "2px solid #d4af37",
                borderRadius: "50%",
                animation: "spin 0.7s linear infinite",
                margin: "0 auto 10px auto"
            }} />
            <span>Loading module...</span>
        </div>
    </div>
);

export default function App() {
    return (
        <ThemeProvider>
            <AuthProvider>
                <BrowserRouter>
                    <KeyboardShortcuts />
                    <Suspense fallback={<PageLoader />}>
                        <Routes>
                            {/* Default Landing Route: Login */}
                            <Route path="/" element={<Login />} />

                            {/* Protected Routes */}
                            <Route element={<ProtectedRoute />}>
                                <Route path="/calculator" element={<GoldCalculator />} />
                                <Route path="/dashboard" element={<Dashboard />} />
                                <Route path="/analytics" element={<Analytics />} />
                                <Route path="/risk-assessment" element={<RiskAssessment />} />
                                <Route path="/secure-folder" element={<SecureFolder />} />
                                <Route path="/all-records" element={<AllRecords />} />
                                <Route path="/unsecured-loan" element={<UnsecuredLoan />} />
                                <Route path="/unsecured" element={<Navigate to="/unsecured-loan" replace />} />
                                <Route path="/lockers" element={<Lockers />} />
                                <Route element={<SettingsAccessRoute />}>
                                    <Route path="/settings" element={<Settings />} />
                                </Route>
                            </Route>

                            {/* Fallback */}
                            <Route path="*" element={<Navigate to="/" replace />} />
                        </Routes>
                    </Suspense>
                </BrowserRouter>
            </AuthProvider>
        </ThemeProvider>
    );
}
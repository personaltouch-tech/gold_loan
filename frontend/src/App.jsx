import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import ProtectedRoute from "./routes/ProtectedRoute";

import Login from "./pages/Login/Login.jsx";
import Dashboard from "./pages/Dashboard/Dashboard.jsx";
import Settings from "./pages/Settings/Settings.jsx";
import SecureFolder from "./pages/SecureFolder/SecureFolder.jsx";
import AllRecords from "./pages/AllRecords/AllRecords.jsx";
import GoldCalculator from "./pages/GoldCalculator/GoldCalculator.jsx";
import UnsecuredLoan from "./pages/UnsecuredLoan/UnsecuredLoan.jsx";
import RiskAssessment from "./pages/RiskAssessment/RiskAssessment.jsx";
import Analytics from "./pages/Analytics/Analytics.jsx";
import SettingsAccessRoute from "./components/SettingsAccessRoute/SettingsAccessRoute";
import KeyboardShortcuts from "./components/Common/KeyboardShortcuts";

export default function App() {
    return (
        <ThemeProvider>
            <AuthProvider>
                <BrowserRouter>
                    <KeyboardShortcuts />
                    <Routes>
                        {/* Default Landing Route: Calculator acts as Security Cover */}
                        {/* <Route path="/" element={<GoldCalculator />} /> */}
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
                            <Route element={<SettingsAccessRoute />}>
                                <Route
                                    path="/settings"
                                    element={<Settings />}
                                />
                            </Route>
                        </Route>

                        {/* Fallback to Default Calculator */}
                        <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                </BrowserRouter>
            </AuthProvider>
        </ThemeProvider>
    );
}
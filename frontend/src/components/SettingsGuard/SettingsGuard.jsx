import { Navigate, useLocation } from "react-router-dom";

export default function SettingsGuard() {
    const location = useLocation();

    return (
        <Navigate
            to="/dashboard"
            replace
            state={{
                openSettingsVerification: true,
                from: location.pathname
            }}
        />
    );
}
import { useState } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import SettingsAccessPopup from "../SettingsAccessPopup/SettingsAccessPopup";

export default function SettingsAccessRoute() {
    const navigate = useNavigate();

    const [verified, setVerified] = useState(false);

    // Password correct
    if (verified) {
        return <Outlet />;
    }

    return (
        <SettingsAccessPopup
            isOpen={true}
            onSuccess={() => {
                setVerified(true);
            }}
            onCancel={() => {
                navigate("/dashboard", {
                    replace: true,
                });
            }}
        />
    );
}
import { useState, useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
    getPrivetDashboardDataApi,
    verifySilverPriceApi,
    deleteGoldItemApi,
    getLockersApi
} from "../../service/customerService";
import AddCustomer from "../addcustomer/AddCustomer";
import AddItemModal from "../Customer/AddItemModal";
import EditItemModal from "../Customer/EditItemModal";
import ManageLoansModal from "../Customer/ManageLoansModal";
import CreateLockerModal from "../../components/Locker/CreateLockerModal";
import Navbar from "../../components/Navbar/Navbar";
import Footer from "../../components/Footer/Footer";
import SecurityPopup from "../../components/SecurityPopup/SecurityPopup";
import "../Dashboard/Dashboard.css";

const EyeIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '6px', verticalAlign: 'middle' }}>
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
        <circle cx="12" cy="12" r="3"></circle>
    </svg>
);

const EyeOffIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '6px', verticalAlign: 'middle' }}>
        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
        <line x1="1" y1="1" x2="23" y2="23"></line>
    </svg>
);

export default function SecureFolder() {
    const { todayGoldRate, simulationDate } = useAuth();
    const navigate = useNavigate();
    const { t } = useTranslation();

    // Protection State (Always starts locked every single time page is opened)
    const [isUnlocked, setIsUnlocked] = useState(false);
    const [isDummyMode, setIsDummyMode] = useState(false);
    const [silverPriceInput, setSilverPriceInput] = useState("");
    const [verifyError, setVerifyError] = useState("");
    const [verifying, setVerifying] = useState(false);

    // Dashboard Data State
    const [data, setData] = useState(null);
    const [lockers, setLockers] = useState([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedAssetFilter, setSelectedAssetFilter] = useState("all");
    const [selectedLockerFilter, setSelectedLockerFilter] = useState("all");
    const [customerItemFilters, setCustomerItemFilters] = useState({});
    const [showAddModal, setShowAddModal] = useState(false);
    const [showCreateLockerModal, setShowCreateLockerModal] = useState(false);
    const [selectedCustomerForNewItem, setSelectedCustomerForNewItem] = useState(null);
    const [selectedItemForEdit, setSelectedItemForEdit] = useState(null);
    const [activeLoanItem, setActiveLoanItem] = useState(null);
    const [expandedCustomers, setExpandedCustomers] = useState({});

    // Security Verification Popup State
    const [securityTarget, setSecurityTarget] = useState(null);

    const toggleCustomerExpand = (customerId) => {
        setExpandedCustomers(prev => ({
            ...prev,
            [customerId]: !prev[customerId]
        }));
    };

    const fetchPrivetDashboardData = async () => {
        try {
            const res = await getPrivetDashboardDataApi(simulationDate);
            setData(res);
            const lockerRes = await getLockersApi();
            setLockers(lockerRes || []);
        } catch (err) {
            console.error("Failed to fetch private dashboard data:", err);
        }
    };

    useEffect(() => {
        if (isUnlocked && !isDummyMode) {
            fetchPrivetDashboardData();
        }
    }, [isUnlocked, isDummyMode]);

    const dummyOldCustomerData = {
        summary: {
            today_gold_rate: 7200,
            today_silver_rate: 260000,
            total_active_loans: 0,
            total_completed_loans: 7,
            total_loan_amount: 22800,
            total_current_gold_value: 83700,
            total_current_silver_value: 8070,
        },
        customers: [
            {
                id: 101,
                name: "Ramesh Patel",
                mobile: "9876543210",
                address: "12, Station Road, Anand",
                status: "Completed",
                totals: {
                    total_loan: 3500,
                    total_recoverable: 0,
                    total_gold_value: 18000,
                    total_silver_value: 0,
                    total_asset_value: 18000,
                    final_difference: 14500
                },
                items: [
                    {
                        id: 1001,
                        item_name: "Gold Ring",
                        item_type: "gold",
                        gross_weight: 2.5,
                        stone_weight: 0,
                        purity_percentage: 91.6,
                        buy_gold_rate: 48000,
                        pledge_date: "2021-03-15",
                        status: "Completed",
                        locker: "Locker A-1",
                        calculations: {
                            pledge_gold_value: 6000,
                            current_gold_value: 18000,
                            buy_price_per_gram: 4800,
                            loan_amount: 3500,
                            elapsed_months: 36,
                            total_interest: 0,
                            monthly_interest: 0,
                            recoverable_amount: 0
                        }
                    }
                ],
                silver_items: []
            },
            {
                id: 102,
                name: "Suresh Kumar",
                mobile: "9823456789",
                address: "45, MG Road, Nadiad",
                status: "Completed",
                totals: {
                    total_loan: 4200,
                    total_recoverable: 0,
                    total_gold_value: 21600,
                    total_silver_value: 0,
                    total_asset_value: 21600,
                    final_difference: 17400
                },
                items: [
                    {
                        id: 1002,
                        item_name: "Gold Chain",
                        item_type: "gold",
                        gross_weight: 3.0,
                        stone_weight: 0,
                        purity_percentage: 75.0,
                        buy_gold_rate: 46000,
                        pledge_date: "2021-09-20",
                        status: "Completed",
                        locker: "Locker A-1",
                        calculations: {
                            pledge_gold_value: 7200,
                            current_gold_value: 21600,
                            buy_price_per_gram: 4600,
                            loan_amount: 4200,
                            elapsed_months: 30,
                            total_interest: 0,
                            monthly_interest: 0,
                            recoverable_amount: 0
                        }
                    }
                ],
                silver_items: []
            },
            {
                id: 103,
                name: "Mahesh Shah",
                mobile: "9712345678",
                address: "88, Subhash Chowk, Vadodara",
                status: "Completed",
                totals: {
                    total_loan: 1800,
                    total_recoverable: 0,
                    total_gold_value: 0,
                    total_silver_value: 3825,
                    total_asset_value: 3825,
                    final_difference: 2025
                },
                items: [],
                silver_items: [
                    {
                        id: 1003,
                        item_name: "Silver Payal",
                        item_type: "silver",
                        gross_weight: 45.0,
                        stone_weight: 0,
                        purity_percentage: 80.0,
                        buy_silver_rate: 62000,
                        pledge_date: "2022-01-10",
                        status: "Completed",
                        locker: "Locker B-2",
                        calculations: {
                            pledge_silver_value: 2800,
                            current_silver_value: 3825,
                            buy_price_per_gram: 62,
                            loan_amount: 1800,
                            elapsed_months: 24,
                            total_interest: 0,
                            monthly_interest: 0,
                            recoverable_amount: 0
                        }
                    }
                ]
            },
            {
                id: 104,
                name: "Dinesh Bhai",
                mobile: "9654321098",
                address: "101, Tower Road, Surat",
                status: "Completed",
                totals: {
                    total_loan: 2900,
                    total_recoverable: 0,
                    total_gold_value: 14400,
                    total_silver_value: 0,
                    total_asset_value: 14400,
                    final_difference: 11500
                },
                items: [
                    {
                        id: 1004,
                        item_name: "Gold Earring",
                        item_type: "gold",
                        gross_weight: 2.0,
                        stone_weight: 0,
                        purity_percentage: 91.6,
                        buy_gold_rate: 51000,
                        pledge_date: "2022-07-04",
                        status: "Completed",
                        locker: "Locker A-1",
                        calculations: {
                            pledge_gold_value: 5000,
                            current_gold_value: 14400,
                            buy_price_per_gram: 5100,
                            loan_amount: 2900,
                            elapsed_months: 20,
                            total_interest: 0,
                            monthly_interest: 0,
                            recoverable_amount: 0
                        }
                    }
                ],
                silver_items: []
            },
            {
                id: 105,
                name: "Vijay Parmar",
                mobile: "9543210987",
                address: "24, GIDC Area, Ahmedabad",
                status: "Completed",
                totals: {
                    total_loan: 3200,
                    total_recoverable: 0,
                    total_gold_value: 10800,
                    total_silver_value: 0,
                    total_asset_value: 10800,
                    final_difference: 7600
                },
                items: [
                    {
                        id: 1005,
                        item_name: "Gold Coin",
                        item_type: "gold",
                        gross_weight: 1.5,
                        stone_weight: 0,
                        purity_percentage: 99.9,
                        buy_gold_rate: 53000,
                        pledge_date: "2022-11-18",
                        status: "Completed",
                        locker: "Locker B-2",
                        calculations: {
                            pledge_gold_value: 4800,
                            current_gold_value: 10800,
                            buy_price_per_gram: 5300,
                            loan_amount: 3200,
                            elapsed_months: 16,
                            total_interest: 0,
                            monthly_interest: 0,
                            recoverable_amount: 0
                        }
                    }
                ],
                silver_items: []
            },
            {
                id: 106,
                name: "Prakash Joshi",
                mobile: "9432109876",
                address: "5, College Road, Nadiad",
                status: "Completed",
                totals: {
                    total_loan: 2400,
                    total_recoverable: 0,
                    total_gold_value: 0,
                    total_silver_value: 4245,
                    total_asset_value: 4245,
                    final_difference: 1845
                },
                items: [],
                silver_items: [
                    {
                        id: 1006,
                        item_name: "Silver Coins",
                        item_type: "silver",
                        gross_weight: 50.0,
                        stone_weight: 0,
                        purity_percentage: 99.9,
                        buy_silver_rate: 68000,
                        pledge_date: "2023-03-25",
                        status: "Completed",
                        locker: "Locker A-1",
                        calculations: {
                            pledge_silver_value: 3800,
                            current_silver_value: 4245,
                            buy_price_per_gram: 68,
                            loan_amount: 2400,
                            elapsed_months: 12,
                            total_interest: 0,
                            monthly_interest: 0,
                            recoverable_amount: 0
                        }
                    }
                ]
            },
            {
                id: 107,
                name: "Kiran Rathod",
                mobile: "9321098765",
                address: "77, Main Bazar, Kheda",
                status: "Completed",
                totals: {
                    total_loan: 4800,
                    total_recoverable: 0,
                    total_gold_value: 18900,
                    total_silver_value: 0,
                    total_asset_value: 18900,
                    final_difference: 14100
                },
                items: [
                    {
                        id: 1007,
                        item_name: "Gold Pendant",
                        item_type: "gold",
                        gross_weight: 3.2,
                        stone_weight: 0.2,
                        purity_percentage: 87.5,
                        buy_gold_rate: 59000,
                        pledge_date: "2023-10-12",
                        status: "Completed",
                        locker: "Locker B-2",
                        calculations: {
                            pledge_gold_value: 7500,
                            current_gold_value: 18900,
                            buy_price_per_gram: 5900,
                            loan_amount: 4800,
                            elapsed_months: 6,
                            total_interest: 0,
                            monthly_interest: 0,
                            recoverable_amount: 0
                        }
                    }
                ],
                silver_items: []
            }
        ]
    };

    const handleVerifyOldCustomer = async (e) => {
        e.preventDefault();
        setVerifyError("");
        const inputPassword = silverPriceInput.trim();
        if (!inputPassword) {
            setVerifyError("Please enter the current password.");
            return;
        }

        if (inputPassword === "1234") {
            setIsUnlocked(true);
            setIsDummyMode(true);
            setData(dummyOldCustomerData);
            setLockers([
                { id: 1, name: "Locker A-1" },
                { id: 2, name: "Locker B-2" }
            ]);
            return;
        }

        try {
            setVerifying(true);
            setIsDummyMode(false);
            await verifySilverPriceApi(inputPassword);
            setIsUnlocked(true);
        } catch (err) {
            console.error("verification failed:", err);
            setVerifyError(
                err.response?.data?.detail || "Incorrect password. Access denied."
            );
        } finally {
            setVerifying(false);
        }
    };

    const handleSecuritySuccess = async () => {
        if (!securityTarget) return;

        try {
            if (securityTarget.action === "ADD_CUSTOMER") {
                setSecurityTarget(null);
                setShowAddModal(true);
                return;
            }

            if (securityTarget.action === "ADD_ITEM") {
                const customerId = securityTarget.customer.id;
                setSecurityTarget(null);
                setSelectedCustomerForNewItem(customerId);
                return;
            }

            if (securityTarget.action === "EDIT_ITEM") {
                const item = securityTarget.item;
                setSecurityTarget(null);
                setSelectedItemForEdit(item);
                return;
            }

            if (securityTarget.action === "DELETE_ITEM") {
                if (!isDummyMode) {
                    await deleteGoldItemApi(securityTarget.item.id);
                } else {
                    setData(prev => ({
                        ...prev,
                        customers: prev.customers.map(c => ({
                            ...c,
                            items: c.items.filter(i => i.id !== securityTarget.item.id),
                            silver_items: c.silver_items.filter(i => i.id !== securityTarget.item.id)
                        }))
                    }));
                }
                setSecurityTarget(null);
                if (!isDummyMode) await fetchPrivetDashboardData();
                return;
            }
        } catch (err) {
            console.error("Security action failed:", err);
            alert(err.response?.data?.detail || "Action failed. Try again.");
        }
    };

    const summary = data?.summary || {};
    const customers = data?.customers || [];

    const filteredCustomers = customers
        .map(c => {
            let allCustomerItems = [...(c.items || []), ...(c.silver_items || [])];

            if (selectedLockerFilter !== "all") {
                allCustomerItems = allCustomerItems.filter(item => item.locker === selectedLockerFilter);
                if (allCustomerItems.length === 0) return null;
            }

            const hasGold = allCustomerItems.some(i => i.item_type === "gold" || !i.item_type);
            const hasSilver = allCustomerItems.some(i => i.item_type === "silver");

            let matchesAssetFilter = true;
            if (selectedAssetFilter === "gold") {
                matchesAssetFilter = hasGold;
            } else if (selectedAssetFilter === "silver") {
                matchesAssetFilter = hasSilver;
            } else if (selectedAssetFilter === "both") {
                matchesAssetFilter = hasGold && hasSilver;
            }

            const matchesSearch =
                c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                c.mobile.includes(searchQuery);

            if (!matchesAssetFilter || !matchesSearch) return null;

            return c;
        })
        .filter(Boolean);

    // =========================================
    // LOCKED SCREEN (PROTECTION CARD)
    // =========================================
    if (!isUnlocked) {
        return (
            <div className="dashboard-container" style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
                <Navbar />
                <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: "2rem" }}>
                    <div style={{
                        maxWidth: "440px",
                        width: "100%",
                        backgroundColor: "var(--emerald-panel)",
                        border: "1px solid var(--emerald-border)",
                        borderRadius: "8px",
                        padding: "2.5rem 2rem",
                        boxShadow: "0 15px 40px rgba(0, 0, 0, 0.4)",
                        textAlign: "center",
                        boxSizing: "border-box"
                    }}>
                        <div style={{
                            width: "60px",
                            height: "60px",
                            borderRadius: "50%",
                            backgroundColor: "rgba(212, 175, 55, 0.1)",
                            border: "1px solid var(--emerald-border)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            margin: "0 auto 1.25rem auto",
                            fontSize: "1.8rem"
                        }}>
                            🔒
                        </div>

                        <h2 style={{ fontFamily: "'Playfair Display', serif", color: "var(--text-white)", fontSize: "1.6rem", fontWeight: "500", margin: "0 0 0.5rem 0" }}>
                            Old Customer Folder Protection
                        </h2>
                        <p style={{ color: "var(--text-muted)", fontSize: "0.85rem", marginBottom: "1.5rem", lineHeight: "1.5" }}>
                            Enter the <strong>current password</strong> to access old customer & pledged item records.
                        </p>

                        {verifyError && (
                            <div style={{
                                backgroundColor: "var(--danger-bg)",
                                border: "1px solid var(--danger)",
                                color: "var(--danger)",
                                padding: "0.75rem 1rem",
                                borderRadius: "4px",
                                fontSize: "0.85rem",
                                marginBottom: "1.25rem",
                                textAlign: "left"
                            }}>
                                ⚠️ {verifyError}
                            </div>
                        )}

                        <form onSubmit={handleVerifyOldCustomer}>
                            <div style={{ marginBottom: "1.5rem", textAlign: "left" }}>
                                <label className="form-label" style={{ marginBottom: "0.5rem", display: "block" }}>
                                    Current password
                                </label>
                                <input
                                    type="password"
                                    placeholder="Enter current password"
                                    value={silverPriceInput}
                                    onChange={e => setSilverPriceInput(e.target.value)}
                                    required
                                    className="form-input"
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={verifying}
                                className="btn btn-add"
                                style={{
                                    width: "100%",
                                    justifyContent: "center",
                                    padding: "0.8rem",
                                    fontSize: "0.85rem"
                                }}
                            >
                                {verifying ? "Verifying..." : "Verify & Unlock"}
                            </button>
                        </form>
                    </div>
                </div>
                <Footer />
            </div>
        );
    }

    // =========================================
    // UNLOCKED SECURE FOLDER DASHBOARD
    // =========================================
    return (
        <div className="dashboard-container">
            {/* Modular Navbar */}
            <Navbar
                onAddNewCustomer={() => setShowAddModal(true)}
                onCreateLocker={() => setShowCreateLockerModal(true)}
                onSecurityAction={(target) => setSecurityTarget(target)}
            />

            {/* Secure Folder Header Banner */}
            <div style={{
                margin: "0 0 2.5rem 0",
                padding: "1.25rem 1.75rem",
                backgroundColor: "var(--emerald-panel)",
                border: "1px solid var(--emerald-border)",
                borderRadius: "4px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center"
            }}>
                <div>
                    <h2 style={{ margin: 0, color: "var(--text-gold)", fontSize: "1.4rem", display: "flex", alignItems: "center", gap: "0.5rem", fontFamily: "'Playfair Display', serif" }}>
                        {t("secureFolder.title")}
                    </h2>
                    <p style={{ margin: "4px 0 0 0", color: "var(--text-muted)", fontSize: "0.85rem" }}>
                        {t("secureFolder.subtitle")}
                    </p>
                </div>
                <button
                    onClick={() => {
                        setIsUnlocked(false);
                        setIsDummyMode(false);
                        setSilverPriceInput("");
                    }}
                    className="btn btn-logout"
                    style={{ fontSize: "0.75rem", padding: "0.5rem 1rem" }}
                >
                    {t("secureFolder.lockFolder")}
                </button>
            </div>

            {/* Summary Cards */}
            <section className="metric-grid">
                <div className="metric-card">
                    <p className="metric-label">{t("dashboard.goldRateCard")}</p>
                    <p className="metric-value text-gold">₹{Number(todayGoldRate || summary.today_gold_rate).toLocaleString("en-IN")}</p>
                </div>
                <div className="metric-card">
                    <p className="metric-label">{t("dashboard.silverRateCard")}</p>
                    <p className="metric-value" style={{ color: "#9ca3af" }}>₹{Number(summary.today_silver_rate || 2330).toLocaleString("en-IN")}</p>
                </div>
                <div className="metric-card">
                    <p className="metric-label">{t("secureFolder.activeLoans")}</p>
                    <p className="metric-value" style={{ color: "var(--text-gold)" }}>{summary.total_active_loans || 0}</p>
                </div>
                <div className="metric-card">
                    <p className="metric-label">{t("secureFolder.totalLoan")}</p>
                    <p className="metric-value" style={{ color: "var(--blue-metric)" }}>₹{Number(summary.total_loan_amount || 0).toLocaleString("en-IN")}</p>
                </div>
                <div className="metric-card">
                    <p className="metric-label">{t("secureFolder.goldValue")}</p>
                    <p className="metric-value" style={{ color: "var(--gold-light)" }}>₹{Number(summary.total_current_gold_value || 0).toLocaleString("en-IN")}</p>
                </div>
                <div className="metric-card">
                    <p className="metric-label">{t("secureFolder.silverValue")}</p>
                    <p className="metric-value" style={{ color: "#cbd5e1" }}>₹{Number(summary.total_current_silver_value || 0).toLocaleString("en-IN")}</p>
                </div>
            </section>

            {/* Search Bar */}
            <div className="search-bar-wrapper">
                <input
                    type="text"
                    placeholder={t("secureFolder.searchPlaceholder")}
                    className="search-input"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                />
                <select
                    className="asset-filter-select"
                    value={selectedAssetFilter}
                    onChange={e => setSelectedAssetFilter(e.target.value)}
                >
                    <option value="all">{t("dashboard.allAssets")}</option>
                    <option value="gold">{t("dashboard.goldOnly")}</option>
                    <option value="silver">{t("dashboard.silverOnly")}</option>
                </select>
                <select
                    className="asset-filter-select"
                    value={selectedLockerFilter}
                    onChange={e => setSelectedLockerFilter(e.target.value)}
                >
                    <option value="all">{t("dashboard.allLockers")}</option>
                    {lockers.map(l => (
                        <option key={l.id} value={l.name}>
                            {l.name}
                        </option>
                    ))}
                </select>
            </div>

            {/* Customer List */}
            <div className="customer-list-wrapper">
                {filteredCustomers.length === 0 ? (
                    <div style={{ textAlign: "center", padding: "3rem", color: "var(--text-muted)", backgroundColor: "var(--emerald-panel)", border: "1px solid var(--emerald-border)" }}>
                        <p style={{ fontSize: "1.1rem" }}>{t("secureFolder.noPrivateCustomers")}</p>
                    </div>
                ) : (
                    filteredCustomers.map((cust) => {
                        const isRisk = cust.totals?.final_difference < 0;
                        const custFilter = customerItemFilters[cust.id] || (selectedAssetFilter === "gold" || selectedAssetFilter === "silver" ? selectedAssetFilter : "all");

                        let allItems = [...(cust.items || []), ...(cust.silver_items || [])];
                        if (selectedLockerFilter !== "all") {
                            allItems = allItems.filter(item => item.locker === selectedLockerFilter);
                        }
                        if (custFilter === "gold") {
                            allItems = allItems.filter(item => item.item_type === "gold" || !item.item_type);
                        } else if (custFilter === "silver") {
                            allItems = allItems.filter(item => item.item_type === "silver");
                        }
                        const isExpanded = !!expandedCustomers[cust.id];
                        return (
                            <div key={cust.id} className={`customer-card ${isRisk ? "has-risk" : ""} ${isExpanded ? "expanded" : "collapsed"}`}>
                                <div className="customer-card-header">
                                    <div className="customer-details">
                                        <h3 className="customer-name-heading">
                                            {cust.name}
                                            <span className="customer-mobile-tag">({cust.mobile})</span>
                                            <span style={{ fontSize: "0.7rem", backgroundColor: "var(--gold-dark)", color: "#fff", padding: "2px 8px", borderRadius: "3px", marginLeft: "8px", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.5px" }}>Private</span>
                                            {cust.is_completed && (
                                                <span style={{ fontSize: "0.7rem", backgroundColor: "#166534", color: "#86efac", padding: "2px 8px", borderRadius: "3px", marginLeft: "8px", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                                                    {t("secureFolder.loanCompleted")}
                                                </span>
                                            )}
                                        </h3>
                                        <p className="customer-address">{cust.address}</p>
                                    </div>
                                    <div className="customer-card-actions">
                                        {isRisk && (
                                            <span className="status-alert-badge">
                                                {t("dashboard.riskAlert")}
                                            </span>
                                        )}

                                        {!isExpanded && (
                                            <div className="collapsed-totals">
                                                <span className="collapsed-total-item">
                                                    {t("dashboard.totalLoanLabel")}: <strong>₹{cust.totals.total_loan.toLocaleString("en-IN")}</strong>
                                                </span>
                                                <span className="collapsed-total-item">
                                                    {t("dashboard.recoverableLabel")}: <strong>₹{cust.totals.total_recoverable.toLocaleString("en-IN")}</strong>
                                                </span>
                                            </div>
                                        )}

                                        <button
                                            type="button"
                                            className={`btn-action btn-view-details ${isExpanded ? "active" : ""}`}
                                            onClick={() => toggleCustomerExpand(cust.id)}
                                            title={isExpanded ? t("dashboard.hideBtn") : t("dashboard.viewBtn")}
                                        >
                                            {isExpanded ? <EyeOffIcon /> : <EyeIcon />}
                                            <span>{isExpanded ? t("dashboard.hideBtn") : t("dashboard.viewBtn")}</span>
                                        </button>

                                        {isExpanded && (
                                            <>
                                                <div className="customer-item-filter-group">
                                                    <button
                                                        type="button"
                                                        className={`filter-btn ${custFilter === "all" ? "active" : ""}`}
                                                        onClick={() => setCustomerItemFilters(prev => ({ ...prev, [cust.id]: "all" }))}
                                                    >
                                                        {t("dashboard.allBtn")}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className={`filter-btn gold-filter-btn ${custFilter === "gold" ? "active" : ""}`}
                                                        onClick={() => setCustomerItemFilters(prev => ({ ...prev, [cust.id]: "gold" }))}
                                                    >
                                                        {t("dashboard.goldBtn")}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className={`filter-btn silver-filter-btn ${custFilter === "silver" ? "active" : ""}`}
                                                        onClick={() => setCustomerItemFilters(prev => ({ ...prev, [cust.id]: "silver" }))}
                                                    >
                                                        {t("dashboard.silverBtn")}
                                                    </button>
                                                </div>
                                                <button
                                                    onClick={() =>
                                                        setSecurityTarget({
                                                            action: "ADD_ITEM",
                                                            customer: cust,
                                                        })
                                                    }
                                                    className="btn-sub btn-add-item"
                                                >
                                                    {t("secureFolder.addPrivateItem")}
                                                </button>

                                            </>
                                        )}
                                    </div>
                                </div>

                                {isExpanded && (
                                    <>
                                        {/* Items Table */}
                                        <div className="table-wrapper">
                                            <table className="customer-items-table">
                                                <thead>
                                                    <tr>
                                                        <th>{t("dashboard.tableHeader.itemName")}</th>
                                                        <th>{t("dashboard.tableHeader.weightPurity")}</th>
                                                        <th>{t("dashboard.tableHeader.pledgeValue")}</th>
                                                        <th>{t("dashboard.tableHeader.loanAmount")}</th>
                                                        <th>{t("dashboard.tableHeader.pledgeDate")}</th>
                                                        <th>{t("dashboard.tableHeader.accumulatedInterest")}</th>
                                                        <th>{t("dashboard.tableHeader.recoverable")}</th>
                                                        <th>{t("dashboard.tableHeader.todaysValue")}</th>
                                                        <th>{t("dashboard.tableHeader.locker")}</th>
                                                        <th>{t("dashboard.tableHeader.actions")}</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {allItems.map((item) => {
                                                        const isSilver = item.item_type === "silver";
                                                        const pledgeValue = isSilver ? item.calculations.pledge_silver_value : item.calculations.pledge_gold_value;
                                                        const currentValue = isSilver ? item.calculations.current_silver_value : item.calculations.current_gold_value;
                                                        const buyRate = isSilver ? (item.buy_silver_rate || item.calculations.buy_price_per_gram * 1000) : (item.buy_gold_rate || item.calculations.buy_price_per_gram * 10);
                                                        const todayRate = isSilver ? (summary.today_silver_rate || 2330) : (todayGoldRate || summary.today_gold_rate);
                                                        return (
                                                            <tr key={`${item.item_type || 'gold'}-${item.id}`} className="table-row">
                                                                <td className="item-name-cell">
                                                                    {item.item_name}
                                                                    {isSilver && <span style={{ fontSize: '0.7rem', backgroundColor: '#4b5563', color: '#fff', padding: '2px 6px', borderRadius: '4px', marginLeft: '6px' }}>Silver</span>}
                                                                    <span style={{ fontSize: '0.7rem', backgroundColor: 'var(--gold-dark)', color: '#fff', padding: '2px 6px', borderRadius: '4px', marginLeft: '6px' }}>Private</span>
                                                                </td>
                                                                <td className="weight-purity-cell">
                                                                    {item.gross_weight}g
                                                                    {parseFloat(item.stone_weight) > 0 && ` (Net: ${(parseFloat(item.gross_weight) - parseFloat(item.stone_weight)).toFixed(2)}g)`}
                                                                    {` (${item.purity_percentage}%)`}
                                                                </td>
                                                                <td className="gold-value-cell">
                                                                    ₹{pledgeValue.toLocaleString("en-IN")}
                                                                    <br />
                                                                    <span className="monthly-rate-tag" style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                                                                        (@ ₹{Number(buyRate).toLocaleString("en-IN")}/{isSilver ? "1kg" : "10g"})
                                                                    </span>
                                                                </td>
                                                                <td className="loan-cell">₹{item.calculations.loan_amount.toLocaleString("en-IN")}</td>
                                                                <td className="pledge-date-cell">
                                                                    {item.pledge_date || "N/A"}
                                                                    <br />
                                                                    {item.status === "Completed" ? (
                                                                        <span className="duration-tag font-bold" style={{ backgroundColor: "#166534", color: "#86efac", padding: "2px 6px", borderRadius: "4px" }}>
                                                                            Completed
                                                                        </span>
                                                                    ) : (
                                                                        <span className="duration-tag font-bold text-blue-600">
                                                                            Month {item.calculations?.elapsed_months || 1} continue
                                                                        </span>
                                                                    )}
                                                                </td>
                                                                <td className="interest-cell">
                                                                    ₹{(item.calculations?.total_interest || 0).toLocaleString("en-IN")}
                                                                    <br />
                                                                    <span className="monthly-rate-tag">
                                                                        (₹{(item.calculations?.monthly_interest || 0).toLocaleString("en-IN")}/mo)
                                                                    </span>
                                                                </td>
                                                                <td className="recoverable-cell">₹{item.calculations.recoverable_amount.toLocaleString("en-IN")}</td>
                                                                <td className="gold-value-cell" style={{ color: isSilver ? "#cbd5e1" : "var(--text-gold)" }}>
                                                                    ₹{currentValue.toLocaleString("en-IN")}
                                                                    <br />
                                                                    <span className="monthly-rate-tag" style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                                                                        (@ ₹{Number(todayRate).toLocaleString("en-IN")}/{isSilver ? "1kg" : "10g"})
                                                                    </span>
                                                                </td>
                                                                <td className="locker-cell">{item.locker}</td>
                                                                <td className="action-cell">
                                                                    <button
                                                                        onClick={() => setActiveLoanItem(item)}
                                                                        className="btn-action btn-edit-item"
                                                                        style={{ backgroundColor: "#3b82f6", color: "#fff", marginRight: "5px" }}
                                                                    >
                                                                        Loans
                                                                    </button>
                                                                    <button
                                                                        onClick={() =>
                                                                            setSecurityTarget({
                                                                                action: "EDIT_ITEM",
                                                                                item: item,
                                                                            })
                                                                        }
                                                                        className="btn-action btn-edit-item"
                                                                    >
                                                                        Edit
                                                                    </button>
                                                                    <button
                                                                        onClick={() =>
                                                                            setSecurityTarget({
                                                                                action: "DELETE_ITEM",
                                                                                item: item,
                                                                            })
                                                                        }
                                                                        className="btn-action btn-delete-item"
                                                                    >
                                                                        Delete
                                                                    </button>
                                                                </td>
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>
                                        </div>

                                        {/* Combined Summary Footer */}
                                        <div className="combined-summary-footer">
                                            <div className="summary-metric-group">
                                                <span className="summary-metric-label">Gold Value:</span>
                                                <strong className="summary-metric-value" style={{ color: "var(--text-gold)" }}>₹{cust.totals.total_gold_value.toLocaleString("en-IN")}</strong>
                                            </div>
                                            {cust.totals.total_silver_value > 0 && (
                                                <div className="summary-metric-group">
                                                    <span className="summary-metric-label">Silver Value:</span>
                                                    <strong className="summary-metric-value" style={{ color: "#cbd5e1" }}>₹{cust.totals.total_silver_value.toLocaleString("en-IN")}</strong>
                                                </div>
                                            )}
                                            <div className="summary-metric-group">
                                                <span className="summary-metric-label">Total Asset Value:</span>
                                                <strong className="summary-metric-value" style={{ color: "#38bdf8" }}>₹{(cust.totals.total_asset_value || cust.totals.total_gold_value).toLocaleString("en-IN")}</strong>
                                            </div>
                                            <div className="summary-metric-group">
                                                <span className="summary-metric-label">Total Loans Given:</span>
                                                <strong className="summary-metric-value highlight-blue">₹{cust.totals.total_loan.toLocaleString("en-IN")}</strong>
                                            </div>
                                            <div className="summary-metric-group">
                                                <span className="summary-metric-label">FINAL TOTAL RECOVERABLE:</span>
                                                <strong className="summary-metric-value highlight-green">₹{cust.totals.total_recoverable.toLocaleString("en-IN")}</strong>
                                            </div>
                                        </div>
                                    </>
                                )}
                            </div>
                        );
                    })
                )}
            </div>

            {/* Modals with isSecureFolder={true} */}
            {showCreateLockerModal && (
                <div className="modal-backdrop">
                    <div className="modal-container">
                        <button onClick={() => setShowCreateLockerModal(false)} className="modal-close-btn">✕</button>
                        <CreateLockerModal
                            onClose={() => setShowCreateLockerModal(false)}
                            onSuccess={() => { setShowCreateLockerModal(false); fetchPrivetDashboardData(); }}
                        />
                    </div>
                </div>
            )}

            {showAddModal && (
                <div className="modal-backdrop">
                    <div className="modal-container">
                        <button onClick={() => setShowAddModal(false)} className="modal-close-btn">✕</button>
                        <AddCustomer
                            isSecureFolder={true}
                            onComplete={() => { setShowAddModal(false); fetchPrivetDashboardData(); }}
                        />
                    </div>
                </div>
            )}

            {selectedCustomerForNewItem && (
                <div className="modal-backdrop">
                    <div className="modal-container">
                        <button onClick={() => setSelectedCustomerForNewItem(null)} className="modal-close-btn">✕</button>
                        <AddItemModal
                            isSecureFolder={true}
                            customerId={selectedCustomerForNewItem}
                            onClose={() => setSelectedCustomerForNewItem(null)}
                            onSuccess={() => { setSelectedCustomerForNewItem(null); fetchPrivetDashboardData(); }}
                        />
                    </div>
                </div>
            )}

            {selectedItemForEdit && (
                <div className="modal-backdrop">
                    <div className="modal-container">
                        <button onClick={() => setSelectedItemForEdit(null)} className="modal-close-btn">✕</button>
                        <EditItemModal
                            isSecureFolder={true}
                            item={selectedItemForEdit}
                            onClose={() => setSelectedItemForEdit(null)}
                            onSuccess={() => { setSelectedItemForEdit(null); fetchPrivetDashboardData(); }}
                        />
                    </div>
                </div>
            )}

            {activeLoanItem && (
                <div className="modal-backdrop">
                    <div className="modal-container">
                        <button onClick={() => setActiveLoanItem(null)} className="modal-close-btn">✕</button>
                        <ManageLoansModal
                            item={activeLoanItem}
                            onClose={() => setActiveLoanItem(null)}
                            onSuccess={() => { fetchPrivetDashboardData(); }}
                            isDummyMode={isDummyMode}
                        />
                    </div>
                </div>
            )}

            {/* Security Verification Popup */}
            {securityTarget && (
                <SecurityPopup
                    isOpen={!!securityTarget}
                    action={securityTarget.action}
                    title="Security Password Verification"
                    message={
                        securityTarget.action === "ADD_CUSTOMER"
                            ? "Enter your security password to add a new private customer."
                            : securityTarget.action === "ADD_ITEM"
                                ? `Enter your security password to add a private item for ${securityTarget.customer?.name || "the customer"}.`
                                : securityTarget.action === "EDIT_ITEM"
                                    ? `Enter your security password to edit ${securityTarget.item?.item_name || "the item"}.`
                                    : securityTarget.action === "DELETE_ITEM"
                                        ? `Enter your security password to delete ${securityTarget.item?.item_name || "the item"}.`
                                        : "Enter your security password to continue."
                    }
                    onSuccess={handleSecuritySuccess}
                    onCancel={() => setSecurityTarget(null)}
                />
            )}

            <Footer />
        </div>
    );
}

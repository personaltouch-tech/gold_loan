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

    const handleVerifyOldCustomer = async (e) => {
        e.preventDefault();
        setVerifyError("");
        const inputPassword = silverPriceInput.trim();
        if (!inputPassword) {
            setVerifyError("Please enter the current password.");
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
                await deleteGoldItemApi(securityTarget.item.id, securityTarget.item.item_type || "gold");
                setSecurityTarget(null);
                await fetchPrivetDashboardData();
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
        .filter(Boolean)
        .sort((a, b) => {
            const aSettled = (a.totals?.total_loan || 0) === 0;
            const bSettled = (b.totals?.total_loan || 0) === 0;
            if (aSettled === bSettled) return 0;
            return aSettled ? 1 : -1; // Active customers first, fully settled customers under them
        });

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

                        // Sort so OPEN active loans appear on top, and CLOSED entries are placed UNDER them
                        allItems.sort((a, b) => {
                            const aClosed = a.calculations?.status === "CLOSED" || a.calculations?.loan_amount === 0;
                            const bClosed = b.calculations?.status === "CLOSED" || b.calculations?.loan_amount === 0;
                            if (aClosed === bClosed) return 0;
                            return aClosed ? 1 : -1;
                        });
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
                                        {isRisk ? (
                                            <span className="status-alert-badge">
                                                {t("dashboard.riskAlert")}
                                            </span>
                                        ) : cust.totals?.total_loan === 0 ? (
                                            <span style={{ backgroundColor: "#065f46", color: "#6ee7b7", padding: "4px 10px", borderRadius: "8px", fontSize: "0.8rem", fontWeight: "600" }}>
                                                ✓ All Loans Settled
                                            </span>
                                        ) : null}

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
                                                        const isClosed = item.calculations?.status === "CLOSED" || item.calculations?.loan_amount === 0;
                                                        const pledgeValue = isSilver ? item.calculations.pledge_silver_value : item.calculations.pledge_gold_value;
                                                        const currentValue = isSilver ? item.calculations.current_silver_value : item.calculations.current_gold_value;
                                                        const buyRate = isSilver ? (item.buy_silver_rate || item.calculations.buy_price_per_gram * 1000) : (item.buy_gold_rate || item.calculations.buy_price_per_gram * 10);
                                                        const todayRate = isSilver ? (summary.today_silver_rate || 2330) : (todayGoldRate || summary.today_gold_rate);
                                                        return (
                                                            <tr key={`${item.item_type || 'gold'}-${item.id}`} className={`table-row ${isClosed ? "item-closed-row" : ""}`}>
                                                                <td className="item-name-cell">
                                                                    {item.item_name}
                                                                    {isSilver && <span style={{ fontSize: '0.7rem', backgroundColor: '#4b5563', color: '#fff', padding: '2px 6px', borderRadius: '4px', marginLeft: '6px' }}>Silver</span>}
                                                                    <span style={{ fontSize: '0.7rem', backgroundColor: 'var(--gold-dark)', color: '#fff', padding: '2px 6px', borderRadius: '4px', marginLeft: '6px' }}>Private</span>
                                                                    {isClosed ? (
                                                                        <span style={{ fontSize: '0.7rem', backgroundColor: '#059669', color: '#fff', padding: '2px 6px', borderRadius: '4px', marginLeft: '6px', fontWeight: '600' }}>CLOSED</span>
                                                                    ) : (
                                                                        <span style={{ fontSize: '0.7rem', backgroundColor: '#2563eb', color: '#fff', padding: '2px 6px', borderRadius: '4px', marginLeft: '6px', fontWeight: '600' }}>OPEN</span>
                                                                    )}
                                                                </td>
                                                                <td className="weight-purity-cell">
                                                                    {item.gross_weight}g
                                                                    {parseFloat(item.stone_weight) > 0 && ` (Net: ${(parseFloat(item.gross_weight) - parseFloat(item.stone_weight)).toFixed(3)}g)`}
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
                                                                    {isClosed ? (
                                                                        <span className="duration-tag font-bold" style={{ color: "#10b981" }}>
                                                                            ✓ Paid & Settled
                                                                        </span>
                                                                    ) : (
                                                                        <span className="duration-tag font-bold text-blue-600">
                                                                            {(item.calculations?.completed_months > 0 || (item.calculations?.days_elapsed || 0) >= 30)
                                                                                ? `${item.calculations?.completed_months ?? Math.floor((item.calculations?.days_elapsed || 0) / 30)}m ${item.calculations?.remaining_days ?? ((item.calculations?.days_elapsed || 0) % 30)}d (${item.calculations?.days_elapsed || 0}d)`
                                                                                : (item.calculations?.days_elapsed || 0) <= 15
                                                                                    ? `${item.calculations?.days_elapsed || 0}d (Min 15d)`
                                                                                    : `${item.calculations?.days_elapsed || 0}d`}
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
                                                                        onClick={() => {
                                                                            if (!isClosed) setActiveLoanItem(item);
                                                                        }}
                                                                        disabled={isClosed}
                                                                        className={`btn-action btn-loans-manage ${isClosed ? "paid" : "pending"}`}
                                                                        title={isClosed ? "Loan is closed and settled" : "Manage Loans & Repayments"}
                                                                    >
                                                                        {isClosed ? "✓ Loans (Paid)" : "⚡ Loans"}
                                                                    </button>

                                                                    <button
                                                                        onClick={() => {
                                                                            if (!isClosed) {
                                                                                setSecurityTarget({
                                                                                    action: "EDIT_ITEM",
                                                                                    item: item,
                                                                                });
                                                                            }
                                                                        }}
                                                                        disabled={isClosed}
                                                                        className="btn-action btn-edit-item"
                                                                        style={{
                                                                            opacity: isClosed ? 0.4 : 1,
                                                                            cursor: isClosed ? "not-allowed" : "pointer",
                                                                            backgroundColor: isClosed ? "#4b5563" : undefined
                                                                        }}
                                                                        title={isClosed ? "This loan is closed and cannot be edited" : "Edit Item"}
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

            {/* Redirect Button to standalone /all-records Page */}
            <div style={{ marginTop: "40px", marginBottom: "40px", textAlign: "center" }}>
                <button
                    onClick={() => navigate("/all-records")}
                    className="action-btn"
                    style={{
                        padding: "12px 28px",
                        fontSize: "15px",
                        fontWeight: "600",
                        borderRadius: "8px",
                        background: "linear-gradient(135deg, #4f46e5 0%, #3b82f6 100%)",
                        color: "#ffffff",
                        border: "none",
                        cursor: "pointer",
                        boxShadow: "0 4px 14px rgba(79, 70, 229, 0.35)",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "8px"
                    }}
                >
                    📋 View All Records Page →
                </button>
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

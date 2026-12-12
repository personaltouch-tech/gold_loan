import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useAuth } from "../../context/AuthContext";
import { useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { getDashboardDataApi, getLockersApi, deleteGoldItemApi } from "../../service/customerService";
import { dataCache } from "../../service/dataCache";
import AddCustomer from "../addcustomer/AddCustomer";
import AddItemModal from "../Customer/AddItemModal";
import EditItemModal from "../Customer/EditItemModal";
import ManageLoansModal from "../Customer/ManageLoansModal";
import { formatLoanDuration } from "../../utils/duration";
import CustomerHistoryModal from "../Customer/CustomerHistoryModal";
import CreateLockerModal from "../../components/Locker/CreateLockerModal";
import Navbar from "../../components/Navbar/Navbar";
import Footer from "../../components/Footer/Footer";
import "./Dashboard.css";
import SecurityPopup from "../../components/SecurityPopup/SecurityPopup";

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

const formatINR = (val) => {
    return Number(val || 0).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
};

const MetricValue = ({ value, prefix = "", className = "", style = {} }) => {
    const fullText = prefix ? `${prefix}${value}` : String(value ?? "");
    const len = fullText.length;
    let autoFontSize = "2.1rem";
    if (len >= 16) {
        autoFontSize = "1.2rem";
    } else if (len >= 14) {
        autoFontSize = "1.35rem";
    } else if (len >= 11) {
        autoFontSize = "1.6rem";
    } else if (len >= 9) {
        autoFontSize = "1.85rem";
    }

    return (
        <p
            className={`metric-value ${className}`}
            style={{ fontSize: autoFontSize, ...style }}
            title={fullText}
        >
            {fullText}
        </p>
    );
};

export default function Dashboard() {
    const { todayGoldRate, simulationDate } = useAuth();
    const { t } = useTranslation();

    const [data, setData] = useState(() => {
        try {
            return dataCache.get(`dashboard_${simulationDate || "default"}`) || null;
        } catch {
            return null;
        }
    });
    const [lockers, setLockers] = useState(() => {
        try {
            return dataCache.get("lockers") || [];
        } catch {
            return [];
        }
    });
    const actionLockRef = useRef(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedAssetFilter, setSelectedAssetFilter] = useState("all");
    const [selectedLockerFilter, setSelectedLockerFilter] = useState("all");
    const [customerItemFilters, setCustomerItemFilters] = useState({}); // { [customerId]: 'all' | 'gold' | 'silver' }
    const [showAddModal, setShowAddModal] = useState(false);
    const [showCreateLockerModal, setShowCreateLockerModal] = useState(false);
    const [selectedCustomerForNewItem, setSelectedCustomerForNewItem] = useState(null);
    const [selectedItemForEdit, setSelectedItemForEdit] = useState(null);
    const [activeLoanItem, setActiveLoanItem] = useState(null);
    const [expandedCustomers, setExpandedCustomers] = useState({});
    const [historyCustomer, setHistoryCustomer] = useState(null);


    const toggleCustomerExpand = (customerId) => {
        setExpandedCustomers(prev => ({
            ...prev,
            [customerId]: !prev[customerId]
        }));
    };

    // 2-Step Verification Modal States
    const [securityTarget, setSecurityTarget] = useState(null);
    const location = useLocation();

    // Auto-fill and auto-open verification from external navigation (e.g., /calculator)
    useEffect(() => {
        if (location.state?.autoVerifyCustomerId) {
            setSecurityTarget({
                action: "ADD_ITEM",
                customer: { id: location.state.autoVerifyCustomerId }
            });
        }
    }, [location.state]);

    useEffect(() => {
        if (location.state?.openSettingsVerification) {
            setShowSettingsAccess(true);

            window.history.replaceState(
                {},
                document.title
            );
        }
    }, [location.state]);


    const fetchDashboardData = useCallback(async (forceRefresh = false) => {
        try {
            const [res, lockerRes] = await Promise.all([
                getDashboardDataApi(simulationDate, forceRefresh),
                getLockersApi(forceRefresh)
            ]);
            setData(res);
            setLockers(lockerRes || []);
        } catch (err) {
            console.error("Failed to fetch dashboard data:", err);
        }
    }, [simulationDate]);

    useEffect(() => {
        const force = Boolean(location.state?.forceRefresh);
        fetchDashboardData(force);
        if (force) {
            window.history.replaceState(
                {},
                document.title
            );
        }
    }, [fetchDashboardData, location.state?.forceRefresh]);

    const handleSecuritySuccess = async () => {
        if (!securityTarget) return;

        try {
            // =========================
            // ADD CUSTOMER
            // =========================
            if (securityTarget.action === "ADD_CUSTOMER") {
                setSecurityTarget(null);
                setShowAddModal(true);
                return;
            }

            // =========================
            // ADD ITEM
            // =========================
            if (securityTarget.action === "ADD_ITEM") {
                const customerId = securityTarget.customer.id;

                setSecurityTarget(null);
                setSelectedCustomerForNewItem(customerId);
                return;
            }
            // =========================
            // LOCKER OPEN
            // =========================

            if (securityTarget.action === "LOCKER_OPEN") {
                setSecurityTarget(null);
                setShowCreateLockerModal(true);
                return;
            }

            // =========================
            // EDIT ITEM
            // =========================
            if (securityTarget.action === "EDIT_ITEM") {
                const item = securityTarget.item;
                const customer = securityTarget.customer;

                setSecurityTarget(null);
                setSelectedItemForEdit({ ...item, customer });
                return;
            }

            // =========================
            // DELETE ITEM (SOFT DELETE -> HISTORY)
            // =========================
            if (securityTarget.action === "DELETE_ITEM") {
                if (actionLockRef.current) return;
                actionLockRef.current = true;
                const item = securityTarget.item;
                setSecurityTarget(null);
                try {
                    await deleteGoldItemApi(item.id, item.item_type || "gold");
                    await fetchDashboardData(true);
                } finally {
                    actionLockRef.current = false;
                }
                return;
            }




            // =========================
            // LOAN SECURITY VIEW
            // =========================
            if (securityTarget.action === "LOAN_SECURITY_VIEW") {
                const item = securityTarget.item;
                const customer = securityTarget.customer;
                setSecurityTarget(null);
                setActiveLoanItem({ ...item, customer });
                return;
            }


        } catch (err) {
            console.error("Action failed after verification:", err);
            alert(err.response?.data?.detail || "Action failed. Please try again.");
            setSecurityTarget(null);
        }
    };

    const summary = data?.summary || {
        today_gold_rate: 0,
        today_silver_rate: 2330,
        total_customers: 0,
        total_active_loans: 0,
        total_loan_amount: 0,
        total_current_gold_value: 0,
        total_pledge_gold_value: 0,
        total_current_silver_value: 0,
        total_pledge_silver_value: 0,
        total_recoverable_amount: 0
    };

    const customers = useMemo(() => data?.customers || [], [data?.customers]);

    // Filter Logic (Memoized for high performance with large datasets)
    const filteredCustomers = useMemo(() => {
        return customers
            .filter(c => {
                const matchesSearch =
                    c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                    c.mobile.includes(searchQuery);
                if (!matchesSearch) return false;

                let allCustomerItems = [
                    ...(c.items || c.gold_items || []),
                    ...(c.silver_items || []),
                    ...(c.gold_silver_items || [])
                ];

                // Locker Filter
                if (selectedLockerFilter !== "all") {
                    allCustomerItems = allCustomerItems.filter(item => item.locker === selectedLockerFilter);
                }

                // Asset Type Filter
                if (selectedAssetFilter === "gold") {
                    return allCustomerItems.some(i => (i.item_type || 'gold') === 'gold');
                } else if (selectedAssetFilter === "silver") {
                    return allCustomerItems.some(i => i.item_type === 'silver');
                } else if (selectedAssetFilter === "gold_silver") {
                    return allCustomerItems.some(i => i.item_type === 'gold_silver');
                }

                return allCustomerItems.length > 0 || (selectedAssetFilter === "all" && selectedLockerFilter === "all");
            })
            .sort((a, b) => {
                const aSettled = (a.totals?.total_loan || 0) === 0;
                const bSettled = (b.totals?.total_loan || 0) === 0;
                if (aSettled === bSettled) return 0;
                return aSettled ? 1 : -1; // Active customers first, fully settled customers under them
            });
    }, [customers, searchQuery, selectedLockerFilter, selectedAssetFilter]);

    // High-Performance Pagination
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(25);

    useEffect(() => {
        setCurrentPage(1);
    }, [searchQuery, selectedAssetFilter, selectedLockerFilter]);

    const activePageSize = pageSize === "all" ? filteredCustomers.length || 1 : Number(pageSize);
    const totalPages = Math.max(1, Math.ceil(filteredCustomers.length / activePageSize));
    const startIndex = (currentPage - 1) * activePageSize;
    const paginatedCustomers = useMemo(() => {
        if (pageSize === "all") return filteredCustomers;
        return filteredCustomers.slice(startIndex, startIndex + activePageSize);
    }, [filteredCustomers, startIndex, activePageSize, pageSize]);

    return (
        <div className="dashboard-container">

            {/* Modular Navbar Component */}
            <Navbar
                onAddNewCustomer={() => setShowAddModal(true)}
                onCreateLocker={() => setShowCreateLockerModal(true)}
                onSecurityAction={(target) =>
                    setSecurityTarget(target)
                }
            />

            {/* Summary Cards */}
            <section className="metric-grid">
                <div className="metric-card gold-border">
                    <p className="metric-label">{t("dashboard.goldRateCard")}</p>
                    <MetricValue prefix="₹" value={formatINR(todayGoldRate || summary.today_gold_rate)} className="text-gold" />
                </div>
                <div className="metric-card silver-border" style={{ borderColor: "#9ca3af" }}>
                    <p className="metric-label">{t("dashboard.silverRateCard")}</p>
                    <MetricValue prefix="₹" value={formatINR(summary.today_silver_rate || 2330)} style={{ color: "#636363ff" }} />
                </div>
                <div className="metric-card blue-border">
                    <p className="metric-label">{t("dashboard.activeLoans")}</p>
                    <MetricValue value={summary.total_active_loans || 0} />
                </div>
                <div className="metric-card indigo-border">
                    <p className="metric-label">{t("dashboard.totalLoan")}</p>
                    <MetricValue prefix="₹" value={formatINR(summary.total_loan_amount || 0)} />
                </div>
                <div className="metric-card gold-border">
                    <p className="metric-label">{t("dashboard.pledgeGoldValue")}</p>
                    <MetricValue prefix="₹" value={formatINR(summary.total_pledge_gold_value || 0)} className="text-gold" />
                </div>
                <div className="metric-card green-border">
                    <p className="metric-label">{t("dashboard.goldValue")}</p>
                    <MetricValue prefix="₹" value={formatINR(summary.total_current_gold_value || 0)} />
                </div>
                <div className="metric-card silver-border" style={{ borderColor: "#9ca3af" }}>
                    <p className="metric-label">{t("dashboard.pledgeSilverValue")}</p>
                    <MetricValue prefix="₹" value={formatINR(summary.total_pledge_silver_value || 0)} style={{ color: "#636363ff" }} />
                </div>
                <div className="metric-card gray-border" style={{ borderColor: "#9ca3af" }}>
                    <p className="metric-label">{t("dashboard.silverValue")}</p>
                    <MetricValue prefix="₹" value={formatINR(summary.total_current_silver_value || 0)} style={{ color: "#636363ff" }} />
                </div>
            </section>

            {/* Search Bar */}
            <div className="search-bar-wrapper">
                <input
                    type="text"
                    placeholder={t("dashboard.searchPlaceholder")}
                    title="Search (Alt + R)"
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
                    <option value="gold_silver">{t("common.goldSilver", "Gold & Silver")}</option>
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
                {paginatedCustomers.map((cust) => {
                    const isRisk = cust.totals?.final_difference < 0;
                    const custFilter = customerItemFilters[cust.id] || (
                        selectedAssetFilter === "gold" || selectedAssetFilter === "silver" || selectedAssetFilter === "gold_silver"
                            ? selectedAssetFilter
                            : "all"
                    );

                    let allItems = [
                        ...(cust.items || []),
                        ...(cust.silver_items || []),
                        ...(cust.gold_silver_items || [])
                    ];
                    if (selectedLockerFilter !== "all") {
                        allItems = allItems.filter(item => item.locker === selectedLockerFilter);
                    }
                    if (custFilter === "gold") {
                        allItems = allItems.filter(item => item.item_type === "gold" || !item.item_type);
                    } else if (custFilter === "silver") {
                        allItems = allItems.filter(item => item.item_type === "silver");
                    } else if (custFilter === "gold_silver") {
                        allItems = allItems.filter(item => item.item_type === "gold_silver");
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
                                    </h3>
                                    <p className="customer-address">{cust.address}</p>
                                </div>
                                <div className="customer-card-actions">
                                    {isRisk ? (
                                        <span className="status-alert-badge">
                                            {t("dashboard.riskAlert")}
                                        </span>
                                    ) : cust.totals?.total_loan === 0 ? (
                                        <span className="settled-loans-badge">
                                            {t("unsecuredExtra.allSettled", "✓ All Loans Settled")}
                                        </span>
                                    ) : null}

                                    {!isExpanded && (
                                        <div className="collapsed-totals">
                                            <span className="collapsed-total-item">
                                                {t("dashboard.totalLoanLabel")}: <strong>₹{cust.totals.total_loan.toLocaleString("en-IN")}</strong>
                                            </span>
                                            <span className="collapsed-total-item">
                                                {t("dashboard.recoverableLabel")}: <strong className="recoverable-text-red"><span className="recoverable-dot">●</span> ₹{cust.totals.total_recoverable.toLocaleString("en-IN")}</strong>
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
                                                <button
                                                    type="button"
                                                    className={`filter-btn ${custFilter === "gold_silver" ? "active" : ""}`}
                                                    onClick={() => setCustomerItemFilters(prev => ({ ...prev, [cust.id]: "gold_silver" }))}
                                                >
                                                    {t("common.goldSilver", "Gold & Silver")}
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
                                                {t("dashboard.addItemBtn")}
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
                                                    const isGoldSilver = item.item_type === "gold_silver";
                                                    const isSilver = item.item_type === "silver";
                                                    const isClosed = item.calculations?.status === "CLOSED" || item.calculations?.loan_amount === 0;
                                                    const buyRate = isSilver ? (item.buy_silver_rate || item.calculations?.buy_price_per_gram * 1000) : (item.buy_gold_rate || item.calculations?.buy_price_per_gram * 10);
                                                    const todayRate = isSilver ? (summary.today_silver_rate || 2330) : (todayGoldRate || summary.today_gold_rate);
                                                    const pledgeValue = (item.pledge_value !== undefined && item.pledge_value !== null)
                                                        ? item.pledge_value
                                                        : (isGoldSilver
                                                            ? item.calculations?.pledge_combined_value
                                                            : (isSilver ? item.calculations?.pledge_silver_value : item.calculations?.pledge_gold_value) || 0);
                                                    const currentValue = isGoldSilver
                                                        ? (item.calculations?.current_combined_value || 0)
                                                        : (isSilver ? item.calculations?.current_silver_value : item.calculations?.current_gold_value);
                                                    return (
                                                        <tr key={`${item.item_type || 'gold'}-${item.id}`} className={`table-row ${isClosed ? "item-closed-row" : ""}`}>
                                                            <td className="item-name-cell">
                                                                {item.item_name}
                                                                {isGoldSilver && <span style={{ fontSize: '0.7rem', backgroundColor: '#0284c7', color: '#fff', padding: '2px 6px', borderRadius: '4px', marginLeft: '6px', fontWeight: '600' }}>Gold &amp; Silver</span>}
                                                                {isSilver && <span style={{ fontSize: '0.7rem', backgroundColor: '#4b5563', color: '#fff', padding: '2px 6px', borderRadius: '4px', marginLeft: '6px' }}>Silver</span>}
                                                                {isClosed ? (
                                                                    <span style={{ fontSize: '0.7rem', backgroundColor: '#059669', color: '#fff', padding: '2px 6px', borderRadius: '4px', marginLeft: '6px', fontWeight: '600' }}>CLOSED</span>
                                                                ) : (
                                                                    <span style={{ fontSize: '0.7rem', backgroundColor: '#2563eb', color: '#fff', padding: '2px 6px', borderRadius: '4px', marginLeft: '6px', fontWeight: '600' }}>OPEN</span>
                                                                )}
                                                            </td>
                                                            <td className="weight-purity-cell">
                                                                {isGoldSilver ? (
                                                                    <div style={{ fontSize: "0.78rem", lineHeight: 1.35 }}>
                                                                        <div><strong style={{ color: "#eab308" }}>Au:</strong> {item.gold_gross_weight}g ({item.gold_purity_percentage}%)</div>
                                                                        <div><strong style={{ color: "#94a3b8" }}>Ag:</strong> {item.silver_gross_weight}g ({item.silver_purity_percentage}%)</div>
                                                                    </div>
                                                                ) : (
                                                                    <>
                                                                        {item.gross_weight}g
                                                                        {parseFloat(item.stone_weight) > 0 && ` (Net: ${(parseFloat(item.gross_weight) - parseFloat(item.stone_weight)).toFixed(3)}g)`}
                                                                        {` (${item.purity_percentage}%)`}
                                                                    </>
                                                                )}
                                                            </td>
                                                            <td className="gold-value-cell pledge-value-cell">
                                                                <span className="pledge-amount-val">₹{formatINR(pledgeValue)}</span>
                                                                <br />
                                                                <span className="monthly-rate-tag" style={{ fontSize: "0.75rem", color: "#9ca3af" }}>
                                                                    {isGoldSilver
                                                                        ? `(@ ₹${formatINR(item.buy_gold_rate)}/10g • ₹${formatINR(item.buy_silver_rate)}/1kg)`
                                                                        : `(@ ₹${formatINR(buyRate)}/${isSilver ? "1kg" : "10g"})`}
                                                                </span>
                                                            </td>
                                                            <td className="loan-cell">₹{formatINR(item.calculations.loan_amount)}</td>
                                                            <td className="pledge-date-cell">
                                                                {item.pledge_date || "N/A"}
                                                                <br />
                                                                {isClosed ? (
                                                                    <span className="duration-tag font-bold" style={{ color: "#10b981" }}>
                                                                        ✓ Paid & Settled
                                                                    </span>
                                                                ) : (
                                                                    <span className="duration-tag font-bold text-blue-600">
                                                                        {formatLoanDuration(item.calculations)}
                                                                    </span>
                                                                )}
                                                            </td>
                                                            <td className="interest-cell">
                                                                ₹{formatINR(item.calculations?.total_interest || 0)}
                                                                <br />
                                                                <span className="monthly-rate-tag">
                                                                    (₹{formatINR(item.calculations?.monthly_interest || 0)}/mo)
                                                                </span>
                                                            </td>
                                                            <td className="recoverable-cell">
                                                                {isClosed ? (
                                                                    <span className="recoverable-amount-wrap settled">
                                                                        <span className="recoverable-dot">✓</span>
                                                                        <span className="recoverable-amount-val">₹0.00</span>
                                                                    </span>
                                                                ) : (
                                                                    <span className="recoverable-amount-wrap">
                                                                        <span className="recoverable-dot">●</span>
                                                                        <span className="recoverable-amount-val">₹{formatINR(item.calculations.recoverable_amount)}</span>
                                                                    </span>
                                                                )}
                                                            </td>
                                                            <td className="gold-value-cell today-value-cell">
                                                                <span className={`today-amount-val ${isSilver ? "silver" : "gold"}`}>₹{formatINR(currentValue)}</span>
                                                                <br />
                                                                <span className="monthly-rate-tag" style={{ fontSize: "0.75rem", color: "#9ca3af" }}>
                                                                    {isGoldSilver
                                                                        ? `(@ ₹${formatINR(todayGoldRate || summary.today_gold_rate)}/10g • ₹${formatINR(summary.today_silver_rate || 2330)}/1kg)`
                                                                        : `(@ ₹${formatINR(todayRate)}/${isSilver ? "1kg" : "10g"})`}
                                                                </span>
                                                            </td>
                                                            <td className="locker-cell">{item.locker}</td>
                                                            <td className="action-cell">
                                                                <div className="action-buttons-group">
                                                                    <button
                                                                        onClick={() => {
                                                                            setSecurityTarget({
                                                                                action: "LOAN_SECURITY_VIEW",
                                                                                item: item,
                                                                                customer: cust,
                                                                            });
                                                                        }}
                                                                        className={`btn-table-action btn-loans ${isClosed ? "paid" : "active"}`}
                                                                        title={isClosed ? "Loan is closed and settled (Open to view or delete)" : "Manage Loans & Repayments"}
                                                                    >
                                                                        {isClosed ? "✓ Loans (Paid)" : " Loans"}
                                                                    </button>
                                                                    <button
                                                                        onClick={() => {
                                                                            if (!isClosed) {
                                                                                setSecurityTarget({
                                                                                    action: "EDIT_ITEM",
                                                                                    item: item,
                                                                                    customer: cust,
                                                                                });
                                                                            }
                                                                        }}
                                                                        disabled={isClosed}
                                                                        className="btn-table-action btn-edit"
                                                                        style={isClosed ? { opacity: 0.4, cursor: "not-allowed" } : {}}
                                                                        title={isClosed ? "This loan is closed and cannot be edited" : "Edit Item"}
                                                                    >
                                                                        Edit
                                                                    </button>
                                                                    <button
                                                                        onClick={() => setHistoryCustomer(cust)}
                                                                        className="btn-table-action btn-history"
                                                                        title="View Full Transaction History"
                                                                    >
                                                                        History
                                                                    </button>
                                                                </div>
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
                                            <strong className="summary-metric-value" style={{ color: "#eab308" }}>₹{formatINR(cust.totals.total_gold_value)}</strong>
                                        </div>
                                        {cust.totals.total_silver_value > 0 && (
                                            <div className="summary-metric-group">
                                                <span className="summary-metric-label">Silver Value:</span>
                                                <strong className="summary-metric-value" style={{ color: "#cbd5e1" }}>₹{formatINR(cust.totals.total_silver_value)}</strong>
                                            </div>
                                        )}
                                        <div className="summary-metric-group">
                                            <span className="summary-metric-label">Total Asset Value:</span>
                                            <strong className="summary-metric-value" style={{ color: "#38bdf8" }}>₹{formatINR(cust.totals.total_asset_value || cust.totals.total_gold_value)}</strong>
                                        </div>
                                        <div className="summary-metric-group">
                                            <span className="summary-metric-label">Total Loans Given:</span>
                                            <strong className="summary-metric-value highlight-blue">₹{formatINR(cust.totals.total_loan)}</strong>
                                        </div>
                                        <div className="summary-metric-group">
                                            <span className="summary-metric-label">FINAL TOTAL RECOVERABLE:</span>
                                            <strong className="summary-metric-value highlight-red"><span className="recoverable-dot">●</span> ₹{formatINR(cust.totals.total_recoverable)}</strong>
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>
                    );
                })}
            </div>

            {/* Pagination Controls */}
            {filteredCustomers.length > 0 && (
                <div className="pagination-bar">
                    <div className="pagination-info">
                        Showing <strong>{Math.min(startIndex + 1, filteredCustomers.length)}</strong>–<strong>{Math.min(startIndex + (pageSize === "all" ? filteredCustomers.length : activePageSize), filteredCustomers.length)}</strong> of <strong>{filteredCustomers.length.toLocaleString("en-IN")}</strong> customers
                    </div>
                    <div className="pagination-controls">
                        <button
                            type="button"
                            className="pagination-btn"
                            onClick={() => setCurrentPage(1)}
                            disabled={currentPage === 1}
                            title="First Page"
                        >
                            «
                        </button>
                        <button
                            type="button"
                            className="pagination-btn"
                            onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                            disabled={currentPage === 1}
                            title="Previous Page"
                        >
                            ‹ Prev
                        </button>

                        <span className="pagination-page-indicator">
                            Page <strong>{currentPage}</strong> of <strong>{totalPages}</strong>
                        </span>

                        <button
                            type="button"
                            className="pagination-btn"
                            onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                            disabled={currentPage >= totalPages}
                            title="Next Page"
                        >
                            Next ›
                        </button>
                        <button
                            type="button"
                            className="pagination-btn"
                            onClick={() => setCurrentPage(totalPages)}
                            disabled={currentPage >= totalPages}
                            title="Last Page"
                        >
                            »
                        </button>

                        <div className="pagination-pagesize-select-wrapper">
                            <label className="pagination-pagesize-label">Per page:</label>
                            <select
                                className="pagination-pagesize-select"
                                value={pageSize}
                                onChange={(e) => {
                                    setPageSize(e.target.value === "all" ? "all" : Number(e.target.value));
                                    setCurrentPage(1);
                                }}
                            >
                                <option value={15}>15</option>
                                <option value={25}>25</option>
                                <option value={50}>50</option>
                                <option value={100}>100</option>
                                <option value="all">All</option>
                            </select>
                        </div>
                    </div>
                </div>
            )}

            {/* Modals */}
            {showCreateLockerModal && (
                <div className="modal-backdrop">
                    <div className="modal-container">
                        <button onClick={() => setShowCreateLockerModal(false)} className="modal-close-btn">✕</button>
                        <CreateLockerModal
                            onClose={() => setShowCreateLockerModal(false)}
                            onSuccess={() => { setShowCreateLockerModal(false); fetchDashboardData(); }}
                        />
                    </div>
                </div>
            )}

            {showAddModal && (
                <div className="modal-backdrop">
                    <div className="modal-container">
                        <button onClick={() => setShowAddModal(false)} className="modal-close-btn">✕</button>
                        <AddCustomer onComplete={() => { setShowAddModal(false); fetchDashboardData(); }} />
                    </div>
                </div>
            )}

            {selectedCustomerForNewItem && (
                <div className="modal-backdrop">
                    <div className="modal-container">
                        <button onClick={() => setSelectedCustomerForNewItem(null)} className="modal-close-btn">✕</button>
                        <AddItemModal
                            customerId={selectedCustomerForNewItem}
                            onClose={() => setSelectedCustomerForNewItem(null)}
                            onSuccess={() => { setSelectedCustomerForNewItem(null); fetchDashboardData(); }}
                        />
                    </div>
                </div>
            )}

            {selectedItemForEdit && (
                <div className="modal-backdrop">
                    <div className="modal-container">
                        <button onClick={() => setSelectedItemForEdit(null)} className="modal-close-btn">✕</button>
                        <EditItemModal
                            item={selectedItemForEdit}
                            customer={selectedItemForEdit?.customer}
                            onClose={() => setSelectedItemForEdit(null)}
                            onSuccess={() => { setSelectedItemForEdit(null); fetchDashboardData(); }}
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
                            customer={activeLoanItem?.customer}
                            onClose={() => setActiveLoanItem(null)}
                            onSuccess={() => { fetchDashboardData(); }}
                            onDeleteItem={(targetItem) => {
                                setActiveLoanItem(null);
                                setSecurityTarget({
                                    action: "DELETE_ITEM",
                                    item: targetItem,
                                });
                            }}
                        />
                    </div>
                </div>
            )}

            {historyCustomer && (
                <CustomerHistoryModal
                    customer={historyCustomer}
                    onClose={() => setHistoryCustomer(null)}
                />
            )}

            {/* 2-Step Verification Modal */}
            {securityTarget && (
                <SecurityPopup
                    isOpen={!!securityTarget}
                    action={securityTarget.action}
                    title="Security Password Verification"
                    message={
                        securityTarget.action === "ADD_CUSTOMER"
                            ? "Enter your security password to add a new customer."
                            : securityTarget.action === "ADD_ITEM"
                                ? `Enter your security password to add an item for ${securityTarget.customer?.name || "the customer"}.`
                                : securityTarget.action === "EDIT_ITEM"
                                    ? `Enter your security password to edit ${securityTarget.item?.item_name || "the item"}.`
                                    : securityTarget.action === "DELETE_ITEM"
                                        ? `Enter your security password to delete ${securityTarget.item?.item_name || "the item"}.`
                                        : securityTarget.action === "LOAN_SECURITY_VIEW"
                                            ? `Enter your security password to view the loans for ${securityTarget.item?.item_name || "the item"}.`
                                            : "Enter your security password to continue."
                    }
                    onSuccess={handleSecuritySuccess}
                    onCancel={() => setSecurityTarget(null)}
                />
            )}

            {/* Modular Footer Component */}
            <Footer />
        </div>
    );
}
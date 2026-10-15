import { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { getAllRecordsApi } from "../../service/customerService";
import Navbar from "../../components/Navbar/Navbar";
import Footer from "../../components/Footer/Footer";
import CustomerHistoryModal from "../Customer/CustomerHistoryModal";
import "./AllRecords.css";

const formatINR = (val) => {
  return Number(val || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0
  });
};

export default function AllRecords() {
  const navigate = useNavigate();
  const { simulationDate, todayGoldRate } = useAuth();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedAssetFilter, setSelectedAssetFilter] = useState("all");
  const [selectedStatusFilter, setSelectedStatusFilter] = useState("all");
  const [selectedLoanStatusFilter, setSelectedLoanStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("name_asc");
  const [customerItemFilters, setCustomerItemFilters] = useState({});
  const [expandedCustomers, setExpandedCustomers] = useState({});
  const [historyCustomer, setHistoryCustomer] = useState(null);

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const fetchAllRecords = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    try {
      const res = await getAllRecordsApi(simulationDate, isRefresh);
      setData(res);
    } catch (err) {
      console.error("Failed to fetch master customer records:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [simulationDate]);

  useEffect(() => {
    fetchAllRecords();
  }, [fetchAllRecords]);

  const summary = data?.summary || {};
  const customers = data?.customers || [];

  // Toggle individual customer accordion
  const toggleCustomerExpand = (customerId) => {
    setExpandedCustomers(prev => ({
      ...prev,
      [customerId]: prev[customerId] !== undefined ? !prev[customerId] : false
    }));
  };

  // Expand / Collapse all
  const handleToggleAll = (expand) => {
    const nextState = {};
    customers.forEach(c => {
      nextState[c.id] = expand;
    });
    setExpandedCustomers(nextState);
  };

  // Reset all filters
  const handleResetFilters = () => {
    setSearchQuery("");
    setSelectedAssetFilter("all");
    setSelectedStatusFilter("all");
    setSelectedLoanStatusFilter("all");
    setSortBy("name_asc");
    setCurrentPage(1);
  };

  // Check if any filter is active
  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    selectedAssetFilter !== "all" ||
    selectedStatusFilter !== "all" ||
    selectedLoanStatusFilter !== "all" ||
    sortBy !== "name_asc";

  // Filter & Sort Logic (Memoized)
  const filteredCustomers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const result = customers
      .map(c => {
        let allCustomerItems = [...(c.items || []), ...(c.silver_items || [])];

        // 1. Metal Type Filter
        if (selectedAssetFilter === "gold") {
          allCustomerItems = allCustomerItems.filter(item => item.item_type === "gold" || !item.item_type);
        } else if (selectedAssetFilter === "silver") {
          allCustomerItems = allCustomerItems.filter(item => item.item_type === "silver");
        }

        // 2. Status Label Filter (Public / Old Customer / Deleted)
        if (selectedStatusFilter === "deleted") {
          allCustomerItems = allCustomerItems.filter(item => item.label === "deleted");
        } else if (selectedStatusFilter === "old_customer") {
          allCustomerItems = allCustomerItems.filter(item => item.label === "old customer");
        } else if (selectedStatusFilter === "public") {
          allCustomerItems = allCustomerItems.filter(item => !item.label);
        }

        // 3. Loan Status Filter (Open / Closed)
        if (selectedLoanStatusFilter === "open") {
          allCustomerItems = allCustomerItems.filter(item => {
            const calc = item.calculations || {};
            return calc.status !== "CLOSED" && (calc.loan_amount || 0) > 0;
          });
        } else if (selectedLoanStatusFilter === "closed") {
          allCustomerItems = allCustomerItems.filter(item => {
            const calc = item.calculations || {};
            return calc.status === "CLOSED" || (calc.loan_amount || 0) === 0;
          });
        }

        if (allCustomerItems.length === 0) return null;

        // 4. Search Filter (Customer details or item name/locker)
        if (query) {
          const matchesCustomer =
            (c.name || "").toLowerCase().includes(query) ||
            (c.mobile || "").includes(query) ||
            (c.address || "").toLowerCase().includes(query);

          const matchesItem = allCustomerItems.some(item =>
            (item.item_name || "").toLowerCase().includes(query) ||
            (item.locker || "").toLowerCase().includes(query)
          );

          if (!matchesCustomer && !matchesItem) return null;
        }

        return {
          ...c,
          displayItems: allCustomerItems
        };
      })
      .filter(Boolean);

    // Sorting
    result.sort((a, b) => {
      if (sortBy === "name_asc") {
        return (a.name || "").localeCompare(b.name || "");
      } else if (sortBy === "name_desc") {
        return (b.name || "").localeCompare(a.name || "");
      } else if (sortBy === "loan_desc") {
        return (b.totals?.total_loan || 0) - (a.totals?.total_loan || 0);
      } else if (sortBy === "recoverable_desc") {
        return (b.totals?.total_recoverable || 0) - (a.totals?.total_recoverable || 0);
      } else if (sortBy === "records_desc") {
        return (b.displayItems?.length || 0) - (a.displayItems?.length || 0);
      }
      return 0;
    });

    return result;
  }, [customers, selectedAssetFilter, selectedStatusFilter, selectedLoanStatusFilter, searchQuery, sortBy]);

  // Total matching records count across all filtered customers
  const totalMatchingRecords = useMemo(() => {
    return filteredCustomers.reduce((acc, c) => acc + (c.displayItems?.length || 0), 0);
  }, [filteredCustomers]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedAssetFilter, selectedStatusFilter, selectedLoanStatusFilter, sortBy]);

  // Pagination calculation
  const effectivePageSize = pageSize === "all" ? filteredCustomers.length || 1 : Number(pageSize);
  const totalPages = Math.max(1, Math.ceil(filteredCustomers.length / effectivePageSize));
  const startIndex = (currentPage - 1) * effectivePageSize;
  const paginatedCustomers = useMemo(() => {
    if (pageSize === "all") return filteredCustomers;
    return filteredCustomers.slice(startIndex, startIndex + effectivePageSize);
  }, [filteredCustomers, startIndex, effectivePageSize, pageSize]);

  // Export to CSV function
  const handleExportCSV = () => {
    if (filteredCustomers.length === 0) {
      alert("No records to export.");
      return;
    }

    const headers = [
      "Customer Name",
      "Mobile",
      "Address",
      "Metal",
      "Item Name",
      "Gross Wt (g)",
      "Stone Wt (g)",
      "Net Wt (g)",
      "Purity (%)",
      "Loan Disbursed (₹)",
      "Pledge Date",
      "Elapsed Time",
      "Monthly Interest (₹)",
      "Total Recoverable (₹)",
      "Locker",
      "Status Category",
      "Loan Status"
    ];

    const rows = [];
    filteredCustomers.forEach(cust => {
      (cust.displayItems || []).forEach(item => {
        const isGold = (item.item_type || "gold") === "gold";
        const calc = item.calculations || {};
        const netW = (Number(item.gross_weight) || 0) - (Number(item.stone_weight) || 0);
        const isClosed = calc.status === "CLOSED" || calc.loan_amount === 0;

        const durationStr =
          (calc.completed_months > 0 || (calc.days_elapsed || 0) >= 30)
            ? `${calc.completed_months ?? Math.floor((calc.days_elapsed || 0) / 30)}m ${calc.remaining_days ?? ((calc.days_elapsed || 0) % 30)}d`
            : `${calc.days_elapsed || 0}d`;

        rows.push([
          `"${(cust.name || "").replace(/"/g, '""')}"`,
          `"${cust.mobile || ""}"`,
          `"${(cust.address || "").replace(/"/g, '""')}"`,
          isGold ? "Gold" : "Silver",
          `"${(item.item_name || "").replace(/"/g, '""')}"`,
          Number(item.gross_weight || 0).toFixed(3),
          Number(item.stone_weight || 0).toFixed(3),
          netW.toFixed(3),
          `${item.purity_percentage || 0}%`,
          calc.loan_amount ?? item.actual_loan_amount ?? 0,
          item.pledge_date || "",
          `"${durationStr}"`,
          calc.monthly_interest ?? 0,
          calc.recoverable_amount ?? 0,
          `"${item.locker || "Locker A"}"`,
          item.label ? item.label.toUpperCase() : "PUBLIC",
          isClosed ? "CLOSED" : "OPEN"
        ]);
      });
    });

    const csvContent = "\uFEFF" + [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `master_customer_ledger_${simulationDate || new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="all-records-container">
      {/* Top Main Navigation Bar */}
      <Navbar />

      <main className="all-records-content">
        {/* Header Banner & Breadcrumbs */}
        <section className="ledger-header-banner">
          <div className="ledger-header-left">
            <div className="ledger-nav-breadcrumbs">
              <button
                type="button"
                className="btn-nav-link"
                onClick={() => navigate("/dashboard")}
                title="Return to Main Dashboard"
              >
                ← Dashboard
              </button>
              <button
                type="button"
                className="btn-nav-link"
                onClick={() => navigate("/secure-folder")}
                title="Go to Secure Private Folder"
              >
                🔒 Secure Folder
              </button>
            </div>

            <div className="ledger-title-group">
              <h1 className="ledger-main-title">
                📜 Master Customer History & Ledger
                <span className="ledger-title-badge">Complete Archive</span>
              </h1>
              <p className="ledger-subtitle">
                Unified master repository containing all Public, Old Customer (Private), and Deleted gold & silver loan records with historical audit logs.
              </p>
            </div>
          </div>

          <div className="ledger-header-actions">
            <button
              type="button"
              className="btn-ledger-action"
              onClick={() => fetchAllRecords(true)}
              disabled={refreshing}
              title="Refresh ledger with latest database records"
            >
              <span className={refreshing ? "spin-icon" : ""}>🔄</span>
              <span>{refreshing ? "Refreshing..." : "Refresh"}</span>
            </button>

            <button
              type="button"
              className="btn-ledger-action btn-export"
              onClick={handleExportCSV}
              title="Download master records spreadsheet as CSV"
            >
              📥 Export CSV
            </button>

            <button
              type="button"
              className="btn-ledger-action"
              onClick={() => window.print()}
              title="Print master customer ledger"
            >
              🖨️ Print
            </button>
          </div>
        </section>

        {/* High-Contrast Summary KPI Cards */}
        <section className="ledger-metric-grid">
          <div className="ledger-metric-card gold-border">
            <p className="ledger-metric-label">
              <span>🪙</span> Today's Gold Rate (24K)
            </p>
            <p className="ledger-metric-value" style={{ color: "var(--text-gold)" }}>
              ₹{formatINR(todayGoldRate || summary.today_gold_rate || 145000)}
            </p>
          </div>

          <div className="ledger-metric-card silver-border">
            <p className="ledger-metric-label">
              <span>🥈</span> Today's Silver Rate
            </p>
            <p className="ledger-metric-value" style={{ color: "#94a3b8" }}>
              ₹{formatINR(summary.today_silver_rate || 233000)}
            </p>
          </div>

          <div className="ledger-metric-card blue-border">
            <p className="ledger-metric-label">
              <span>👥</span> Total Customers
            </p>
            <p className="ledger-metric-value" style={{ color: "var(--blue-metric)" }}>
              {summary.total_customers || customers.length || 0}
            </p>
          </div>

          <div className="ledger-metric-card indigo-border">
            <p className="ledger-metric-label">
              <span>⚡</span> Total Active Loans
            </p>
            <p className="ledger-metric-value" style={{ color: "var(--indigo-metric)" }}>
              {summary.total_active_loans || 0}
            </p>
          </div>

          <div className="ledger-metric-card green-border">
            <p className="ledger-metric-label">
              <span>💰</span> Total Loans Disbursed
            </p>
            <p className="ledger-metric-value" style={{ color: "#34d399" }}>
              ₹{formatINR(summary.total_loan_amount || 0)}
            </p>
          </div>

          <div className="ledger-metric-card highlight-border">
            <p className="ledger-metric-label">
              <span>📈</span> Total Recoverable Amount
            </p>
            <p className="ledger-metric-value" style={{ color: "#10b981" }}>
              ₹{formatINR(summary.total_recoverable_amount || 0)}
            </p>
          </div>
        </section>

        {/* Filter, Search & Sorting Controls */}
        <section className="ledger-filter-section">
          {/* Top Search & Sort Row */}
          <div className="ledger-search-row">
            <div className="ledger-search-box">
              <span className="search-icon">🔍</span>
              <input
                type="text"
                placeholder="Search customer name, phone, address, ornament, or locker..."
                title="Search (Alt + R)"
                className="ledger-search-input"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="clear-search-btn"
                  onClick={() => setSearchQuery("")}
                  title="Clear search input"
                >
                  ✕
                </button>
              )}
            </div>

            <select
              className="ledger-sort-select"
              value={sortBy}
              onChange={e => setSortBy(e.target.value)}
              title="Sort customer list"
            >
              <option value="name_asc">Sort: Customer Name (A → Z)</option>
              <option value="name_desc">Sort: Customer Name (Z → A)</option>
              <option value="loan_desc">Sort: Highest Loan Disbursed</option>
              <option value="recoverable_desc">Sort: Highest Recoverable</option>
              <option value="records_desc">Sort: Most Pledged Items</option>
            </select>
          </div>

          {/* Filter Chips & Action Row */}
          <div className="ledger-filter-chips-row">
            <div className="filter-group-container">
              <span className="filter-group-label">Metal:</span>
              <button
                type="button"
                className={`filter-pill ${selectedAssetFilter === "all" ? "active" : ""}`}
                onClick={() => setSelectedAssetFilter("all")}
              >
                All Metals
              </button>
              <button
                type="button"
                className={`filter-pill ${selectedAssetFilter === "gold" ? "active" : ""}`}
                onClick={() => setSelectedAssetFilter("gold")}
              >
                🥇 Gold
              </button>
              <button
                type="button"
                className={`filter-pill ${selectedAssetFilter === "silver" ? "active" : ""}`}
                onClick={() => setSelectedAssetFilter("silver")}
              >
                🥈 Silver
              </button>
            </div>

            <div className="filter-group-container">
              <span className="filter-group-label">Category:</span>
              <button
                type="button"
                className={`filter-pill ${selectedStatusFilter === "all" ? "active" : ""}`}
                onClick={() => setSelectedStatusFilter("all")}
              >
                All Status
              </button>
              <button
                type="button"
                className={`filter-pill ${selectedStatusFilter === "public" ? "active" : ""}`}
                onClick={() => setSelectedStatusFilter("public")}
              >
                🌐 Public
              </button>
              <button
                type="button"
                className={`filter-pill ${selectedStatusFilter === "old_customer" ? "active" : ""}`}
                onClick={() => setSelectedStatusFilter("old_customer")}
              >
                🔒 Old Customer
              </button>
              <button
                type="button"
                className={`filter-pill ${selectedStatusFilter === "deleted" ? "active" : ""}`}
                onClick={() => setSelectedStatusFilter("deleted")}
              >
                🗑️ Deleted
              </button>
            </div>

            <div className="filter-group-container">
              <span className="filter-group-label">Loan State:</span>
              <button
                type="button"
                className={`filter-pill ${selectedLoanStatusFilter === "all" ? "active" : ""}`}
                onClick={() => setSelectedLoanStatusFilter("all")}
              >
                All Loans
              </button>
              <button
                type="button"
                className={`filter-pill ${selectedLoanStatusFilter === "open" ? "active" : ""}`}
                onClick={() => setSelectedLoanStatusFilter("open")}
              >
                ⚡ Active (Open)
              </button>
              <button
                type="button"
                className={`filter-pill ${selectedLoanStatusFilter === "closed" ? "active" : ""}`}
                onClick={() => setSelectedLoanStatusFilter("closed")}
              >
                ✓ Settled (Closed)
              </button>
            </div>

            <div className="ledger-bulk-actions">
              {hasActiveFilters && (
                <button
                  type="button"
                  className="btn-bulk-toggle"
                  onClick={handleResetFilters}
                  title="Clear all active filters"
                >
                  Reset Filters
                </button>
              )}

              <button
                type="button"
                className="btn-bulk-toggle"
                onClick={() => handleToggleAll(true)}
                title="Expand all customer cards"
              >
                Expand All
              </button>

              <button
                type="button"
                className="btn-bulk-toggle"
                onClick={() => handleToggleAll(false)}
                title="Collapse all customer cards"
              >
                Collapse All
              </button>
            </div>
          </div>
        </section>

        {/* Results Counter Banner */}
        <div style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "1.25rem",
          padding: "0 4px",
          fontSize: "0.85rem",
          color: "var(--text-muted)"
        }}>
          <div>
            Showing <strong style={{ color: "var(--text-white)" }}>{filteredCustomers.length}</strong> Customers
            {" "}(<strong style={{ color: "var(--gold-light)" }}>{totalMatchingRecords}</strong> Records)
            {hasActiveFilters && " matching current filters"}
          </div>
          {pageSize !== "all" && totalPages > 1 && (
            <div>
              Page {currentPage} of {totalPages}
            </div>
          )}
        </div>

        {/* Main Content Area */}
        {loading ? (
          <div style={{
            textAlign: "center",
            padding: "5rem 2rem",
            background: "var(--emerald-panel)",
            border: "1px solid var(--emerald-border)",
            borderRadius: "12px",
            color: "var(--text-muted)"
          }}>
            <div className="spin-icon" style={{ fontSize: "2.5rem", marginBottom: "1rem" }}>⚙️</div>
            <h3 style={{ margin: "0 0 0.5rem 0", color: "var(--text-white)", fontFamily: "'Playfair Display', serif" }}>
              Loading Master Customer Ledger...
            </h3>
            <p style={{ margin: 0, fontSize: "0.9rem" }}>
              Fetching public, private, and archived customer loan records...
            </p>
          </div>
        ) : filteredCustomers.length === 0 ? (
          <div style={{
            textAlign: "center",
            padding: "5rem 2rem",
            background: "var(--emerald-panel)",
            border: "1px solid var(--emerald-border)",
            borderRadius: "12px",
            color: "var(--text-muted)"
          }}>
            <div style={{ fontSize: "2.5rem", marginBottom: "1rem" }}>🔍</div>
            <h3 style={{ margin: "0 0 0.5rem 0", color: "var(--text-white)", fontFamily: "'Playfair Display', serif" }}>
              No Matching Customer Records Found
            </h3>
            <p style={{ margin: "0 0 1.5rem 0", fontSize: "0.9rem" }}>
              Try adjusting your search criteria, metal type, or status category filters.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                className="btn-customer-history"
                onClick={handleResetFilters}
              >
                Reset All Filters
              </button>
            )}
          </div>
        ) : (
          <div className="ledger-customer-list">
            {paginatedCustomers.map((cust) => {
              const isExpanded = expandedCustomers[cust.id] !== undefined ? expandedCustomers[cust.id] : true;
              const custItemFilter = customerItemFilters[cust.id] || "all";

              // Sub-filter items per customer if user toggles gold/silver inside customer card
              let displayItems = cust.displayItems || [];
              if (custItemFilter === "gold") {
                displayItems = displayItems.filter(item => item.item_type === "gold" || !item.item_type);
              } else if (custItemFilter === "silver") {
                displayItems = displayItems.filter(item => item.item_type === "silver");
              }

              const initialLetter = (cust.name || "C").charAt(0).toUpperCase();
              const totals = cust.totals || {};

              return (
                <article
                  key={`customer-${cust.id}`}
                  className={`ledger-customer-card ${isExpanded ? "expanded" : "collapsed"}`}
                >
                  {/* Card Header Accordion Bar */}
                  <header
                    className="ledger-card-header"
                    onClick={() => toggleCustomerExpand(cust.id)}
                  >
                    <div className="ledger-customer-profile">
                      <div className="customer-avatar-badge">
                        {initialLetter}
                      </div>

                      <div className="ledger-customer-info">
                        <div className="customer-name-row">
                          <h2 className="ledger-customer-name">
                            {cust.name}
                          </h2>
                          <span className="customer-phone-chip">
                            📞 {cust.mobile || "N/A"}
                          </span>
                        </div>
                        <p className="customer-address-text">
                          📍 {cust.address || "No address specified"}
                        </p>
                      </div>
                    </div>

                    <div className="ledger-card-summary-actions" onClick={e => e.stopPropagation()}>
                      {/* Customer Totals Ribbon */}
                      <div className="customer-totals-ribbon">
                        <span className="total-ribbon-item">
                          Total Loan: <strong className="gold-tone">₹{formatINR(totals.total_loan || 0)}</strong>
                        </span>
                        <span className="total-ribbon-item">
                          Recoverable: <strong className="green-tone">₹{formatINR(totals.total_recoverable || 0)}</strong>
                        </span>
                        <span className="total-ribbon-item">
                          Records: <strong>{cust.displayItems?.length || 0}</strong>
                        </span>
                      </div>

                      {/* View History Popup Button */}
                      <button
                        type="button"
                        className="btn-customer-history"
                        onClick={() => setHistoryCustomer({ id: cust.id, name: cust.name, mobile: cust.mobile })}
                        title="View complete loan and payment transaction statement in popup"
                      >
                        📜 View History
                      </button>

                      {/* Expand / Collapse Button */}
                      <button
                        type="button"
                        className="btn-expand-arrow"
                        onClick={() => toggleCustomerExpand(cust.id)}
                        title={isExpanded ? "Collapse records" : "Expand records"}
                      >
                        {isExpanded ? "▲" : "▼"}
                      </button>
                    </div>
                  </header>

                  {/* Card Body - Nested Table */}
                  {isExpanded && (
                    <div className="ledger-card-body">
                      {/* Sub-toolbar inside customer card */}
                      <div className="ledger-card-toolbar">
                        <div className="ledger-item-filter-tabs">
                          <button
                            type="button"
                            className={`item-filter-tab ${custItemFilter === "all" ? "active" : ""}`}
                            onClick={() => setCustomerItemFilters(prev => ({ ...prev, [cust.id]: "all" }))}
                          >
                            All ({cust.displayItems?.length || 0})
                          </button>
                          <button
                            type="button"
                            className={`item-filter-tab ${custItemFilter === "gold" ? "active" : ""}`}
                            onClick={() => setCustomerItemFilters(prev => ({ ...prev, [cust.id]: "gold" }))}
                          >
                            Gold ({cust.displayItems?.filter(i => (i.item_type || "gold") === "gold").length || 0})
                          </button>
                          <button
                            type="button"
                            className={`item-filter-tab ${custItemFilter === "silver" ? "active" : ""}`}
                            onClick={() => setCustomerItemFilters(prev => ({ ...prev, [cust.id]: "silver" }))}
                          >
                            Silver ({cust.displayItems?.filter(i => i.item_type === "silver").length || 0})
                          </button>
                        </div>
                      </div>

                      {/* Items Table */}
                      <div className="ledger-table-container">
                        <table className="ledger-table">
                          <thead>
                            <tr>
                              <th>Metal & Item</th>
                              <th>Weights (Gross / Stone / Net)</th>
                              <th>Purity</th>
                              <th>Disbursed Loan</th>
                              <th>Pledge Date & Duration</th>
                              <th>Interest</th>
                              <th>Recoverable Amount</th>
                              <th>Today's Valuation</th>
                              <th>Locker</th>
                              <th>Category</th>
                              <th>Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {displayItems.map((item, idx) => {
                              const isGold = (item.item_type || "gold") === "gold";
                              const isSilver = !isGold;
                              const calc = item.calculations || {};
                              const isClosed = calc.status === "CLOSED" || (calc.loan_amount || 0) === 0;
                              const netWeight = (Number(item.gross_weight) || 0) - (Number(item.stone_weight) || 0);

                              const pledgeVal = isSilver ? calc.pledge_silver_value : calc.pledge_gold_value;
                              const currentVal = isSilver ? calc.current_silver_value : calc.current_gold_value;
                              const buyRate = isSilver
                                ? (item.buy_silver_rate || (calc.buy_price_per_gram || 0) * 1000)
                                : (item.buy_gold_rate || (calc.buy_price_per_gram || 0) * 10);
                              const todayRate = isSilver
                                ? (summary.today_silver_rate || 233000)
                                : (todayGoldRate || summary.today_gold_rate || 145000);

                              return (
                                <tr
                                  key={`item-${item.item_type || "gold"}-${item.id}-${idx}`}
                                  className={`ledger-row ${isClosed ? "closed-loan" : ""}`}
                                >
                                  {/* Metal & Item Name */}
                                  <td>
                                    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                                      <span className={`badge-metal-tag ${isGold ? "gold" : "silver"}`}>
                                        {isGold ? "Gold" : "Silver"}
                                      </span>
                                      <span style={{ fontWeight: "600" }}>{item.item_name}</span>
                                      {isClosed ? (
                                        <span className="badge-loan-state closed">CLOSED</span>
                                      ) : (
                                        <span className="badge-loan-state open">OPEN</span>
                                      )}
                                    </div>
                                  </td>

                                  {/* Weights */}
                                  <td>
                                    <div className="weight-cell-stack">
                                      <span className="weight-net-highlight">
                                        Net: {netWeight.toFixed(3)}g
                                      </span>
                                      <span className="weight-detail-sub">
                                        Gross: {Number(item.gross_weight || 0).toFixed(3)}g
                                        {Number(item.stone_weight || 0) > 0 && ` | Stone: ${Number(item.stone_weight).toFixed(3)}g`}
                                      </span>
                                    </div>
                                  </td>

                                  {/* Purity */}
                                  <td>
                                    <span style={{ color: "var(--gold-light)", fontWeight: "600" }}>
                                      {item.purity_percentage}%
                                    </span>
                                  </td>

                                  {/* Disbursed Loan */}
                                  <td>
                                    <strong style={{ color: "var(--text-white)", fontSize: "0.9rem" }}>
                                      ₹{formatINR(calc.loan_amount ?? item.actual_loan_amount ?? 0)}
                                    </strong>
                                  </td>

                                  {/* Pledge Date & Duration */}
                                  <td>
                                    <div>{item.pledge_date || "N/A"}</div>
                                    <div style={{ fontSize: "0.72rem", color: isClosed ? "#10b981" : "#60a5fa", fontWeight: "600", marginTop: "2px" }}>
                                      {isClosed ? "✓ Settled" : (
                                        (calc.completed_months > 0 || (calc.days_elapsed || 0) >= 30)
                                          ? `${calc.completed_months ?? Math.floor((calc.days_elapsed || 0) / 30)}m ${calc.remaining_days ?? ((calc.days_elapsed || 0) % 30)}d (${calc.days_elapsed || 0}d)`
                                          : (calc.days_elapsed || 0) <= 15
                                            ? `${calc.days_elapsed || 0}d (Min 15d)`
                                            : `${calc.days_elapsed || 0}d`
                                      )}
                                    </div>
                                  </td>

                                  {/* Interest */}
                                  <td>
                                    <div>₹{formatINR(calc.total_interest || 0)}</div>
                                    <div style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>
                                      (₹{formatINR(calc.monthly_interest || 0)}/mo)
                                    </div>
                                  </td>

                                  {/* Recoverable Amount */}
                                  <td>
                                    <strong style={{ color: "#10b981", fontSize: "0.92rem" }}>
                                      ₹{formatINR(calc.recoverable_amount || 0)}
                                    </strong>
                                  </td>

                                  {/* Today's Valuation */}
                                  <td>
                                    <div style={{ color: isSilver ? "#cbd5e1" : "#eab308", fontWeight: "600" }}>
                                      ₹{formatINR(currentVal || 0)}
                                    </div>
                                    <div style={{ fontSize: "0.7rem", color: "var(--text-muted)" }}>
                                      (@ ₹{formatINR(todayRate)}/{isSilver ? "1kg" : "10g"})
                                    </div>
                                  </td>

                                  {/* Locker */}
                                  <td>
                                    <span style={{
                                      background: "var(--emerald-card)",
                                      border: "1px solid var(--emerald-border)",
                                      padding: "2px 8px",
                                      borderRadius: "4px",
                                      fontSize: "0.75rem",
                                      fontWeight: "600"
                                    }}>
                                      {item.locker || "Locker A"}
                                    </span>
                                  </td>

                                  {/* Category Label */}
                                  <td>
                                    {item.label === "deleted" ? (
                                      <span className="status-badge deleted">🗑️ Deleted</span>
                                    ) : item.label === "old customer" ? (
                                      <span className="status-badge old-customer">🔒 Old Customer</span>
                                    ) : (
                                      <span className="status-badge public">🌐 Public</span>
                                    )}
                                  </td>

                                  {/* Row Action */}
                                  <td>
                                    <button
                                      type="button"
                                      className="btn-customer-history"
                                      style={{ padding: "3px 8px", fontSize: "0.72rem" }}
                                      onClick={() => setHistoryCustomer({ id: cust.id, name: cust.name, mobile: cust.mobile })}
                                      title="Open full customer transaction history"
                                    >
                                      📜 History
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}

        {/* High-Performance Pagination Bar */}
        {filteredCustomers.length > 0 && (
          <footer className="ledger-pagination-bar">
            <div className="pagination-info">
              Showing {filteredCustomers.length > 0 ? startIndex + 1 : 0}–{Math.min(startIndex + effectivePageSize, filteredCustomers.length)} of {filteredCustomers.length} customers
            </div>

            <div className="pagination-controls">
              <button
                type="button"
                className="btn-page-nav"
                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                disabled={currentPage === 1}
                title="Previous page"
              >
                ◀
              </button>

              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter(page => page === 1 || page === totalPages || Math.abs(page - currentPage) <= 2)
                .map((page, idx, arr) => {
                  const prevPage = arr[idx - 1];
                  const showEllipsis = prevPage && page - prevPage > 1;

                  return (
                    <span key={`page-group-${page}`} style={{ display: "inline-flex", alignItems: "center" }}>
                      {showEllipsis && <span style={{ padding: "0 4px", color: "var(--text-muted)" }}>...</span>}
                      <button
                        type="button"
                        className={`btn-page-nav ${currentPage === page ? "active" : ""}`}
                        onClick={() => setCurrentPage(page)}
                      >
                        {page}
                      </button>
                    </span>
                  );
                })}

              <button
                type="button"
                className="btn-page-nav"
                onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                disabled={currentPage === totalPages}
                title="Next page"
              >
                ▶
              </button>
            </div>

            <div className="page-size-selector">
              <span>Per page:</span>
              <select
                className="page-size-select"
                value={pageSize}
                onChange={e => {
                  setPageSize(e.target.value);
                  setCurrentPage(1);
                }}
              >
                <option value="15">15</option>
                <option value="20">20</option>
                <option value="50">50</option>
                <option value="all">All</option>
              </select>
            </div>
          </footer>
        )}
      </main>

      {/* Customer History Popup Modal */}
      {historyCustomer && (
        <CustomerHistoryModal
          customer={historyCustomer}
          onClose={() => setHistoryCustomer(null)}
        />
      )}

      <Footer />
    </div>
  );
}

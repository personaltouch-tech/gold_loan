import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { getAllRecordsApi } from "../../service/customerService";
import { getUnsecuredLoansApi } from "../../service/unsecuredLoanService";
import Navbar from "../../components/Navbar/Navbar";
import Footer from "../../components/Footer/Footer";
import CustomerHistoryModal from "../Customer/CustomerHistoryModal";
import CustomerLedgerDetail from "./CustomerLedgerDetail.jsx";
import {
  Search,
  RotateCcw,
  FileDown,
  Printer,
  MoreVertical,
  X,
  Users,
  Coins,
  Shield,
  Archive,
  CreditCard,
  Filter,
  Eye,
  FileSpreadsheet,
  FileText
} from "lucide-react";
import "./AllRecords.css";

const formatINR = (val) => {
  const num = Number(val || 0);
  return "₹" + num.toLocaleString("en-IN", {
    maximumFractionDigits: 0,
    minimumFractionDigits: 0
  });
};

const formatDate = (dateStr) => {
  if (!dateStr) return "—";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  } catch {
    return dateStr;
  }
};

export default function AllRecords() {
  const navigate = useNavigate();
  const { simulationDate } = useAuth();

  const [data, setData] = useState(null);
  const [unsecuredData, setUnsecuredData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [fetchError, setFetchError] = useState(null);

  // Filter input states
  const [searchInput, setSearchInput] = useState("");
  const [metalFilter, setMetalFilter] = useState("all"); // 'all' | 'gold' | 'silver' | 'unsecured'
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [loanStatusFilter, setLoanStatusFilter] = useState("all");

  // Applied filter states
  const [appliedSearch, setAppliedSearch] = useState("");
  const [appliedMetal, setAppliedMetal] = useState("all");
  const [appliedCategory, setAppliedCategory] = useState("all");
  const [appliedLoanStatus, setAppliedLoanStatus] = useState("all");

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  // Detail & Modal state
  const [selectedCustomerForDetail, setSelectedCustomerForDetail] = useState(null);
  const [historyCustomerModal, setHistoryCustomerModal] = useState(null);

  // Portal 3-Dot Dropdown state
  const [dropdownState, setDropdownState] = useState(null);
  const portalDropdownRef = useRef(null);

  const handleToggleDropdown = (e, cust) => {
    e.stopPropagation();
    if (dropdownState && dropdownState.id === cust.id) {
      setDropdownState(null);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const menuEstimatedHeight = 220;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < menuEstimatedHeight && rect.top > menuEstimatedHeight;

    setDropdownState({
      id: cust.id,
      customer: cust,
      top: openUpward ? rect.top - 6 : rect.bottom + 6,
      right: Math.max(12, window.innerWidth - rect.right),
      openUpward
    });
  };

  useEffect(() => {
    if (!dropdownState) return;

    const handleClickOutside = (e) => {
      if (portalDropdownRef.current && !portalDropdownRef.current.contains(e.target)) {
        setDropdownState(null);
      }
    };

    const handleDismiss = () => {
      setDropdownState(null);
    };

    const handleKeyDown = (e) => {
      if (e.key === "Escape") setDropdownState(null);
    };

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("scroll", handleDismiss, true);
    window.addEventListener("resize", handleDismiss);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("scroll", handleDismiss, true);
      window.removeEventListener("resize", handleDismiss);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [dropdownState]);

  const fetchAllRecords = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setFetchError(null);
    try {
      const [res, unsecRes] = await Promise.all([
        getAllRecordsApi(simulationDate, isRefresh),
        getUnsecuredLoansApi(simulationDate, isRefresh).catch((err) => {
          console.warn("Could not fetch unsecured loans:", err);
          return [];
        })
      ]);
      setData(res);
      setUnsecuredData(Array.isArray(unsecRes) ? unsecRes : []);
    } catch (err) {
      console.error("Failed to fetch master customer records:", err);
      setFetchError("Unable to load customer history. Please check database connectivity.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [simulationDate]);

  useEffect(() => {
    fetchAllRecords();
  }, [fetchAllRecords]);

  // Combine Secured and Unsecured customer loan datasets
  const allMergedCustomers = useMemo(() => {
    const list = (data?.customers || []).map((c) => ({
      ...c,
      items: [...(c.items || [])],
      silver_items: [...(c.silver_items || [])],
      unsecured_items: []
    }));

    const customerByMobile = new Map();
    list.forEach((c) => {
      if (c.mobile) customerByMobile.set(String(c.mobile).trim(), c);
    });

    (unsecuredData || []).forEach((u) => {
      const uMobile = String(u.mobile || "").trim();
      const uLoans = (u.loans || []).map((l) => ({
        id: `u_${l.id}`,
        rawId: l.id,
        item_type: "unsecured",
        item_name: `Unsecured Loan #LN-${l.id}`,
        actual_loan_amount: Number(l.loan_amount || 0),
        pledge_date: l.pledge_date,
        monthly_interest_rate: l.monthly_interest_rate,
        is_privet: Boolean(l.is_privet),
        is_active: !l.is_completed,
        label: l.is_privet ? "old customer" : null,
        kisht_history: l.kisht_history || [],
        calculations: {
          loan_amount: Number(l.loan_amount || 0),
          recoverable_amount: Number(l.remaining_amount ?? l.total_payable_amount ?? l.loan_amount ?? 0),
          total_interest: Number(l.total_interest || 0),
          status: l.is_completed ? "CLOSED" : "OPEN"
        }
      }));

      if (uMobile && customerByMobile.has(uMobile)) {
        const existing = customerByMobile.get(uMobile);
        existing.unsecured_items = [...(existing.unsecured_items || []), ...uLoans];
        // Accumulate totals
        const addLoan = uLoans.reduce((sum, item) => sum + item.calculations.loan_amount, 0);
        const addRec = uLoans.reduce((sum, item) => sum + item.calculations.recoverable_amount, 0);
        existing.totals = {
          ...(existing.totals || {}),
          total_loan: (existing.totals?.total_loan || 0) + addLoan,
          total_recoverable: (existing.totals?.total_recoverable || 0) + addRec
        };
      } else {
        const totalLoan = uLoans.reduce((sum, item) => sum + item.calculations.loan_amount, 0);
        const totalRecoverable = uLoans.reduce((sum, item) => sum + item.calculations.recoverable_amount, 0);

        list.push({
          id: `U-${u.id}`,
          name: u.name,
          mobile: u.mobile,
          address: u.address,
          items: [],
          silver_items: [],
          unsecured_items: uLoans,
          totals: {
            total_loan: totalLoan,
            total_recoverable: totalRecoverable
          }
        });
      }
    });

    return list;
  }, [data, unsecuredData]);

  // Aggregate Metrics across Gold, Silver, and Unsecured records
  const archiveMetrics = useMemo(() => {
    let goldCount = 0;
    let silverCount = 0;
    let unsecuredCount = 0;
    let archivedOrDeletedCount = 0;

    allMergedCustomers.forEach((c) => {
      const gItems = c.items || [];
      const sItems = c.silver_items || [];
      const uItems = c.unsecured_items || [];

      goldCount += gItems.length;
      silverCount += sItems.length;
      unsecuredCount += uItems.length;

      [...gItems, ...sItems, ...uItems].forEach((item) => {
        if (item.label === "deleted" || item.label === "old customer" || !item.is_active || item.is_privet) {
          archivedOrDeletedCount += 1;
        }
      });
    });

    return {
      totalCustomers: allMergedCustomers.length,
      goldRecords: goldCount,
      silverRecords: silverCount,
      unsecuredRecords: unsecuredCount,
      archivedRecords: archivedOrDeletedCount
    };
  }, [allMergedCustomers]);

  // Apply filters action
  const handleApplyFilters = () => {
    setAppliedSearch(searchInput);
    setAppliedMetal(metalFilter);
    setAppliedCategory(categoryFilter);
    setAppliedLoanStatus(loanStatusFilter);
    setCurrentPage(1);
  };

  // Reset filters action
  const handleResetFilters = () => {
    setSearchInput("");
    setMetalFilter("all");
    setCategoryFilter("all");
    setLoanStatusFilter("all");

    setAppliedSearch("");
    setAppliedMetal("all");
    setAppliedCategory("all");
    setAppliedLoanStatus("all");
    setCurrentPage(1);
  };

  // Filter logic including Unsecured Loans
  const filteredCustomers = useMemo(() => {
    const query = appliedSearch.trim().toLowerCase();

    const result = allMergedCustomers
      .map((c) => {
        let allItems = [
          ...(c.items || []),
          ...(c.silver_items || []),
          ...(c.unsecured_items || [])
        ];

        // 1. Loan Type / Metal Filter (Gold, Silver, Unsecured, All)
        if (appliedMetal === "gold") {
          allItems = allItems.filter((i) => i.item_type === "gold" || (!i.item_type && !i.item_type?.includes("silver") && !i.item_type?.includes("unsecured")));
        } else if (appliedMetal === "silver") {
          allItems = allItems.filter((i) => i.item_type === "silver");
        } else if (appliedMetal === "unsecured") {
          allItems = allItems.filter((i) => i.item_type === "unsecured");
        }

        // 2. Category Filter
        if (appliedCategory === "deleted") {
          allItems = allItems.filter((i) => i.label === "deleted" || !i.is_active);
        } else if (appliedCategory === "old_customer") {
          allItems = allItems.filter((i) => i.label === "old customer" || i.is_privet);
        } else if (appliedCategory === "public") {
          allItems = allItems.filter((i) => !i.label && !i.is_privet && i.is_active !== false);
        }

        // 3. Loan Status Filter
        if (appliedLoanStatus === "open") {
          allItems = allItems.filter((i) => {
            const calc = i.calculations || {};
            return calc.status !== "CLOSED" && (calc.loan_amount || 0) > 0;
          });
        } else if (appliedLoanStatus === "closed") {
          allItems = allItems.filter((i) => {
            const calc = i.calculations || {};
            return calc.status === "CLOSED" || (calc.loan_amount || 0) === 0;
          });
        }

        if (allItems.length === 0) return null;

        // 4. Search Filter
        if (query) {
          const matchesCustomer =
            (c.name || "").toLowerCase().includes(query) ||
            (c.mobile || "").includes(query) ||
            (c.address || "").toLowerCase().includes(query) ||
            String(c.id || "").includes(query);

          const matchesItem = allItems.some(
            (i) =>
              (i.item_name || "").toLowerCase().includes(query) ||
              (i.locker || "").toLowerCase().includes(query) ||
              String(i.id || "").includes(query)
          );

          if (!matchesCustomer && !matchesItem) return null;
        }

        // Latest Activity Date
        let latestDate = null;
        allItems.forEach((i) => {
          if (i.pledge_date) {
            const d = new Date(i.pledge_date);
            if (!latestDate || d > latestDate) latestDate = d;
          }
        });

        // Category Tag
        let primaryCategory = "Public";
        const hasDeleted = allItems.some((i) => i.label === "deleted" || !i.is_active);
        const hasPrivate = allItems.some((i) => i.label === "old customer" || i.is_privet);
        const allClosed = allItems.every((i) => i.calculations?.status === "CLOSED" || i.calculations?.loan_amount === 0);

        if (hasDeleted) primaryCategory = "Deleted";
        else if (hasPrivate) primaryCategory = "Old / Private";
        else if (allClosed) primaryCategory = "Settled";
        else primaryCategory = "Public";

        const goldCount = allItems.filter((i) => (i.item_type || "gold") === "gold").length;
        const silverCount = allItems.filter((i) => i.item_type === "silver").length;
        const unsecuredCount = allItems.filter((i) => i.item_type === "unsecured").length;

        // Recalculate totals for display based on filtered items
        const totalLoanAmt = allItems.reduce((acc, item) => acc + (item.calculations?.loan_amount || 0), 0);
        const totalRecoverableAmt = allItems.reduce((acc, item) => acc + (item.calculations?.recoverable_amount || 0), 0);

        return {
          ...c,
          displayItems: allItems,
          displayGoldCount: goldCount,
          displaySilverCount: silverCount,
          displayUnsecuredCount: unsecuredCount,
          filteredTotalLoan: totalLoanAmt,
          filteredTotalRecoverable: totalRecoverableAmt,
          latestActivityDate: latestDate,
          categoryBadge: primaryCategory
        };
      })
      .filter(Boolean);

    return result;
  }, [allMergedCustomers, appliedMetal, appliedCategory, appliedLoanStatus, appliedSearch]);

  // Pagination calculation
  const totalPages = Math.max(1, Math.ceil(filteredCustomers.length / pageSize));
  const startIndex = (currentPage - 1) * pageSize;
  const paginatedCustomers = useMemo(() => {
    return filteredCustomers.slice(startIndex, startIndex + pageSize);
  }, [filteredCustomers, startIndex, pageSize]);

  // Export to CSV
  const handleExportCSV = () => {
    if (filteredCustomers.length === 0) {
      alert("No records to export.");
      return;
    }

    const headers = [
      "Customer ID",
      "Customer Name",
      "Mobile",
      "Loan Type",
      "Item / Description",
      "Disbursed Loan (₹)",
      "Pledge Date",
      "Recoverable Amount (₹)",
      "Category",
      "Loan Status"
    ];

    const rows = [];
    filteredCustomers.forEach((cust) => {
      (cust.displayItems || []).forEach((item) => {
        const typeStr = item.item_type === "unsecured" ? "Unsecured" : item.item_type === "silver" ? "Silver" : "Gold";
        const calc = item.calculations || {};
        const isClosed = calc.status === "CLOSED" || calc.loan_amount === 0;

        rows.push([
          cust.id,
          `"${(cust.name || "").replace(/"/g, '""')}"`,
          `"${cust.mobile || ""}"`,
          typeStr,
          `"${(item.item_name || "").replace(/"/g, '""')}"`,
          calc.loan_amount ?? item.actual_loan_amount ?? 0,
          item.pledge_date || "",
          calc.recoverable_amount ?? 0,
          item.label ? item.label.toUpperCase() : "PUBLIC",
          isClosed ? "CLOSED" : "OPEN"
        ]);
      });
    });

    const csvContent = "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `customer_history_ledger_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Export single customer history to CSV
  const handleExportSingleCustomerCSV = (cust) => {
    if (!cust) return;
    const items = cust.displayItems || cust.items || [];
    const unsecured = cust.unsecured_items || [];
    if (items.length === 0 && unsecured.length === 0) {
      alert("No loan items found for this customer.");
      return;
    }

    const headers = [
      "Customer ID",
      "Customer Name",
      "Mobile",
      "Loan Type",
      "Item / Description",
      "Disbursed Loan (₹)",
      "Pledge Date",
      "Recoverable Amount (₹)",
      "Category",
      "Loan Status"
    ];

    const rows = [];
    items.forEach((item) => {
      const typeStr = item.item_type === "unsecured" ? "Unsecured" : item.item_type === "silver" ? "Silver" : "Gold";
      const calc = item.calculations || {};
      const isClosed = calc.status === "CLOSED" || calc.loan_amount === 0;

      rows.push([
        cust.id,
        `"${(cust.name || "").replace(/"/g, '""')}"`,
        `"${cust.mobile || ""}"`,
        typeStr,
        `"${(item.item_name || "").replace(/"/g, '""')}"`,
        calc.loan_amount ?? item.actual_loan_amount ?? 0,
        item.pledge_date || "",
        calc.recoverable_amount ?? 0,
        item.label ? item.label.toUpperCase() : "PUBLIC",
        isClosed ? "CLOSED" : "OPEN"
      ]);
    });

    const csvContent = "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const safeName = (cust.name || `customer_${cust.id}`).replace(/[^a-zA-Z0-9_-]/g, "_");
    link.setAttribute("download", `${safeName}_ledger_records.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrint = () => {
    window.print();
  };

  // If viewing ledger detail
  if (selectedCustomerForDetail) {
    return (
      <div className="all-records-container">
        <Navbar />
        <main className="all-records-content">
          <CustomerLedgerDetail
            customer={selectedCustomerForDetail}
            onBack={() => setSelectedCustomerForDetail(null)}
          />
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="all-records-container">
      <Navbar />

      <main className="all-records-content">
        {/* Printable Header */}
        <div className="print-only-header">
          <h2>MAHAKALI JEWELLERS - CUSTOMER HISTORY & LEDGER</h2>
          <p>Generated: {new Date().toLocaleDateString("en-IN")}</p>
          <hr />
        </div>

        {/* Top Breadcrumb */}
        <div className="clean-breadcrumb-row no-print">
          <span className="breadcrumb-muted" onClick={() => navigate("/dashboard")}>Home</span>
          <span className="breadcrumb-slash">&gt;</span>
          <span className="breadcrumb-active">Customer History</span>
        </div>

        {/* Page Header */}
        <header className="page-header-row no-print">
          <div className="header-left-title-box">

            <div className="header-text-block">
              <h1 className="header-main-heading">Customer History & Ledger</h1>
              <p className="header-sub-heading">
                Search and review customer records, previous loans, payments and archived items.
              </p>
            </div>
          </div>

          <div className="header-right-action-buttons">
            <button
              type="button"
              className="btn-header-action"
              onClick={() => fetchAllRecords(true)}
              disabled={refreshing}
            >
              <RotateCcw size={14} className={refreshing ? "spin-icon" : ""} />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              className="btn-header-action"
              onClick={handleExportCSV}
            >
              <FileDown size={14} />
              <span>Export CSV</span>
            </button>

            <button
              type="button"
              className="btn-header-action"
              onClick={handlePrint}
            >
              <Printer size={14} />
              <span>Print</span>
            </button>
          </div>
        </header>

        {/* 5 Summary Cards (Including Unsecured Loans) */}
        <section className="summary-cards-container no-print" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))" }}>
          {/* Card 1: Total Customers */}
          <div className="stat-summary-card">

            <div className="stat-content-wrapper">
              <span className="stat-card-label">Total Customers</span>
              <span className="stat-card-number">{loading ? "—" : archiveMetrics.totalCustomers}</span>
              <span className="stat-card-sub">All records</span>
            </div>
          </div>

          {/* Card 2: Gold Records */}
          <div className="stat-summary-card">

            <div className="stat-content-wrapper">
              <span className="stat-card-label">Gold Records</span>
              <span className="stat-card-number">{loading ? "—" : archiveMetrics.goldRecords}</span>
              <span className="stat-card-sub">Gold item records</span>
            </div>
          </div>

          {/* Card 3: Silver Records */}
          <div className="stat-summary-card">

            <div className="stat-content-wrapper">
              <span className="stat-card-label">Silver Records</span>
              <span className="stat-card-number">{loading ? "—" : archiveMetrics.silverRecords}</span>
              <span className="stat-card-sub">Silver item records</span>
            </div>
          </div>

          {/* Card 4: Unsecured Loans */}
          <div className="stat-summary-card">

            <div className="stat-content-wrapper">
              <span className="stat-card-label">Unsecured Loans</span>
              <span className="stat-card-number">{loading ? "—" : archiveMetrics.unsecuredRecords}</span>
              <span className="stat-card-sub">Personal / Unsecured</span>
            </div>
          </div>

          {/* Card 5: Archived Records */}
          <div className="stat-summary-card">

            <div className="stat-content-wrapper">
              <span className="stat-card-label">Archived Records</span>
              <span className="stat-card-number">{loading ? "—" : archiveMetrics.archivedRecords}</span>
              <span className="stat-card-sub">Old / Private / Deleted</span>
            </div>
          </div>
        </section>

        {/* Search and Filter Box */}
        <section className="filter-box-card no-print">
          {/* Top Search Input */}
          <div className="filter-search-input-wrapper">
            <Search size={16} className="filter-search-icon" />
            <input
              type="text"
              className="filter-search-field"
              placeholder="Search customer name, mobile, address, loan ID, or locker..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleApplyFilters();
              }}
            />
            {searchInput && (
              <button
                type="button"
                className="filter-search-clear"
                onClick={() => setSearchInput("")}
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Bottom Filter Selectors Row */}
          <div className="filter-selectors-row">
            {/* Unsecured Loan / Metal Selector */}
            <div className="filter-select-column">
              <label className="filter-select-label">Loan Type / Metal</label>
              <select
                className="filter-select-dropdown"
                value={metalFilter}
                onChange={(e) => setMetalFilter(e.target.value)}
              >
                <option value="all">All Loans (Gold, Silver, Unsecured)</option>
                <option value="gold">Gold Loan</option>
                <option value="silver">Silver Loan</option>
                <option value="unsecured">Unsecured Loan</option>
              </select>
            </div>

            <div className="filter-select-column">
              <label className="filter-select-label">Record Category</label>
              <select
                className="filter-select-dropdown"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="all">All Records</option>
                <option value="public">Public</option>
                <option value="old_customer">Old / Private</option>
                <option value="deleted">Deleted</option>
              </select>
            </div>

            <div className="filter-select-column">
              <label className="filter-select-label">Loan Status</label>
              <select
                className="filter-select-dropdown"
                value={loanStatusFilter}
                onChange={(e) => setLoanStatusFilter(e.target.value)}
              >
                <option value="all">All Loans</option>
                <option value="open">Active (Open)</option>
                <option value="closed">Settled (Closed)</option>
              </select>
            </div>

            <div className="filter-action-buttons-group">
              <button
                type="button"
                className="btn-apply-filters"
                onClick={handleApplyFilters}
              >
                <Filter size={14} />
                <span>Apply Filters</span>
              </button>

              <button
                type="button"
                className="btn-reset-filters"
                onClick={handleResetFilters}
              >
                <RotateCcw size={14} />
                <span>Reset</span>
              </button>
            </div>
          </div>
        </section>

        {/* Results Counter and Top Pagination Bar */}
        <div className="table-header-meta-row no-print">
          <div className="table-result-count-label">
            Showing <strong>{filteredCustomers.length > 0 ? startIndex + 1 : 0}–{Math.min(startIndex + pageSize, filteredCustomers.length)}</strong> of <strong>{filteredCustomers.length}</strong> customers
            {appliedMetal === "unsecured" && (
              <span className="badge-unsecured" style={{ marginLeft: "8px", padding: "2px 8px", borderRadius: "4px", fontSize: "11px" }}>
                Unsecured Loans Only
              </span>
            )}
          </div>

          {totalPages > 1 && (
            <div className="table-pagination-pills">
              <button
                type="button"
                className="page-pill-arrow"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
              >
                &lt;
              </button>

              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter((p) => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 2)
                .map((p, idx, arr) => {
                  const prev = arr[idx - 1];
                  const showEllipsis = prev && p - prev > 1;

                  return (
                    <span key={`p-${p}`} style={{ display: "inline-flex", alignItems: "center" }}>
                      {showEllipsis && <span className="page-pill-ellipsis">...</span>}
                      <button
                        type="button"
                        className={`page-pill-number ${currentPage === p ? "active" : ""}`}
                        onClick={() => setCurrentPage(p)}
                      >
                        {p}
                      </button>
                    </span>
                  );
                })}

              <button
                type="button"
                className="page-pill-arrow"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
              >
                &gt;
              </button>
            </div>
          )}
        </div>

        {/* Main Customer History Data Table Card */}
        <section className="main-table-wrapper-card">
          {loading && (
            <div className="table-loading-spinner-box">
              <div className="financial-spinner" />
              <span>Loading Customer History & Ledger...</span>
            </div>
          )}

          {!loading && fetchError && (
            <div className="table-error-state-box">
              <p className="font-semibold text-slate-800">{fetchError}</p>
              <button
                type="button"
                className="btn-apply-filters mt-3"
                onClick={() => fetchAllRecords()}
              >
                Retry
              </button>
            </div>
          )}

          {!loading && !fetchError && filteredCustomers.length === 0 && (
            <div className="table-empty-state-box">
              <h3 className="empty-title">No customer records found.</h3>
              <p className="empty-subtitle">Try changing your search keywords or filter criteria.</p>
              <button
                type="button"
                className="btn-reset-filters mt-3"
                onClick={handleResetFilters}
              >
                Reset Filters
              </button>
            </div>
          )}

          {!loading && !fetchError && filteredCustomers.length > 0 && (
            <div className="overflow-x-auto">
              <table className="exact-data-table">
                <thead>
                  <tr>
                    <th style={{ width: "40px" }}>#</th>
                    <th>Customer</th>
                    <th>Mobile</th>
                    <th className="text-center">Gold Records</th>
                    <th className="text-center">Silver Records</th>
                    <th className="text-center">Unsecured Loans</th>
                    <th className="text-right">Total Loan Amount</th>
                    <th className="text-right">Recoverable Amount</th>
                    <th className="text-center">Record Category</th>
                    <th className="text-center">Latest Activity</th>
                    <th className="text-right no-print">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedCustomers.map((cust, idx) => {
                    const rowNum = startIndex + idx + 1;
                    const isDropdownOpen = dropdownState?.id === cust.id;
                    const custIdFormatted = String(cust.id).startsWith("U-")
                      ? `UNSEC-${cust.id.replace("U-", "").padStart(3, "0")}`
                      : `CUST-${String(cust.id).padStart(3, "0")}`;

                    return (
                      <tr key={`cust-${cust.id}`}>
                        {/* 1. # */}
                        <td className="text-muted font-mono">{rowNum}</td>

                        {/* 2. Customer: Name + ID */}
                        <td>
                          <div className="cust-name-cell">
                            <span className="cust-full-name">{cust.name}</span>
                            <span className="cust-id-code">ID: {custIdFormatted}</span>
                          </div>
                        </td>

                        {/* 3. Mobile */}
                        <td className="font-mono text-slate-600">
                          {cust.mobile || "—"}
                        </td>

                        {/* 4. Gold Records */}
                        <td className="text-center font-mono">
                          {cust.displayGoldCount}
                        </td>

                        {/* 5. Silver Records */}
                        <td className="text-center font-mono">
                          {cust.displaySilverCount}
                        </td>

                        {/* 6. Unsecured Loans */}
                        <td className="text-center font-mono">
                          {cust.displayUnsecuredCount > 0 ? (
                            <span className="exact-category-badge badge-unsecured" style={{ padding: "2px 6px" }}>
                              {cust.displayUnsecuredCount}
                            </span>
                          ) : (
                            <span className="text-muted">0</span>
                          )}
                        </td>

                        {/* 7. Total Loan Amount */}
                        <td className="text-right font-mono font-medium">
                          {formatINR(cust.filteredTotalLoan ?? cust.totals?.total_loan ?? 0)}
                        </td>

                        {/* 8. Recoverable Amount */}
                        <td className="text-right font-mono font-semibold">
                          {formatINR(cust.filteredTotalRecoverable ?? cust.totals?.total_recoverable ?? 0)}
                        </td>

                        {/* 9. Record Category Badge */}
                        <td className="text-center">
                          <span
                            className={`exact-category-badge ${cust.categoryBadge === "Public"
                              ? "badge-public"
                              : cust.categoryBadge === "Old / Private"
                                ? "badge-private"
                                : cust.categoryBadge === "Deleted"
                                  ? "badge-deleted"
                                  : cust.categoryBadge === "Settled"
                                    ? "badge-settled"
                                    : "badge-active"
                              }`}
                          >
                            {cust.categoryBadge}
                          </span>
                        </td>

                        {/* 10. Latest Activity */}
                        <td className="text-center font-mono text-slate-500 text-sm">
                          {cust.latestActivityDate ? formatDate(cust.latestActivityDate) : "—"}
                        </td>

                        {/* 11. Actions */}
                        <td className="text-right no-print">
                          <div className="exact-action-group">
                            <button
                              type="button"
                              className="btn-view-ledger-solid"
                              onClick={() => setSelectedCustomerForDetail(cust)}
                              title="Open complete customer ledger"
                            >
                              View Ledger
                            </button>

                            {/* 3-Dot More Menu Trigger */}
                            <button
                              type="button"
                              className={`btn-dots-square ${isDropdownOpen ? "active" : ""}`}
                              onClick={(e) => handleToggleDropdown(e, cust)}
                              title="Customer actions"
                              aria-label="Customer actions"
                            >
                              <MoreVertical size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      {/* Customer History Popup Modal */}
      {historyCustomerModal && (
        <CustomerHistoryModal
          customer={historyCustomerModal}
          onClose={() => setHistoryCustomerModal(null)}
        />
      )}

      {/* Portal-based 3-Dot Dropdown Menu (impervious to table or card overflow clipping) */}
      {dropdownState &&
        createPortal(
          <div
            ref={portalDropdownRef}
            className={`dropdown-menu-portal ${dropdownState.openUpward ? "dropdown-upward" : "dropdown-downward"}`}
            style={{
              top: dropdownState.openUpward ? undefined : `${dropdownState.top}px`,
              bottom: dropdownState.openUpward ? `${Math.max(12, window.innerHeight - dropdownState.top)}px` : undefined,
              right: `${dropdownState.right}px`
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="dropdown-portal-header">
              <span className="dropdown-portal-cust-name" title={dropdownState.customer.name}>
                {dropdownState.customer.name || "Customer"}
              </span>
              <span className="dropdown-portal-cust-id">
                ID: #{dropdownState.customer.id} {dropdownState.customer.mobile ? `• ${dropdownState.customer.mobile}` : ""}
              </span>
            </div>

            <div className="dropdown-portal-divider" />

            <button
              type="button"
              className="dropdown-portal-item"
              onClick={() => {
                const cust = dropdownState.customer;
                setDropdownState(null);
                setSelectedCustomerForDetail(cust);
              }}
            >
              <Eye size={14} className="dropdown-portal-icon" />
              <span>View Customer Ledger</span>
            </button>

            <button
              type="button"
              className="dropdown-portal-item"
              onClick={() => {
                const cust = dropdownState.customer;
                setDropdownState(null);
                setHistoryCustomerModal({
                  id: cust.id,
                  name: cust.name,
                  mobile: cust.mobile
                });
              }}
            >
              <RotateCcw size={14} className="dropdown-portal-icon" />
              <span>View Audit History</span>
            </button>

            <button
              type="button"
              className="dropdown-portal-item"
              onClick={() => {
                const cust = dropdownState.customer;
                setDropdownState(null);
                setSelectedCustomerForDetail(cust);
                setTimeout(() => window.print(), 350);
              }}
            >
              <Printer size={14} className="dropdown-portal-icon" />
              <span>Print Statement</span>
            </button>

            <button
              type="button"
              className="dropdown-portal-item"
              onClick={() => {
                const cust = dropdownState.customer;
                setDropdownState(null);
                handleExportSingleCustomerCSV(cust);
              }}
            >
              <FileSpreadsheet size={14} className="dropdown-portal-icon" />
              <span>Export Customer (CSV)</span>
            </button>
          </div>,
          document.body
        )}

      <Footer />
    </div>
  );
}

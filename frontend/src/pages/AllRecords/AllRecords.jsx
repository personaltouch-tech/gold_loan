import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../context/AuthContext";
import {
  getAllRecordsPaginatedApi,
  recoverGoldItemApi,
  recoverChildLoanApi
} from "../../service/customerService";
import { dataCache } from "../../service/dataCache";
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
  Filter,
  Eye,
  FileSpreadsheet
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
  const { t } = useTranslation();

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

  // Pagination & Lazy-Loading states (matching Secured & Unsecured defaults)
  const [viewMode, setViewMode] = useState("paged"); // "paged" | "lazy"
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const initialCacheKey = `all_records_page_${simulationDate || "default"}_1_25__all_all_all`;
  const initialCached = (() => {
    try {
      return dataCache.get(initialCacheKey);
    } catch {
      return null;
    }
  })();

  const [customers, setCustomers] = useState(() => initialCached?.customers || []);
  const [summary, setSummary] = useState(
    () =>
      initialCached?.summary || {
        total_customers: 0,
        gold_records: 0,
        silver_records: 0,
        gold_silver_records: 0,
        unsecured_records: 0,
        archived_records: 0
      }
  );
  const [pagination, setPagination] = useState(
    () =>
      initialCached?.pagination || {
        page: 1,
        page_size: 25,
        total_items: 0,
        total_pages: 1,
        has_more: false
      }
  );

  const [loading, setLoading] = useState(() => !initialCached);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [fetchError, setFetchError] = useState(null);

  // Detail & Modal state
  const [selectedCustomerForDetail, setSelectedCustomerForDetail] = useState(null);
  const [historyCustomerModal, setHistoryCustomerModal] = useState(null);
  const [recoverModalCustomer, setRecoverModalCustomer] = useState(null);
  const [recoveringKey, setRecoveringKey] = useState(null);
  const [recoverFeedback, setRecoverFeedback] = useState(null);
  const recoverLockRef = useRef(false);

  const getDeletedRecordsForCustomer = useCallback((cust) => {
    if (!cust) return [];
    const deletedGold = (cust.items || []).filter((i) => i.is_active === false || i.label === "deleted");
    const deletedSilver = (cust.silver_items || []).filter((i) => i.is_active === false || i.label === "deleted");
    const deletedGoldSilver = (cust.gold_silver_items || []).filter((i) => i.is_active === false || i.label === "deleted");
    const deletedChildren = cust.deleted_child_loans || [];
    return [...deletedGold, ...deletedSilver, ...deletedGoldSilver, ...deletedChildren];
  }, []);

  // Portal 3-Dot Dropdown state
  const [dropdownState, setDropdownState] = useState(null);
  const portalDropdownRef = useRef(null);
  const loadMoreSentinelRef = useRef(null);
  const activeAbortRef = useRef(null);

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

  const fetchRecordsPage = useCallback(
    async ({ pageToLoad = 1, append = false, forceRefresh = false } = {}) => {
      if (activeAbortRef.current) {
        activeAbortRef.current.abort();
      }
      const controller = new AbortController();
      activeAbortRef.current = controller;

      const cacheKey = `all_records_page_${simulationDate || "default"}_${pageToLoad}_${pageSize}_${appliedSearch}_${appliedMetal}_${appliedCategory}_${appliedLoanStatus}`;
      const cached = !forceRefresh ? dataCache.get(cacheKey) : null;

      if (cached && !append) {
        setCustomers(cached.customers || []);
        setSummary(cached.summary || {});
        setPagination(cached.pagination || { page: pageToLoad, page_size: pageSize, total_items: 0, total_pages: 1, has_more: false });
        setLoading(false);
        return;
      }

      if (forceRefresh && !append) {
        setRefreshing(true);
      } else if (append) {
        setLoadingMore(true);
      } else if (!cached) {
        setLoading(true);
      }

      setFetchError(null);

      try {
        const res = await getAllRecordsPaginatedApi({
          todayDate: simulationDate,
          page: pageToLoad,
          pageSize,
          search: appliedSearch,
          metal: appliedMetal,
          category: appliedCategory,
          loanStatus: appliedLoanStatus,
          forceRefresh,
          signal: controller.signal
        });

        if (controller.signal.aborted) return;

        const nextRows = res?.customers || [];
        if (append) {
          setCustomers((prev) => {
            const seen = new Set(prev.map((p) => String(p.id)));
            const merged = [...prev];
            nextRows.forEach((row) => {
              if (!seen.has(String(row.id))) {
                merged.push(row);
              }
            });
            return merged;
          });
        } else {
          setCustomers(nextRows);
        }

        if (res?.summary) setSummary(res.summary);
        if (res?.pagination) setPagination(res.pagination);
        return res;
      } catch (err) {
        if (err?.name === "CanceledError" || err?.code === "ERR_CANCELED") {
          return;
        }
        console.error("Failed to fetch master customer records:", err);
        setFetchError("Unable to load customer history. Please check database connectivity.");
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          setLoadingMore(false);
          setRefreshing(false);
        }
      }
    },
    [simulationDate, pageSize, appliedSearch, appliedMetal, appliedCategory, appliedLoanStatus]
  );

  // Load current page whenever filters, pageSize, or page change
  useEffect(() => {
    const shouldAppend = viewMode === "lazy" && currentPage > 1;
    fetchRecordsPage({
      pageToLoad: currentPage,
      append: shouldAppend,
      forceRefresh: false
    });

    return () => {
      if (activeAbortRef.current) {
        activeAbortRef.current.abort();
      }
    };
  }, [currentPage, viewMode, fetchRecordsPage]);

  // IntersectionObserver for automatic infinite lazy-loading in "lazy" viewMode
  useEffect(() => {
    if (viewMode !== "lazy") return;
    if (!pagination?.has_more || loading || loadingMore || fetchError) return;

    const sentinel = loadMoreSentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !loadingMore && pagination?.has_more) {
          setCurrentPage((p) => p + 1);
        }
      },
      { rootMargin: "220px" }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [viewMode, pagination?.has_more, loading, loadingMore, fetchError]);

  const archiveMetrics = useMemo(() => ({
    totalCustomers: summary.total_customers || 0,
    goldRecords: summary.gold_records || 0,
    silverRecords: summary.silver_records || 0,
    goldSilverRecords: summary.gold_silver_records || 0,
    unsecuredRecords: summary.unsecured_records || 0,
    archivedRecords: summary.archived_records || 0
  }), [summary]);

  const handleRecoverSuccess = useCallback(
    async (customerId, feedbackText = null) => {
      if (feedbackText) {
        setRecoverFeedback({ type: "success", text: feedbackText });
      }
      const res = await fetchRecordsPage({
        pageToLoad: currentPage,
        append: false,
        forceRefresh: true
      });
      const updatedCust = (res?.customers || []).find((c) => String(c.id) === String(customerId));
      if (selectedCustomerForDetail && String(selectedCustomerForDetail.id) === String(customerId)) {
        if (updatedCust) {
          setSelectedCustomerForDetail(updatedCust);
        } else {
          setSelectedCustomerForDetail(null);
        }
      }
      if (recoverModalCustomer && String(recoverModalCustomer.id) === String(customerId)) {
        if (updatedCust && getDeletedRecordsForCustomer(updatedCust).length > 0) {
          setRecoverModalCustomer(updatedCust);
        } else {
          setRecoverModalCustomer(null);
        }
      }
    },
    [
      fetchRecordsPage,
      currentPage,
      selectedCustomerForDetail,
      recoverModalCustomer,
      getDeletedRecordsForCustomer
    ]
  );

  const handleModalRecoverRecord = async (custId, record) => {
    if (recoverLockRef.current) return;
    const isChild = record.item_type === "child_loan";
    const key = isChild ? `child-${record.loan_id}` : `${record.item_type || "gold"}-${record.id}`;
    recoverLockRef.current = true;
    setRecoveringKey(key);
    setRecoverFeedback(null);
    try {
      if (isChild) {
        await recoverChildLoanApi(record.loan_id);
      } else {
        await recoverGoldItemApi(record.id, record.item_type || "gold");
      }
      await handleRecoverSuccess(
        custId,
        `${record.item_name || "Record"} recovered back to its original place.`
      );
    } catch (err) {
      const detail = err?.response?.data?.detail || err?.message || "Failed to recover record.";
      setRecoverFeedback({ type: "error", text: detail });
    } finally {
      recoverLockRef.current = false;
      setRecoveringKey(null);
    }
  };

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

  const handlePageSizeChange = (e) => {
    const nextSize = Number(e.target.value);
    setPageSize(nextSize);
    setCurrentPage(1);
  };

  const handleViewModeChange = (mode) => {
    if (mode === viewMode) return;
    setViewMode(mode);
    setCurrentPage(1);
  };

  const totalMatched = pagination?.total_items ?? customers.length;
  const totalPages = Math.max(1, pagination?.total_pages ?? 1);
  const startIndex = viewMode === "lazy" ? 0 : (currentPage - 1) * pageSize;
  const showingEnd =
    viewMode === "lazy"
      ? customers.length
      : Math.min(startIndex + customers.length, totalMatched);

  // Export all filtered rows to CSV in safe chunks (never overwhelms memory)
  const handleExportCSV = async () => {
    if (totalMatched === 0) {
      alert("No records to export.");
      return;
    }

    setExporting(true);
    try {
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
      let exportPage = 1;
      let hasMore = true;

      while (hasMore) {
        const res = await getAllRecordsPaginatedApi({
          todayDate: simulationDate,
          page: exportPage,
          pageSize: 250,
          search: appliedSearch,
          metal: appliedMetal,
          category: appliedCategory,
          loanStatus: appliedLoanStatus
        });

        (res?.customers || []).forEach((cust) => {
          (cust.displayItems || []).forEach((item) => {
            const typeStr =
              item.item_type === "child_loan"
                ? "Child Loan"
                : item.item_type === "unsecured"
                  ? "Unsecured"
                  : item.item_type === "gold_silver"
                    ? "Gold & Silver"
                    : item.item_type === "silver"
                      ? "Silver"
                      : "Gold";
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

        hasMore = Boolean(res?.pagination?.has_more);
        exportPage += 1;
      }

      if (rows.length === 0) {
        alert("No records to export.");
        return;
      }

      const csvContent = "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `customer_history_ledger_${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Failed to export CSV:", err);
      alert("Failed to export CSV. Please try again.");
    } finally {
      setExporting(false);
    }
  };

  // Export single customer history to CSV
  const handleExportSingleCustomerCSV = (cust) => {
    if (!cust) return;
    const items = cust.displayItems || [
      ...(cust.items || []),
      ...(cust.silver_items || []),
      ...(cust.unsecured_items || [])
    ];
    if (items.length === 0) {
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

    const rows = items.map((item) => {
      const typeStr = item.item_type === "unsecured" ? "Unsecured" : item.item_type === "silver" ? "Silver" : "Gold";
      const calc = item.calculations || {};
      const isClosed = calc.status === "CLOSED" || calc.loan_amount === 0;

      return [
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
      ];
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
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    window.print();
  };

  const renderPaginationPills = () => (
    <div className="table-pagination-pills">
      <button
        type="button"
        className="page-pill-arrow"
        onClick={() => setCurrentPage(1)}
        disabled={currentPage === 1}
        title="First page"
      >
        «
      </button>
      <button
        type="button"
        className="page-pill-arrow"
        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
        disabled={currentPage === 1}
        title="Previous page"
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
        disabled={currentPage >= totalPages}
        title="Next page"
      >
        &gt;
      </button>
      <button
        type="button"
        className="page-pill-arrow"
        onClick={() => setCurrentPage(totalPages)}
        disabled={currentPage >= totalPages}
        title="Last page"
      >
        »
      </button>
    </div>
  );

  // If viewing ledger detail
  if (selectedCustomerForDetail) {
    return (
      <div className="all-records-container">
        <Navbar />
        <main className="all-records-content">
          <CustomerLedgerDetail
            customer={selectedCustomerForDetail}
            onBack={() => setSelectedCustomerForDetail(null)}
            onRecoverSuccess={(custId) => handleRecoverSuccess(custId)}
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
              <h1 className="header-main-heading">{t("historyPage.title", "Customer History & Archives")}</h1>
              <p className="header-sub-heading">
                {t("historyPage.subtitle", "Complete record of all customers, loans, old records, and soft-deleted items")}
              </p>
            </div>
          </div>

          <div className="header-right-action-buttons">
            <button
              type="button"
              className="btn-header-action"
              onClick={() => {
                setCurrentPage(1);
                fetchRecordsPage({ pageToLoad: 1, append: false, forceRefresh: true });
              }}
              disabled={refreshing}
            >
              <RotateCcw size={14} className={refreshing ? "spin-icon" : ""} />
              <span>{refreshing ? t("common.refreshing", "Refreshing...") : t("common.refresh", "Refresh")}</span>
            </button>

            <button
              type="button"
              className="btn-header-action"
              onClick={handleExportCSV}
              disabled={exporting || loading}
            >
              <FileDown size={14} />
              <span>{exporting ? t("historyPage.exporting", "Exporting...") : t("historyPage.exportBtn", "Export CSV")}</span>
            </button>

            <button
              type="button"
              className="btn-header-action"
              onClick={handlePrint}
            >
              <Printer size={14} />
              <span>{t("historyPage.printBtn", "Print Ledger")}</span>
            </button>
          </div>
        </header>

        {/* Summary Cards */}
        <section className="summary-cards-container no-print" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))" }}>
          <div className="stat-summary-card">
            <div className="stat-content-wrapper">
              <span className="stat-card-label">{t("historyPage.totalCustomers", "Total Customers")}</span>
              <span className="stat-card-number">{loading ? "—" : archiveMetrics.totalCustomers.toLocaleString("en-IN")}</span>
              <span className="stat-card-sub">{t("historyPage.allRecordsSub", "All records")}</span>
            </div>
          </div>

          <div className="stat-summary-card">
            <div className="stat-content-wrapper">
              <span className="stat-card-label">{t("historyPage.goldRecords", "Gold Records")}</span>
              <span className="stat-card-number">{loading ? "—" : archiveMetrics.goldRecords.toLocaleString("en-IN")}</span>
              <span className="stat-card-sub">{t("historyPage.goldRecordsSub", "Gold item records")}</span>
            </div>
          </div>

          <div className="stat-summary-card">
            <div className="stat-content-wrapper">
              <span className="stat-card-label">{t("historyPage.silverRecords", "Silver Records")}</span>
              <span className="stat-card-number">{loading ? "—" : archiveMetrics.silverRecords.toLocaleString("en-IN")}</span>
              <span className="stat-card-sub">{t("historyPage.silverRecordsSub", "Silver item records")}</span>
            </div>
          </div>

          <div className="stat-summary-card">
            <div className="stat-content-wrapper">
              <span className="stat-card-label">{t("historyPage.goldSilverRecords", "Gold & Silver")}</span>
              <span className="stat-card-number">{loading ? "—" : archiveMetrics.goldSilverRecords.toLocaleString("en-IN")}</span>
              <span className="stat-card-sub">{t("historyPage.goldSilverRecordsSub", "Combined metal loans")}</span>
            </div>
          </div>

          <div className="stat-summary-card">
            <div className="stat-content-wrapper">
              <span className="stat-card-label">{t("historyPage.unsecuredLoans", "Unsecured Loans")}</span>
              <span className="stat-card-number">{loading ? "—" : archiveMetrics.unsecuredRecords.toLocaleString("en-IN")}</span>
              <span className="stat-card-sub">{t("historyPage.unsecuredSub", "Personal / Unsecured")}</span>
            </div>
          </div>

          <div className="stat-summary-card">
            <div className="stat-content-wrapper">
              <span className="stat-card-label">{t("historyPage.archivedRecords", "Archived Records")}</span>
              <span className="stat-card-number">{loading ? "—" : archiveMetrics.archivedRecords.toLocaleString("en-IN")}</span>
              <span className="stat-card-sub">{t("historyPage.archivedSub", "Old / Private / Deleted")}</span>
            </div>
          </div>
        </section>

        {/* Search and Filter Box */}
        <section className="filter-box-card no-print">
          <div className="filter-search-input-wrapper">
            <Search size={16} className="filter-search-icon" />
            <input
              type="text"
              className="filter-search-field ledger-search-input"
              placeholder={t("historyPage.searchPlaceholder", "Search customer name, mobile, address, loan ID, or locker...")}
              title="Search (Alt + R)"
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

          <div className="filter-selectors-row">
            <div className="filter-select-column">
              <label className="filter-select-label">{t("historyPage.loanTypeMetal", "Loan Type / Metal")}</label>
              <select
                className="filter-select-dropdown"
                value={metalFilter}
                onChange={(e) => setMetalFilter(e.target.value)}
              >
                <option value="all">{t("historyPage.allLoansOpt", "All Loans (Gold, Silver, Combined, Unsecured)")}</option>
                <option value="gold">{t("historyPage.goldLoanOpt", "Gold Loan")}</option>
                <option value="silver">{t("historyPage.silverLoanOpt", "Silver Loan")}</option>
                <option value="gold_silver">{t("historyPage.goldSilverLoanOpt", "Gold & Silver Loan")}</option>
                <option value="unsecured">{t("historyPage.unsecuredLoanOpt", "Unsecured Loan")}</option>
              </select>
            </div>

            <div className="filter-select-column">
              <label className="filter-select-label">{t("historyPage.recordCategory", "Record Category")}</label>
              <select
                className="filter-select-dropdown"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="all">{t("historyPage.allRecordsOpt", "All Records")}</option>
                <option value="public">{t("historyPage.publicOpt", "Public Loans")}</option>
                <option value="old_customer">{t("historyPage.oldCustomerOpt", "Old / Private Records")}</option>
                <option value="deleted">{t("historyPage.deletedOpt", "Soft-Deleted Records")}</option>
              </select>
            </div>

            <div className="filter-select-column">
              <label className="filter-select-label">{t("historyPage.loanStatus", "Loan Status")}</label>
              <select
                className="filter-select-dropdown"
                value={loanStatusFilter}
                onChange={(e) => setLoanStatusFilter(e.target.value)}
              >
                <option value="all">{t("historyPage.allStatusesOpt", "All Statuses")}</option>
                <option value="open">{t("historyPage.openPendingOpt", "Open / Pending")}</option>
                <option value="closed">{t("historyPage.closedSettledOpt", "Closed / Settled")}</option>
              </select>
            </div>

            <div className="filter-action-buttons-group">
              <button
                type="button"
                className="btn-apply-filters"
                onClick={handleApplyFilters}
              >
                <Filter size={14} />
                <span>{t("historyPage.applyBtn", "Apply")}</span>
              </button>

              <button
                type="button"
                className="btn-reset-filters"
                onClick={handleResetFilters}
              >
                <RotateCcw size={14} />
                <span>{t("historyPage.resetBtn", "Reset")}</span>
              </button>
            </div>
          </div>
        </section>

        {/* Results Counter, Mode Toggle, Per-Page & Top Pagination Bar */}
        <div className="table-header-meta-row no-print">
          <div className="table-result-count-label">
            Showing{" "}
            <strong>
              {totalMatched > 0 ? startIndex + 1 : 0}–{showingEnd}
            </strong>{" "}
            of <strong>{totalMatched.toLocaleString("en-IN")}</strong> customers
            {appliedMetal === "unsecured" && (
              <span className="badge-unsecured" style={{ marginLeft: "8px", padding: "2px 8px", borderRadius: "4px", fontSize: "11px" }}>
                Unsecured Loans Only
              </span>
            )}
          </div>

          <div className="history-meta-right">
            <div className="history-view-toggle" title="Switch between Paged view and Infinite Lazy Scroll">
              <button
                type="button"
                className={`history-view-btn ${viewMode === "paged" ? "active" : ""}`}
                onClick={() => handleViewModeChange("paged")}
              >
                Paged
              </button>
              <button
                type="button"
                className={`history-view-btn ${viewMode === "lazy" ? "active" : ""}`}
                onClick={() => handleViewModeChange("lazy")}
              >
                Lazy Scroll
              </button>
            </div>

            <div className="history-pagesize-wrap">
              <span>Per page:</span>
              <select
                className="history-pagesize-select"
                value={pageSize}
                onChange={handlePageSizeChange}
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </div>

            {viewMode === "paged" && totalPages > 1 && renderPaginationPills()}
          </div>
        </div>

        {/* Main Customer History Data Table Card */}
        {recoverFeedback && (
          <div
            className={`recover-feedback-banner no-print ${recoverFeedback.type === "error" ? "is-error" : "is-success"}`}
          >
            <span>{recoverFeedback.text}</span>
            <button
              type="button"
              className="recover-feedback-close"
              onClick={() => setRecoverFeedback(null)}
            >
              ×
            </button>
          </div>
        )}

        <section className="main-table-wrapper-card">
          {loading && (
            <div className="table-loading-spinner-box">
              <div className="financial-spinner" />
              <span>Loading Customer History & Ledger...</span>
              <div className="history-skeleton-list" style={{ width: "100%" }}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <div key={n} className="history-skeleton-row" />
                ))}
              </div>
            </div>
          )}

          {!loading && fetchError && (
            <div className="table-error-state-box">
              <p className="font-semibold text-slate-800">{fetchError}</p>
              <button
                type="button"
                className="btn-apply-filters mt-3"
                onClick={() => fetchRecordsPage({ pageToLoad: currentPage, append: false, forceRefresh: true })}
              >
                Retry
              </button>
            </div>
          )}

          {!loading && !fetchError && customers.length === 0 && (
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

          {!loading && !fetchError && customers.length > 0 && (
            <>
              <div className="overflow-x-auto">
                <table className="exact-data-table">
                  <thead>
                    <tr>
                      <th style={{ width: "40px" }}>#</th>
                      <th>{t("historyPage.colCustomer", "Customer")}</th>
                      <th>{t("historyPage.colMobile", "Mobile")}</th>
                      <th className="text-center">{t("historyPage.colGold", "Gold Records")}</th>
                      <th className="text-center">{t("historyPage.colSilver", "Silver Records")}</th>
                      <th className="text-center">{t("historyPage.colGoldSilver", "Gold & Silver")}</th>
                      <th className="text-center">{t("historyPage.colUnsecured", "Unsecured Loans")}</th>
                      <th className="text-right">{t("historyPage.colTotalLoan", "Total Loan Amount")}</th>
                      <th className="text-right">{t("historyPage.colRecoverable", "Recoverable Amount")}</th>
                      <th className="text-center">{t("historyPage.colCategory", "Record Category")}</th>
                      <th className="text-center">{t("historyPage.colLatestActivity", "Latest Activity")}</th>
                      <th className="text-right no-print">{t("historyPage.colActions", "Actions")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {customers.map((cust, idx) => {
                      const rowNum = startIndex + idx + 1;
                      const isDropdownOpen = dropdownState?.id === cust.id;
                      const custIdFormatted = String(cust.id).startsWith("U-")
                        ? `UNSEC-${String(cust.id).replace("U-", "").padStart(3, "0")}`
                        : `CUST-${String(cust.id).padStart(3, "0")}`;

                      return (
                        <tr key={`cust-${cust.id}`}>
                          <td className="text-muted font-mono">{rowNum}</td>

                          <td>
                            <div className="cust-name-cell">
                              <span className="cust-full-name">{cust.name}</span>
                              <span className="cust-id-code">ID: {custIdFormatted}</span>
                            </div>
                          </td>

                          <td className="font-mono text-slate-600">
                            {cust.mobile || "—"}
                          </td>

                          <td className="text-center font-mono">
                            {cust.displayGoldCount}
                          </td>

                          <td className="text-center font-mono">
                            {cust.displaySilverCount}
                          </td>

                          <td className="text-center font-mono">
                            {cust.displayGoldSilverCount ?? 0}
                          </td>

                          <td className="text-center font-mono">
                            {cust.displayUnsecuredCount > 0 ? (
                              <span className="exact-category-badge badge-unsecured" style={{ padding: "2px 6px" }}>
                                {cust.displayUnsecuredCount}
                              </span>
                            ) : (
                              <span className="text-muted">0</span>
                            )}
                          </td>

                          <td className="text-right font-mono font-medium">
                            {formatINR(cust.filteredTotalLoan ?? cust.totals?.total_loan ?? 0)}
                          </td>

                          <td className="text-right font-mono font-semibold">
                            {formatINR(cust.filteredTotalRecoverable ?? cust.totals?.total_recoverable ?? 0)}
                          </td>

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

                          <td className="text-center font-mono text-slate-500 text-sm">
                            {cust.latestActivityDate ? formatDate(cust.latestActivityDate) : "—"}
                          </td>

                          <td className="text-right no-print">
                            <div className="exact-action-group">
                              {getDeletedRecordsForCustomer(cust).length > 0 && (
                                <button
                                  type="button"
                                  className="btn-recover-row"
                                  onClick={() => {
                                    setRecoverFeedback(null);
                                    setRecoverModalCustomer(cust);
                                  }}
                                  title="Recover soft-deleted items or child loans"
                                >
                                  <RotateCcw size={13} />
                                  <span>{t("historyPage.recover", "Recover")} ({getDeletedRecordsForCustomer(cust).length})</span>
                                </button>
                              )}

                              <button
                                type="button"
                                className="btn-view-ledger-solid"
                                onClick={() => setSelectedCustomerForDetail(cust)}
                                title="Open complete customer ledger"
                              >
                                {t("historyPage.viewLedger", "View Ledger")}
                              </button>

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

              {/* Bottom Pagination / Lazy Scroll Footer */}
              {viewMode === "paged" && totalMatched > 0 && (
                <div className="history-bottom-pagination no-print">
                  <div className="table-result-count-label">
                    Page <strong>{currentPage}</strong> of <strong>{totalPages}</strong> &bull;{" "}
                    <strong>{totalMatched.toLocaleString("en-IN")}</strong> total customers
                  </div>
                  {renderPaginationPills()}
                </div>
              )}

              {viewMode === "lazy" && (
                <div ref={loadMoreSentinelRef} className="history-lazy-footer no-print">
                  {loadingMore ? (
                    <span>Loading next {pageSize} records...</span>
                  ) : pagination?.has_more ? (
                    <button
                      type="button"
                      className="history-load-more-btn"
                      onClick={() => setCurrentPage((p) => p + 1)}
                    >
                      Load More ({customers.length.toLocaleString("en-IN")} / {totalMatched.toLocaleString("en-IN")})
                    </button>
                  ) : (
                    <span>All {totalMatched.toLocaleString("en-IN")} matching records loaded.</span>
                  )}
                </div>
              )}
            </>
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

      {/* Portal-based 3-Dot Dropdown Menu */}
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

            {getDeletedRecordsForCustomer(dropdownState.customer).length > 0 && (
              <button
                type="button"
                className="dropdown-portal-item"
                onClick={() => {
                  const cust = dropdownState.customer;
                  setDropdownState(null);
                  setRecoverFeedback(null);
                  setRecoverModalCustomer(cust);
                }}
              >
                <RotateCcw size={14} className="dropdown-portal-icon" />
                <span>Recover Deleted Records ({getDeletedRecordsForCustomer(dropdownState.customer).length})</span>
              </button>
            )}

            <button
              type="button"
              className="dropdown-portal-item"
              onClick={() => {
                const cust = dropdownState.customer;
                setDropdownState(null);
                setHistoryCustomerModal({
                  id: cust.id,
                  name: cust.name,
                  mobile: cust.mobile,
                  unsecured_items: cust.unsecured_items || []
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

      {/* Recover Deleted Records Modal */}
      {recoverModalCustomer &&
        createPortal(
          <div
            className="recover-modal-overlay no-print"
            onClick={() => setRecoverModalCustomer(null)}
          >
            <div
              className="recover-modal-card"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="recover-modal-header">
                <div>
                  <h3 className="recover-modal-title">{t("historyPage.recoverModalTitle", "Recover Soft-Deleted Records")}</h3>
                  <p className="recover-modal-subtitle">
                    {recoverModalCustomer.name} (ID: #{recoverModalCustomer.id}) &bull; {t("historyPage.recoverModalSub", "Restores back to original locker & ledger")}
                  </p>
                </div>
                <button
                  type="button"
                  className="recover-modal-close"
                  onClick={() => setRecoverModalCustomer(null)}
                  aria-label="Close modal"
                >
                  <X size={18} />
                </button>
              </div>

              {recoverFeedback && (
                <div
                  className={`recover-feedback-banner ${recoverFeedback.type === "error" ? "is-error" : "is-success"}`}
                >
                  <span>{recoverFeedback.text}</span>
                </div>
              )}

              <div className="recover-modal-list">
                {getDeletedRecordsForCustomer(recoverModalCustomer).map((rec, idx) => {
                  const isChild = rec.item_type === "child_loan";
                  const key = isChild ? `child-${rec.loan_id}` : `${rec.item_type || "gold"}-${rec.id}`;
                  const isBusy = recoveringKey === key;
                  const parentDeleted = isChild && rec.parent_item_is_active === false;
                  const amt = rec.calculations?.loan_amount ?? rec.actual_loan_amount ?? 0;

                  return (
                    <div key={`rec-${key}-${idx}`} className="recover-modal-row">
                      <div className="recover-modal-row-info">
                        <div className="recover-modal-row-top">
                          <span className={`exact-category-badge ${isChild ? "badge-deleted" : rec.item_type === "silver" ? "badge-settled" : "badge-private"}`}>
                            {isChild ? t("historyPage.childLoanTag", "Child Loan") : rec.item_type === "gold_silver" ? t("common.goldSilver", "Gold & Silver") : rec.item_type === "silver" ? t("common.silver", "Silver") : t("common.gold", "Gold")}
                          </span>
                          <strong className="recover-modal-row-name">{rec.item_name}</strong>
                          {rec.is_privet && (
                            <span className="exact-category-badge badge-private">{t("common.private", "Old / Private")}</span>
                          )}
                        </div>
                        <div className="recover-modal-row-meta">
                          <span>Date: {formatDate(rec.pledge_date)}</span>
                          <span>&bull; Amount: {formatINR(amt)}</span>
                          <span>&bull; Locker: {rec.locker || "Locker A"}</span>
                          {parentDeleted && (
                            <span className="recover-parent-warn">
                              &bull; {t("historyPage.recoverParentWarn", { name: rec.parent_item_name, defaultValue: `Recover parent item (${rec.parent_item_name}) first` })}
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn-recover-inline"
                        disabled={isBusy}
                        onClick={() => handleModalRecoverRecord(recoverModalCustomer.id, rec)}
                      >
                        <RotateCcw size={13} />
                        {isBusy ? t("historyPage.recovering", "Recovering...") : t("historyPage.recover", "Recover")}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>,
          document.body
        )}

      <Footer />
    </div>
  );
}

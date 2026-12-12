import { useState, useEffect, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import {
  getCustomerHistoryApi,
  recoverGoldItemApi,
  recoverChildLoanApi
} from "../../service/customerService";
import {
  ArrowLeft,
  Printer,
  FileDown,
  RotateCcw
} from "lucide-react";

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

export default function CustomerLedgerDetail({ customer, onBack, onRecoverSuccess }) {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState("overview");
  const [historyData, setHistoryData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [recoveringKey, setRecoveringKey] = useState(null);
  const [recoverMessage, setRecoverMessage] = useState(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const recoverLockRef = useRef(false);

  useEffect(() => {
    let isMounted = true;
    const loadHistory = async () => {
      if (String(customer?.id || "").startsWith("U-")) {
        if (isMounted) {
          setHistoryData({ items: [], transactions: [] });
          setError(null);
          setLoading(false);
        }
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const res = await getCustomerHistoryApi(customer.id);
        if (isMounted) {
          setHistoryData(res);
        }
      } catch (err) {
        console.error("Failed to load customer history:", err);
        if (isMounted) {
          setError("Unable to load customer history ledger.");
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    if (customer?.id) {
      loadHistory();
    }
    return () => {
      isMounted = false;
    };
  }, [customer?.id, refreshTick]);

  const goldItems = useMemo(() => customer?.items || [], [customer?.items]);
  const silverItems = useMemo(() => customer?.silver_items || [], [customer?.silver_items]);
  const goldSilverItems = useMemo(() => customer?.gold_silver_items || [], [customer?.gold_silver_items]);
  const unsecuredItems = useMemo(() => customer?.unsecured_items || [], [customer?.unsecured_items]);
  const deletedChildLoans = useMemo(() => customer?.deleted_child_loans || [], [customer?.deleted_child_loans]);
  const allItems = useMemo(
    () => [...goldItems, ...silverItems, ...goldSilverItems, ...unsecuredItems, ...deletedChildLoans],
    [goldItems, silverItems, goldSilverItems, unsecuredItems, deletedChildLoans]
  );

  const isDeletedRecord = (item) => item?.label === "deleted" || item?.is_active === false;

  const handleRecoverRecord = async (record) => {
    if (recoverLockRef.current) return;
    const isChild = record.item_type === "child_loan";
    const key = isChild ? `child-${record.loan_id}` : `${record.item_type || "gold"}-${record.id}`;
    recoverLockRef.current = true;
    setRecoveringKey(key);
    setRecoverMessage(null);
    try {
      if (isChild) {
        await recoverChildLoanApi(record.loan_id);
      } else {
        await recoverGoldItemApi(record.id, record.item_type || "gold");
      }
      setRecoverMessage({
        type: "success",
        text: `${record.item_name || "Record"} recovered to its original place.`
      });
      setRefreshTick((t) => t + 1);
      if (onRecoverSuccess) {
        await onRecoverSuccess(customer.id);
      }
    } catch (err) {
      const detail = err?.response?.data?.detail || err?.message || "Failed to recover record.";
      setRecoverMessage({ type: "error", text: detail });
    } finally {
      recoverLockRef.current = false;
      setRecoveringKey(null);
    }
  };

  const renderStatusBadge = (item) => {
    if (isDeletedRecord(item)) {
      return <span className="exact-category-badge badge-deleted">Deleted</span>;
    }
    const calc = item.calculations || {};
    const isClosed = calc.status === "CLOSED" || calc.loan_amount === 0;
    return (
      <span className={`exact-category-badge ${isClosed ? "badge-settled" : "badge-active"}`}>
        {isClosed ? "Settled" : "Active"}
      </span>
    );
  };

  const renderRecoverCell = (item) => {
    if (!isDeletedRecord(item) || item.item_type === "unsecured") {
      return <span className="text-muted">—</span>;
    }
    const isChild = item.item_type === "child_loan";
    const key = isChild ? `child-${item.loan_id}` : `${item.item_type || "gold"}-${item.id}`;
    const isBusy = recoveringKey === key;
    const parentDeleted = isChild && item.parent_item_is_active === false;

    return (
      <button
        type="button"
        className="btn-recover-inline"
        disabled={isBusy}
        onClick={() => handleRecoverRecord(item)}
        title={
          parentDeleted
            ? "Recover parent item first before recovering this child loan"
            : "Recover back to original place"
        }
      >
        <RotateCcw size={13} />
        {isBusy ? "Recovering..." : "Recover"}
      </button>
    );
  };

  const customerCategories = useMemo(() => {
    const cats = new Set();
    allItems.forEach((i) => {
      if (i.label === "deleted" || i.is_active === false) cats.add("Deleted");
      else if (i.label === "old customer" || i.is_privet) cats.add("Old / Private");
      else cats.add("Public");
    });
    return Array.from(cats);
  }, [allItems]);

  const metrics = useMemo(() => {
    const totalGold = goldItems.length;
    const totalSilver = silverItems.length;
    const totalGoldSilver = goldSilverItems.length;
    const totalLoan = customer?.totals?.total_loan || 0;
    const totalRecoverable = customer?.totals?.total_recoverable || 0;

    let paymentsSum = 0;
    let principalPaidSum = 0;
    let interestPaidSum = 0;

    if (historyData?.items) {
      historyData.items.forEach((item) => {
        (item.loans || []).forEach((loan) => {
          (loan.payments || []).forEach((p) => {
            paymentsSum += Number(p.amount || 0);
            principalPaidSum += Number(p.principal_paid || 0);
            interestPaidSum += Number(p.interest_paid || 0);
          });
        });
      });
    }

    unsecuredItems.forEach((uItem) => {
      (uItem.kisht_history || []).forEach((k) => {
        const amt = Number(k.amount || 0);
        paymentsSum += amt;
        if (k.payment_type === "principal") {
          principalPaidSum += amt;
        } else {
          interestPaidSum += amt;
        }
      });
    });

    return {
      totalGold,
      totalSilver,
      totalGoldSilver,
      totalLoan,
      totalRecoverable,
      paymentsSum,
      principalPaidSum,
      interestPaidSum
    };
  }, [goldItems, silverItems, goldSilverItems, unsecuredItems, customer, historyData]);

  const handlePrint = () => {
    window.print();
  };

  const handleExportCustomerCSV = () => {
    const headers = [
      "Customer ID",
      "Customer Name",
      "Mobile",
      "Item Type",
      "Item Name",
      "Gross Weight (g)",
      "Stone Weight (g)",
      "Net Weight (g)",
      "Purity (%)",
      "Loan Disbursed (₹)",
      "Pledge Date",
      "Recoverable Amount (₹)",
      "Locker",
      "Category",
      "Status"
    ];

    const rows = allItems.map((item) => {
      const isGoldSilver = item.item_type === "gold_silver";
      const isGold = (item.item_type || "gold") === "gold";
      const isUnsec = item.item_type === "unsecured";
      const typeLabel = isUnsec
        ? "Unsecured"
        : isGoldSilver
          ? "Gold & Silver"
          : isGold
            ? "Gold"
            : "Silver";
      const calc = item.calculations || {};
      const netW = (Number(item.gross_weight) || 0) - (Number(item.stone_weight) || 0);
      const isClosed = calc.status === "CLOSED" || calc.loan_amount === 0;
      const purityStr = isGoldSilver
        ? `Au ${item.gold_purity_percentage || 0}% / Ag ${item.silver_purity_percentage || 0}%`
        : `${item.purity_percentage || 0}%`;

      return [
        customer.id,
        `"${(customer.name || "").replace(/"/g, '""')}"`,
        `"${customer.mobile || ""}"`,
        typeLabel,
        `"${(item.item_name || "").replace(/"/g, '""')}"`,
        Number(item.gross_weight || 0).toFixed(3),
        Number(item.stone_weight || 0).toFixed(3),
        netW.toFixed(3),
        purityStr,
        calc.loan_amount ?? item.actual_loan_amount ?? 0,
        item.pledge_date || "",
        calc.recoverable_amount ?? 0,
        `"${isUnsec ? "N/A" : (item.locker || "Locker A")}"`,
        item.label ? item.label.toUpperCase() : "PUBLIC",
        isClosed ? "CLOSED" : "OPEN"
      ];
    });

    const csvContent = "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `customer_${customer.id}_ledger_${customer.name.replace(/\s+/g, "_")}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="customer-ledger-container">
      {/* Top Breadcrumbs */}
      <div className="clean-breadcrumb-row no-print">
        <span className="breadcrumb-muted" onClick={onBack}>Home</span>
        <span className="breadcrumb-slash">&gt;</span>
        <span className="breadcrumb-muted" onClick={onBack}>Customer History</span>
        <span className="breadcrumb-slash">&gt;</span>
        <span className="breadcrumb-active">{customer.name} (ID: #{customer.id})</span>
      </div>

      {/* Top Actions */}
      <div className="ledger-detail-top-nav no-print">
        <button
          type="button"
          className="btn-header-action"
          onClick={onBack}
        >
          <ArrowLeft size={15} />
          <span>{t("historyPage.backToHistory", "Back to History")}</span>
        </button>

        <div className="header-right-action-buttons">
          <button
            type="button"
            className="btn-header-action"
            onClick={handleExportCustomerCSV}
          >
            <FileDown size={14} />
            <span>{t("historyPage.exportBtn", "Export CSV")}</span>
          </button>
          <button
            type="button"
            className="btn-header-action"
            onClick={handlePrint}
          >
            <Printer size={14} />
            <span>{t("historyPage.printBtn", "Print Statement")}</span>
          </button>
        </div>
      </div>

      {/* Customer Header Information Card */}
      <header className="stat-summary-card" style={{ padding: "20px 24px", justifyContent: "space-between" }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "4px" }}>
            <h1 style={{ fontSize: "22px", fontWeight: "700", margin: 0, color: "var(--text-primary)" }}>{customer.name}</h1>
            <span className="cust-id-code" style={{ fontSize: "12px", background: "var(--pill-bg)", border: "1px solid var(--pill-border)", padding: "2px 8px", borderRadius: "4px" }}>
              ID: CUST-{String(customer.id).padStart(3, "0")}
            </span>
          </div>
          <div style={{ fontSize: "13px", color: "var(--text-secondary)", display: "flex", gap: "12px" }}>
            <span><strong>Mobile:</strong> {customer.mobile || "—"}</span>
            <span>•</span>
            <span><strong>Address:</strong> {customer.address || "—"}</span>
          </div>
        </div>

        <div style={{ display: "flex", gap: "6px" }}>
          {customerCategories.map((cat) => (
            <span
              key={cat}
              className={`exact-category-badge ${cat === "Public"
                ? "badge-public"
                : cat === "Old / Private"
                  ? "badge-private"
                  : cat === "Deleted"
                    ? "badge-deleted"
                    : "badge-active"
                }`}
            >
              {cat}
            </span>
          ))}
        </div>
      </header>

      {/* Metric Financial Ribbon */}
      <section className="summary-cards-container" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
        <div className="stat-summary-card" style={{ padding: "14px 16px" }}>
          <div className="stat-content-wrapper">
            <span className="stat-card-label">{t("historyPage.goldRecords", "Gold Records")}</span>
            <span className="stat-card-number">{metrics.totalGold}</span>
          </div>
        </div>
        <div className="stat-summary-card" style={{ padding: "14px 16px" }}>
          <div className="stat-content-wrapper">
            <span className="stat-card-label">{t("historyPage.silverRecords", "Silver Records")}</span>
            <span className="stat-card-number">{metrics.totalSilver}</span>
          </div>
        </div>
        {metrics.totalGoldSilver > 0 && (
          <div className="stat-summary-card" style={{ padding: "14px 16px" }}>
            <div className="stat-content-wrapper">
              <span className="stat-card-label">{t("historyPage.goldSilverRecords", "Gold & Silver")}</span>
              <span className="stat-card-number">{metrics.totalGoldSilver}</span>
            </div>
          </div>
        )}
        <div className="stat-summary-card" style={{ padding: "14px 16px" }}>
          <div className="stat-content-wrapper">
            <span className="stat-card-label">{t("historyPage.historicalLoan", "Historical Loan")}</span>
            <span className="stat-card-number">{formatINR(metrics.totalLoan)}</span>
          </div>
        </div>
        <div className="stat-summary-card" style={{ padding: "14px 16px" }}>
          <div className="stat-content-wrapper">
            <span className="stat-card-label">{t("historyPage.paymentsRecorded", "Payments Recorded")}</span>
            <span className="stat-card-number">{formatINR(metrics.paymentsSum)}</span>
          </div>
        </div>
        <div className="stat-summary-card" style={{ padding: "14px 16px" }}>
          <div className="stat-content-wrapper">
            <span className="stat-card-label">{t("historyPage.recoverableAmount", "Recoverable Amount")}</span>
            <span className="stat-card-number" style={{ color: "var(--text-primary)" }}>{formatINR(metrics.totalRecoverable)}</span>
          </div>
        </div>
      </section>

      {/* Tabs Bar */}
      <nav className="table-header-meta-row no-print" style={{ borderBottom: "1px solid var(--card-border)", paddingBottom: "2px" }}>
        <div style={{ display: "flex", gap: "6px" }}>
          <button
            type="button"
            className={`page-pill-number ${activeTab === "overview" ? "active" : ""}`}
            style={{ width: "auto", padding: "6px 14px", height: "36px", fontSize: "13px" }}
            onClick={() => setActiveTab("overview")}
          >
            {t("historyPage.overviewTab", "Overview")}
          </button>
          <button
            type="button"
            className={`page-pill-number ${activeTab === "gold" ? "active" : ""}`}
            style={{ width: "auto", padding: "6px 14px", height: "36px", fontSize: "13px" }}
            onClick={() => setActiveTab("gold")}
          >
            {t("historyPage.goldHistoryTab", "Gold History")} ({goldItems.length})
          </button>
          <button
            type="button"
            className={`page-pill-number ${activeTab === "silver" ? "active" : ""}`}
            style={{ width: "auto", padding: "6px 14px", height: "36px", fontSize: "13px" }}
            onClick={() => setActiveTab("silver")}
          >
            {t("historyPage.silverHistoryTab", "Silver History")} ({silverItems.length})
          </button>
          {goldSilverItems.length > 0 && (
            <button
              type="button"
              className={`page-pill-number ${activeTab === "gold_silver" ? "active" : ""}`}
              style={{ width: "auto", padding: "6px 14px", height: "36px", fontSize: "13px" }}
              onClick={() => setActiveTab("gold_silver")}
            >
              {t("historyPage.goldSilverHistoryTab", "Gold & Silver")} ({goldSilverItems.length})
            </button>
          )}
          {unsecuredItems.length > 0 && (
            <button
              type="button"
              className={`page-pill-number ${activeTab === "unsecured" ? "active" : ""}`}
              style={{ width: "auto", padding: "6px 14px", height: "36px", fontSize: "13px" }}
              onClick={() => setActiveTab("unsecured")}
            >
              {t("historyPage.unsecuredTab", "Unsecured Loans")} ({unsecuredItems.length})
            </button>
          )}
          {deletedChildLoans.length > 0 && (
            <button
              type="button"
              className={`page-pill-number ${activeTab === "deleted_children" ? "active" : ""}`}
              style={{ width: "auto", padding: "6px 14px", height: "36px", fontSize: "13px" }}
              onClick={() => setActiveTab("deleted_children")}
            >
              {t("historyPage.deletedChildrenTab", "Deleted Child Loans")} ({deletedChildLoans.length})
            </button>
          )}
        </div>
      </nav>

      {/* Tab Content Display */}
      <div className="main-table-wrapper-card" style={{ padding: "20px" }}>
        {recoverMessage && (
          <div
            className={`recover-feedback-banner no-print ${recoverMessage.type === "error" ? "is-error" : "is-success"}`}
          >
            <span>{recoverMessage.text}</span>
            <button
              type="button"
              className="recover-feedback-close"
              onClick={() => setRecoverMessage(null)}
            >
              ×
            </button>
          </div>
        )}
        {loading && (
          <div className="table-loading-spinner-box">
            <div className="financial-spinner" />
            <span>Loading customer account records...</span>
          </div>
        )}

        {error && (
          <div className="table-error-state-box">
            <p className="font-semibold text-slate-800">{error}</p>
          </div>
        )}

        {/* TAB 1: OVERVIEW */}
        {!loading && activeTab === "overview" && (
          <div>
            <h3 style={{ fontSize: "15px", fontWeight: "600", marginBottom: "14px" }}>{t("historyPage.pledgedItemsSummary", "Pledged Items Summary")}</h3>
            {allItems.length === 0 ? (
              <p style={{ color: "#64748b", fontSize: "13px" }}>No items recorded for this customer.</p>
            ) : (
              <table className="exact-data-table">
                <thead>
                  <tr>
                    <th>{t("historyPage.colMetal", "Metal")}</th>
                    <th>{t("historyPage.colItemName", "Item Name")}</th>
                    <th>{t("historyPage.colPledgeDate", "Pledge Date")}</th>
                    <th className="text-right">{t("historyPage.colNetWt", "Net Wt")}</th>
                    <th className="text-right">{t("historyPage.colDisbursed", "Loan Disbursed")}</th>
                    <th className="text-right">{t("historyPage.colRecoverable", "Recoverable")}</th>
                    <th>{t("historyPage.colLocker", "Locker")}</th>
                    <th>{t("common.status", "Status")}</th>
                    <th className="text-right no-print">{t("historyPage.recover", "Recover")}</th>
                  </tr>
                </thead>
                <tbody>
                  {allItems.map((item, idx) => {
                    const isChild = item.item_type === "child_loan";
                    const isGoldSilver = item.item_type === "gold_silver";
                    const isGold = (item.item_type || "gold") === "gold";
                    const calc = item.calculations || {};
                    const netW = isChild ? 0 : (Number(item.gross_weight) || 0) - (Number(item.stone_weight) || 0);

                    return (
                      <tr key={`ov-${idx}`}>
                        <td>
                          <span className={`exact-category-badge ${isChild ? "badge-deleted" : (isGold || isGoldSilver) ? "badge-private" : "badge-settled"}`}>
                            {isChild ? "Child Loan" : item.item_type === "unsecured" ? "Unsecured" : isGoldSilver ? "Gold & Silver" : isGold ? "Gold" : "Silver"}
                          </span>
                        </td>
                        <td className="font-medium">{item.item_name}</td>
                        <td className="font-mono text-slate-500">{formatDate(item.pledge_date)}</td>
                        <td className="text-right font-mono">{isChild || item.item_type === "unsecured" ? "—" : `${netW.toFixed(3)}g`}</td>
                        <td className="text-right font-mono font-medium">{formatINR(calc.loan_amount ?? item.actual_loan_amount ?? 0)}</td>
                        <td className="text-right font-mono font-semibold">{formatINR(calc.recoverable_amount ?? 0)}</td>
                        <td>{item.locker || "Locker A"}</td>
                        <td>{renderStatusBadge(item)}</td>
                        <td className="text-right no-print">{renderRecoverCell(item)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* TAB 2: GOLD HISTORY */}
        {!loading && activeTab === "gold" && (
          <div>
            {goldItems.length === 0 ? (
              <p style={{ color: "#64748b", fontSize: "13px" }}>No historical gold items found.</p>
            ) : (
              <table className="exact-data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Item Name</th>
                    <th className="text-right">Gross Wt</th>
                    <th className="text-right">Net Wt</th>
                    <th className="text-right">Purity</th>
                    <th className="text-right">Disbursed Loan</th>
                    <th>Pledge Date</th>
                    <th className="text-right">Recoverable</th>
                    <th>Locker</th>
                    <th>Status</th>
                    <th className="text-right no-print">Recover</th>
                  </tr>
                </thead>
                <tbody>
                  {goldItems.map((item, idx) => {
                    const calc = item.calculations || {};
                    const netW = (Number(item.gross_weight) || 0) - (Number(item.stone_weight) || 0);

                    return (
                      <tr key={`g-${idx}`}>
                        <td className="text-muted font-mono">{idx + 1}</td>
                        <td className="font-medium">{item.item_name}</td>
                        <td className="text-right font-mono">{Number(item.gross_weight || 0).toFixed(3)}g</td>
                        <td className="text-right font-mono font-semibold">{netW.toFixed(3)}g</td>
                        <td className="text-right font-mono">{item.purity_percentage}%</td>
                        <td className="text-right font-mono font-medium">{formatINR(calc.loan_amount ?? item.actual_loan_amount ?? 0)}</td>
                        <td className="font-mono text-slate-500">{formatDate(item.pledge_date)}</td>
                        <td className="text-right font-mono font-bold">{formatINR(calc.recoverable_amount ?? 0)}</td>
                        <td>{item.locker || "Locker A"}</td>
                        <td>{renderStatusBadge(item)}</td>
                        <td className="text-right no-print">{renderRecoverCell(item)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* TAB 3: SILVER HISTORY */}
        {!loading && activeTab === "silver" && (
          <div>
            {silverItems.length === 0 ? (
              <p style={{ color: "#64748b", fontSize: "13px" }}>No historical silver items found.</p>
            ) : (
              <table className="exact-data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Item Name</th>
                    <th className="text-right">Gross Wt</th>
                    <th className="text-right">Net Wt</th>
                    <th className="text-right">Disbursed Loan</th>
                    <th>Pledge Date</th>
                    <th className="text-right">Recoverable</th>
                    <th>Locker</th>
                    <th>Status</th>
                    <th className="text-right no-print">Recover</th>
                  </tr>
                </thead>
                <tbody>
                  {silverItems.map((item, idx) => {
                    const calc = item.calculations || {};
                    const netW = (Number(item.gross_weight) || 0) - (Number(item.stone_weight) || 0);

                    return (
                      <tr key={`s-${idx}`}>
                        <td className="text-muted font-mono">{idx + 1}</td>
                        <td className="font-medium">{item.item_name}</td>
                        <td className="text-right font-mono">{Number(item.gross_weight || 0).toFixed(3)}g</td>
                        <td className="text-right font-mono font-semibold">{netW.toFixed(3)}g</td>
                        <td className="text-right font-mono font-medium">{formatINR(calc.loan_amount ?? item.actual_loan_amount ?? 0)}</td>
                        <td className="font-mono text-slate-500">{formatDate(item.pledge_date)}</td>
                        <td className="text-right font-mono font-bold">{formatINR(calc.recoverable_amount ?? 0)}</td>
                        <td>{item.locker || "Locker A"}</td>
                        <td>{renderStatusBadge(item)}</td>
                        <td className="text-right no-print">{renderRecoverCell(item)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* TAB: GOLD & SILVER HISTORY */}
        {!loading && activeTab === "gold_silver" && (
          <div>
            {goldSilverItems.length === 0 ? (
              <p style={{ color: "#64748b", fontSize: "13px" }}>No historical gold &amp; silver items found.</p>
            ) : (
              <table className="exact-data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Combined Item Name</th>
                    <th className="text-right">Gold Net Wt (Purity)</th>
                    <th className="text-right">Silver Net Wt (Purity)</th>
                    <th className="text-right">Disbursed Loan</th>
                    <th>Pledge Date</th>
                    <th className="text-right">Recoverable</th>
                    <th>Locker</th>
                    <th>Status</th>
                    <th className="text-right no-print">Recover</th>
                  </tr>
                </thead>
                <tbody>
                  {goldSilverItems.map((item, idx) => {
                    const calc = item.calculations || {};
                    const goldNetW = (Number(item.gold_gross_weight) || 0) - (Number(item.gold_stone_weight) || 0);
                    const silverNetW = (Number(item.silver_gross_weight) || 0) - (Number(item.silver_stone_weight) || 0);

                    return (
                      <tr key={`gs-${idx}`}>
                        <td className="text-muted font-mono">{idx + 1}</td>
                        <td className="font-medium">
                          {item.gold_item_name || "Gold"} + {item.silver_item_name || "Silver"}
                        </td>
                        <td className="text-right font-mono">
                          {goldNetW.toFixed(3)}g ({item.gold_purity_percentage || 0}%)
                        </td>
                        <td className="text-right font-mono">
                          {silverNetW.toFixed(3)}g ({item.silver_purity_percentage || 0}%)
                        </td>
                        <td className="text-right font-mono font-medium">{formatINR(calc.loan_amount ?? item.actual_loan_amount ?? 0)}</td>
                        <td className="font-mono text-slate-500">{formatDate(item.pledge_date)}</td>
                        <td className="text-right font-mono font-bold">{formatINR(calc.recoverable_amount ?? 0)}</td>
                        <td>{item.locker || "Locker A"}</td>
                        <td>{renderStatusBadge(item)}</td>
                        <td className="text-right no-print">{renderRecoverCell(item)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* TAB: UNSECURED LOANS */}
        {!loading && activeTab === "unsecured" && (
          <div>
            <h3 style={{ fontSize: "15px", fontWeight: "600", marginBottom: "14px" }}>Unsecured Loan Records</h3>
            {unsecuredItems.length === 0 ? (
              <p style={{ color: "#64748b", fontSize: "13px" }}>No unsecured loans found for this customer.</p>
            ) : (
              <table className="exact-data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Loan Ref</th>
                    <th className="text-right">Loan Amount</th>
                    <th className="text-right">Interest Rate</th>
                    <th>Pledge Date</th>
                    <th className="text-right">Recoverable Amount</th>
                    <th className="text-center">Installments (Kishts)</th>
                    <th>Category</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {unsecuredItems.map((item, idx) => {
                    const calc = item.calculations || {};
                    const isClosed = calc.status === "CLOSED" || calc.loan_amount === 0;

                    return (
                      <tr key={`u-${idx}`}>
                        <td className="text-muted font-mono">{idx + 1}</td>
                        <td className="font-medium font-mono">{item.item_name}</td>
                        <td className="text-right font-mono font-medium">{formatINR(calc.loan_amount ?? item.actual_loan_amount ?? 0)}</td>
                        <td className="text-right font-mono">{item.monthly_interest_rate ? `${item.monthly_interest_rate}%/mo` : "—"}</td>
                        <td className="font-mono text-slate-500">{formatDate(item.pledge_date)}</td>
                        <td className="text-right font-mono font-bold">{formatINR(calc.recoverable_amount ?? 0)}</td>
                        <td className="text-center font-mono">
                          {item.kisht_history?.length > 0 ? (
                            <span className="exact-category-badge badge-settled">
                              {item.kisht_history.length} Kishts Recorded
                            </span>
                          ) : (
                            <span className="text-muted">None</span>
                          )}
                        </td>
                        <td>
                          <span className={`exact-category-badge ${item.is_privet ? "badge-private" : "badge-public"}`}>
                            {item.is_privet ? "Old / Private" : "Public"}
                          </span>
                        </td>
                        <td>
                          <span className={`exact-category-badge ${isClosed ? "badge-settled" : "badge-active"}`}>
                            {isClosed ? "Settled" : "Active"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* TAB: DELETED CHILD LOANS */}
        {!loading && activeTab === "deleted_children" && (
          <div>
            <h3 style={{ fontSize: "15px", fontWeight: "600", marginBottom: "14px" }}>Deleted Child Loan Entries</h3>
            {deletedChildLoans.length === 0 ? (
              <p style={{ color: "#64748b", fontSize: "13px" }}>No deleted child loan entries for this customer.</p>
            ) : (
              <table className="exact-data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Child Entry</th>
                    <th>Parent Item</th>
                    <th>Metal</th>
                    <th>Entry Date</th>
                    <th className="text-right">Principal</th>
                    <th>Locker</th>
                    <th>Status</th>
                    <th className="text-right no-print">Recover</th>
                  </tr>
                </thead>
                <tbody>
                  {deletedChildLoans.map((child, idx) => (
                    <tr key={`dc-${child.loan_id || idx}`}>
                      <td className="text-muted font-mono">{idx + 1}</td>
                      <td className="font-medium">{child.item_name}</td>
                      <td>
                        {child.parent_item_name}
                        {child.parent_item_is_active === false && (
                          <span className="exact-category-badge badge-deleted" style={{ marginLeft: "6px" }}>
                            Parent Deleted
                          </span>
                        )}
                      </td>
                      <td>{(child.parent_item_type || "gold").toUpperCase()}</td>
                      <td className="font-mono text-slate-500">{formatDate(child.pledge_date)}</td>
                      <td className="text-right font-mono font-medium">{formatINR(child.actual_loan_amount ?? 0)}</td>
                      <td>{child.locker || "Locker A"}</td>
                      <td>{renderStatusBadge(child)}</td>
                      <td className="text-right no-print">{renderRecoverCell(child)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

      </div>
    </div>
  );
}

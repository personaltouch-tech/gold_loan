import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useAuth } from "../../context/AuthContext";
import { useTranslation } from "react-i18next";
import Navbar from "../../components/Navbar/Navbar";
import Footer from "../../components/Footer/Footer";
import CreateLockerModal from "../../components/Locker/CreateLockerModal";
import SecurityPopup from "../../components/SecurityPopup/SecurityPopup";
import {
  getLockerInventoryApi,
  deleteLockerApi
} from "../../service/customerService";
import { dataCache } from "../../service/dataCache";
import {
  Vault,
  Search,
  RefreshCw,
  Plus,
  ChevronDown,
  ChevronUp,
  Trash2,
  Coins,
  Layers
} from "lucide-react";
import "../Dashboard/Dashboard.css";
import "./Lockers.css";

const formatINR = (val) =>
  Number(val || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

const formatWeight = (val) =>
  Number(val || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 3
  });

export default function Lockers() {
  const { simulationDate } = useAuth();
  const { t } = useTranslation();

  const initialLockerKey = `lockers_inventory_${simulationDate || "default"}_pub`;
  const initialCachedInventory = (() => {
    try {
      return dataCache.get(initialLockerKey);
    } catch {
      return null;
    }
  })();

  const [inventory, setInventory] = useState(() => initialCachedInventory);
  const [loading, setLoading] = useState(() => !initialCachedInventory);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [assetFilter, setAssetFilter] = useState("all"); // "all" | "gold" | "silver" | "empty"
  const [loanStatusFilter, setLoanStatusFilter] = useState("OPEN"); // "OPEN" | "ALL" | "CLOSED"
  const [expandedLockers, setExpandedLockers] = useState(() => {
    if (initialCachedInventory?.lockers?.length) {
      const firstOccupied = initialCachedInventory.lockers.find((l) => l.total_items > 0);
      return firstOccupied ? { [firstOccupied.id ?? "unassigned"]: true } : {};
    }
    return {};
  });

  const [showCreateLockerModal, setShowCreateLockerModal] = useState(false);
  const [securityTarget, setSecurityTarget] = useState(null);
  const deleteLockRef = useRef(false);

  const fetchInventory = useCallback(async (forceRefresh = false) => {
    const key = `lockers_inventory_${simulationDate || "default"}_pub`;
    const cached = !forceRefresh ? dataCache.get(key) : null;
    if (cached) {
      setInventory(cached);
      setLoading(false);
      return;
    }
    try {
      setError("");
      if (forceRefresh) setRefreshing(true);
      else setLoading(true);

      const data = await getLockerInventoryApi(simulationDate, forceRefresh);
      setInventory(data || { summary: {}, lockers: [] });

      // Auto-expand the first occupied locker on initial load for immediate visibility
      if (!forceRefresh && data?.lockers?.length) {
        setExpandedLockers((prev) => {
          if (Object.keys(prev).length > 0) return prev;
          const firstOccupied = data.lockers.find((l) => l.total_items > 0);
          return firstOccupied ? { [firstOccupied.id ?? "unassigned"]: true } : {};
        });
      }
    } catch (err) {
      console.error("Failed to fetch locker inventory:", err);
      setError(err.response?.data?.detail || "Failed to load locker inventory.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [simulationDate]);

  useEffect(() => {
    fetchInventory(false);
  }, [fetchInventory]);

  const summary = inventory?.summary || {
    total_lockers: 0,
    occupied_lockers: 0,
    empty_lockers: 0,
    total_items: 0,
    total_closed_items: 0,
    total_gold_items: 0,
    total_silver_items: 0,
    total_gold_net_weight_g: 0,
    total_silver_net_weight_g: 0,
    total_outstanding_loan: 0
  };

  const lockers = useMemo(() => inventory?.lockers || [], [inventory?.lockers]);

  const filteredLockers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return lockers
      .map((locker) => {
        const lockerNameMatch = q ? locker.name.toLowerCase().includes(q) : false;

        let visibleItems = (locker.items || []).filter((item) => {
          if (loanStatusFilter !== "ALL" && item.loan_status !== loanStatusFilter) {
            return false;
          }
          if (assetFilter === "gold" && item.item_type !== "gold") return false;
          if (assetFilter === "silver" && item.item_type !== "silver") return false;
          if (assetFilter === "gold_silver" && item.item_type !== "gold_silver") return false;

          if (q && !lockerNameMatch) {
            const matchItem = item.item_name?.toLowerCase().includes(q);
            const matchCust = item.customer_name?.toLowerCase().includes(q);
            const matchMobile = item.customer_mobile?.includes(q);
            return matchItem || matchCust || matchMobile;
          }
          return true;
        });

        if (assetFilter === "empty") {
          if (locker.total_items > 0) return null;
          if (q && !lockerNameMatch) return null;
          return { ...locker, visibleItems: [] };
        }

        if (assetFilter === "gold" || assetFilter === "silver" || assetFilter === "gold_silver") {
          if (visibleItems.length === 0) return null;
        }

        if (q && !lockerNameMatch && visibleItems.length === 0) {
          return null;
        }

        return { ...locker, visibleItems };
      })
      .filter(Boolean);
  }, [lockers, searchQuery, assetFilter, loanStatusFilter]);

  const toggleLocker = (key) => {
    setExpandedLockers((prev) => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  const allExpanded =
    filteredLockers.length > 0 &&
    filteredLockers.every((l) => !!expandedLockers[l.id ?? "unassigned"]);

  const handleToggleAll = () => {
    if (allExpanded) {
      setExpandedLockers({});
    } else {
      const next = {};
      filteredLockers.forEach((l) => {
        next[l.id ?? "unassigned"] = true;
      });
      setExpandedLockers(next);
    }
  };

  const handleSecuritySuccess = async () => {
    if (!securityTarget) return;

    if (securityTarget.action === "LOCKER_OPEN" && securityTarget.mode === "create") {
      setSecurityTarget(null);
      setShowCreateLockerModal(true);
      return;
    }

    if (securityTarget.action === "LOCKER_OPEN" && securityTarget.mode === "delete") {
      if (deleteLockRef.current) return;
      deleteLockRef.current = true;
      const targetLocker = securityTarget.locker;
      setSecurityTarget(null);
      try {
        await deleteLockerApi(targetLocker.id);
        fetchInventory(true);
      } catch (err) {
        alert(err.response?.data?.detail || "Failed to delete locker.");
      } finally {
        deleteLockRef.current = false;
      }
    }
  };

  return (
    <div className="dashboard-container lockers-page-container">
      <Navbar
        onCreateLocker={() =>
          setSecurityTarget({ action: "LOCKER_OPEN", mode: "create" })
        }
        onSecurityAction={(target) =>
          setSecurityTarget({ ...target, mode: "create" })
        }
      />

      {/* Page Header */}
      <div className="lockers-header-bar">
        <div className="lockers-title-wrap">
          <div className="lockers-title-icon">
            <Vault size={24} />
          </div>
          <div>
            <h2 className="lockers-page-title">
              {t("lockers.title", "Locker Vault & Metal Inventory")}
            </h2>
            <p className="lockers-page-subtitle">
              {t(
                "lockers.subtitle",
                "Inspect total lockers and check which gold or silver items are stored inside each safe"
              )}
            </p>
          </div>
        </div>

        <div className="lockers-header-actions">
          <button
            type="button"
            className="lockers-btn-secondary"
            onClick={handleToggleAll}
            disabled={filteredLockers.length === 0}
          >
            <Layers size={15} />
            <span>{allExpanded ? "Collapse All" : "Expand All"}</span>
          </button>

          <button
            type="button"
            className="lockers-btn-secondary"
            onClick={() => fetchInventory(true)}
            disabled={refreshing}
          >
            <RefreshCw size={15} className={refreshing ? "spin-icon" : ""} />
            <span>{refreshing ? t("common.refreshing", "Refreshing...") : t("common.refresh", "Refresh")}</span>
          </button>

          <button
            type="button"
            className="lockers-btn-primary"
            onClick={() =>
              setSecurityTarget({ action: "LOCKER_OPEN", mode: "create" })
            }
          >
            <Plus size={16} />
            <span>{t("navbar.createLocker", "Create Locker")}</span>
          </button>
        </div>
      </div>

      {/* Summary Metric Cards */}
      <section className="metric-grid">
        <div className="metric-card gold-border">
          <p className="metric-label">{t("lockers.totalLockers", "Total Lockers")}</p>
          <p className="metric-value text-gold">{summary.total_lockers}</p>
          <p className="locker-metric-sub">
            {summary.occupied_lockers} Occupied &bull; {summary.empty_lockers} Empty
          </p>
        </div>

        <div className="metric-card gold-border">
          <p className="metric-label">{t("lockers.goldAvailable", "Gold in Lockers")}</p>
          <p className="metric-value text-gold">{summary.total_gold_items} Items</p>
          <p className="locker-metric-sub">
            Net Weight: {formatWeight(summary.total_gold_net_weight_g)} g
          </p>
        </div>

        <div className="metric-card silver-border" style={{ borderColor: "#9ca3af" }}>
          <p className="metric-label">{t("lockers.silverAvailable", "Silver in Lockers")}</p>
          <p className="metric-value" style={{ color: "#94a3b8" }}>
            {summary.total_silver_items} Items
          </p>
          <p className="locker-metric-sub">
            Net Weight: {formatWeight(summary.total_silver_net_weight_g)} g
          </p>
        </div>

        <div className="metric-card blue-border">
          <p className="metric-label">{t("lockers.totalAvailableItems", "Total Active Items")}</p>
          <p className="metric-value">{summary.total_items}</p>
          <p className="locker-metric-sub">
            {summary.total_closed_items || 0} Closed / Settled records
          </p>
        </div>

        <div className="metric-card indigo-border">
          <p className="metric-label">{t("lockers.vaultLoanExposure", "Active Loan in Lockers")}</p>
          <p className="metric-value">₹{formatINR(summary.total_outstanding_loan)}</p>
          <p className="locker-metric-sub">Principal outstanding on open pledges</p>
        </div>
      </section>

      {error && <div className="lockers-error-banner">⚠️ {error}</div>}

      {/* Search & Filter Controls */}
      <div className="lockers-controls-bar">
        <div className="lockers-search-wrap">
          <Search size={16} className="lockers-search-icon" />
          <input
            type="text"
            className="search-input lockers-search-input"
            placeholder={t(
              "lockers.searchPlaceholder",
              "Search locker name, gold/silver item, customer name or mobile..."
            )}
            title="Search (Alt + R)"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="lockers-filter-group">
          <div className="lockers-pill-tabs">
            {[
              { id: "all", label: t("dashboard.allLockers", "All Lockers") },
              { id: "gold", label: t("common.gold", "Gold") },
              { id: "silver", label: t("common.silver", "Silver") },
              { id: "gold_silver", label: t("common.goldSilver", "Gold & Silver") },
              { id: "empty", label: t("lockers.emptyLockers", "Empty Lockers") }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`lockers-pill-btn ${assetFilter === tab.id ? "active" : ""}`}
                onClick={() => setAssetFilter(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            className="asset-filter-select"
            value={loanStatusFilter}
            onChange={(e) => setLoanStatusFilter(e.target.value)}
          >
            <option value="OPEN">Available (Open Pledges)</option>
            <option value="ALL">All Items (Open + Closed)</option>
            <option value="CLOSED">Settled (Closed Loans)</option>
          </select>
        </div>
      </div>

      {/* Locker List */}
      <div className="lockers-grid-list">
        {loading ? (
          <div className="lockers-loading-state">
            Loading lockers and vault inventory...
          </div>
        ) : filteredLockers.length === 0 ? (
          <div className="lockers-empty-state">
            {lockers.length === 0
              ? "No lockers created yet. Click '+ Create Locker' to add your first locker."
              : "No lockers or items match your current filter."}
          </div>
        ) : (
          filteredLockers.map((locker) => {
            const key = locker.id ?? "unassigned";
            const isExpanded = !!expandedLockers[key] || searchQuery.trim().length > 0;
            const isEmpty = locker.total_items === 0;
            const itemsToShow = locker.visibleItems || [];

            return (
              <div
                key={key}
                className={`locker-vault-card ${isExpanded ? "is-expanded" : ""} ${isEmpty ? "is-empty" : ""}`}
              >
                <div
                  className="locker-vault-header"
                  onClick={() => toggleLocker(key)}
                >
                  <div className="locker-vault-identity">
                    <div className="locker-vault-badge-icon">
                      <Vault size={20} />
                    </div>
                    <div>
                      <div className="locker-vault-name-row">
                        <h3 className="locker-vault-name">{locker.name}</h3>
                        <span
                          className={`locker-status-pill ${isEmpty ? "empty" : "occupied"}`}
                        >
                          {isEmpty ? "Empty" : "Occupied"}
                        </span>
                      </div>
                      <p className="locker-vault-meta">
                        {locker.total_items} Active{" "}
                        {locker.total_items === 1 ? "Item" : "Items"}
                        {locker.closed_items_count > 0
                          ? ` • ${locker.closed_items_count} Settled`
                          : ""}
                      </p>
                    </div>
                  </div>

                  <div className="locker-metal-summary">
                    <span
                      className={`locker-metal-chip gold ${locker.gold_count === 0 ? "muted" : ""}`}
                    >
                      <Coins size={14} />
                      <span>
                        Gold: {locker.gold_count} ({formatWeight(locker.gold_net_weight)} g)
                      </span>
                    </span>

                    <span
                      className={`locker-metal-chip silver ${locker.silver_count === 0 ? "muted" : ""}`}
                    >
                      <Coins size={14} />
                      <span>
                        Silver: {locker.silver_count} ({formatWeight(locker.silver_net_weight)} g)
                      </span>
                    </span>

                    {(locker.gold_silver_count || 0) > 0 && (
                      <span className="locker-metal-chip" style={{ borderColor: "rgba(56, 189, 248, 0.45)", color: "#38bdf8" }}>
                        <Layers size={14} />
                        <span>Gold &amp; Silver: {locker.gold_silver_count}</span>
                      </span>
                    )}

                    <span className="locker-metal-chip loan">
                      Loan: ₹{formatINR(locker.total_loan_amount)}
                    </span>
                  </div>

                  <div
                    className="locker-header-btns"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {locker.id !== null &&
                      locker.total_items === 0 &&
                      locker.closed_items_count === 0 && (
                        <button
                          type="button"
                          className="locker-delete-btn"
                          title="Delete empty locker"
                          onClick={() =>
                            setSecurityTarget({
                              action: "LOCKER_OPEN",
                              mode: "delete",
                              locker
                            })
                          }
                        >
                          <Trash2 size={14} />
                        </button>
                      )}

                    <button
                      type="button"
                      className="locker-expand-btn"
                      onClick={() => toggleLocker(key)}
                    >
                      <span>{isExpanded ? "Hide Items" : "View Items"}</span>
                      {isExpanded ? (
                        <ChevronUp size={15} />
                      ) : (
                        <ChevronDown size={15} />
                      )}
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="locker-items-body">
                    {itemsToShow.length === 0 ? (
                      <div className="locker-empty-box">
                        {isEmpty
                          ? `No ${assetFilter === "all" ? "gold or silver" : assetFilter} items currently stored in ${locker.name}.`
                          : `No items in ${locker.name} match the selected status filter.`}
                      </div>
                    ) : (
                      <div className="table-wrapper">
                        <table className="customer-items-table">
                          <thead>
                            <tr>
                              <th>Asset</th>
                              <th>Item Name</th>
                              <th>Customer</th>
                              <th>Net Weight</th>
                              <th>Gross / Stone</th>
                              <th>Purity / Pure Wt</th>
                              <th>Pledge Date</th>
                              <th>Outstanding Loan</th>
                              <th style={{ textAlign: "center" }}>Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {itemsToShow.map((item) => (
                              <tr
                                key={`${item.item_type}-${item.id}`}
                                className="table-row"
                              >
                                <td>
                                  <span
                                    className={`locker-asset-tag ${item.item_type}`}
                                  >
                                    {item.item_type === "gold_silver"
                                      ? t("common.goldSilver", "Gold & Silver")
                                      : item.item_type === "gold"
                                        ? t("common.gold", "Gold")
                                        : t("common.silver", "Silver")}
                                  </span>
                                </td>
                                <td style={{ fontWeight: 600 }}>
                                  {item.item_name}
                                </td>
                                <td>
                                  <div style={{ fontWeight: 600 }}>
                                    {item.customer_name}
                                  </div>
                                  <div
                                    style={{
                                      fontSize: "0.75rem",
                                      color: "var(--text-muted)"
                                    }}
                                  >
                                    {item.customer_mobile || "N/A"}
                                  </div>
                                </td>
                                <td style={{ fontWeight: 600 }}>
                                  {item.item_type === "gold_silver"
                                    ? `${formatWeight(item.gold_net_weight)}g + ${formatWeight(item.silver_net_weight)}g`
                                    : `${formatWeight(item.net_weight)} g`}
                                </td>
                                <td style={{ color: "var(--text-muted)", fontSize: "0.84rem" }}>
                                  {item.item_type === "gold_silver"
                                    ? `Au ${formatWeight(item.gold_gross_weight)}g • Ag ${formatWeight(item.silver_gross_weight)}g`
                                    : `${formatWeight(item.gross_weight)} g / ${formatWeight(item.stone_weight)} g`}
                                </td>
                                <td>
                                  {item.item_type === "gold_silver" ? (
                                    <div style={{ fontSize: "0.78rem" }}>
                                      <div>Au {item.gold_purity_percentage}% • Ag {item.silver_purity_percentage}%</div>
                                      <div style={{ fontSize: "0.73rem", color: "var(--text-muted)" }}>
                                        Pure: {formatWeight(item.gold_pure_weight)}g + {formatWeight(item.silver_pure_weight)}g
                                      </div>
                                    </div>
                                  ) : (
                                    <>
                                      <div>{item.purity_percentage}%</div>
                                      <div
                                        style={{
                                          fontSize: "0.74rem",
                                          color: "var(--text-muted)"
                                        }}
                                      >
                                        Pure: {formatWeight(item.pure_weight)} g
                                      </div>
                                    </>
                                  )}
                                </td>
                                <td>{item.pledge_date || "N/A"}</td>
                                <td style={{ fontWeight: 600 }}>
                                  ₹{formatINR(item.outstanding_principal)}
                                </td>
                                <td style={{ textAlign: "center" }}>
                                  <span
                                    className={`locker-loan-status ${
                                      item.loan_status === "OPEN" ? "open" : "closed"
                                    }`}
                                  >
                                    {item.loan_status === "OPEN"
                                      ? "Available (Open)"
                                      : "Settled (Closed)"}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Create Locker Modal */}
      {showCreateLockerModal && (
        <div className="modal-backdrop">
          <div className="modal-container">
            <button
              onClick={() => setShowCreateLockerModal(false)}
              className="modal-close-btn"
            >
              ✕
            </button>
            <CreateLockerModal
              onClose={() => setShowCreateLockerModal(false)}
              onSuccess={() => {
                setShowCreateLockerModal(false);
                fetchInventory(true);
              }}
            />
          </div>
        </div>
      )}

      {/* Security Verification Modal */}
      {securityTarget && (
        <SecurityPopup
          isOpen={!!securityTarget}
          action={securityTarget.action}
          title="Locker Security Verification"
          message={
            securityTarget.mode === "delete"
              ? `Enter your security password to delete ${securityTarget.locker?.name}.`
              : "Enter your security password to create a new locker."
          }
          onSuccess={handleSecuritySuccess}
          onCancel={() => setSecurityTarget(null)}
        />
      )}

      <Footer />
    </div>
  );
}

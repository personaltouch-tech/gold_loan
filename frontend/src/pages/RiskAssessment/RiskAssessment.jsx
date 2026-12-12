import React, { useState, useEffect, useMemo, useCallback } from "react";
import { createPortal } from "react-dom";
import { useAuth } from "../../context/AuthContext";
import { useTranslation } from "react-i18next";
import Navbar from "../../components/Navbar/Navbar";
import Footer from "../../components/Footer/Footer";
import { getDailySnapshotApi } from "../../service/customerService";
import { dataCache } from "../../service/dataCache";
import SecurityPopup from "../../components/SecurityPopup/SecurityPopup";
import SplitNumber from "../../components/Common/SplitNumber";
import goldSymbolImg from "../../assets/gold_symbol.png";
import silverSymbolImg from "../../assets/silver_symbol.png";
import {
  Shield,
  ShieldCheck,
  RefreshCw,
  Search,
  Coins,
  CircleDot,
  Layers,
  Phone,
  TrendingDown,
  TrendingUp,
  Calendar,
  ArrowUpDown,
  X,
  Check,
  Copy,
  AlertCircle,
  Eye
} from "lucide-react";
import "../Customer/ManageLoansModal.css";
import "./RiskAssessment.css";

export default function RiskAssessment() {
  const { simulationDate } = useAuth();
  const { t } = useTranslation();
  const [isUnlocked, setIsUnlocked] = useState(() => {
    const cachedSettings = dataCache.get("security_settings");
    if (!Array.isArray(cachedSettings)) return false;
    const match = cachedSettings.find((s) => s.action === "RISK_ASSESSMENT_VIEW");
    return !match || !match.is_enabled;
  });

  const [snapshotData, setSnapshotData] = useState(() => {
    try {
      const cached = dataCache.get(`daily_snapshot_${simulationDate || "default"}`);
      return {
        original_risky_gold_item: cached?.original_risky_gold_item || [],
        original_risky_silver_item: cached?.original_risky_silver_item || [],
        original_risky_gold_silver_item: cached?.original_risky_gold_silver_item || []
      };
    } catch {
      return { original_risky_gold_item: [], original_risky_silver_item: [], original_risky_gold_silver_item: [] };
    }
  });
  const [activeAssetFilter, setActiveAssetFilter] = useState("ALL"); // "ALL" | "GOLD" | "SILVER" | "GOLD_SILVER"
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState("RISK_DESC"); // "RISK_DESC" | "LOAN_DESC" | "NAME_ASC" | "DATE_DESC"
  const [loading, setLoading] = useState(() => {
    try {
      return !dataCache.get(`daily_snapshot_${simulationDate || "default"}`);
    } catch {
      return true;
    }
  });
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [copiedMobileId, setCopiedMobileId] = useState(null);
  const [selectedRiskItem, setSelectedRiskItem] = useState(null);

  const fetchSnapshotData = useCallback(async (isManualRefresh = false) => {
    try {
      const cached = !isManualRefresh
        ? dataCache.get(`daily_snapshot_${simulationDate || "default"}`)
        : null;
      if (cached) {
        setSnapshotData({
          original_risky_gold_item: cached.original_risky_gold_item || [],
          original_risky_silver_item: cached.original_risky_silver_item || [],
          original_risky_gold_silver_item: cached.original_risky_gold_silver_item || []
        });
        setLoading(false);
        return;
      }
      if (isManualRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);

      const data = await getDailySnapshotApi(simulationDate, isManualRefresh);
      setSnapshotData({
        original_risky_gold_item: data?.original_risky_gold_item || [],
        original_risky_silver_item: data?.original_risky_silver_item || [],
        original_risky_gold_silver_item: data?.original_risky_gold_silver_item || []
      });
    } catch (err) {
      console.error("Failed to fetch daily snapshot data:", err);
      setError(err.response?.data?.detail || "Failed to load risk snapshot.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [simulationDate]);

  useEffect(() => {
    if (isUnlocked) {
      fetchSnapshotData();
    }
  }, [isUnlocked, fetchSnapshotData]);

  useEffect(() => {
    if (!selectedRiskItem) return;
    const handleEsc = (e) => {
      if (e.key === "Escape") {
        setSelectedRiskItem(null);
      }
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [selectedRiskItem]);

  const handleCopyPhone = (id, phone, e) => {
    e.stopPropagation();
    if (!phone || phone === "N/A") return;
    navigator.clipboard.writeText(phone);
    setCopiedMobileId(id);
    setTimeout(() => setCopiedMobileId(null), 2000);
  };

  // Filter and sort items helper
  const processItems = useCallback(
    (items) => {
      if (!items || !items.length) return [];

      let filtered = items;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        filtered = items.filter((item) => {
          const matchesName = item.customer_name?.toLowerCase().includes(q);
          const matchesMobile = item.customer_mobile?.includes(q);
          const matchesItem = item.item_name?.toLowerCase().includes(q);
          const matchesId = String(item.id).includes(q);
          return matchesName || matchesMobile || matchesItem || matchesId;
        });
      }

      return [...filtered].sort((a, b) => {
        if (sortBy === "RISK_DESC") {
          return (b.risk_delta || 0) - (a.risk_delta || 0);
        }
        if (sortBy === "LOAN_DESC") {
          return (b.actual_loan_amount || 0) - (a.actual_loan_amount || 0);
        }
        if (sortBy === "NAME_ASC") {
          return (a.customer_name || "").localeCompare(b.customer_name || "");
        }
        if (sortBy === "DATE_DESC") {
          return new Date(b.pledge_date || 0) - new Date(a.pledge_date || 0);
        }
        return 0;
      });
    },
    [searchQuery, sortBy]
  );

  const riskyGoldItems = useMemo(
    () => processItems(snapshotData.original_risky_gold_item),
    [processItems, snapshotData.original_risky_gold_item]
  );

  const riskySilverItems = useMemo(
    () => processItems(snapshotData.original_risky_silver_item),
    [processItems, snapshotData.original_risky_silver_item]
  );

  const riskyGoldSilverItems = useMemo(
    () => processItems(snapshotData.original_risky_gold_silver_item),
    [processItems, snapshotData.original_risky_gold_silver_item]
  );

  // Summary statistics calculations
  const totalGoldRisky = snapshotData.original_risky_gold_item.length;
  const totalSilverRisky = snapshotData.original_risky_silver_item.length;
  const totalGoldSilverRisky = snapshotData.original_risky_gold_silver_item.length;
  const totalRiskyCount = totalGoldRisky + totalSilverRisky + totalGoldSilverRisky;

  const totalGoldLoanAtRisk = snapshotData.original_risky_gold_item.reduce(
    (sum, item) => sum + (item.actual_loan_amount || 0),
    0
  );
  const totalSilverLoanAtRisk = snapshotData.original_risky_silver_item.reduce(
    (sum, item) => sum + (item.actual_loan_amount || 0),
    0
  );
  const totalGoldSilverLoanAtRisk = snapshotData.original_risky_gold_silver_item.reduce(
    (sum, item) => sum + (item.actual_loan_amount || 0),
    0
  );
  const totalLoanAtRisk = totalGoldLoanAtRisk + totalSilverLoanAtRisk + totalGoldSilverLoanAtRisk;

  const totalShortfallDeficit =
    snapshotData.original_risky_gold_item.reduce(
      (sum, i) => sum + Math.max(0, i.risk_delta || 0),
      0
    ) +
    snapshotData.original_risky_silver_item.reduce(
      (sum, i) => sum + Math.max(0, i.risk_delta || 0),
      0
    ) +
    snapshotData.original_risky_gold_silver_item.reduce(
      (sum, i) => sum + Math.max(0, i.risk_delta || 0),
      0
    );

  const showGoldSection = activeAssetFilter === "ALL" || activeAssetFilter === "GOLD";
  const showSilverSection = activeAssetFilter === "ALL" || activeAssetFilter === "SILVER";
  const showGoldSilverSection = activeAssetFilter === "ALL" || activeAssetFilter === "GOLD_SILVER";

  if (!isUnlocked) {
    return (
      <SecurityPopup
        isOpen={true}
        action="RISK_ASSESSMENT_VIEW"
        title="Security Password"
        message="Enter security password to open Risk Assessment."
        onSuccess={() => setIsUnlocked(true)}
        onCancel={() => window.history.back()}
      />
    );
  }

  return (
    <div className="risk-page-root">
      <Navbar />

      <main className="risk-main-content">
        {/* Simple & Clean Header */}
        <div className="risk-header-row">
          <div className="risk-header-text">
            <h1 className="risk-title">
              <Shield size={22} className="risk-title-icon" />
              <span>{t("riskAssessment.title", "Daily Risk Assessment")}</span>
            </h1>
            <p className="risk-subtitle">
              {t(
                "riskAssessment.subtitle",
                "Check loans where total dues are higher than current gold or silver value"
              )}
            </p>
          </div>

          <div className="risk-header-right">
            {simulationDate && (
              <div className="risk-date-tag">
                <Calendar size={13} />
                <span>{simulationDate}</span>
              </div>
            )}
            <button
              type="button"
              onClick={() => fetchSnapshotData(true)}
              disabled={refreshing || loading}
              className="risk-btn-refresh"
            >
              <RefreshCw size={13} className={refreshing ? "spinning" : ""} />
              <span>
                {refreshing
                  ? t("riskAssessment.refreshing", "Refreshing...")
                  : t("riskAssessment.refresh", "Refresh")}
              </span>
            </button>
          </div>
        </div>

        {/* Small Professional Rectangular Metric Boxes */}
        <section className="risk-stat-grid" aria-label="Risk Metrics Summary">
          {/* Box 1: Total Risky Loan Amount */}
          <div
            className={`risk-stat-card ${activeAssetFilter === "ALL" ? "active" : ""}`}
            onClick={() => setActiveAssetFilter("ALL")}
            role="button"
            tabIndex={0}
          >
            <div className="risk-stat-label">
              {t("riskAssessment.totalCapitalAtRisk", "Total Risky Loan Amount")}
            </div>
            <div className="risk-stat-value text-gold">
              ₹{Math.round(totalLoanAtRisk).toLocaleString("en-IN")}
            </div>
            <div className="risk-stat-subtext">
              {totalRiskyCount} {totalRiskyCount === 1 ? "risky loan" : "risky loans"}
            </div>
          </div>

          {/* Box 2: Risky Gold Loans */}
          <div
            className={`risk-stat-card ${activeAssetFilter === "GOLD" ? "active" : ""}`}
            onClick={() => setActiveAssetFilter("GOLD")}
            role="button"
            tabIndex={0}
          >
            <div className="risk-stat-label">
              {t("riskAssessment.goldRiskyItems", "Risky Gold Loans")}
            </div>
            <div className="risk-stat-value text-gold">{totalGoldRisky}</div>
            <div className="risk-stat-subtext">
              Total: ₹{Math.round(totalGoldLoanAtRisk).toLocaleString("en-IN")}
            </div>
          </div>

          {/* Box 3: Risky Silver Loans */}
          <div
            className={`risk-stat-card ${activeAssetFilter === "SILVER" ? "active" : ""}`}
            onClick={() => setActiveAssetFilter("SILVER")}
            role="button"
            tabIndex={0}
          >
            <div className="risk-stat-label">
              {t("riskAssessment.silverRiskyItems", "Risky Silver Loans")}
            </div>
            <div className="risk-stat-value text-silver">{totalSilverRisky}</div>
            <div className="risk-stat-subtext">
              Total: ₹{Math.round(totalSilverLoanAtRisk).toLocaleString("en-IN")}
            </div>
          </div>

          {/* Box 4: Risky Gold & Silver Loans */}
          <div
            className={`risk-stat-card ${activeAssetFilter === "GOLD_SILVER" ? "active" : ""}`}
            onClick={() => setActiveAssetFilter("GOLD_SILVER")}
            role="button"
            tabIndex={0}
          >
            <div className="risk-stat-label">{t("common.goldSilver", "Gold & Silver")}</div>
            <div className="risk-stat-value text-gold">{totalGoldSilverRisky}</div>
            <div className="risk-stat-subtext">
              {t("dashboard.totalLoanLabel", "Total")}: ₹{Math.round(totalGoldSilverLoanAtRisk).toLocaleString("en-IN")}
            </div>
          </div>

          {/* Box 5: Total Shortfall Amount */}
          <div className="risk-stat-card">
            <div className="risk-stat-label">
              {t("riskAssessment.netValuationDeficit", "Total Shortfall Amount")}
            </div>
            <div className="risk-stat-value text-gold">
              ₹{Math.round(totalShortfallDeficit).toLocaleString("en-IN")}
            </div>
            <div className="risk-stat-subtext">Extra dues above collateral value</div>
          </div>
        </section>

        {/* Toolbar: Asset Tabs, Sort Selector & Search Input */}
        <section className="risk-toolbar">
          {/* Asset Tabs */}
          <div className="risk-tab-group" role="tablist">
            <button
              role="tab"
              aria-selected={activeAssetFilter === "ALL"}
              className={`risk-tab ${activeAssetFilter === "ALL" ? "active" : ""}`}
              onClick={() => setActiveAssetFilter("ALL")}
            >
              <Layers size={14} />
              <span>{t("riskAssessment.allAssets", "All Items")}</span>
              <span className="risk-tab-badge">{totalRiskyCount}</span>
            </button>

            <button
              role="tab"
              aria-selected={activeAssetFilter === "GOLD"}
              className={`risk-tab ${activeAssetFilter === "GOLD" ? "active" : ""}`}
              onClick={() => setActiveAssetFilter("GOLD")}
            >
              <Coins size={14} />
              <span>{t("common.gold", "Gold")}</span>
              <span className="risk-tab-badge">{totalGoldRisky}</span>
            </button>

            <button
              role="tab"
              aria-selected={activeAssetFilter === "SILVER"}
              className={`risk-tab ${activeAssetFilter === "SILVER" ? "active" : ""}`}
              onClick={() => setActiveAssetFilter("SILVER")}
            >
              <CircleDot size={14} />
              <span>{t("common.silver", "Silver")}</span>
              <span className="risk-tab-badge">{totalSilverRisky}</span>
            </button>

            <button
              role="tab"
              aria-selected={activeAssetFilter === "GOLD_SILVER"}
              className={`risk-tab ${activeAssetFilter === "GOLD_SILVER" ? "active" : ""}`}
              onClick={() => setActiveAssetFilter("GOLD_SILVER")}
            >
              <Layers size={14} />
              <span>{t("common.goldSilver", "Gold & Silver")}</span>
              <span className="risk-tab-badge">{totalGoldSilverRisky}</span>
            </button>
          </div>

          {/* Search and Sort */}
          <div className="risk-controls">
            <div className="risk-sort-wrapper">
              <ArrowUpDown size={13} className="risk-control-icon" />
              <select
                className="risk-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Sort options"
              >
                <option value="RISK_DESC">Highest Shortfall First</option>
                <option value="LOAN_DESC">Highest Loan First</option>
                <option value="NAME_ASC">Customer Name (A to Z)</option>
                <option value="DATE_DESC">Newest Loan Date</option>
              </select>
            </div>

            <div className="risk-search-wrapper">
              <Search size={14} className="risk-control-icon" />
              <input
                type="text"
                className="risk-search-field"
                placeholder={t(
                  "riskAssessment.searchPlaceholder",
                  "Search by customer name, mobile, or item..."
                )}
                title="Search (Alt + R)"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="risk-search-reset"
                  onClick={() => setSearchQuery("")}
                  title="Clear search"
                >
                  <X size={12} />
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Error Notification */}
        {error && (
          <div className="risk-notice-box">
            <AlertCircle size={16} />
            <span>{error}</span>
            <button
              type="button"
              className="risk-btn-retry"
              onClick={() => fetchSnapshotData(true)}
            >
              Retry
            </button>
          </div>
        )}

        {/* Loading State */}
        {loading ? (
          <div className="risk-loading-container">
            <p>Loading daily risk assessment data...</p>
          </div>
        ) : (
          <div className="risk-tables-stack">
            {/* SECTION 1: GOLD RISKY LOANS */}
            {showGoldSection && (
              <section className="risk-table-card">
                <div className="risk-card-header">
                  <div className="risk-card-title-group">
                    <Coins size={16} className="text-gold" />
                    <h2 className="risk-card-title">
                      {t("riskAssessment.goldSectionTitle", "Risky Gold Loans")}
                    </h2>
                    <span className="risk-card-count-badge">
                      {riskyGoldItems.length} {t("riskAssessment.itemsAtRisk", "Risky Items")}
                    </span>
                  </div>

                  <div className="risk-card-exposure">
                    Total Loan:{" "}
                    <strong>
                      ₹
                      {Math.round(
                        riskyGoldItems.reduce(
                          (s, i) => s + (i.actual_loan_amount || 0),
                          0
                        )
                      ).toLocaleString("en-IN")}
                    </strong>
                  </div>
                </div>

                <div className="risk-scroll-container">
                  {riskyGoldItems.length === 0 ? (
                    <div className="risk-empty-state">
                      {searchQuery ? (
                        <>
                          <Search size={28} className="text-muted" />
                          <p className="empty-title">
                            {t(
                              "riskAssessment.noSearchResults",
                              "No matching items found."
                            )}
                          </p>
                          <p className="empty-subtitle">
                            Try searching with a different name or mobile number.
                          </p>
                        </>
                      ) : (
                        <>
                          <ShieldCheck size={28} className="text-gold" />
                          <p className="empty-title">
                            {t("riskAssessment.noGoldRisk", "All Gold Loans are Safe")}
                          </p>
                          <p className="empty-subtitle">
                            {t(
                              "riskAssessment.noGoldRiskDesc",
                              "No gold items are at risk today. Gold market value is more than the total dues."
                            )}
                          </p>
                        </>
                      )}
                    </div>
                  ) : (
                    <table className="risk-data-table">
                      <thead>
                        <tr>
                          <th>Item ID</th>
                          <th>Loan Date</th>
                          <th>Customer Name</th>
                          <th>Item</th>
                          <th>Weight & Purity</th>
                          <th>Rate (Today / Buy)</th>
                          <th className="text-right">Given Loan</th>
                          <th className="text-center">Difference</th>
                          <th className="text-right">Total Dues</th>
                          <th className="text-right">Today Value</th>
                          <th className="risk-sticky-action-col text-center">View</th>
                        </tr>
                      </thead>
                      <tbody>
                        {riskyGoldItems.map((item) => {
                          const isCopied = copiedMobileId === `gold-${item.id}`;
                          const isDeficit = (item.risk_delta || 0) > 0;
                          const isExceedingGold = (item.recoverable_amount || 0) > (item.current_value || 0);
                          const isExceedingActual = (item.recoverable_amount || 0) > (item.actual_loan_amount || 0);

                          // Red if dues > gold value or > actual loan, Orange if dues < gold value
                          const duesColorClass = isExceedingGold || isExceedingActual
                            ? "text-red-risk"
                            : "text-orange-warning";

                          return (
                            <tr key={`gold-${item.id}`}>
                              <td>
                                <span className="risk-id-pill">#{item.id}</span>
                              </td>
                              <td>
                                <div className="risk-date-cell">
                                  <Calendar size={11} />
                                  <span>{item.pledge_date || "N/A"}</span>
                                </div>
                              </td>
                              <td>
                                <div className="risk-cust-name">{item.customer_name || "N/A"}</div>
                                <div
                                  className={`risk-cust-phone ${isCopied ? "copied" : ""}`}
                                  onClick={(e) =>
                                    handleCopyPhone(`gold-${item.id}`, item.customer_mobile, e)
                                  }
                                  title="Click to copy mobile number"
                                >
                                  <Phone size={10} />
                                  <span>{item.customer_mobile || "N/A"}</span>
                                  {isCopied ? <Check size={10} /> : <Copy size={10} />}
                                </div>
                              </td>
                              <td>
                                <div className="risk-item-name">{item.item_name}</div>
                                {item.locker_id && (
                                  <div className="risk-item-locker">Locker #{item.locker_id}</div>
                                )}
                              </td>
                              <td>
                                <div>{item.gross_weight}g</div>
                                <div className="risk-purity-tag">
                                  {item.purity_percentage}% Purity
                                </div>
                              </td>
                              <td>
                                <div className="text-gold">
                                  Today: ₹{Math.round(item.today_gold_rate || 0).toLocaleString("en-IN")}
                                </div>
                                <div className="text-dim">
                                  Buy: ₹{Math.round(item.buy_gold_rate || 0).toLocaleString("en-IN")}
                                </div>
                              </td>
                              <td className="text-right font-bold">
                                ₹{Math.round(item.actual_loan_amount || 0).toLocaleString("en-IN")}
                              </td>
                              <td className="text-center">
                                <span className={`risk-delta-tag ${isDeficit ? "risk-delta-red" : "risk-delta-orange"}`}>
                                  {isDeficit ? (
                                    <>
                                      <TrendingDown size={11} />
                                      <span>
                                        -₹{Math.round(Math.abs(item.risk_delta || 0)).toLocaleString("en-IN")}
                                      </span>
                                    </>
                                  ) : (
                                    <>
                                      <TrendingUp size={11} />
                                      <span>
                                        +₹{Math.round(item.risk_delta || 0).toLocaleString("en-IN")}
                                      </span>
                                    </>
                                  )}
                                </span>
                              </td>
                              <td className={`text-right font-bold ${duesColorClass}`}>
                                ₹{Math.round(item.recoverable_amount || 0).toLocaleString("en-IN")}
                              </td>
                              <td className="text-right text-silver">
                                ₹{Math.round(item.current_value || 0).toLocaleString("en-IN")}
                              </td>
                              <td className="risk-sticky-action-col text-center">
                                <button
                                  type="button"
                                  className="risk-floating-view-btn"
                                  onClick={() => setSelectedRiskItem({ ...item, asset_type: "gold" })}
                                  title="View full loan details"
                                >
                                  <Eye size={13} />
                                  <span>View</span>
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              </section>
            )}

            {/* SECTION 2: SILVER RISKY LOANS */}
            {showSilverSection && (
              <section className="risk-table-card">
                <div className="risk-card-header">
                  <div className="risk-card-title-group">
                    <CircleDot size={16} className="text-silver" />
                    <h2 className="risk-card-title">
                      {t("riskAssessment.silverSectionTitle", "Risky Silver Loans")}
                    </h2>
                    <span className="risk-card-count-badge">
                      {riskySilverItems.length} {t("riskAssessment.itemsAtRisk", "Risky Items")}
                    </span>
                  </div>

                  <div className="risk-card-exposure">
                    Total Loan:{" "}
                    <strong>
                      ₹
                      {Math.round(
                        riskySilverItems.reduce(
                          (s, i) => s + (i.actual_loan_amount || 0),
                          0
                        )
                      ).toLocaleString("en-IN")}
                    </strong>
                  </div>
                </div>

                <div className="risk-scroll-container">
                  {riskySilverItems.length === 0 ? (
                    <div className="risk-empty-state">
                      {searchQuery ? (
                        <>
                          <Search size={28} className="text-muted" />
                          <p className="empty-title">
                            {t(
                              "riskAssessment.noSearchResults",
                              "No matching items found."
                            )}
                          </p>
                          <p className="empty-subtitle">
                            Try searching with a different name or mobile number.
                          </p>
                        </>
                      ) : (
                        <>
                          <ShieldCheck size={28} className="text-gold" />
                          <p className="empty-title">
                            {t("riskAssessment.noSilverRisk", "All Silver Loans are Safe")}
                          </p>
                          <p className="empty-subtitle">
                            {t(
                              "riskAssessment.noSilverRiskDesc",
                              "No silver items are at risk today. Silver market value is more than the total dues."
                            )}
                          </p>
                        </>
                      )}
                    </div>
                  ) : (
                    <table className="risk-data-table">
                      <thead>
                        <tr>
                          <th>Item ID</th>
                          <th>Loan Date</th>
                          <th>Customer Name</th>
                          <th>Item</th>
                          <th>Weight & Purity</th>
                          <th>Rate (Today / Buy)</th>
                          <th className="text-right">Given Loan</th>
                          <th className="text-center">Difference</th>
                          <th className="text-right">Total Dues</th>
                          <th className="text-right">Today Value</th>
                          <th className="risk-sticky-action-col text-center">View</th>
                        </tr>
                      </thead>
                      <tbody>
                        {riskySilverItems.map((item) => {
                          const isCopied = copiedMobileId === `silver-${item.id}`;
                          const isDeficit = (item.risk_delta || 0) > 0;
                          const isExceedingSilver = (item.recoverable_amount || 0) > (item.current_value || 0);
                          const isExceedingActual = (item.recoverable_amount || 0) > (item.actual_loan_amount || 0);

                          // Red if dues > silver value or > actual loan, Orange if dues < silver value
                          const duesColorClass = isExceedingSilver || isExceedingActual
                            ? "text-red-risk"
                            : "text-orange-warning";

                          return (
                            <tr key={`silver-${item.id}`}>
                              <td>
                                <span className="risk-id-pill">#{item.id}</span>
                              </td>
                              <td>
                                <div className="risk-date-cell">
                                  <Calendar size={11} />
                                  <span>{item.pledge_date || "N/A"}</span>
                                </div>
                              </td>
                              <td>
                                <div className="risk-cust-name">{item.customer_name || "N/A"}</div>
                                <div
                                  className={`risk-cust-phone ${isCopied ? "copied" : ""}`}
                                  onClick={(e) =>
                                    handleCopyPhone(`silver-${item.id}`, item.customer_mobile, e)
                                  }
                                  title="Click to copy mobile number"
                                >
                                  <Phone size={10} />
                                  <span>{item.customer_mobile || "N/A"}</span>
                                  {isCopied ? <Check size={10} /> : <Copy size={10} />}
                                </div>
                              </td>
                              <td>
                                <div className="risk-item-name">{item.item_name}</div>
                                {item.locker_id && (
                                  <div className="risk-item-locker">Locker #{item.locker_id}</div>
                                )}
                              </td>
                              <td>
                                <div>{item.gross_weight}g</div>
                                <div className="risk-purity-tag">
                                  {item.purity_percentage}% Purity
                                </div>
                              </td>
                              <td>
                                <div className="text-gold">
                                  Today: ₹{Math.round(item.today_silver_rate || 0).toLocaleString("en-IN")}
                                </div>
                                <div className="text-dim">
                                  Buy: ₹{Math.round(item.buy_silver_rate || 0).toLocaleString("en-IN")}
                                </div>
                              </td>
                              <td className="text-right font-bold">
                                ₹{Math.round(item.actual_loan_amount || 0).toLocaleString("en-IN")}
                              </td>
                              <td className="text-center">
                                <span className={`risk-delta-tag ${isDeficit ? "risk-delta-red" : "risk-delta-orange"}`}>
                                  {isDeficit ? (
                                    <>
                                      <TrendingDown size={11} />
                                      <span>
                                        -₹{Math.round(Math.abs(item.risk_delta || 0)).toLocaleString("en-IN")}
                                      </span>
                                    </>
                                  ) : (
                                    <>
                                      <TrendingUp size={11} />
                                      <span>
                                        +₹{Math.round(item.risk_delta || 0).toLocaleString("en-IN")}
                                      </span>
                                    </>
                                  )}
                                </span>
                              </td>
                              <td className={`text-right font-bold ${duesColorClass}`}>
                                ₹{Math.round(item.recoverable_amount || 0).toLocaleString("en-IN")}
                              </td>
                              <td className="text-right text-silver">
                                ₹{Math.round(item.current_value || 0).toLocaleString("en-IN")}
                              </td>
                              <td className="risk-sticky-action-col text-center">
                                <button
                                  type="button"
                                  className="risk-floating-view-btn"
                                  onClick={() => setSelectedRiskItem({ ...item, asset_type: "silver" })}
                                  title="View full loan details"
                                >
                                  <Eye size={13} />
                                  <span>View</span>
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              </section>
            )}

            {/* SECTION 3: GOLD & SILVER COMBINED RISKY LOANS */}
            {showGoldSilverSection && (
              <section className="risk-table-card">
                <div className="risk-card-header">
                  <div className="risk-card-title-group">
                    <Layers size={16} className="text-gold" />
                    <h2 className="risk-card-title">Risky Gold &amp; Silver Loans</h2>
                    <span className="risk-card-count-badge">
                      {riskyGoldSilverItems.length} {t("riskAssessment.itemsAtRisk", "Risky Items")}
                    </span>
                  </div>

                  <div className="risk-card-exposure">
                    Total Loan:{" "}
                    <strong>
                      ₹
                      {Math.round(
                        riskyGoldSilverItems.reduce(
                          (s, i) => s + (i.actual_loan_amount || 0),
                          0
                        )
                      ).toLocaleString("en-IN")}
                    </strong>
                  </div>
                </div>

                <div className="risk-scroll-container">
                  {riskyGoldSilverItems.length === 0 ? (
                    <div className="risk-empty-state">
                      {searchQuery ? (
                        <>
                          <Search size={28} className="text-muted" />
                          <p className="empty-title">
                            {t("riskAssessment.noSearchResults", "No matching items found.")}
                          </p>
                          <p className="empty-subtitle">
                            Try searching with a different name or mobile number.
                          </p>
                        </>
                      ) : (
                        <>
                          <ShieldCheck size={28} className="text-gold" />
                          <p className="empty-title">All Gold &amp; Silver Loans are Safe</p>
                          <p className="empty-subtitle">
                            No combined gold &amp; silver items are at risk today. Combined market value covers total dues.
                          </p>
                        </>
                      )}
                    </div>
                  ) : (
                    <table className="risk-data-table">
                      <thead>
                        <tr>
                          <th>Item ID</th>
                          <th>Loan Date</th>
                          <th>Customer Name</th>
                          <th>Items (Gold + Silver)</th>
                          <th>Weights &amp; Purity</th>
                          <th>Rates (Today / Buy)</th>
                          <th className="text-right">Given Loan</th>
                          <th className="text-center">Difference</th>
                          <th className="text-right">Total Dues</th>
                          <th className="text-right">Today Value</th>
                          <th className="risk-sticky-action-col text-center">View</th>
                        </tr>
                      </thead>
                      <tbody>
                        {riskyGoldSilverItems.map((item) => {
                          const isCopied = copiedMobileId === `gold_silver-${item.id}`;
                          const isDeficit = (item.risk_delta || 0) > 0;
                          const isExceedingCombined = (item.recoverable_amount || 0) > (item.current_value || 0);
                          const isExceedingActual = (item.recoverable_amount || 0) > (item.actual_loan_amount || 0);

                          const duesColorClass = isExceedingCombined || isExceedingActual
                            ? "text-red-risk"
                            : "text-orange-warning";

                          return (
                            <tr key={`gold_silver-${item.id}`}>
                              <td>
                                <span className="risk-id-pill">#{item.id}</span>
                              </td>
                              <td>
                                <div className="risk-date-cell">
                                  <Calendar size={11} />
                                  <span>{item.pledge_date || "N/A"}</span>
                                </div>
                              </td>
                              <td>
                                <div className="risk-cust-name">{item.customer_name || "N/A"}</div>
                                <div
                                  className={`risk-cust-phone ${isCopied ? "copied" : ""}`}
                                  onClick={(e) =>
                                    handleCopyPhone(`gold_silver-${item.id}`, item.customer_mobile, e)
                                  }
                                  title="Click to copy mobile number"
                                >
                                  <Phone size={10} />
                                  <span>{item.customer_mobile || "N/A"}</span>
                                  {isCopied ? <Check size={10} /> : <Copy size={10} />}
                                </div>
                              </td>
                              <td>
                                <div className="risk-item-name">
                                  {item.gold_item_name || "Gold"} + {item.silver_item_name || "Silver"}
                                </div>
                                {item.locker_id && (
                                  <div className="risk-item-locker">Locker #{item.locker_id}</div>
                                )}
                              </td>
                              <td>
                                <div className="text-gold">
                                  Au: {Number(item.gold_gross_weight || 0).toFixed(2)}g ({item.gold_purity_percentage}%)
                                </div>
                                <div className="risk-purity-tag">
                                  Ag: {Number(item.silver_gross_weight || 0).toFixed(2)}g ({item.silver_purity_percentage}%)
                                </div>
                              </td>
                              <td>
                                <div className="text-gold">
                                  Au: ₹{Math.round(item.today_gold_rate || 0).toLocaleString("en-IN")} / ₹{Math.round(item.buy_gold_rate || 0).toLocaleString("en-IN")}
                                </div>
                                <div className="text-dim">
                                  Ag: ₹{Math.round(item.today_silver_rate || 0).toLocaleString("en-IN")} / ₹{Math.round(item.buy_silver_rate || 0).toLocaleString("en-IN")}
                                </div>
                              </td>
                              <td className="text-right font-bold">
                                ₹{Math.round(item.actual_loan_amount || 0).toLocaleString("en-IN")}
                              </td>
                              <td className="text-center">
                                <span className={`risk-delta-tag ${isDeficit ? "risk-delta-red" : "risk-delta-orange"}`}>
                                  {isDeficit ? (
                                    <>
                                      <TrendingDown size={11} />
                                      <span>
                                        -₹{Math.round(Math.abs(item.risk_delta || 0)).toLocaleString("en-IN")}
                                      </span>
                                    </>
                                  ) : (
                                    <>
                                      <TrendingUp size={11} />
                                      <span>
                                        +₹{Math.round(item.risk_delta || 0).toLocaleString("en-IN")}
                                      </span>
                                    </>
                                  )}
                                </span>
                              </td>
                              <td className={`text-right font-bold ${duesColorClass}`}>
                                ₹{Math.round(item.recoverable_amount || 0).toLocaleString("en-IN")}
                              </td>
                              <td className="text-right text-gold">
                                ₹{Math.round(item.current_value || 0).toLocaleString("en-IN")}
                              </td>
                              <td className="risk-sticky-action-col text-center">
                                <button
                                  type="button"
                                  className="risk-floating-view-btn"
                                  onClick={() => setSelectedRiskItem({ ...item, asset_type: "gold_silver" })}
                                  title="View full loan details"
                                >
                                  <Eye size={13} />
                                  <span>View</span>
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              </section>
            )}
          </div>
        )}
      </main>

      {/* Floating View Details Modal (Simple, User-Friendly UI based on Dashboard Loans Modal) */}
      {selectedRiskItem &&
        createPortal(
          <div
            className="risk-detail-overlay"
            onClick={() => setSelectedRiskItem(null)}
          >
            <div
              className="risk-loans-modal-shell"
              onClick={(e) => e.stopPropagation()}
            >
              {(() => {
                const it = selectedRiskItem;
                const isSilver = it.asset_type === "silver";
                const isGoldSilver = it.asset_type === "gold_silver";
                const metalSymbol = isSilver ? silverSymbolImg : goldSymbolImg;
                const metalLabel = isGoldSilver ? "Gold & Silver" : isSilver ? "Silver" : "Gold";
                const rateUnit = isSilver ? "1kg" : "10g";
                const isHighRisk = (it.recoverable_amount || 0) > (it.current_value || 0);
                const buyRate = isSilver ? it.buy_silver_rate : it.buy_gold_rate;
                const todayRate = isSilver ? it.today_silver_rate : it.today_gold_rate;
                const netWt =
                  it.net_weight !== undefined
                    ? Number(it.net_weight)
                    : Math.max(0, Number(it.gross_weight || 0) - Number(it.stone_weight || 0));
                const loanGiven = Number(it.actual_loan_amount || 0);
                const interestAdded = Number(it.total_interest || 0);
                const totalNeeded = Number(it.recoverable_amount || 0);
                const marketValue = Number(it.current_value || 0);
                const diffAmt = Math.round(Math.abs(it.risk_delta || 0));
                const elapsedParts = [];
                if (it.completed_years > 0) elapsedParts.push(`${it.completed_years}y`);
                if (it.completed_months > 0) elapsedParts.push(`${it.completed_months}m`);
                if (it.remaining_days > 0 || elapsedParts.length === 0) elapsedParts.push(`${it.remaining_days || 0}d`);
                const elapsedText = elapsedParts.join(" ");

                return (
                  <div className="manage-loans-container">
                    {/* Header matching Dashboard Loans */}
                    <div className="manage-loans-header">
                      <div className="manage-loans-title-group">
                        <div className="manage-loans-title-row">
                          <div className={`manage-loans-metal-avatar ${isGoldSilver ? "gold" : isSilver ? "silver" : "gold"}`}>
                            <img
                              src={metalSymbol}
                              alt={`${metalLabel} Symbol`}
                              className="manage-loans-metal-img"
                            />
                          </div>
                          <div className="manage-loans-title-text-wrap">
                            <h2 className="manage-loans-title">
                              <span>
                                {isGoldSilver
                                  ? `${it.gold_item_name || "Gold"} + ${it.silver_item_name || "Silver"}`
                                  : it.item_name}
                              </span>
                              <span className={`item-type-badge ${isGoldSilver ? "gold" : isSilver ? "silver" : "gold"}`}>
                                <img src={metalSymbol} alt="" className="item-type-badge-icon" />
                                {metalLabel}
                              </span>
                              <span className={`risk-modal-level-pill ${isHighRisk ? "high" : "warn"}`}>
                                {isHighRisk ? "High Risk" : "Near Limit"}
                              </span>
                            </h2>
                            <p className="manage-loans-desc">
                              {it.customer_name || "Customer"} &bull; {it.customer_mobile || "N/A"} &bull; {it.locker_name || (it.locker_id ? `Locker #${it.locker_id}` : "Locker")}
                              {it.is_privet ? " • Old / Private" : ""}
                            </p>
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="modal-top-close-btn"
                        onClick={() => setSelectedRiskItem(null)}
                        title="Close"
                      >
                        &times;
                      </button>
                    </div>

                    {/* Clear Plain-Language Summary */}
                    <div
                      className="risk-plain-alert"
                      style={{ borderLeft: `4px solid ${isHighRisk ? "#ef4444" : "#f59e0b"}` }}
                    >
                      {isHighRisk ? (
                        <>
                          <strong>Why it is risky:</strong> Total money to collect (₹{Math.round(totalNeeded).toLocaleString("en-IN")}) is{" "}
                          <span className="text-red-risk">₹{diffAmt.toLocaleString("en-IN")} higher</span> than today&apos;s {metalLabel.toLowerCase()} value (₹{Math.round(marketValue).toLocaleString("en-IN")}).
                        </>
                      ) : (
                        <>
                          <strong>Why it is near limit:</strong> Total money to collect (₹{Math.round(totalNeeded).toLocaleString("en-IN")}) has reached{" "}
                          <span className="text-orange-warning">{it.risk_percentage || 90}%</span> of today&apos;s {metalLabel.toLowerCase()} value (₹{Math.round(marketValue).toLocaleString("en-IN")}).
                        </>
                      )}
                    </div>

                    {/* 2x2 Easy Summary Boxes (Copied from Dashboard -> Loans style) */}
                    <div className="summary-cards-grid">
                      <div className="summary-card card-principal">
                        <div className="summary-card-header">
                          <span className="summary-card-label">Loan Given</span>
                          <span className="summary-card-badge badge-neutral">Loan #{it.id}</span>
                        </div>
                        <div className="summary-card-value val-neutral">
                          <SplitNumber prefix="₹" value={loanGiven.toFixed(0)} useGrouping={true} />
                        </div>
                        <span className="summary-card-sub">
                          Given on: {it.pledge_date || "—"} ({elapsedText} ago)
                        </span>
                      </div>

                      <div className="summary-card card-outstanding">
                        <div className="summary-card-header">
                          <span className="summary-card-label">Interest Added</span>
                          <span className="summary-card-badge badge-amber">{it.monthly_interest_rate || 0}% / month</span>
                        </div>
                        <div className="summary-card-value val-neutral">
                          <SplitNumber prefix="₹" value={interestAdded.toFixed(0)} useGrouping={true} />
                        </div>
                        <span className="summary-card-sub">
                          ₹{Math.round(it.monthly_interest || 0).toLocaleString("en-IN")}/month &bull; ₹{Number(it.daily_interest || 0).toFixed(2)}/day
                        </span>
                      </div>

                      <div className="summary-card card-interest">
                        <div className="summary-card-header">
                          <span className="summary-card-label">Today&apos;s {metalLabel} Value</span>
                          <span className="summary-card-badge badge-neutral">Market Value</span>
                        </div>
                        <div className="summary-card-value val-neutral">
                          <SplitNumber prefix="₹" value={marketValue.toFixed(0)} useGrouping={true} />
                        </div>
                        <span className="summary-card-sub">
                          {isGoldSilver
                            ? `Gold: ₹${Math.round(it.today_gold_rate || 0).toLocaleString("en-IN")}/10g • Silver: ₹${Math.round(it.today_silver_rate || 0).toLocaleString("en-IN")}/1kg`
                            : `Today rate: ₹${Math.round(todayRate || 0).toLocaleString("en-IN")}/${rateUnit}`}
                        </span>
                      </div>

                      <div className="summary-card card-total-highlight">
                        <div className="summary-card-header">
                          <span className="summary-card-label highlight-label">Total To Collect</span>
                          <span className={`summary-card-badge ${isHighRisk ? "badge-risk-high" : "badge-amber"}`}>
                            <img src={metalSymbol} alt="" className="summary-metal-icon" />
                            Loan + Interest
                          </span>
                        </div>
                        <div className={`summary-card-value val-highlight ${isHighRisk ? "text-red-risk" : ""}`}>
                          <SplitNumber prefix="₹" value={totalNeeded.toFixed(0)} useGrouping={true} />
                        </div>
                        <span className="summary-card-sub" style={{ color: isHighRisk ? "#f87171" : "#fb923c", fontWeight: 600 }}>
                          {isHighRisk
                            ? `Short by ₹${diffAmt.toLocaleString("en-IN")}`
                            : `Margin left: ₹${diffAmt.toLocaleString("en-IN")}`}
                        </span>
                      </div>
                    </div>

                    {/* Clean 2-Column Customer & Item Details */}
                    <div className="risk-simple-two-col">
                      <div className="risk-detail-section">
                        <h4 className="risk-detail-section-title">Customer Information</h4>
                        <div className="risk-simple-list">
                          <div className="risk-simple-row">
                            <span>Name</span>
                            <strong>{it.customer_name || "N/A"}</strong>
                          </div>
                          <div className="risk-simple-row">
                            <span>Mobile Number</span>
                            <strong>{it.customer_mobile || "N/A"}</strong>
                          </div>
                          <div className="risk-simple-row">
                            <span>Address</span>
                            <strong>{it.customer_address || "N/A"}</strong>
                          </div>
                          <div className="risk-simple-row">
                            <span>Locker Box</span>
                            <strong>{it.locker_name || (it.locker_id ? `Locker #${it.locker_id}` : "Unassigned")}</strong>
                          </div>
                          <div className="risk-simple-row">
                            <span>Loan Time Limit</span>
                            <strong>{it.months || 12} months</strong>
                          </div>
                        </div>
                      </div>

                      <div className="risk-detail-section">
                        <h4 className="risk-detail-section-title">{metalLabel} &amp; Rate Details</h4>
                        {isGoldSilver ? (
                          <div className="risk-simple-list">
                            <div className="risk-simple-row">
                              <span>Gold ({it.gold_item_name || "Gold"})</span>
                              <strong className="text-gold">
                                {Number(it.gold_gross_weight || 0).toFixed(2)}g / {Number(it.gold_stone_weight || 0).toFixed(2)}g / {Number(it.gold_net_weight || 0).toFixed(2)}g ({it.gold_purity_percentage}% &bull; Pure {Number(it.pure_gold_weight || 0).toFixed(2)}g)
                              </strong>
                            </div>
                            <div className="risk-simple-row">
                              <span>Gold Rate (Buy &rarr; Today)</span>
                              <strong>
                                ₹{Math.round(it.buy_gold_rate || 0).toLocaleString("en-IN")} &rarr; <span className="text-gold">₹{Math.round(it.today_gold_rate || 0).toLocaleString("en-IN")}</span> / 10g
                              </strong>
                            </div>
                            <div className="risk-simple-row">
                              <span>Silver ({it.silver_item_name || "Silver"})</span>
                              <strong className="text-silver">
                                {Number(it.silver_gross_weight || 0).toFixed(2)}g / {Number(it.silver_stone_weight || 0).toFixed(2)}g / {Number(it.silver_net_weight || 0).toFixed(2)}g ({it.silver_purity_percentage}% &bull; Pure {Number(it.pure_silver_weight || 0).toFixed(2)}g)
                              </strong>
                            </div>
                            <div className="risk-simple-row">
                              <span>Silver Rate (Buy &rarr; Today)</span>
                              <strong>
                                ₹{Math.round(it.buy_silver_rate || 0).toLocaleString("en-IN")} &rarr; <span className="text-silver">₹{Math.round(it.today_silver_rate || 0).toLocaleString("en-IN")}</span> / 1kg
                              </strong>
                            </div>
                            <div className="risk-simple-row">
                              <span>Combined Value (Pledged &rarr; Today)</span>
                              <strong>
                                ₹{Math.round(it.pledge_value || 0).toLocaleString("en-IN")} &rarr; <span className="text-gold">₹{Math.round(marketValue).toLocaleString("en-IN")}</span>
                              </strong>
                            </div>
                          </div>
                        ) : (
                          <div className="risk-simple-list">
                            <div className="risk-simple-row">
                              <span>Total / Stone / Net Weight</span>
                              <strong>
                                {Number(it.gross_weight || 0).toFixed(2)}g / {Number(it.stone_weight || 0).toFixed(2)}g / {netWt.toFixed(2)}g
                              </strong>
                            </div>
                            <div className="risk-simple-row">
                              <span>Purity &amp; Pure {metalLabel}</span>
                              <strong>{it.purity_percentage}% ({Number(it.pure_weight || 0).toFixed(2)}g)</strong>
                            </div>
                            <div className="risk-simple-row">
                              <span>Rate at Loan Time</span>
                              <strong>₹{Math.round(buyRate || 0).toLocaleString("en-IN")} / {rateUnit}</strong>
                            </div>
                            <div className="risk-simple-row">
                              <span>Today&apos;s Rate</span>
                              <strong className="text-gold">₹{Math.round(todayRate || 0).toLocaleString("en-IN")} / {rateUnit}</strong>
                            </div>
                            <div className="risk-simple-row">
                              <span>Value When Pledged</span>
                              <strong>₹{Math.round(it.pledge_value || 0).toLocaleString("en-IN")}</strong>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Footer */}
                    <div className="form-actions-bar" style={{ borderTop: "none", paddingTop: "14px" }}>
                      <button
                        type="button"
                        className="btn-secondary-custom"
                        onClick={() => setSelectedRiskItem(null)}
                      >
                        Close
                      </button>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>,
          document.body
        )}

      <Footer />
    </div>
  );
}

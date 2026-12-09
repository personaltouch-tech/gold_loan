import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useAuth } from "../../context/AuthContext";
import { useTranslation } from "react-i18next";
import Navbar from "../../components/Navbar/Navbar";
import Footer from "../../components/Footer/Footer";
import { getDailySnapshotApi } from "../../service/customerService";
import { dataCache } from "../../service/dataCache";
import SecurityPopup from "../../components/SecurityPopup/SecurityPopup";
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
  AlertCircle
} from "lucide-react";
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
        original_risky_silver_item: cached?.original_risky_silver_item || []
      };
    } catch {
      return { original_risky_gold_item: [], original_risky_silver_item: [] };
    }
  });
  const [activeAssetFilter, setActiveAssetFilter] = useState("ALL"); // "ALL" | "GOLD" | "SILVER"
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

  const fetchSnapshotData = useCallback(async (isManualRefresh = false) => {
    try {
      const cached = !isManualRefresh
        ? dataCache.get(`daily_snapshot_${simulationDate || "default"}`)
        : null;
      if (cached) {
        setSnapshotData({
          original_risky_gold_item: cached.original_risky_gold_item || [],
          original_risky_silver_item: cached.original_risky_silver_item || []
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
        original_risky_silver_item: data?.original_risky_silver_item || []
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

  // Summary statistics calculations
  const totalGoldRisky = snapshotData.original_risky_gold_item.length;
  const totalSilverRisky = snapshotData.original_risky_silver_item.length;
  const totalRiskyCount = totalGoldRisky + totalSilverRisky;

  const totalGoldLoanAtRisk = snapshotData.original_risky_gold_item.reduce(
    (sum, item) => sum + (item.actual_loan_amount || 0),
    0
  );
  const totalSilverLoanAtRisk = snapshotData.original_risky_silver_item.reduce(
    (sum, item) => sum + (item.actual_loan_amount || 0),
    0
  );
  const totalLoanAtRisk = totalGoldLoanAtRisk + totalSilverLoanAtRisk;

  const totalShortfallDeficit =
    snapshotData.original_risky_gold_item.reduce(
      (sum, i) => sum + Math.max(0, i.risk_delta || 0),
      0
    ) +
    snapshotData.original_risky_silver_item.reduce(
      (sum, i) => sum + Math.max(0, i.risk_delta || 0),
      0
    );

  const showGoldSection = activeAssetFilter === "ALL" || activeAssetFilter === "GOLD";
  const showSilverSection = activeAssetFilter === "ALL" || activeAssetFilter === "SILVER";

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

          {/* Box 4: Total Shortfall Amount */}
          <div className="risk-stat-card">
            <div className="risk-stat-label">
              {t("riskAssessment.netValuationDeficit", "Total Shortfall Amount")}
            </div>
            <div className="risk-stat-value text-gold">
              ₹{Math.round(totalShortfallDeficit).toLocaleString("en-IN")}
            </div>
            <div className="risk-stat-subtext">Extra dues above gold value</div>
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
              <span>Gold</span>
              <span className="risk-tab-badge">{totalGoldRisky}</span>
            </button>

            <button
              role="tab"
              aria-selected={activeAssetFilter === "SILVER"}
              className={`risk-tab ${activeAssetFilter === "SILVER" ? "active" : ""}`}
              onClick={() => setActiveAssetFilter("SILVER")}
            >
              <CircleDot size={14} />
              <span>Silver</span>
              <span className="risk-tab-badge">{totalSilverRisky}</span>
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
                          <th>Customer</th>
                          <th>Item Name</th>
                          <th>Weight & Purity</th>
                          <th>Rate (Today / Buy)</th>
                          <th className="text-right">Given Loanff</th>
                          <th className="text-center">Difference</th>
                          <th className="text-right">Total Dues</th>
                          <th className="text-right">Today Value</th>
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
                          <th>Customer</th>
                          <th>Item Name</th>
                          <th>Weight & Purity</th>
                          <th>Rate (Today / Buy)</th>
                          <th className="text-right">Given Loan</th>
                          <th className="text-center">Difference</th>
                          <th className="text-right">Total Dues</th>
                          <th className="text-right">Today Value</th>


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

      <Footer />
    </div>
  );
}

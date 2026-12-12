import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useAuth } from "../../context/AuthContext";
import { useTranslation } from "react-i18next";
import Navbar from "../../components/Navbar/Navbar";
import Footer from "../../components/Footer/Footer";
import AddUnsecuredCustomerModal from "./AddUnsecuredCustomerModal";
import AddUnsecuredLoanModal from "./AddUnsecuredLoanModal";
import EditUnsecuredLoanModal from "./EditUnsecuredLoanModal";
import { formatLoanDuration } from "../../utils/duration";
import AddKishtModal from "./AddKishtModal";
import SecurityPopup from "../../components/SecurityPopup/SecurityPopup";
import {
  getUnsecuredLoansApi,
  deleteUnsecuredLoanApi,
  deleteUnsecuredCustomerApi
} from "../../service/unsecuredLoanService";
import { dataCache } from "../../service/dataCache";
import "../Dashboard/Dashboard.css";
import "./UnsecuredLoan.css";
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

const PlusIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '4px', verticalAlign: 'middle' }}>
    <line x1="12" y1="5" x2="12" y2="19"></line>
    <line x1="5" y1="12" x2="19" y2="12"></line>
  </svg>
);

const CreditCardIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '3px', verticalAlign: 'middle' }}>
    <rect x="1" y="4" width="22" height="16" rx="2" ry="2"></rect>
    <line x1="1" y1="10" x2="23" y2="10"></line>
  </svg>
);

const EditIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '3px', verticalAlign: 'middle' }}>
    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
  </svg>
);

const TrashIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '3px', verticalAlign: 'middle' }}>
    <polyline points="3 6 5 6 21 6"></polyline>
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
  </svg>
);

export default function UnsecuredLoan() {
  const { simulationDate } = useAuth();
  const { t } = useTranslation();
  const deleteLockRef = useRef(false);
  const [isUnlocked, setIsUnlocked] = useState(() => {
    const cachedSettings = dataCache.get("security_settings");
    if (!Array.isArray(cachedSettings)) return false;
    const match = cachedSettings.find((s) => s.action === "UNSECURED_LOAN_VIEW");
    return !match || !match.is_enabled;
  });


  const [customers, setCustomers] = useState(() => {
    try {
      const key = `unsecured_${simulationDate || "default"}`;
      return dataCache.get(key) || [];
    } catch {
      return [];
    }
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedCustomers, setExpandedCustomers] = useState({});
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedCustomerForNewLoan, setSelectedCustomerForNewLoan] = useState(null);
  const [selectedLoanForEdit, setSelectedLoanForEdit] = useState(null);
  const [selectedLoanForKisht, setSelectedLoanForKisht] = useState(null);
  const [securityTarget, setSecurityTarget] = useState(null);
  const [loading, setLoading] = useState(() => {
    try {
      const key = `unsecured_${simulationDate || "default"}`;
      return !dataCache.get(key);
    } catch {
      return true;
    }
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const fetchUnsecuredLoans = useCallback(async (forceRefresh = false, silent = false) => {
    try {
      const key = `unsecured_${simulationDate || "default"}`;
      const cached = dataCache.get(key);
      if (cached && !forceRefresh) {
        setCustomers(cached);
        setLoading(false);
      } else if (!cached && !silent) {
        setLoading(true);
      }
      const data = await getUnsecuredLoansApi(simulationDate, forceRefresh);
      setCustomers(data || []);
    } catch (err) {
      console.error("Failed to fetch unsecured loans:", err);
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, [simulationDate]);

  useEffect(() => {
    if (isUnlocked) {
      fetchUnsecuredLoans();
    }
  }, [isUnlocked, fetchUnsecuredLoans]);

  const toggleCustomerExpand = (customerId) => {
    setExpandedCustomers(prev => ({
      ...prev,
      [customerId]: !prev[customerId]
    }));
  };

  // Calculate dynamic frontend stats (Memoized for high performance - must be before any return)
  const { totalCustomers, totalActiveLoans, totalLoanAmount, totalInterest, totalPayableAmount } = useMemo(() => {
    let activeLoans = 0;
    let loanAmt = 0;
    let interest = 0;
    let payable = 0;

    customers.forEach(cust => {
      (cust.loans || []).forEach(loan => {
        if (!loan.is_completed) {
          activeLoans += 1;
          loanAmt += (loan.calculation_amount ?? loan.loan_amount ?? 0);
          interest += (loan.total_interest || 0);
          payable += (loan.remaining_amount ?? loan.total_payable_amount ?? 0);
        }
      });
    });

    return {
      totalCustomers: customers.length,
      totalActiveLoans: activeLoans,
      totalLoanAmount: loanAmt,
      totalInterest: interest,
      totalPayableAmount: payable
    };
  }, [customers]);

  const filteredCustomers = useMemo(() => {
    return customers.filter(c => {
      const matchesName = c.name?.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesMobile = c.mobile?.includes(searchQuery);
      return matchesName || matchesMobile;
    });
  }, [customers, searchQuery]);

  // Reset to page 1 whenever the search query changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredCustomers.length / pageSize));
  const pagedCustomers = filteredCustomers.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const handlePageSizeChange = (e) => {
    setPageSize(Number(e.target.value));
    setCurrentPage(1);
  };

  // 🔒 If locked, SecurityPopup checks and asks for password
  if (!isUnlocked) {
    return (
      <SecurityPopup
        isOpen={true}
        action="UNSECURED_LOAN_VIEW"
        title="Unsecured Loan Security"
        message="Enter security password to view Unsecured Loans."
        onSuccess={() => setIsUnlocked(true)}
        onCancel={() => window.history.back()}
      />
    );
  }
  const handleSecuritySuccess = async () => {
    if (!securityTarget) return;

    try {
      if (securityTarget.action === "EDIT_UNSECURED_LOAN") {
        const loan = securityTarget.loan;
        setSecurityTarget(null);
        setSelectedLoanForEdit(loan);
        return;
      }

      if (securityTarget.action === "DELETE_UNSECURED_LOAN") {
        if (deleteLockRef.current) return;
        deleteLockRef.current = true;
        const targetLoanId = securityTarget.loan.id;
        // Instant in-memory optimistic deletion (0ms latency, zero screen flicker)
        setCustomers(prev => prev.map(cust => ({
          ...cust,
          loans: (cust.loans || []).filter(l => l.id !== targetLoanId)
        })));
        setSecurityTarget(null);
        try {
          await deleteUnsecuredLoanApi(targetLoanId);
          fetchUnsecuredLoans(true, true);
        } finally {
          deleteLockRef.current = false;
        }
        return;
      }

      if (securityTarget.action === "DELETE_UNSECURED_CUSTOMER") {
        if (deleteLockRef.current) return;
        deleteLockRef.current = true;
        const targetCustId = securityTarget.customer.id;
        // Instant in-memory optimistic deletion (0ms latency, zero screen flicker)
        setCustomers(prev => prev.filter(c => c.id !== targetCustId));
        setSecurityTarget(null);
        try {
          await deleteUnsecuredCustomerApi(targetCustId);
          fetchUnsecuredLoans(true, true);
        } finally {
          deleteLockRef.current = false;
        }
        return;
      }
    } catch (err) {
      console.error("Failed to delete customer:", err);
      alert(err.response?.data?.detail || "Failed to delete customer.");
    }
  };

  return (
    <div className="dashboard-container unsecured-loan-container">
      {/* Modular Navbar */}
      <Navbar
        onAddNewCustomer={() => setShowAddModal(true)}
      />

      {/* Summary Cards Section (Calculated on Frontend) */}
      <section className="metric-grid">
        <div className="metric-card gold-border">
          <p className="metric-label">{t("unsecuredLoan.totalCustomers")}</p>
          <p className="metric-value text-gold">{totalCustomers}</p>
        </div>
        <div className="metric-card blue-border">
          <p className="metric-label">{t("unsecuredLoan.activeLoans")}</p>
          <p className="metric-value">{totalActiveLoans}</p>
        </div>
        <div className="metric-card indigo-border">
          <p className="metric-label">{t("unsecuredLoan.totalLoan")}</p>
          <p className="metric-value">₹{Math.round(totalLoanAmount).toLocaleString("en-IN")}</p>
        </div>
        <div className="metric-card green-border">
          <p className="metric-label">{t("unsecuredLoan.totalInterest")}</p>
          <p className="metric-value">₹{Math.round(totalInterest).toLocaleString("en-IN")}</p>
        </div>
        <div className="metric-card gold-border">
          <p className="metric-label">{t("unsecuredLoan.totalPayable")}</p>
          <p className="metric-value text-gold">₹{Math.round(totalPayableAmount).toLocaleString("en-IN")}</p>
        </div>
      </section>

      {/* Search Bar */}
      <div className="search-bar-wrapper">
        <input
          type="text"
          placeholder={t("unsecuredLoan.searchPlaceholder")}
          title="Search (Alt + R)"
          className="search-input"
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
        />
      </div>

      {/* Customer List */}
      <div className="customer-list-wrapper">
        {loading ? (
          <div className="unsec-loading-wrapper">
            <div className="unsec-spinner" />
            <span className="unsec-loading-text">{t("unsecuredLoan.loading")}</span>
            <div className="unsec-skeleton-list">
              {[1, 2, 3].map(i => <div key={i} className="unsec-skeleton-card" />)}
            </div>
          </div>
        ) : filteredCustomers.length === 0 ? (
          <div className="unsec-empty-state">
            <span className="unsec-empty-text">{t("unsecuredLoan.noLoans")}</span>
          </div>
        ) : (
          pagedCustomers.map((cust, idx) => {
            const isExpanded = !!expandedCustomers[cust.id];
            const custLoans = cust.loans || [];

            const custTotalLoan = custLoans.reduce((sum, l) => sum + (l.loan_amount || 0), 0);
            const custTotalInterest = custLoans.reduce((sum, l) => sum + (l.total_interest || 0), 0);
            const custTotalPayable = custLoans.reduce((sum, l) => sum + (l.total_payable_amount || 0), 0);
            const custTotalKishtPaid = custLoans.reduce((sum, l) => {
              return sum + (l.kisht_history || []).reduce((kSum, k) => kSum + (k.amount || 0), 0);
            }, 0);
            const allSettled = custLoans.length > 0 && custLoans.every(l => l.is_completed);
            const activeLoans = custLoans.filter(l => !l.is_completed);
            const delay = Math.min(idx * 0.06, 0.44);

            return (
              <div
                key={cust.id}
                className={`customer-card ${isExpanded ? "expanded" : "collapsed"}`}
                style={{ animationDelay: `${delay}s` }}
              >
                <div className="customer-card-header">
                  <div className="customer-details">
                    <h3 className="customer-name-heading">
                      {cust.name}
                      <span className="customer-mobile-tag">({cust.mobile || "N/A"})</span>
                      {allSettled ? (
                        <span className="settled-loans-badge" style={{ marginLeft: "12px", fontSize: "0.74rem" }}>
                          {t("unsecuredExtra.allSettled", "✓ All Loans Settled")}
                        </span>
                      ) : activeLoans.length > 0 ? (
                        <span className="active-loans-badge" style={{ marginLeft: "12px" }}>
                          ● {activeLoans.length} {t("unsecuredExtra.activeCount", "Active")} {activeLoans.length === 1 ? t("unsecuredExtra.loanSingular", "Loan") : t("unsecuredExtra.loanPlural", "Loans")}
                        </span>
                      ) : null}
                    </h3>
                    <p className="customer-address">{cust.address || "N/A"}</p>
                  </div>
                  <div className="customer-card-actions">
                    {!isExpanded && (
                      <div className="collapsed-totals">
                        <span className="collapsed-total-item">
                          {t("dashboard.totalLoanLabel")}: <strong>₹{Math.round(custTotalLoan).toLocaleString("en-IN")}</strong>
                        </span>
                        <span className="collapsed-total-item">
                          {t("unsecuredLoan.interestLabel")}: <strong>₹{Math.round(custTotalInterest).toLocaleString("en-IN")}</strong>
                        </span>
                        <span className="collapsed-total-item">
                          {t("unsecuredLoan.payableLabel")}: <strong>₹{Math.round(custTotalPayable).toLocaleString("en-IN")}</strong>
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
                        <button
                          type="button"
                          onClick={() => setSelectedCustomerForNewLoan(cust)}
                          className="btn-unsec-add-loan"
                          title="Add a new loan for this customer"
                        >
                          <PlusIcon />
                          <span>{t("unsecuredExtra.addLoanBtn", "Add Loan")}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSecurityTarget({
                            action: "DELETE_UNSECURED_CUSTOMER",
                            customer: cust
                          })}
                          className="btn-action btn-delete"
                          style={{ marginLeft: "8px" }}
                          title="Delete this customer"
                        >
                          <TrashIcon />
                          <span>{t("unsecuredExtra.deleteCustomerBtn", "Delete Customer")}</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {isExpanded && (
                  <>
                    {/* Unsecured Loans Table */}
                    <div className="table-wrapper">
                      <table className="customer-items-table">
                        <thead>
                          <tr>
                            <th style={{ width: "65px" }}>{t("unsecuredLoan.tableHeader.loanId", "Loan ID")}</th>
                            <th>{t("unsecuredLoan.tableHeader.loanAmount", "Loan Amount")}</th>
                            <th>{t("unsecuredLoan.tableHeader.interestRate", "Interest Rate")}</th>
                            <th>{t("unsecuredLoan.tableHeader.pledgeDate", "Pledge Date")}</th>
                            <th>{t("unsecuredLoan.tableHeader.elapsedMonths", "Elapsed Months")}</th>
                            <th>{t("unsecuredLoan.tableHeader.accumulatedInterest", "Accumulated Interest")}</th>
                            <th>{t("unsecuredLoan.tableHeader.totalPayable", "Total Payable")}</th>
                            <th>{t("unsecuredLoan.tableHeader.remainingAmount", "Remaining Amount")}</th>
                            <th>{t("unsecuredLoan.tableHeader.paidKisht", "Paid (Kisht)")}</th>
                            <th style={{ textAlign: "center" }}>{t("unsecuredLoan.tableHeader.status", "Status")}</th>
                            <th style={{ textAlign: "center", minWidth: "175px" }}>{t("unsecuredLoan.tableHeader.actions", "Actions")}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {custLoans.length === 0 ? (
                            <tr>
                              <td colSpan="11" style={{ textAlign: "center", padding: "1.5rem", color: "var(--text-muted)" }}>
                                {t("unsecuredExtra.noLoansRow", "No loans recorded for this customer.")}
                              </td>
                            </tr>
                          ) : (
                            custLoans.map((loan) => {
                              const totalKishtPaid = (loan.kisht_history || []).reduce((sum, k) => sum + (k.amount || 0), 0);
                              const isCompleted = !!loan.is_completed;
                              return (
                                <React.Fragment key={loan.id}>
                                  <tr className="table-row">
                                    <td>
                                      <span className="unsec-loan-id-badge">#{loan.id}</span>
                                    </td>
                                    <td>
                                      <span className="unsec-loan-amount">₹{Math.round(loan.loan_amount).toLocaleString("en-IN")}</span>
                                    </td>
                                    <td>
                                      <span style={{ fontWeight: 600 }}>{loan.monthly_interest_rate}% {t("unsecuredExtra.perMo", "/ mo")}</span>
                                    </td>
                                    <td>
                                      <span className="unsec-date-val">{loan.pledge_date || "N/A"}</span>
                                    </td>
                                    <td>
                                      <span className="unsec-duration-pill">
                                        {formatLoanDuration(loan, (!loan.kisht_history || loan.kisht_history.length === 0) && !isCompleted)}
                                      </span>
                                    </td>
                                    <td>
                                      <span className="unsec-interest-val" style={{ fontSize: "0.92rem" }}>
                                        ₹{Math.round(loan.total_interest || 0).toLocaleString("en-IN")}
                                      </span>
                                    </td>
                                    <td>
                                      <span className="unsec-payable-val">
                                        ₹{Math.round(loan.total_payable_amount || 0).toLocaleString("en-IN")}
                                      </span>
                                    </td>
                                    <td>
                                      <span className={`unsec-remaining-val ${isCompleted ? 'settled' : ''}`}>
                                        {isCompleted ? t("unsecuredExtra.settledTag", "✓ Settled") : `₹${Math.round(loan.remaining_amount || 0).toLocaleString("en-IN")}`}
                                      </span>
                                    </td>
                                    <td>
                                      <div className="unsec-cell-stack">
                                        <span className="unsec-repaid-val">
                                          ₹{Math.round(totalKishtPaid).toLocaleString("en-IN")}
                                        </span>
                                        {loan.kisht_history && loan.kisht_history.length > 0 && (
                                          <span className="unsec-repaid-sub">
                                            ({loan.kisht_history.length} {loan.kisht_history.length === 1 ? t("unsecuredExtra.kishtSingular", "kisht") : t("unsecuredExtra.kishtPlural", "kishts")})
                                          </span>
                                        )}
                                      </div>
                                    </td>
                                    <td style={{ textAlign: "center" }}>
                                      <span className={`unsec-status-pill ${isCompleted ? 'completed' : 'active'}`}>
                                        {isCompleted ? t("unsecuredExtra.completedBadge", "✓ Completed") : t("unsecuredExtra.activeBadge", "● Active")}
                                      </span>
                                    </td>
                                    <td style={{ textAlign: "center" }}>
                                      <div className="unsec-action-group">
                                        {!isCompleted && (
                                          <button
                                            type="button"
                                            onClick={() => setSelectedLoanForKisht({ loan, customer: cust, initialPaymentType: "interest" })}
                                            className="btn-unsec-table-action btn-pay-kisht"
                                            title="Pay monthly interest kisht"
                                          >
                                            <CreditCardIcon />
                                            <span>{t("unsecuredExtra.payKishtBtn", "Pay Kisht")}</span>
                                          </button>
                                        )}
                                        <button
                                          type="button"
                                          disabled={isCompleted}
                                          onClick={() => !isCompleted && setSecurityTarget({
                                            action: "EDIT_UNSECURED_LOAN",
                                            loan: loan,
                                            customer: cust
                                          })}
                                          className="btn-unsec-table-action btn-edit"
                                          title={isCompleted ? "Completed loans cannot be edited" : "Edit loan details"}
                                        >
                                          <EditIcon />
                                          <span>{t("unsecuredExtra.editBtn", "Edit")}</span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setSecurityTarget({
                                            action: "DELETE_UNSECURED_LOAN",
                                            loan: loan,
                                            customer: cust
                                          })}
                                          className="btn-unsec-table-action btn-delete"
                                          title="Delete this loan"
                                        >
                                          <TrashIcon />
                                          <span>{t("unsecuredExtra.deleteBtn", "Delete")}</span>
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                  {loan.kisht_history && loan.kisht_history.length > 0 && (
                                    <tr className="kisht-history-subrow">
                                      <td colSpan="11">
                                        <div className="kisht-history-panel">
                                          <div className="kisht-history-header">
                                            <span className="kisht-history-title">
                                              <span>{t("unsecuredExtra.installmentsPaid", "Installments Paid")}</span>
                                              <span className="kisht-history-count-badge">
                                                {loan.kisht_history.length}
                                              </span>
                                            </span>
                                            <span className="unsec-repaid-sub" style={{ fontWeight: 600 }}>
                                              {t("unsecuredExtra.totalRepaid", "Total Repaid:")} <strong style={{ color: "#10b981", marginLeft: "4px" }}>₹{Math.round(totalKishtPaid).toLocaleString("en-IN")}</strong>
                                            </span>
                                          </div>
                                          <div className="kisht-history-chips-grid">
                                            {loan.kisht_history.map((k, idx) => {
                                              const isPrincipal = k.payment_type === "principal";
                                              return (
                                                <div
                                                  key={k.id || idx}
                                                  className={`unsec-kisht-chip ${isPrincipal ? "chip-principal" : "chip-interest"}`}
                                                >
                                                  <span className="unsec-kisht-chip-date">{k.date || "N/A"}</span>
                                                  <span className={`unsec-kisht-chip-amount ${isPrincipal ? "red" : "green"}`}>
                                                    +{Math.round(k.amount).toLocaleString("en-IN")}
                                                    <span style={{ fontSize: "0.7rem", opacity: 0.85, marginLeft: "3px" }}>
                                                      ({isPrincipal ? t("unsecuredExtra.principalTag", "Principal") : t("unsecuredExtra.interestTag", "Interest")})
                                                    </span>
                                                  </span>
                                                  <span className="unsec-kisht-chip-bal">
                                                    {t("unsecuredExtra.balPrefix", "Bal:")} ₹{Math.round(k.pending_amount || 0).toLocaleString("en-IN")}
                                                  </span>
                                                </div>
                                              );
                                            })}
                                          </div>
                                        </div>
                                      </td>
                                    </tr>
                                  )}
                                </React.Fragment>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>

                    {/* Combined Customer Footer */}
                    <div className="combined-summary-footer">
                      <div className="unsec-summary-stat">
                        <div className="unsec-stat-content">
                          <span className="unsec-stat-label">{t("unsecuredExtra.totalLoansGiven", "Total Loans Given")}</span>
                          <strong className="unsec-stat-value text-white">₹{Math.round(custTotalLoan).toLocaleString("en-IN")}</strong>
                        </div>
                      </div>

                      <div className="unsec-summary-stat">
                        <div className="unsec-stat-content">
                          <span className="unsec-stat-label">{t("unsecuredExtra.totalInterest", "Total Interest")}</span>
                          <strong className="unsec-stat-value text-red">₹{Math.round(custTotalInterest).toLocaleString("en-IN")}</strong>
                        </div>
                      </div>

                      <div className="unsec-summary-stat">
                        <div className="unsec-stat-content">
                          <span className="unsec-stat-label">{t("unsecuredExtra.totalPaidKisht", "Total Paid (Kisht)")}</span>
                          <strong className="unsec-stat-value text-white">₹{Math.round(custTotalKishtPaid).toLocaleString("en-IN")}</strong>
                        </div>
                      </div>

                      <div className="unsec-summary-stat">
                        <div className="unsec-stat-content">
                          <span className="unsec-stat-label">{t("unsecuredExtra.totalPayable", "Total Payable")}</span>
                          <strong className="unsec-stat-value text-gold">₹{Math.round(custTotalPayable).toLocaleString("en-IN")}</strong>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            );
          })
        )}

        {/* Pagination Controls */}
        {!loading && filteredCustomers.length > 0 && (
          <div className="unsec-pagination">
            {/* Left: Showing info */}
            <span className="unsec-page-showing">
              Showing{" "}
              <strong>{(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, filteredCustomers.length)}</strong>
              {" "}of{" "}
              <strong>{filteredCustomers.length}</strong> customers
            </span>

            {/* Center: Navigation */}
            <div className="unsec-page-nav">
              <button
                className="unsec-page-nav-btn"
                onClick={() => setCurrentPage(1)}
                disabled={currentPage === 1}
                title="First page"
              >«</button>
              <button
                className="unsec-page-nav-btn"
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                title="Previous page"
              >‹ Prev</button>

              <span className="unsec-page-label">
                Page <strong>{currentPage}</strong> of <strong>{totalPages}</strong>
              </span>

              <button
                className="unsec-page-nav-btn"
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                title="Next page"
              >Next ›</button>
              <button
                className="unsec-page-nav-btn"
                onClick={() => setCurrentPage(totalPages)}
                disabled={currentPage === totalPages}
                title="Last page"
              >»</button>
            </div>

            {/* Right: Per page selector */}
            <div className="unsec-per-page">
              <span className="unsec-per-page-label">Per page:</span>
              <select
                className="unsec-per-page-select"
                value={pageSize}
                onChange={handlePageSizeChange}
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      {showAddModal && (
        <div className="modal-backdrop">
          <div className="modal-container unsec-modal-shell">
            <button onClick={() => setShowAddModal(false)} className="modal-close-btn">✕</button>
            <AddUnsecuredCustomerModal
              onClose={() => setShowAddModal(false)}
              onSuccess={() => {
                setShowAddModal(false);
                fetchUnsecuredLoans(true, true);
              }}
            />
          </div>
        </div>
      )}

      {selectedCustomerForNewLoan && (
        <div className="modal-backdrop">
          <div className="modal-container unsec-modal-shell">
            <button onClick={() => setSelectedCustomerForNewLoan(null)} className="modal-close-btn">✕</button>
            <AddUnsecuredLoanModal
              customer={selectedCustomerForNewLoan}
              onClose={() => setSelectedCustomerForNewLoan(null)}
              onSuccess={() => {
                setSelectedCustomerForNewLoan(null);
                fetchUnsecuredLoans(true, true);
              }}
            />
          </div>
        </div>
      )}

      {selectedLoanForEdit && (
        <div className="modal-backdrop">
          <div className="modal-container unsec-modal-shell">
            <button onClick={() => setSelectedLoanForEdit(null)} className="modal-close-btn">✕</button>
            <EditUnsecuredLoanModal
              loan={selectedLoanForEdit}
              onClose={() => setSelectedLoanForEdit(null)}
              onSuccess={(payload, res) => {
                if (payload) {
                  // Instant in-memory optimistic update (0ms delay)
                  setCustomers(prev => prev.map(cust => {
                    if (cust.id !== payload.customer_id) return cust;
                    return {
                      ...cust,
                      loans: (cust.loans || []).map(l => {
                        if (l.id !== payload.loan_id) return l;
                        return {
                          ...l,
                          ...(res || {}),
                          loan_amount: payload.loan_amount,
                          monthly_interest_rate: payload.monthly_interest_rate,
                          pledge_date: payload.pledge_date,
                          today_date: payload.today_date
                        };
                      })
                    };
                  }));
                }
                setSelectedLoanForEdit(null);
                fetchUnsecuredLoans(true, true);
              }}
            />
          </div>
        </div>
      )}

      {selectedLoanForKisht && (
        <div className="modal-backdrop">
          <div className="modal-container unsec-modal-shell">
            <button onClick={() => setSelectedLoanForKisht(null)} className="modal-close-btn">✕</button>
            <AddKishtModal
              loan={selectedLoanForKisht.loan}
              customer={selectedLoanForKisht.customer}
              initialPaymentType={selectedLoanForKisht.initialPaymentType || "interest"}
              onClose={() => setSelectedLoanForKisht(null)}
              onSuccess={(res, paymentInfo) => {
                if (paymentInfo) {
                  // Instant in-memory optimistic payment update (0ms delay)
                  setCustomers(prev => prev.map(cust => {
                    if (cust.id !== paymentInfo.customerId) return cust;
                    return {
                      ...cust,
                      loans: (cust.loans || []).map(l => {
                        if (l.id !== paymentInfo.loanId) return l;
                        const newRemaining = res?.remaining_amount ?? Math.max(0, (l.remaining_amount || 0) - paymentInfo.amount);
                        const newHistory = [
                          ...(l.kisht_history || []),
                          {
                            id: Date.now(),
                            amount: paymentInfo.amount,
                            date: paymentInfo.date,
                            payment_type: paymentInfo.paymentType,
                            pending_amount: newRemaining
                          }
                        ];
                        return {
                          ...l,
                          remaining_amount: newRemaining,
                          is_completed: res?.is_completed ?? (newRemaining <= 0),
                          kisht_history: newHistory
                        };
                      })
                    };
                  }));
                }
                setSelectedLoanForKisht(null);
                fetchUnsecuredLoans(true, true);
              }}
            />
          </div>
        </div>
      )}

      {/* 2-Step Verification Security Modal */}
      {securityTarget && (
        <SecurityPopup
          isOpen={!!securityTarget}
          action={securityTarget.action}
          title="Security Password Verification"
          message={
            securityTarget.action === "EDIT_UNSECURED_LOAN"
              ? "Enter your security password to edit this loan."
              : securityTarget.action === "DELETE_UNSECURED_LOAN"
                ? "Enter your security password to delete this loan."
                : "Enter your security password to continue."
          }
          onSuccess={handleSecuritySuccess}
          onCancel={() => setSecurityTarget(null)}
        />
      )}

      {/* Modular Footer */}
      <Footer />
    </div>
  );
}

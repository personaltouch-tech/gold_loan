import React, { useState, useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import { useTranslation } from "react-i18next";
import Navbar from "../../components/Navbar/Navbar";
import Footer from "../../components/Footer/Footer";
import AddUnsecuredCustomerModal from "./AddUnsecuredCustomerModal";
import AddUnsecuredLoanModal from "./AddUnsecuredLoanModal";
import EditUnsecuredLoanModal from "./EditUnsecuredLoanModal";
import AddKishtModal from "./AddKishtModal";
import SecurityPopup from "../../components/SecurityPopup/SecurityPopup";
import {
    getUnsecuredLoansApi,
    deleteUnsecuredLoanApi,
    // deleteUnsecuredCustomerApi
} from "../../service/unsecuredLoanService";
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

export default function UnsecuredLoan() {
    const { simulationDate } = useAuth();
    const { t } = useTranslation();
    const [isUnlocked, setIsUnlocked] = useState(false);


    const [customers, setCustomers] = useState([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [expandedCustomers, setExpandedCustomers] = useState({});
    const [showAddModal, setShowAddModal] = useState(false);
    const [selectedCustomerForNewLoan, setSelectedCustomerForNewLoan] = useState(null);
    const [selectedLoanForEdit, setSelectedLoanForEdit] = useState(null);
    const [selectedLoanForKisht, setSelectedLoanForKisht] = useState(null);
    const [securityTarget, setSecurityTarget] = useState(null);
    const [loading, setLoading] = useState(true);

    const fetchUnsecuredLoans = async () => {
        try {
            setLoading(true);
            const data = await getUnsecuredLoansApi(simulationDate);
            setCustomers(data || []);
        } catch (err) {
            console.error("Failed to fetch unsecured loans:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (isUnlocked) {
            fetchUnsecuredLoans();
        }
    }, [simulationDate, isUnlocked]);

    const toggleCustomerExpand = (customerId) => {
        setExpandedCustomers(prev => ({
            ...prev,
            [customerId]: !prev[customerId]
        }));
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
                await deleteUnsecuredLoanApi(securityTarget.loan.id);
                setSecurityTarget(null);
                await fetchUnsecuredLoans();
                return;
            }

            if (securityTarget.action === "DELETE_UNSECURED_CUSTOMER") {
                await deleteUnsecuredCustomerApi(securityTarget.customer.id);
                setSecurityTarget(null);
                await fetchUnsecuredLoans();
                return;
            }
        } catch (err) {
            console.error("Failed to delete customer:", err);
            alert(err.response?.data?.detail || "Failed to delete customer.");
        }
    };

    // Calculate dynamic frontend stats
    let totalCustomers = customers.length;
    let totalActiveLoans = 0;
    let totalLoanAmount = 0;
    let totalInterest = 0;
    let totalPayableAmount = 0;

    customers.forEach(cust => {
        (cust.loans || []).forEach(loan => {
            totalActiveLoans += 1;
            totalLoanAmount += (loan.loan_amount || 0);
            totalInterest += (loan.total_interest || 0);
            totalPayableAmount += (loan.total_payable_amount || 0);
        });
    });

    const filteredCustomers = customers.filter(c => {
        const matchesName = c.name?.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesMobile = c.mobile?.includes(searchQuery);
        return matchesName || matchesMobile;
    });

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
                <div className="metric-card gray-border" style={{ borderColor: "#c5a028" }}>
                    <p className="metric-label">{t("unsecuredLoan.totalPayable")}</p>
                    <p className="metric-value" style={{ color: "#e6c666" }}>₹{Math.round(totalPayableAmount).toLocaleString("en-IN")}</p>
                </div>
            </section>

            {/* Search Bar */}
            <div className="search-bar-wrapper">
                <input
                    type="text"
                    placeholder={t("unsecuredLoan.searchPlaceholder")}
                    className="search-input"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                />
            </div>

            {/* Customer List */}
            <div className="customer-list-wrapper">
                {loading ? (
                    <div style={{ textAlign: "center", padding: "2rem", color: "var(--text-muted)" }}>
                        {t("unsecuredLoan.loading")}
                    </div>
                ) : filteredCustomers.length === 0 ? (
                    <div style={{ textAlign: "center", padding: "2rem", color: "var(--text-muted)" }}>
                        {t("unsecuredLoan.noLoans")}
                    </div>
                ) : (
                    filteredCustomers.map((cust) => {
                        const isExpanded = !!expandedCustomers[cust.id];
                        const custLoans = cust.loans || [];

                        const custTotalLoan = custLoans.reduce((sum, l) => sum + (l.loan_amount || 0), 0);
                        const custTotalInterest = custLoans.reduce((sum, l) => sum + (l.total_interest || 0), 0);
                        const custTotalPayable = custLoans.reduce((sum, l) => sum + (l.total_payable_amount || 0), 0);

                        return (
                            <div key={cust.id} className={`customer-card ${isExpanded ? "expanded" : "collapsed"}`}>
                                <div className="customer-card-header">
                                    <div className="customer-details">
                                        <h3 className="customer-name-heading">
                                            {cust.name}
                                            <span className="customer-mobile-tag">({cust.mobile || "N/A"})</span>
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
                                            <button
                                                type="button"
                                                onClick={() => setSelectedCustomerForNewLoan(cust)}
                                                className="btn-action btn-add-item"
                                                style={{
                                                    backgroundColor: "#10b981",
                                                    color: "#fff",
                                                    marginLeft: "8px",
                                                    fontWeight: "600"
                                                }}
                                            >
                                                + Add Loan
                                            </button>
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
                                                        <th>{t("unsecuredLoan.tableHeader.loanId")}</th>
                                                        <th>{t("unsecuredLoan.tableHeader.loanAmount")}</th>
                                                        <th>{t("unsecuredLoan.tableHeader.interestRate")}</th>
                                                        <th>{t("unsecuredLoan.tableHeader.pledgeDate")}</th>
                                                        <th>{t("unsecuredLoan.tableHeader.elapsedMonths")}</th>
                                                        <th>{t("unsecuredLoan.tableHeader.accumulatedInterest")}</th>
                                                        <th>{t("unsecuredLoan.tableHeader.totalPayable")}</th>
                                                        <th>{t("unsecuredLoan.tableHeader.remainingAmount")}</th>
                                                        <th>{t("unsecuredLoan.tableHeader.kishtHistory", "Kisht History")}</th>
                                                        <th>{t("unsecuredLoan.tableHeader.status")}</th>
                                                        <th>{t("unsecuredLoan.tableHeader.actions")}</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {custLoans.length === 0 ? (
                                                        <tr>
                                                            <td colSpan="11" style={{ textAlign: "center", color: "var(--text-muted)" }}>
                                                                No loans recorded for this customer.
                                                            </td>
                                                        </tr>
                                                    ) : (
                                                        custLoans.map((loan) => {
                                                            const totalKishtPaid = (loan.kisht_history || []).reduce((sum, k) => sum + (k.amount || 0), 0);
                                                            return (
                                                                <React.Fragment key={loan.id}>
                                                                    <tr className="table-row">
                                                                        <td>#{loan.id}</td>
                                                                        <td className="loan-cell">₹{Math.round(loan.loan_amount).toLocaleString("en-IN")}</td>
                                                                        <td>{loan.monthly_interest_rate}% / mo</td>
                                                                        <td className="pledge-date-cell">{loan.pledge_date || "N/A"}</td>
                                                                        <td className="duration-tag font-bold text-blue-600">
                                                                            {(loan.completed_months > 0 || (loan.days_elapsed || 0) >= 30)
                                                                                ? `${loan.completed_months ?? Math.floor((loan.days_elapsed || 0) / 30)}m ${loan.remaining_days ?? ((loan.days_elapsed || 0) % 30)}d (${loan.days_elapsed || 0}d)`
                                                                                : (loan.days_elapsed || 0) <= 15
                                                                                    ? `${loan.days_elapsed || 0}d (Min 15d)`
                                                                                    : `${loan.days_elapsed || 0}d`}
                                                                        </td>
                                                                        <td className="interest-cell">
                                                                            ₹{Math.round(loan.total_interest || 0).toLocaleString("en-IN")}
                                                                        </td>
                                                                        <td className="recoverable-cell">
                                                                            ₹{Math.round(loan.total_payable_amount || 0).toLocaleString("en-IN")}
                                                                        </td>
                                                                        <td style={{ fontWeight: 600, color: "#10b981" }}>
                                                                            ₹{Math.round(loan.remaining_amount || 0).toLocaleString("en-IN")}
                                                                        </td>
                                                                        <td style={{ fontWeight: 600, color: totalKishtPaid > 0 ? "#3b82f6" : "var(--text-muted)" }}>
                                                                            ₹{Math.round(totalKishtPaid).toLocaleString("en-IN")}
                                                                        </td>
                                                                        <td>
                                                                            <span style={{
                                                                                padding: "2px 8px",
                                                                                borderRadius: "4px",
                                                                                fontSize: "0.75rem",
                                                                                fontWeight: "bold",
                                                                                backgroundColor: loan.is_completed ? "rgba(46, 139, 87, 0.2)" : "rgba(58, 134, 200, 0.2)",
                                                                                color: loan.is_completed ? "#2e8b57" : "#3a86c8",
                                                                                border: `1px solid ${loan.is_completed ? "#2e8b57" : "#3a86c8"}`
                                                                            }}>
                                                                                {loan.is_completed ? "Completed" : "Active"}
                                                                            </span>
                                                                        </td>
                                                                        <td className="action-cell">
                                                                            {!loan.is_completed && (
                                                                                <>
                                                                                    <button
                                                                                        onClick={() => setSelectedLoanForKisht({ loan, customer: cust, initialPaymentType: "interest" })}
                                                                                        className="btn-action btn-add-item"
                                                                                        style={{ backgroundColor: "#10b981", color: "#fff", marginRight: "4px" }}
                                                                                        title="Pay monthly interest kisht"
                                                                                    >
                                                                                        Pay Kisht
                                                                                    </button>

                                                                                </>
                                                                            )}
                                                                            <button
                                                                                disabled={loan.is_completed}
                                                                                onClick={() => !loan.is_completed && setSecurityTarget({
                                                                                    action: "EDIT_UNSECURED_LOAN",
                                                                                    loan: loan,
                                                                                    customer: cust
                                                                                })}
                                                                                className="btn-action btn-edit-item"
                                                                                style={loan.is_completed ? { opacity: 0.5, cursor: "not-allowed" } : {}}
                                                                                title={loan.is_completed ? "Completed loans cannot be edited" : "Edit loan details"}
                                                                            >
                                                                                Edit
                                                                            </button>
                                                                            <button
                                                                                onClick={() => setSecurityTarget({
                                                                                    action: "DELETE_UNSECURED_LOAN",
                                                                                    loan: loan,
                                                                                    customer: cust
                                                                                })}
                                                                                className="btn-action btn-delete-item"
                                                                            >
                                                                                Delete
                                                                            </button>
                                                                        </td>
                                                                    </tr>
                                                                    {loan.kisht_history && loan.kisht_history.length > 0 && (
                                                                        <tr className="kisht-history-subrow">
                                                                            <td colSpan="11" style={{ padding: "8px 16px", backgroundColor: "rgba(15, 23, 42, 0.4)", borderBottom: "1px solid var(--emerald-border)" }}>
                                                                                <div className="kisht-history-wrapper">
                                                                                    <span className="kisht-history-label">📑 Installments Paid ({loan.kisht_history.length}):</span>
                                                                                    <div className="kisht-history-chips">
                                                                                        {loan.kisht_history.map((k, idx) => {
                                                                                            const isPrincipal = k.payment_type === "principal";
                                                                                            return (
                                                                                                <div key={k.id || idx} className={`kisht-chip ${isPrincipal ? "chip-principal" : "chip-interest"}`}>
                                                                                                    <span className="kisht-chip-date">{k.date || "N/A"}</span>
                                                                                                    <span className={`kisht-chip-amount ${isPrincipal ? "amount-red" : "amount-green"}`}>
                                                                                                        +₹{Math.round(k.amount).toLocaleString("en-IN")} ({isPrincipal ? "Loan Amount" : "Interest"})
                                                                                                    </span>
                                                                                                    <span className="kisht-chip-pending">(Bal: ₹{Math.round(k.pending_amount || 0).toLocaleString("en-IN")})</span>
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
                                            <div className="summary-metric-group">
                                                <span className="summary-metric-label">Total Loans Given:</span>
                                                <strong className="summary-metric-value highlight-blue">₹{Math.round(custTotalLoan).toLocaleString("en-IN")}</strong>
                                            </div>
                                            <div className="summary-metric-group">
                                                <span className="summary-metric-label">Total Interest:</span>
                                                <strong className="summary-metric-value" style={{ color: "#eab308" }}>₹{Math.round(custTotalInterest).toLocaleString("en-IN")}</strong>
                                            </div>
                                            <div className="summary-metric-group">
                                                <span className="summary-metric-label">TOTAL PAYABLE:</span>
                                                <strong className="summary-metric-value highlight-green">₹{Math.round(custTotalPayable).toLocaleString("en-IN")}</strong>
                                            </div>
                                        </div>
                                    </>
                                )}
                            </div>
                        );
                    })
                )}
            </div>

            {/* Modals */}
            {showAddModal && (
                <div className="modal-backdrop">
                    <div className="modal-container">
                        <button onClick={() => setShowAddModal(false)} className="modal-close-btn">✕</button>
                        <AddUnsecuredCustomerModal
                            onClose={() => setShowAddModal(false)}
                            onSuccess={() => {
                                setShowAddModal(false);
                                fetchUnsecuredLoans();
                            }}
                        />
                    </div>
                </div>
            )}

            {selectedCustomerForNewLoan && (
                <div className="modal-backdrop">
                    <div className="modal-container">
                        <button onClick={() => setSelectedCustomerForNewLoan(null)} className="modal-close-btn">✕</button>
                        <AddUnsecuredLoanModal
                            customer={selectedCustomerForNewLoan}
                            onClose={() => setSelectedCustomerForNewLoan(null)}
                            onSuccess={() => {
                                setSelectedCustomerForNewLoan(null);
                                fetchUnsecuredLoans();
                            }}
                        />
                    </div>
                </div>
            )}

            {selectedLoanForEdit && (
                <div className="modal-backdrop">
                    <div className="modal-container">
                        <button onClick={() => setSelectedLoanForEdit(null)} className="modal-close-btn">✕</button>
                        <EditUnsecuredLoanModal
                            loan={selectedLoanForEdit}
                            onClose={() => setSelectedLoanForEdit(null)}
                            onSuccess={() => {
                                setSelectedLoanForEdit(null);
                                fetchUnsecuredLoans();
                            }}
                        />
                    </div>
                </div>
            )}

            {selectedLoanForKisht && (
                <div className="modal-backdrop">
                    <div className="modal-container">
                        <button onClick={() => setSelectedLoanForKisht(null)} className="modal-close-btn">✕</button>
                        <AddKishtModal
                            loan={selectedLoanForKisht.loan}
                            customer={selectedLoanForKisht.customer}
                            initialPaymentType={selectedLoanForKisht.initialPaymentType || "interest"}
                            onClose={() => setSelectedLoanForKisht(null)}
                            onSuccess={() => {
                                setSelectedLoanForKisht(null);
                                fetchUnsecuredLoans();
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

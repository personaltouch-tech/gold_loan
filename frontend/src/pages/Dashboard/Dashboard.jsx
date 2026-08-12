import { useState, useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import { useNavigate } from "react-router-dom";
import { getDashboardDataApi, deleteGoldItemApi, deleteCustomerApi } from "../../service/customerService";
import AddCustomer from "../Customer/addcustomer/AddCustomer";
import AddItemModal from "../Customer/AddItemModal";
import EditItemModal from "../Customer/EditItemModal";
import "./Dashboard.css";

export default function Dashboard() {
    const { user, todayGoldRate, simulationDate, logout } = useAuth();
    const navigate = useNavigate();

    const [data, setData] = useState(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [showAddModal, setShowAddModal] = useState(false);
    const [selectedCustomerForNewItem, setSelectedCustomerForNewItem] = useState(null);
    const [selectedItemForEdit, setSelectedItemForEdit] = useState(null);

    // 2-Step Verification Modal States
    const [deleteTarget, setDeleteTarget] = useState(null); // { type: 'item'|'customer', id, name }
    const [confirmInput, setConfirmInput] = useState("");

    const fetchDashboardData = async () => {
        try {
            const res = await getDashboardDataApi(simulationDate);
            setData(res);
        } catch (err) {
            console.error("Failed to fetch dashboard data:", err);
        }
    };

    useEffect(() => {
        fetchDashboardData();
    }, []);

    const handleDelete = async () => {
        if (!deleteTarget) return;

        if (confirmInput.trim().toUpperCase() !== "MAHAKALI") {
            alert("Please type 'DELETE' to confirm deletion.");
            return;
        }

        try {
            if (deleteTarget.type === "item") {
                await deleteGoldItemApi(deleteTarget.id);
            } else if (deleteTarget.type === "customer") {
                await deleteCustomerApi(deleteTarget.id);
            }
            setDeleteTarget(null);
            setConfirmInput("");
            fetchDashboardData();
        } catch (err) {
            alert("Deletion failed. Try again.");
        }
    };

    const summary = data?.summary || {};
    const customers = data?.customers || [];

    const filteredCustomers = customers.filter(c =>
        c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.mobile.includes(searchQuery)
    );

    return (
        <div className="dashboard-container">
            {/* Header */}
            <header className="dashboard-header">
                <div className="header-info">
                    <h1 className="dashboard-title">Gold Loan Risk Management</h1>
                    <div style={{ display: "flex", gap: "1.5rem", alignItems: "center", marginTop: "0.25rem" }}>
                        <p className="user-profile" style={{ margin: 0 }}>Logged in as: <strong className="username">{user}</strong></p>
                        {simulationDate && (
                            <p className="user-profile" style={{ margin: 0, color: "#eab308", fontWeight: "600", display: "flex", alignItems: "center", gap: "0.25rem" }}>
                                Simulation Date: <strong style={{ color: "#fef08a" }}>{simulationDate}</strong>
                            </p>
                        )}
                    </div>
                </div>
                <div className="header-actions">
                    <button onClick={() => setShowAddModal(true)} className="btn btn-add">
                        <span className="btn-icon">+</span> Add New Customer
                    </button>
                    <button onClick={() => { logout(); navigate("/"); }} className="btn btn-logout">
                        Logout
                    </button>
                </div>
            </header>

            {/* Summary Cards */}
            <section className="metric-grid">
                <div className="metric-card gold-border">
                    <p className="metric-label">Today's Gold Rate (24K)</p>
                    <p className="metric-value text-gold">₹{Number(todayGoldRate || summary.today_gold_rate).toLocaleString("en-IN")}</p>
                </div>
                <div className="metric-card blue-border">
                    <p className="metric-label">Total Active Loans</p>
                    <p className="metric-value">{summary.total_active_loans || 0}</p>
                </div>
                <div className="metric-card indigo-border">
                    <p className="metric-label">Total Active Loan</p>
                    <p className="metric-value">₹{Number(summary.total_loan_amount || 0).toLocaleString("en-IN")}</p>
                </div>
                <div className="metric-card green-border">
                    <p className="metric-label">Current Gold Value</p>
                    <p className="metric-value">₹{Number(summary.total_current_gold_value || 0).toLocaleString("en-IN")}</p>
                </div>
            </section>

            {/* Search Bar */}
            <div className="search-bar-wrapper">
                <input
                    type="text"
                    placeholder="🔍 Search Customer by Name or Mobile Number..."
                    className="search-input"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                />
            </div>

            {/* Customer List */}
            <div className="customer-list-wrapper">
                {filteredCustomers.map((cust) => {
                    const isRisk = cust.totals?.final_difference < 0;
                    return (
                        <div key={cust.id} className={`customer-card ${isRisk ? "has-risk" : ""}`}>
                            <div className="customer-card-header">
                                <div className="customer-details">
                                    <h3 className="customer-name-heading">
                                        {cust.name}
                                        <span className="customer-mobile-tag">({cust.mobile})</span>
                                    </h3>
                                    <p className="customer-address">{cust.address}</p>
                                </div>
                                <div className="customer-card-actions">
                                    <button
                                        onClick={() => setSelectedCustomerForNewItem(cust.id)}
                                        className="btn-sub btn-add-item"
                                    >
                                        + Add 2nd/3rd Item
                                    </button>
                                    <button
                                        onClick={() => setDeleteTarget({ type: 'customer', id: cust.id, name: cust.name })}
                                        className="btn-sub btn-delete-cust"
                                        style={{ backgroundColor: '#dc2626', color: '#fff', marginLeft: '8px' }}
                                    >
                                        Delete Customer
                                    </button>
                                    {isRisk && (
                                        <span className="status-alert-badge">
                                            ⚠️ RISK ALERT: Recoverable &gt; Gold Value
                                        </span>
                                    )}
                                </div>
                            </div>

                            {/* Items Table */}
                            <div className="table-wrapper">
                                <table className="customer-items-table">
                                    <thead>
                                        <tr>
                                            <th>Item Name</th>
                                            <th>Weight / Purity</th>
                                            <th>Pledge Value</th>
                                            <th>Loan Amount</th>
                                            <th>Pledge Date / Duration</th>
                                            <th>Accumulated Interest</th>
                                            <th>Recoverable</th>
                                            <th>Today's Value</th>
                                            <th>Locker</th>
                                            <th>Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {cust.items.map((item) => (
                                            <tr key={item.id} className="table-row">
                                                <td className="item-name-cell">{item.item_name}</td>
                                                <td className="weight-purity-cell">
                                                    {item.gross_weight}g
                                                    {parseFloat(item.stone_weight) > 0 && ` (Net: ${(parseFloat(item.gross_weight) - parseFloat(item.stone_weight)).toFixed(2)}g)`}
                                                    {` (${item.purity_percentage}%)`}
                                                </td>
                                                <td className="gold-value-cell">
                                                    ₹{item.calculations.pledge_gold_value.toLocaleString("en-IN")}
                                                    <br />
                                                    <span className="monthly-rate-tag" style={{ fontSize: "0.75rem", color: "#9ca3af" }}>
                                                        (@ ₹{Number(item.buy_gold_rate || (item.calculations.buy_price_per_gram * 10)).toLocaleString("en-IN")}/10g)
                                                    </span>
                                                </td>
                                                <td className="loan-cell">₹{item.calculations.loan_amount.toLocaleString("en-IN")}</td>
                                                <td className="pledge-date-cell">
                                                    {item.pledge_date || "N/A"}
                                                    <br />
                                                    <span className="duration-tag font-bold text-blue-600">
                                                        Month {item.calculations?.elapsed_months || 1} continue
                                                    </span>
                                                </td>
                                                <td className="interest-cell">
                                                    ₹{(item.calculations?.total_interest || 0).toLocaleString("en-IN")}
                                                    <br />
                                                    <span className="monthly-rate-tag">
                                                        (₹{(item.calculations?.monthly_interest || 0).toLocaleString("en-IN")}/mo)
                                                    </span>
                                                </td>
                                                <td className="recoverable-cell">₹{item.calculations.recoverable_amount.toLocaleString("en-IN")}</td>
                                                <td className="gold-value-cell" style={{ color: "#eab308" }}>
                                                    ₹{item.calculations.current_gold_value.toLocaleString("en-IN")}
                                                    <br />
                                                    <span className="monthly-rate-tag" style={{ fontSize: "0.75rem", color: "#9ca3af" }}>
                                                        (@ ₹{Number(todayGoldRate || summary.today_gold_rate).toLocaleString("en-IN")}/10g)
                                                    </span>
                                                </td>
                                                <td className="locker-cell">{item.locker}</td>
                                                <td className="action-cell">
                                                    <button
                                                        onClick={() => setSelectedItemForEdit(item)}
                                                        className="btn-action btn-edit-item"
                                                    >
                                                        Edit
                                                    </button>
                                                    <button
                                                        onClick={() => setDeleteTarget({ type: 'item', id: item.id, name: item.item_name })}
                                                        className="btn-action btn-delete-item"
                                                    >
                                                        Delete
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {/* Combined Summary Footer */}
                            <div className="combined-summary-footer">
                                <div className="summary-metric-group">
                                    <span className="summary-metric-label">Combined Pledge Value:</span>
                                    <strong className="summary-metric-value">₹{cust.totals.total_pledge_gold_value.toLocaleString("en-IN")}</strong>
                                </div>
                                <div className="summary-metric-group">
                                    <span className="summary-metric-label">Combined Today's Value:</span>
                                    <strong className="summary-metric-value" style={{ color: "#eab308" }}>₹{cust.totals.total_gold_value.toLocaleString("en-IN")}</strong>
                                </div>
                                <div className="summary-metric-group">
                                    <span className="summary-metric-label">Total Loans Given:</span>
                                    <strong className="summary-metric-value highlight-blue">₹{cust.totals.total_loan.toLocaleString("en-IN")}</strong>
                                </div>
                                <div className="summary-metric-group">
                                    <span className="summary-metric-label">FINAL TOTAL RECOVERABLE:</span>
                                    <strong className="summary-metric-value highlight-green">₹{cust.totals.total_recoverable.toLocaleString("en-IN")}</strong>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Modals */}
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
                            onClose={() => setSelectedItemForEdit(null)}
                            onSuccess={() => { setSelectedItemForEdit(null); fetchDashboardData(); }}
                        />
                    </div>
                </div>
            )}

            {/* 2-Step Verification Delete Modal */}
            {deleteTarget && (
                <div className="modal-backdrop">
                    <div className="modal-container p-6 bg-white rounded-lg shadow-xl max-w-md mx-auto">
                        <h3 className="text-xl font-bold text-red-600 mb-2">⚠️ 2-Step Deletion Verification</h3>
                        <p className="text-sm text-gray-700 mb-4">
                            Are you sure you want to delete <strong>{deleteTarget.name}</strong> ({deleteTarget.type})? This action cannot be undone.
                        </p>
                        <label className="block text-xs font-bold text-gray-600 mb-1">
                            Type <span className="text-red-600">DELETE</span> to confirm:
                        </label>
                        <input
                            type="text"
                            className="w-full p-2 border-2 border-red-300 rounded mb-4 font-bold text-center"
                            placeholder="Type DELETE"
                            value={confirmInput}
                            onChange={(e) => setConfirmInput(e.target.value)}
                        />
                        <div className="flex space-x-2">
                            <button
                                onClick={handleDelete}
                                className="flex-1 bg-red-600 text-white font-bold py-2 rounded hover:bg-red-700"
                            >
                                Confirm Delete
                            </button>
                            <button
                                onClick={() => { setDeleteTarget(null); setConfirmInput(""); }}
                                className="flex-1 bg-gray-300 text-gray-800 font-bold py-2 rounded"
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
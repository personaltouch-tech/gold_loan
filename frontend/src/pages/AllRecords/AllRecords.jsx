import { useState, useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import { getAllRecordsApi } from "../../service/customerService";
import Navbar from "../../components/Navbar/Navbar";
import Footer from "../../components/Footer/Footer";
import "../Dashboard/Dashboard.css";

export default function AllRecords() {
    const { simulationDate, todayGoldRate } = useAuth();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedAssetFilter, setSelectedAssetFilter] = useState("all");
    const [selectedStatusFilter, setSelectedStatusFilter] = useState("all");
    const [expandedCustomers, setExpandedCustomers] = useState({});

    const fetchAllRecords = async () => {
        setLoading(true);
        try {
            const res = await getAllRecordsApi(simulationDate);
            setData(res);
        } catch (err) {
            console.error("Failed to fetch all records:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchAllRecords();
    }, [simulationDate]);

    const toggleCustomerExpand = (customerId) => {
        setExpandedCustomers(prev => ({
            ...prev,
            [customerId]: !prev[customerId]
        }));
    };

    const summary = data?.summary || {};
    const customers = data?.customers || [];

    const filteredCustomers = customers
        .map(c => {
            let allCustomerItems = [...(c.items || []), ...(c.silver_items || [])];

            if (selectedAssetFilter === "gold") {
                allCustomerItems = allCustomerItems.filter(item => item.item_type === "gold" || !item.item_type);
            } else if (selectedAssetFilter === "silver") {
                allCustomerItems = allCustomerItems.filter(item => item.item_type === "silver");
            }

            if (selectedStatusFilter === "deleted") {
                allCustomerItems = allCustomerItems.filter(item => item.label === "deleted");
            } else if (selectedStatusFilter === "old_customer") {
                allCustomerItems = allCustomerItems.filter(item => item.label === "old customer");
            } else if (selectedStatusFilter === "public") {
                allCustomerItems = allCustomerItems.filter(item => !item.label);
            }

            if (allCustomerItems.length === 0) return null;

            const matchesSearch =
                c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                c.mobile.includes(searchQuery) ||
                c.address.toLowerCase().includes(searchQuery.toLowerCase());

            if (!matchesSearch) return null;

            return {
                ...c,
                displayItems: allCustomerItems
            };
        })
        .filter(Boolean);

    return (
        <div className="dashboard-container" style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
            <Navbar />

            <div style={{ flex: 1, padding: "2rem 1.5rem", maxWidth: "1500px", margin: "0 auto", width: "100%", boxSizing: "border-box" }}>
                {/* Header Banner */}
                <div style={{
                    margin: "0 0 2rem 0",
                    padding: "1.5rem 2rem",
                    backgroundColor: "var(--emerald-panel)",
                    border: "1px solid var(--emerald-border)",
                    borderRadius: "8px",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center"
                }}>
                    <div>
                        <h2 style={{ margin: 0, color: "var(--text-gold)", fontSize: "1.6rem", fontFamily: "'Playfair Display', serif", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                            📋 All Customer Records & Master Ledger
                        </h2>
                        <p style={{ margin: "6px 0 0 0", color: "var(--text-muted)", fontSize: "0.9rem" }}>
                            Complete master database containing Public, Old Customer (Private), and Deleted gold & silver records.
                        </p>
                    </div>
                </div>

                {/* Summary Metric Cards */}
                <section className="metric-grid" style={{ marginBottom: "2rem" }}>
                    <div className="metric-card">
                        <p className="metric-label">Today's Gold Rate (24K)</p>
                        <p className="metric-value text-gold">₹{Number(todayGoldRate || summary.today_gold_rate || 0).toLocaleString("en-IN")}</p>
                    </div>
                    <div className="metric-card">
                        <p className="metric-label">Today's Silver Rate</p>
                        <p className="metric-value" style={{ color: "#9ca3af" }}>₹{Number(summary.today_silver_rate || 0).toLocaleString("en-IN")}</p>
                    </div>
                    <div className="metric-card">
                        <p className="metric-label">Total Customers</p>
                        <p className="metric-value" style={{ color: "var(--text-gold)" }}>{summary.total_customers || 0}</p>
                    </div>
                    <div className="metric-card">
                        <p className="metric-label">Total Active Loans</p>
                        <p className="metric-value" style={{ color: "var(--text-gold)" }}>{summary.total_active_loans || 0}</p>
                    </div>
                    <div className="metric-card">
                        <p className="metric-label">Total Loans Given</p>
                        <p className="metric-value" style={{ color: "var(--blue-metric)" }}>₹{Number(summary.total_loan_amount || 0).toLocaleString("en-IN")}</p>
                    </div>
                    <div className="metric-card highlight-border">
                        <p className="metric-label">Total Recoverable Amount</p>
                        <p className="metric-value highlight-green">₹{Number(summary.total_recoverable_amount || 0).toLocaleString("en-IN")}</p>
                    </div>
                </section>

                {/* Search & Filter Bar */}
                <div className="search-bar-wrapper" style={{ marginBottom: "2rem", display: "flex", gap: "1rem", flexWrap: "wrap", alignItems: "center" }}>
                    <input
                        type="text"
                        placeholder="🔍 Search customer name, mobile, address..."
                        className="search-input"
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        style={{ flex: 1, minWidth: "280px" }}
                    />

                    <select
                        className="asset-filter-select"
                        value={selectedAssetFilter}
                        onChange={e => setSelectedAssetFilter(e.target.value)}
                    >
                        <option value="all">All Metal Types</option>
                        <option value="gold">Gold Only</option>
                        <option value="silver">Silver Only</option>
                    </select>

                    <select
                        className="asset-filter-select"
                        value={selectedStatusFilter}
                        onChange={e => setSelectedStatusFilter(e.target.value)}
                    >
                        <option value="all">All Status Labels</option>
                        <option value="public">Public Records Only</option>
                        <option value="old_customer">Old Customer (Private) Only</option>
                        <option value="deleted">Deleted Records Only</option>
                    </select>
                </div>

                {/* Content List */}
                {loading ? (
                    <div style={{ textAlign: "center", padding: "4rem", color: "var(--text-muted)" }}>
                        <p style={{ fontSize: "1.1rem" }}>Loading master customer records...</p>
                    </div>
                ) : filteredCustomers.length === 0 ? (
                    <div style={{ textAlign: "center", padding: "4rem", backgroundColor: "var(--emerald-panel)", border: "1px solid var(--emerald-border)", borderRadius: "8px" }}>
                        <p style={{ color: "var(--text-muted)", fontSize: "1.1rem" }}>No matching customer records found.</p>
                    </div>
                ) : (
                    <div className="customer-list-wrapper" style={{ maxHeight: "none", overflow: "visible" }}>
                        {filteredCustomers.map((cust) => {
                            const isExpanded = expandedCustomers[cust.id] !== undefined ? expandedCustomers[cust.id] : true;
                            const items = cust.displayItems;

                            return (
                                <div key={cust.id} className="customer-card">
                                    {/* Customer Card Header Bar */}
                                    <div
                                        className="customer-card-header"
                                        onClick={() => toggleCustomerExpand(cust.id)}
                                        style={{ cursor: "pointer", borderBottom: isExpanded ? "1px solid rgba(212, 175, 55, 0.12)" : "none", marginBottom: isExpanded ? "1.5rem" : 0 }}
                                    >
                                        <div className="customer-details">
                                            <h3 className="customer-name-heading">
                                                <span style={{ marginRight: "10px", fontSize: "0.9rem", color: "var(--text-gold)" }}>
                                                    {isExpanded ? "▼" : "▶"}
                                                </span>
                                                {cust.name}
                                                <span className="customer-mobile-tag">📞 {cust.mobile}</span>
                                            </h3>
                                            <p className="customer-address">📍 {cust.address}</p>
                                        </div>
                                        <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
                                            <span style={{ fontSize: "0.8rem", color: "var(--text-gold)", fontWeight: "600", letterSpacing: "1px", textTransform: "uppercase" }}>
                                                {items.length} Record{items.length !== 1 ? "s" : ""}
                                            </span>
                                        </div>
                                    </div>

                                    {isExpanded && (
                                        <div className="table-wrapper">
                                            <table className="customer-items-table">
                                                <thead>
                                                    <tr>
                                                        <th>Metal</th>
                                                        <th>Item Name</th>
                                                        <th>Gross Weight</th>
                                                        <th>Stone Weight</th>
                                                        <th>Net Weight</th>
                                                        <th>Purity</th>
                                                        <th>Loan Amount</th>
                                                        <th>Pledge Date</th>
                                                        <th>Monthly Interest</th>
                                                        <th>Elapsed Time</th>
                                                        <th>Total Recoverable</th>
                                                        <th>Locker</th>
                                                        <th>Status Label</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {items.map((item, idx) => {
                                                        const isGold = (item.item_type || "gold") === "gold";
                                                        const calc = item.calculations || {};
                                                        const netW = (item.gross_weight || 0) - (item.stone_weight || 0);

                                                        return (
                                                            <tr key={`item-${item.item_type}-${item.id}-${idx}`} className="table-row">
                                                                <td>
                                                                    <span className={`badge ${isGold ? "badge-gold" : "badge-silver"}`} style={{ padding: "4px 8px", borderRadius: "4px", fontSize: "0.75rem", fontWeight: "700" }}>
                                                                        {isGold ? "Gold" : "Silver"}
                                                                    </span>
                                                                </td>
                                                                <td className="item-name-cell">{item.item_name}</td>
                                                                <td>{Number(item.gross_weight || 0).toFixed(3)}g</td>
                                                                <td>{Number(item.stone_weight || 0).toFixed(3)}g</td>
                                                                <td className="font-semibold">{netW.toFixed(3)}g</td>
                                                                <td>{item.purity_percentage}%</td>
                                                                <td className="loan-cell">
                                                                    ₹{Number(item.actual_loan_amount || 0).toLocaleString("en-IN")}
                                                                </td>
                                                                <td>{item.pledge_date}</td>
                                                                <td className="interest-cell">₹{Number(calc.monthly_interest || 0).toLocaleString("en-IN")}</td>
                                                                <td>
                                                                    <span className="elapsed-time-text">
                                                                        {(calc.completed_months > 0 || (calc.days_elapsed || 0) >= 30)
                                                                            ? `${calc.completed_months ?? Math.floor((calc.days_elapsed || 0) / 30)}m ${calc.remaining_days ?? ((calc.days_elapsed || 0) % 30)}d (${calc.days_elapsed || 0}d)`
                                                                            : (calc.days_elapsed || 0) <= 15
                                                                                ? `${calc.days_elapsed || 0}d (Min 15d)`
                                                                                : `${calc.days_elapsed || 0}d`}
                                                                    </span>
                                                                </td>
                                                                <td className="recoverable-cell font-bold highlight-green">
                                                                    ₹{Number(calc.recoverable_amount || 0).toLocaleString("en-IN")}
                                                                </td>
                                                                <td>
                                                                    <span className="badge badge-locker">{item.locker || "Locker A"}</span>
                                                                </td>
                                                                <td>
                                                                    {item.label === "deleted" && (
                                                                        <span style={{ backgroundColor: "rgba(239, 68, 68, 0.15)", color: "#f87171", border: "1px solid rgba(239, 68, 68, 0.4)", padding: "3px 10px", borderRadius: "4px", fontSize: "0.75rem", fontWeight: "700" }}>
                                                                            deleted
                                                                        </span>
                                                                    )}
                                                                    {item.label === "old customer" && (
                                                                        <span style={{ backgroundColor: "rgba(234, 179, 8, 0.15)", color: "#facc15", border: "1px solid rgba(234, 179, 8, 0.4)", padding: "3px 10px", borderRadius: "4px", fontSize: "0.75rem", fontWeight: "700" }}>
                                                                            old customer
                                                                        </span>
                                                                    )}
                                                                    {!item.label && (
                                                                        <span style={{ backgroundColor: "rgba(59, 130, 246, 0.15)", color: "#60a5fa", border: "1px solid rgba(59, 130, 246, 0.3)", padding: "3px 10px", borderRadius: "4px", fontSize: "0.75rem", fontWeight: "600" }}>
                                                                            public
                                                                        </span>
                                                                    )}
                                                                </td>
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            <Footer />
        </div>
    );
}


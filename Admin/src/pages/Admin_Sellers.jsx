
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Store, Search, Users, CircleCheck, Clock3, Eye,
  PauseCircle, PlayCircle, ArrowRight, X, Mail, Phone,
  MapPin, CalendarDays, Package, ShoppingCart, Filter
} from "lucide-react";
import "./Admin_Sellers.css";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

function getToken() {
  return localStorage.getItem("nearshopAdminToken");
}


function getStatus(status) {
  const statuses = {
    approved: "Active",
    pending: "Pending",
    suspended: "Paused",
    rejected: "Rejected"
  };

  return statuses[status?.toLowerCase()] || status || "Unknown";
}

function getLocation(address) {
  if (!address) return "—";

  if (typeof address === "string") return address;

  return [
    address.street,
    address.area,
    address.city,
    address.state,
    address.pincode
  ].filter(Boolean).join(", ") || "—";
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
}
function mapSeller(item) {
  return {
    id: item._id,
    storeName: item.storeName || "Unnamed Store",
    owner: item.user?.name || "—",
    email: item.user?.email || item.supportEmail || "—",
    phone: item.contactPhone || item.user?.phone || "—",
    location: getLocation(item.address),
    category: item.storeCategory || "—",

    // Real MongoDB counts
    products: item.productCount ?? 0,
    orders: item.orderCount ?? 0,

    joined: item.createdAt,
    status: getStatus(item.status),
    rawStatus: item.status,
    original: item,
  };
}

function Admin_Sellers() {
  const navigate = useNavigate();

  const [sellers, setSellers] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [selectedSeller, setSelectedSeller] = useState(null);
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);

  // LOAD REAL SELLERS FROM MONGODB
  const fetchSellers = async () => {
    try {
      setLoading(true);
      setNotice("");

      const token = getToken();

      if (!token) {
        throw new Error("Admin login token not found. Please login again.");
      }

      const response = await fetch(`${API_URL}/sellers`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        }
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load sellers.");
      }

      setSellers(
        Array.isArray(data.sellers)
          ? data.sellers.map(mapSeller)
          : []
      );
    } catch (error) {
      console.error("Fetch sellers error:", error);
      setNotice(error.message || "Unable to connect to the backend.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSellers();
  }, []);

  // SELLER STATISTICS
  const counts = useMemo(() => ({
    total: sellers.length,
    active: sellers.filter(s => s.rawStatus === "approved").length,
    pending: sellers.filter(s => s.rawStatus === "pending").length,
    paused: sellers.filter(s => s.rawStatus === "suspended").length
  }), [sellers]);

  // SEARCH AND FILTER
  const filteredSellers = useMemo(() => {
    const query = search.trim().toLowerCase();

    return sellers.filter(seller => {
      const matchesStatus =
        statusFilter === "All" || seller.status === statusFilter;

      const searchableText = [
        seller.id,
        seller.storeName,
        seller.owner,
        seller.email,
        seller.phone,
        seller.location,
        seller.category
      ].join(" ").toLowerCase();

      return matchesStatus && searchableText.includes(query);
    });
  }, [sellers, search, statusFilter]);

  // APPROVE / SUSPEND SELLER USING BACKEND
  const changeStatus = async (seller) => {
    if (seller.rawStatus === "pending") {
      setNotice("Please review this application from Shop Approvals.");
      return;
    }

    if (seller.rawStatus === "rejected") {
      setNotice("Rejected sellers cannot be activated from this page.");
      return;
    }

    const nextStatus =
      seller.rawStatus === "approved" ? "suspended" : "approved";

    const action =
      nextStatus === "suspended" ? "Pause" : "Activate";

    const confirmed = window.confirm(
      `${action} ${seller.storeName}?`
    );

    if (!confirmed) return;

    try {
      const token = getToken();

      if (!token) {
        throw new Error("Admin login token not found. Please login again.");
      }

      setUpdatingId(seller.id);

      const response = await fetch(
        `${API_URL}/sellers/${seller.id}/status`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ status: nextStatus })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not update seller status.");
      }

      await fetchSellers();
      setSelectedSeller(null);

      setNotice(
        `${seller.storeName} ${nextStatus === "approved" ? "activated" : "paused"} successfully.`
      );
    } catch (error) {
      console.error("Update seller error:", error);
      setNotice(error.message || "Unable to update seller status.");
    } finally {
      setUpdatingId(null);
    }
  };

  const statusClass = (status) =>
    `nsl-status ${String(status).toLowerCase()}`;

  return (
    <section className="nsl-page">
      <div className="nsl-heading">
        <div>
          <span className="nsl-eyebrow">MARKETPLACE MANAGEMENT</span>
          <h2>Sellers</h2>
          <p>Manage grocery stores and monitor marketplace seller activity.</p>
        </div>

        <button
          type="button"
          className="nsl-approval-link"
          onClick={() => navigate("/admin/shop-approvals")}
        >
          <Clock3 size={16} />
          Shop Approvals
          <ArrowRight size={15} />
        </button>
      </div>

      {notice && (
        <div className="nsl-notice" role="status">
          <CircleCheck size={17} />
          <span>{notice}</span>
          <button
            type="button"
            aria-label="Dismiss message"
            onClick={() => setNotice("")}
          >
            <X size={16} />
          </button>
        </div>
      )}

      <div className="nsl-stats">
        <article className="nsl-stat-card">
          <span className="nsl-stat-icon total"><Store size={21} /></span>
          <div>
            <p>Total Sellers</p>
            <h3>{counts.total}</h3>
            <small>Registered seller accounts</small>
          </div>
        </article>

        <article className="nsl-stat-card">
          <span className="nsl-stat-icon active"><CircleCheck size={21} /></span>
          <div>
            <p>Active Sellers</p>
            <h3>{counts.active}</h3>
            <small>Approved seller accounts</small>
          </div>
        </article>

        <article className="nsl-stat-card">
          <span className="nsl-stat-icon pending"><Clock3 size={21} /></span>
          <div>
            <p>Pending Approval</p>
            <h3>{counts.pending}</h3>
            <small>Awaiting admin review</small>
          </div>
        </article>

        <article className="nsl-stat-card">
          <span className="nsl-stat-icon paused"><Users size={21} /></span>
          <div>
            <p>Paused Sellers</p>
            <h3>{counts.paused}</h3>
            <small>Suspended seller accounts</small>
          </div>
        </article>
      </div>

      <div className="nsl-panel">
        <div className="nsl-panel-heading">
          <div>
            <h3>Seller Directory</h3>
            <p>Search, review and manage registered sellers.</p>
          </div>
          <span className="nsl-count">
            {filteredSellers.length} sellers
          </span>
        </div>

        <div className="nsl-toolbar">
          <label className="nsl-search">
            <Search size={17} />
            <input
              type="search"
              value={search}
              onChange={event => setSearch(event.target.value)}
              placeholder="Search store, owner, email or location..."
              aria-label="Search sellers"
            />
          </label>

          <label className="nsl-filter">
            <Filter size={15} />
            <select
              value={statusFilter}
              onChange={event => setStatusFilter(event.target.value)}
              aria-label="Filter seller status"
            >
              <option value="All">All statuses</option>
              <option value="Active">Active</option>
              <option value="Pending">Pending</option>
              <option value="Paused">Paused</option>
              <option value="Rejected">Rejected</option>
            </select>
          </label>
        </div>

        <div className="nsl-table-scroll">
          <table className="nsl-table">
            <thead>
              <tr>
                <th>STORE</th>
                <th>OWNER</th>
                <th>CATEGORY</th>
                <th>PRODUCTS</th>
                <th>ORDERS</th>
                <th>STATUS</th>
                <th>ACTIONS</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="nsl-empty">
                    Loading real seller records...
                  </td>
                </tr>
              ) : filteredSellers.map(seller => (
                <tr key={seller.id}>
                  <td>
                    <div className="nsl-store-cell">
                      <span className="nsl-store-avatar">
                        <Store size={18} />
                      </span>
                      <div>
                        <strong>{seller.storeName}</strong>
                        <small>{seller.id}</small>
                      </div>
                    </div>
                  </td>

                  <td>
                    <div className="nsl-owner-cell">
                      <strong>{seller.owner}</strong>
                      <small>{seller.email}</small>
                    </div>
                  </td>

                  <td>{seller.category}</td>
                  <td>{seller.products}</td>
                  <td>{seller.orders}</td>

                  <td>
                    <span className={statusClass(seller.status)}>
                      <span />
                      {seller.status}
                    </span>
                  </td>

                  <td>
                    <div className="nsl-actions">
                      <button
                        type="button"
                        className="nsl-view-button"
                        onClick={() => setSelectedSeller(seller)}
                        title="View seller details"
                        aria-label={`View ${seller.storeName}`}
                      >
                        <Eye size={15} />
                      </button>

                      {seller.rawStatus !== "pending" &&
                        seller.rawStatus !== "rejected" && (
                        <button
                          type="button"
                          disabled={updatingId === seller.id}
                          className={
                            seller.rawStatus === "approved"
                              ? "nsl-pause-button"
                              : "nsl-activate-button"
                          }
                          onClick={() => changeStatus(seller)}
                          title={
                            seller.rawStatus === "approved"
                              ? "Pause seller"
                              : "Activate seller"
                          }
                        >
                          {seller.rawStatus === "approved"
                            ? <PauseCircle size={15} />
                            : <PlayCircle size={15} />}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}

              {!loading && filteredSellers.length === 0 && (
                <tr>
                  <td colSpan={7} className="nsl-empty">
                    <Store size={28} />
                    <strong>No sellers found</strong>
                    <span>There are no matching registered sellers.</span>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="nsl-table-footer">
          Showing {filteredSellers.length} of {sellers.length} sellers
        </div>
      </div>

      {selectedSeller && (
        <div
          className="nsl-modal-backdrop"
          onMouseDown={event => {
            if (event.target === event.currentTarget) {
              setSelectedSeller(null);
            }
          }}
        >
          <section
            className="nsl-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="nsl-modal-title"
          >
            <div className="nsl-modal-heading">
              <span className="nsl-modal-store-icon">
                <Store size={24} />
              </span>

              <div>
                <h3 id="nsl-modal-title">{selectedSeller.storeName}</h3>
                <p>{selectedSeller.id}</p>
              </div>

              <button
                type="button"
                aria-label="Close seller details"
                onClick={() => setSelectedSeller(null)}
              >
                <X size={19} />
              </button>
            </div>

            <div className="nsl-modal-status">
              <span>Account status</span>
              <span className={statusClass(selectedSeller.status)}>
                <span />
                {selectedSeller.status}
              </span>
            </div>

            <div className="nsl-detail-list">
              <div>
                <Mail size={17} />
                <span>
                  <small>Email address</small>
                  <strong>{selectedSeller.email}</strong>
                </span>
              </div>

              <div>
                <Phone size={17} />
                <span>
                  <small>Phone number</small>
                  <strong>{selectedSeller.phone}</strong>
                </span>
              </div>

              <div>
                <MapPin size={17} />
                <span>
                  <small>Store location</small>
                  <strong>{selectedSeller.location}</strong>
                </span>
              </div>

              <div>
                <Store size={17} />
                <span>
                  <small>Category</small>
                  <strong>{selectedSeller.category}</strong>
                </span>
              </div>
            </div>

            <div className="nsl-modal-metrics">
              <div>
                <Package size={18} />
                <small>Products</small>
                <strong>{selectedSeller.products}</strong>
              </div>

              <div>
                <ShoppingCart size={18} />
                <small>Orders</small>
                <strong>{selectedSeller.orders}</strong>
              </div>

              <div>
                <CalendarDays size={18} />
                <small>Joined</small>
                <strong>{formatDate(selectedSeller.joined)}</strong>
              </div>
            </div>

            {selectedSeller.rawStatus === "pending" ? (
              <button
                type="button"
                className="nsl-modal-primary"
                onClick={() => {
                  setSelectedSeller(null);
                  navigate("/admin/shop-approvals");
                }}
              >
                Review Application <ArrowRight size={15} />
              </button>
            ) : selectedSeller.rawStatus !== "rejected" ? (
              <button
                type="button"
                className="nsl-modal-primary"
                disabled={updatingId === selectedSeller.id}
                onClick={() => changeStatus(selectedSeller)}
              >
                {selectedSeller.rawStatus === "approved"
                  ? "Pause Seller Account"
                  : "Activate Seller Account"}
              </button>
            ) : null}
          </section>
        </div>
      )}
    </section>
  );
}

export default Admin_Sellers;

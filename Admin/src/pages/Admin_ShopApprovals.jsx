import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search,
  Store,
  Clock3,
  CheckCircle2,
  XCircle,
  Eye,
  Check,
  X,
  MapPin,
  Phone,
  Mail,
  CalendarDays,
  RefreshCw,
  ClipboardCheck,
} from "lucide-react";
import "./Admin_ShopApprovals.css";

const API_URL = "http://localhost:5000/api";

function mapSeller(seller) {
  const owner = seller.user && typeof seller.user === "object" ? seller.user : {};
  const address = seller.address && typeof seller.address === "object"
    ? seller.address
    : {};
  const addressText = [
    address.street,
    address.city,
    address.district,
    address.state,
    address.pincode,
    address.country,
  ].filter(Boolean).join(", ");

  return {
    id: seller._id,
    shopName: seller.storeName || "Unnamed store",
    owner: owner.name || "—",
    email: seller.supportEmail || owner.email || "—",
    phone: seller.contactPhone || owner.phone || "—",
    category: seller.storeCategory || "—",
    address: addressText || "Address not provided",
    appliedOn: seller.createdAt || seller.updatedAt,
    status: seller.status || "pending",
    description: seller.storeDescription || "No store description provided.",
    openingHours: seller.openingHours || "Not provided",
    deliveryRadius: seller.deliveryRadius ?? "—",
    businessType: seller.businessType || "—",
    gstNumber: seller.gstNumber || "Not provided",
    rejectionReason: seller.rejectionReason || "",
  };
}

function formatDate(dateValue) {
  if (!dateValue) return "—";
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return String(dateValue);
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function Admin_ShopApprovals() {
  const [applications, setApplications] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeFilter, setActiveFilter] = useState("All");
  const [selectedApplication, setSelectedApplication] = useState(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);

  const loadApplications = useCallback(async (showRefresh = false) => {
    const token = localStorage.getItem("nearshopAdminToken");
    if (!token) {
      setError("Admin login token was not found. Please log in again.");
      setLoading(false);
      setRefreshing(false);
      return;
    }

    if (showRefresh) setRefreshing(true);
    else setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API_URL}/sellers`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Unable to load seller applications.");
      }
      const rows = Array.isArray(data.sellers) ? data.sellers : [];
      setApplications(rows.map(mapSeller));
      setSelectedApplication((current) => {
        if (!current) return null;
        const latest = rows.find((seller) => seller._id === current.id);
        return latest ? mapSeller(latest) : null;
      });
    } catch (loadError) {
      console.error("Load seller applications error:", loadError);
      setError(loadError.message || "Cannot connect to the backend server.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadApplications();
  }, [loadApplications]);

  const counts = useMemo(() => ({
    total: applications.length,
    pending: applications.filter((item) => item.status === "pending").length,
    approved: applications.filter((item) => item.status === "approved").length,
    rejected: applications.filter((item) => item.status === "rejected").length,
  }), [applications]);

  const filteredApplications = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return applications.filter((application) => {
      const matchesStatus = activeFilter === "All" || application.status === activeFilter.toLowerCase();
      const searchable = [
        application.id,
        application.shopName,
        application.owner,
        application.email,
        application.category,
        application.address,
      ].join(" ").toLowerCase();
      return matchesStatus && searchable.includes(query);
    });
  }, [applications, activeFilter, searchTerm]);

  const updateStatus = async (application, nextStatus) => {
    const isReject = nextStatus === "rejected";
    const rejectionReason = isReject
      ? window.prompt(`Enter a reason for rejecting ${application.shopName}:`)
      : "";

    if (isReject && (!rejectionReason || !rejectionReason.trim())) {
      setNotice("Rejection cancelled. Please provide a reason to reject an application.");
      return;
    }

    const confirmed = window.confirm(
      `${nextStatus === "approved" ? "Approve" : "Reject"} the application for "${application.shopName}"?`
    );
    if (!confirmed) return;

    const token = localStorage.getItem("nearshopAdminToken");
    if (!token) {
      setError("Admin login token was not found. Please log in again.");
      return;
    }

    setUpdatingId(application.id);
    setError("");
    try {
      const response = await fetch(`${API_URL}/sellers/${application.id}/status`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          status: nextStatus,
          ...(isReject ? { rejectionReason: rejectionReason.trim() } : {}),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Unable to update seller status.");
      }
      setNotice(`${application.shopName} ${nextStatus} successfully.`);
      setSelectedApplication(null);
      await loadApplications(true);
    } catch (updateError) {
      console.error("Update seller status error:", updateError);
      setError(updateError.message || "Cannot connect to the backend server.");
    } finally {
      setUpdatingId(null);
    }
  };

  const statusLabel = (status) => status.charAt(0).toUpperCase() + status.slice(1);

  return (
    <section className="ns-approvals-page">
      <div className="nsa-heading">
        <div>
          <span className="nsa-eyebrow">SELLER MANAGEMENT</span>
          <h2>Shop Approvals</h2>
          <p>
            Review local grocery store applications before they join
            the NearShop marketplace.
          </p>
        </div>

        <button
          type="button"
          className="nsa-reset-button"
          onClick={() => loadApplications(true)}
          disabled={refreshing || loading}
        >
          <RefreshCw size={15} className={refreshing ? "nsa-spin" : ""} />
          {refreshing ? "Refreshing..." : "Refresh Applications"}
        </button>
      </div>

      {notice && (
        <div className="nsa-notice" role="status">
          <CheckCircle2 size={17} />
          <span>{notice}</span>
          <button type="button" aria-label="Dismiss notification" onClick={() => setNotice("")}>
            <X size={16} />
          </button>
        </div>
      )}

      {error && (
        <div className="nsa-error" role="alert">
          <XCircle size={17} />
          <span>{error}</span>
          <button type="button" onClick={() => loadApplications(true)}>Try again</button>
        </div>
      )}

      <div className="nsa-stats">
        <article className="nsa-stat-card">
          <span className="nsa-stat-icon total"><Store size={21} /></span>
          <div><p>Total Applications</p><h3>{counts.total}</h3><small>All shop applications</small></div>
        </article>
        <article className="nsa-stat-card">
          <span className="nsa-stat-icon pending"><Clock3 size={21} /></span>
          <div><p>Pending Review</p><h3>{counts.pending}</h3><small>Awaiting a decision</small></div>
        </article>
        <article className="nsa-stat-card">
          <span className="nsa-stat-icon approved"><CheckCircle2 size={21} /></span>
          <div><p>Approved Shops</p><h3>{counts.approved}</h3><small>Accepted applications</small></div>
        </article>
        <article className="nsa-stat-card">
          <span className="nsa-stat-icon rejected"><XCircle size={21} /></span>
          <div><p>Rejected</p><h3>{counts.rejected}</h3><small>Declined applications</small></div>
        </article>
      </div>

      <div className="nsa-panel">
        <div className="nsa-panel-heading">
          <div><h3>Seller Applications</h3><p>Review shop details before approving an application.</p></div>
          <span className="nsa-results-count">{filteredApplications.length} results</span>
        </div>

        <div className="nsa-toolbar">
          <label className="nsa-search">
            <Search size={17} />
            <input
              type="search"
              placeholder="Search store, owner, email or ID..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              aria-label="Search seller applications"
            />
          </label>
          <div className="nsa-filter-tabs" aria-label="Application status">
            {["All", "Pending", "Approved", "Rejected"].map((filter) => (
              <button type="button" key={filter} className={activeFilter === filter ? "active" : ""} onClick={() => setActiveFilter(filter)}>
                {filter}{filter === "Pending" && <span>{counts.pending}</span>}
              </button>
            ))}
          </div>
        </div>

        <div className="nsa-table-scroll">
          <table className="nsa-table">
            <thead><tr><th>SHOP / APPLICATION</th><th>OWNER DETAILS</th><th>CATEGORY</th><th>APPLIED ON</th><th>STATUS</th><th>ACTIONS</th></tr></thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="nsa-empty"><RefreshCw size={25} /><strong>Loading seller applications...</strong><span>Connecting to NearShop backend.</span></td></tr>
              ) : filteredApplications.map((application) => (
                <tr key={application.id}>
                  <td><div className="nsa-shop-cell"><span className="nsa-shop-icon"><Store size={19} /></span><div><strong>{application.shopName}</strong><small>{application.id}</small></div></div></td>
                  <td><div className="nsa-owner-cell"><strong>{application.owner}</strong><small>{application.email}</small></div></td>
                  <td>{application.category}</td>
                  <td>{formatDate(application.appliedOn)}</td>
                  <td><span className={`nsa-status ${application.status}`}><span />{statusLabel(application.status)}</span></td>
                  <td><div className="nsa-actions">
                    <button type="button" className="nsa-view-button" onClick={() => setSelectedApplication(application)} aria-label={`View ${application.shopName}`} title="View details"><Eye size={15} /></button>
                    {application.status === "pending" && <>
                      <button type="button" className="nsa-approve-button" onClick={() => updateStatus(application, "approved")} disabled={updatingId === application.id} aria-label={`Approve ${application.shopName}`} title="Approve"><Check size={15} /></button>
                      <button type="button" className="nsa-reject-button" onClick={() => updateStatus(application, "rejected")} disabled={updatingId === application.id} aria-label={`Reject ${application.shopName}`} title="Reject"><X size={15} /></button>
                    </>}
                  </div></td>
                </tr>
              ))}
              {!loading && filteredApplications.length === 0 && (
                <tr><td colSpan={6} className="nsa-empty"><ClipboardCheck size={29} /><strong>No applications found</strong><span>{applications.length === 0 ? "No seller applications have been submitted yet." : "Try another search term or status filter."}</span></td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="nsa-table-footer">Showing {filteredApplications.length} of {applications.length} applications</div>
      </div>

      {selectedApplication && (
        <div className="nsa-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedApplication(null); }}>
          <section className="nsa-modal" role="dialog" aria-modal="true" aria-labelledby="nsa-modal-title">
            <div className="nsa-modal-heading">
              <div><span>APPLICATION DETAILS</span><h3 id="nsa-modal-title">{selectedApplication.shopName}</h3><p>{selectedApplication.id}</p></div>
              <button type="button" aria-label="Close details" onClick={() => setSelectedApplication(null)}><X size={19} /></button>
            </div>
            <div className="nsa-modal-status-row"><span>Application status</span><span className={`nsa-status ${selectedApplication.status}`}><span />{statusLabel(selectedApplication.status)}</span></div>
            <div className="nsa-detail-grid">
              <div><span><Store size={15} /> Store owner</span><strong>{selectedApplication.owner}</strong></div>
              <div><span><Mail size={15} /> Email address</span><strong>{selectedApplication.email}</strong></div>
              <div><span><Phone size={15} /> Phone number</span><strong>{selectedApplication.phone}</strong></div>
              <div><span><MapPin size={15} /> Store address</span><strong>{selectedApplication.address}</strong></div>
              <div><span><CalendarDays size={15} /> Applied on</span><strong>{formatDate(selectedApplication.appliedOn)}</strong></div>
              <div><span><ClipboardCheck size={15} /> Category</span><strong>{selectedApplication.category}</strong></div>
              <div><span><Clock3 size={15} /> Opening hours</span><strong>{selectedApplication.openingHours}</strong></div>
              <div><span><MapPin size={15} /> Delivery radius</span><strong>{selectedApplication.deliveryRadius} km</strong></div>
              <div><span><Store size={15} /> Business type</span><strong>{selectedApplication.businessType}</strong></div>
              <div><span><ClipboardCheck size={15} /> GST number</span><strong>{selectedApplication.gstNumber}</strong></div>
            </div>
            <div className="nsa-description"><strong>Store description</strong><p>{selectedApplication.description}</p></div>
            {selectedApplication.rejectionReason && <div className="nsa-description"><strong>Rejection reason</strong><p>{selectedApplication.rejectionReason}</p></div>}
            {selectedApplication.status === "pending" && <div className="nsa-modal-actions">
              <button type="button" className="nsa-modal-reject" onClick={() => updateStatus(selectedApplication, "rejected")} disabled={updatingId === selectedApplication.id}><X size={15} />Reject Application</button>
              <button type="button" className="nsa-modal-approve" onClick={() => updateStatus(selectedApplication, "approved")} disabled={updatingId === selectedApplication.id}><Check size={15} />Approve Shop</button>
            </div>}
          </section>
        </div>
      )}

      <p className="nsa-demo-note">Live mode: seller applications are loaded from the NearShop backend and approval changes are saved to MongoDB.</p>
    </section>
  );
}

export default Admin_ShopApprovals;

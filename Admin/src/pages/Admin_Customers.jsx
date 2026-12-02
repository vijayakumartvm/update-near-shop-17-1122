
import React, { useEffect, useMemo, useState } from "react";
import {
  Users,
  Search,
  CircleCheck,
  Ban,
  Eye,
  Mail,
  Phone,
  MapPin,
  CalendarDays,
  ShoppingCart,
  Wallet,
  X,
  UserCheck,
  Filter,
} from "lucide-react";
import "./Admin_Customers.css";

const API_URL = "http://localhost:5000/api/admin/customers";

function formatCurrency(value) {
  return `₹${Number(value || 0).toLocaleString("en-IN")}`;
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getInitials(name = "") {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase() || "CU";
}

const avatarColors = [
  "rose",
  "blue",
  "purple",
  "green",
  "orange",
  "teal",
];

function Admin_Customers() {
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);

  // Load real customers from MongoDB
  const fetchCustomers = async () => {
    try {
      setLoading(true);
      setNotice("");

      const token = localStorage.getItem("nearshopAdminToken");

      if (!token) {
        throw new Error("Admin login token not found. Please log in again.");
      }

      const response = await fetch(API_URL, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load customers");
      }

      setCustomers(data.customers || []);
    } catch (error) {
      console.error("Customer loading error:", error);
      setNotice(error.message || "Failed to load customers.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  // Customer statistics
  const counts = useMemo(() => {
    return {
      total: customers.length,

      active: customers.filter(
        (customer) => customer.isActive
      ).length,

      blocked: customers.filter(
        (customer) => !customer.isActive
      ).length,

      orders: customers.reduce(
        (sum, customer) => sum + Number(customer.orders || 0),
        0
      ),

      totalSpent: customers.reduce(
        (sum, customer) => sum + Number(customer.spent || 0),
        0
      ),
    };
  }, [customers]);

  // Search and filter
  const filteredCustomers = useMemo(() => {
    const query = search.trim().toLowerCase();

    return customers.filter((customer) => {
      const status = customer.isActive ? "Active" : "Blocked";

      const matchesStatus =
        statusFilter === "All" || statusFilter === status;

      const searchableText = [
        customer._id,
        customer.name,
        customer.email,
        customer.phone,
      ]
        .join(" ")
        .toLowerCase();

      return matchesStatus && searchableText.includes(query);
    });
  }, [customers, search, statusFilter]);

  // Block or reactivate customer in MongoDB
  const toggleCustomerStatus = async (customer) => {
    const nextStatus = !customer.isActive;

    const confirmed = window.confirm(
      `${nextStatus ? "Reactivate" : "Block"} ${customer.name}?`
    );

    if (!confirmed) return;

    try {
      setUpdatingId(customer._id);

      const token = localStorage.getItem("nearshopAdminToken");

      const response = await fetch(
        `${API_URL}/${customer._id}/status`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            isActive: nextStatus,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to update customer");
      }

      // Update the customer using the backend response
      setCustomers((current) =>
        current.map((item) =>
          item._id === customer._id
            ? { ...item, isActive: data.customer.isActive }
            : item
        )
      );

      setSelectedCustomer((current) =>
        current && current._id === customer._id
          ? { ...current, isActive: data.customer.isActive }
          : current
      );

      setNotice(
        `${customer.name} is now ${
          nextStatus ? "active" : "blocked"
        }.`
      );
    } catch (error) {
      console.error("Customer status error:", error);
      setNotice(error.message || "Could not update customer status.");
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <section className="nsc-page">
      <div className="nsc-heading">
        <div>
          <span className="nsc-eyebrow">MARKETPLACE MANAGEMENT</span>
          <h2>Customers</h2>
          <p>View customer accounts and monitor shopping activity.</p>
        </div>
      </div>

      {notice && (
        <div className="nsc-notice" role="status">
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

      {/* Customer statistics */}
      <div className="nsc-stats">
        <article className="nsc-stat-card">
          <span className="nsc-stat-icon total">
            <Users size={21} />
          </span>
          <div>
            <p>Total Customers</p>
            <h3>{counts.total.toLocaleString("en-IN")}</h3>
            <small>Real customer records</small>
          </div>
        </article>

        <article className="nsc-stat-card">
          <span className="nsc-stat-icon active">
            <UserCheck size={21} />
          </span>
          <div>
            <p>Active Customers</p>
            <h3>{counts.active.toLocaleString("en-IN")}</h3>
            <small>Accounts enabled</small>
          </div>
        </article>

        <article className="nsc-stat-card">
          <span className="nsc-stat-icon orders">
            <ShoppingCart size={21} />
          </span>
          <div>
            <p>Total Orders</p>
            <h3>{counts.orders.toLocaleString("en-IN")}</h3>
            <small>Non-cancelled orders</small>
          </div>
        </article>

        <article className="nsc-stat-card">
          <span className="nsc-stat-icon blocked">
            <Ban size={21} />
          </span>
          <div>
            <p>Blocked Accounts</p>
            <h3>{counts.blocked.toLocaleString("en-IN")}</h3>
            <small>Currently blocked</small>
          </div>
        </article>
      </div>

      {/* Customer directory */}
      <div className="nsc-panel">
        <div className="nsc-panel-heading">
          <div>
            <h3>Customer Directory</h3>
            <p>Search customer details and manage account status.</p>
          </div>

          <span className="nsc-count">
            {filteredCustomers.length} customers
          </span>
        </div>

        <div className="nsc-toolbar">
          <label className="nsc-search">
            <Search size={17} />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, email, phone or customer ID..."
              aria-label="Search customers"
            />
          </label>

          <label className="nsc-filter">
            <Filter size={15} />
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              aria-label="Filter customer status"
            >
              <option value="All">All statuses</option>
              <option value="Active">Active</option>
              <option value="Blocked">Blocked</option>
            </select>
          </label>
        </div>

        <div className="nsc-table-scroll">
          <table className="nsc-table">
            <thead>
              <tr>
                <th>CUSTOMER</th>
                <th>CONTACT DETAILS</th>
                <th>ORDERS</th>
                <th>TOTAL SPENT</th>
                <th>JOINED</th>
                <th>STATUS</th>
                <th>ACTIONS</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="nsc-empty">
                    Loading customers from MongoDB...
                  </td>
                </tr>
              ) : filteredCustomers.map((customer, index) => {
                const status = customer.isActive ? "Active" : "Blocked";
                const initials = getInitials(customer.name);
                const color = avatarColors[index % avatarColors.length];

                return (
                  <tr key={customer._id}>
                    <td>
                      <div className="nsc-customer-cell">
                        <span className={`nsc-avatar ${color}`}>
                          {initials}
                        </span>

                        <div>
                          <strong>{customer.name}</strong>
                          <small>{customer._id}</small>
                        </div>
                      </div>
                    </td>

                    <td>
                      <div className="nsc-contact-cell">
                        <span>{customer.email}</span>
                        <small>{customer.phone || "No phone number"}</small>
                      </div>
                    </td>

                    <td>{customer.orders || 0}</td>

                    <td className="nsc-money">
                      {formatCurrency(customer.spent)}
                    </td>

                    <td>{formatDate(customer.createdAt)}</td>

                    <td>
                      <span className={`nsc-status ${status.toLowerCase()}`}>
                        <span />
                        {status}
                      </span>
                    </td>

                    <td>
                      <div className="nsc-actions">
                        <button
                          type="button"
                          className="nsc-view-button"
                          onClick={() => setSelectedCustomer(customer)}
                          aria-label={`View ${customer.name}`}
                          title="View customer"
                        >
                          <Eye size={15} />
                        </button>

                        <button
                          type="button"
                          className={
                            customer.isActive
                              ? "nsc-block-button"
                              : "nsc-activate-button"
                          }
                          disabled={updatingId === customer._id}
                          onClick={() => toggleCustomerStatus(customer)}
                          aria-label={
                            customer.isActive
                              ? `Block ${customer.name}`
                              : `Reactivate ${customer.name}`
                          }
                          title={
                            customer.isActive
                              ? "Block customer"
                              : "Reactivate customer"
                          }
                        >
                          {customer.isActive ? (
                            <Ban size={15} />
                          ) : (
                            <UserCheck size={15} />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {!loading && filteredCustomers.length === 0 && (
                <tr>
                  <td colSpan={7} className="nsc-empty">
                    <Users size={28} />
                    <strong>No customers found</strong>
                    <span>Change your search or filter and try again.</span>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="nsc-table-footer">
          Showing {filteredCustomers.length} of {customers.length} customers
          <span>
            Total customer spending: {formatCurrency(counts.totalSpent)}
          </span>
        </div>
      </div>

      {/* Customer details popup */}
      {selectedCustomer && (
        <div
          className="nsc-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedCustomer(null);
            }
          }}
        >
          <section
            className="nsc-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="nsc-modal-title"
          >
            <div className="nsc-modal-heading">
              <span className="nsc-modal-avatar blue">
                {getInitials(selectedCustomer.name)}
              </span>

              <div>
                <h3 id="nsc-modal-title">{selectedCustomer.name}</h3>
                <p>{selectedCustomer._id}</p>
              </div>

              <button
                type="button"
                aria-label="Close customer details"
                onClick={() => setSelectedCustomer(null)}
              >
                <X size={19} />
              </button>
            </div>

            <div className="nsc-modal-status">
              <span>Account status</span>
              <span
                className={`nsc-status ${
                  selectedCustomer.isActive ? "active" : "blocked"
                }`}
              >
                <span />
                {selectedCustomer.isActive ? "Active" : "Blocked"}
              </span>
            </div>

            <div className="nsc-detail-list">
              <div>
                <Mail size={17} />
                <span>
                  <small>Email address</small>
                  <strong>{selectedCustomer.email}</strong>
                </span>
              </div>

              <div>
                <Phone size={17} />
                <span>
                  <small>Phone number</small>
                  <strong>{selectedCustomer.phone || "Not provided"}</strong>
                </span>
              </div>

              <div>
                <MapPin size={17} />
                <span>
                  <small>Location</small>
                  <strong>Not available in customer profile</strong>
                </span>
              </div>

              <div>
                <CalendarDays size={17} />
                <span>
                  <small>Joined on</small>
                  <strong>{formatDate(selectedCustomer.createdAt)}</strong>
                </span>
              </div>
            </div>

            <div className="nsc-modal-metrics">
              <div>
                <ShoppingCart size={18} />
                <small>Total orders</small>
                <strong>{selectedCustomer.orders || 0}</strong>
              </div>

              <div>
                <Wallet size={18} />
                <small>Total spending</small>
                <strong>{formatCurrency(selectedCustomer.spent)}</strong>
              </div>
            </div>

            <button
              type="button"
              className={
                selectedCustomer.isActive
                  ? "nsc-modal-block"
                  : "nsc-modal-activate"
              }
              disabled={updatingId === selectedCustomer._id}
              onClick={() => toggleCustomerStatus(selectedCustomer)}
            >
              {selectedCustomer.isActive ? (
                <>
                  <Ban size={16} /> Block Customer
                </>
              ) : (
                <>
                  <UserCheck size={16} /> Reactivate Customer
                </>
              )}
            </button>
          </section>
        </div>
      )}

      <p className="nsc-demo-note">
        Customer records are loaded from your NearShop backend and MongoDB.
        Account status changes are saved to the database.
      </p>
    </section>
  );
}

export default Admin_Customers;

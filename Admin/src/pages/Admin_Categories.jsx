
import React, { useEffect, useMemo, useState } from "react";
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  X,
  Tags,
  Package,
  CheckCircle2,
  Eye,
  EyeOff,
  RefreshCw,
  Image as ImageIcon,
} from "lucide-react";

import "./Admin_Categories.css";

import vegetablesImage from "../assets/images/categories/fresh-vegetables.jpg";
import fruitsImage from "../assets/images/categories/fresh-fruits.jpg";
import dairyImage from "../assets/images/categories/dairy-eggs.jpg";
import grainsImage from "../assets/images/categories/rice-grains.jpg";
import snacksImage from "../assets/images/categories/snacks.jpg";
import beveragesImage from "../assets/images/categories/beverages.jpg";

const API_URL = "http://localhost:5000/api";
const BACKEND_URL = "http://localhost:5000";

const imageOptions = [
  { label: "Fresh Vegetables", value: vegetablesImage, emoji: "🥦", color: "#e9f8ec" },
  { label: "Fresh Fruits", value: fruitsImage, emoji: "🍎", color: "#fff0e9" },
  { label: "Dairy & Eggs", value: dairyImage, emoji: "🥛", color: "#e9f3ff" },
  { label: "Rice & Grains", value: grainsImage, emoji: "🌾", color: "#fff7df" },
  { label: "Snacks", value: snacksImage, emoji: "🍪", color: "#f7eaff" },
  { label: "Beverages", value: beveragesImage, emoji: "🥤", color: "#e5f8f7" },
];

const emptyForm = {
  name: "",
  slug: "",
  description: "",
  icon: "🛒",
  image: vegetablesImage,
  color: "#e9f8ec",
  status: "Active",
};

function createSlug(value = "") {
  return value
    .toLowerCase()
    .trim()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function getImageUrl(image) {
  if (!image) return vegetablesImage;

  if (
    image.startsWith("http://") ||
    image.startsWith("https://") ||
    image.startsWith("data:")
  ) {
    return image;
  }

  return `${BACKEND_URL}${image.startsWith("/") ? "" : "/"}${image}`;
}

export default function Admin_Categories() {
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState("");

  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const [loading, setLoading] = useState(false);

  // LOAD REAL CATEGORIES FROM MONGODB
  async function fetchCategories() {
    try {
      setLoading(true);

      const token = localStorage.getItem("nearshopAdminToken");

      if (!token) {
        throw new Error("Admin login expired. Please login again.");
      }

      const response = await fetch(`${API_URL}/categories/admin/all`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to load categories.");
      }

      const categoryList = (data.categories || []).map((category) => ({
        ...category,
        id: category._id,
        slug: category.slug || "",
        status: category.isActive ? "Active" : "Inactive",
        image: getImageUrl(category.image),
        products: Number(category.products || 0),
        color: "#e9f8ec",
      }));

      setCategories(categoryList);
      setFormError("");
    } catch (error) {
      console.error("Category loading error:", error);
      setFormError(error.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchCategories();
  }, []);

  const filteredCategories = useMemo(() => {
    const query = search.trim().toLowerCase();

    return categories.filter((category) => {
      const matchesSearch =
        (category.name || "").toLowerCase().includes(query) ||
        (category.slug || "").toLowerCase().includes(query) ||
        (category.description || "").toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === "All" || category.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [categories, search, statusFilter]);

  const activeCount = categories.filter(
    (category) => category.status === "Active"
  ).length;

  const inactiveCount = categories.filter(
    (category) => category.status === "Inactive"
  ).length;

  const productCount = categories.reduce(
    (total, category) => total + Number(category.products || 0),
    0
  );

  function openAddModal() {
    setEditingId(null);
    setForm({ ...emptyForm });
    setImageFile(null);
    setImagePreview("");
    setFormError("");
    setModalOpen(true);
  }

  function openEditModal(category) {
    setEditingId(category.id);

    setForm({
      name: category.name || "",
      slug: category.slug || "",
      description: category.description || "",
      icon: category.icon || "🛒",
      image: vegetablesImage,
      color: category.color || "#e9f8ec",
      status: category.status || "Active",
    });

    setImageFile(null);
    setImagePreview(category.image || "");
    setFormError("");
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setEditingId(null);
    setForm({ ...emptyForm });
    setImageFile(null);
    setImagePreview("");
    setFormError("");
  }

  function handleNameChange(value) {
    setForm((previous) => ({
      ...previous,
      name: value,
      slug: editingId ? previous.slug : createSlug(value),
    }));
  }

  function handleImageChange(value) {
    const selectedImage = imageOptions.find(
      (item) => item.value === value
    );

    setForm((previous) => ({
      ...previous,
      image: value,
      icon: selectedImage?.emoji || previous.icon,
      color: selectedImage?.color || previous.color,
    }));

    // This selection is a preview. Upload a file to save an image
    // that the backend can serve.
    if (!imageFile) {
      setImagePreview(value);
    }
  }

  function handleFileChange(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
      setFormError("Please select a JPG, PNG or WEBP image.");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setFormError("Image size must be less than 5 MB.");
      event.target.value = "";
      return;
    }

    setFormError("");
    setImageFile(file);

    if (imagePreview.startsWith("blob:")) {
      URL.revokeObjectURL(imagePreview);
    }

    setImagePreview(URL.createObjectURL(file));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    try {
      setFormError("");

      const name = form.name.trim();
      const slug = createSlug(form.slug);

      if (!name) {
        setFormError("Please enter a category name.");
        return;
      }

      if (!slug) {
        setFormError("Please enter a valid category URL.");
        return;
      }

      if (!editingId && !imageFile) {
        setFormError("Please upload a category photo.");
        return;
      }

      const token = localStorage.getItem("nearshopAdminToken");

      if (!token) {
        setFormError("Admin login expired. Please login again.");
        return;
      }

      const isEditing = editingId !== null;
      const formData = new FormData();

      formData.append("name", name);
      formData.append("slug", slug);
      formData.append("description", form.description);
      formData.append("icon", form.icon);
      formData.append("isActive", String(form.status === "Active"));

      if (imageFile) {
        formData.append("image", imageFile);
      }

      const response = await fetch(
        isEditing
          ? `${API_URL}/categories/${editingId}`
          : `${API_URL}/categories`,
        {
          method: isEditing ? "PUT" : "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
          body: formData,
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to save category.");
      }

      alert(
        isEditing
          ? "Category updated successfully!"
          : "Category added successfully!"
      );

      closeModal();
      await fetchCategories();
    } catch (error) {
      console.error("Category save error:", error);
      setFormError(error.message);
    }
  }

  async function toggleStatus(id) {
    try {
      const category = categories.find((item) => item.id === id);
      if (!category) return;

      const newStatus = category.status !== "Active";
      const token = localStorage.getItem("nearshopAdminToken");

      if (!token) {
        throw new Error("Admin login expired. Please login again.");
      }

      const response = await fetch(`${API_URL}/categories/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          isActive: newStatus,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to update category.");
      }

      setCategories((previous) =>
        previous.map((item) =>
          item.id === id
            ? {
                ...item,
                status: newStatus ? "Active" : "Inactive",
              }
            : item
        )
      );

      alert(
        newStatus
          ? "Category activated successfully!"
          : "Category disabled successfully!"
      );
    } catch (error) {
      console.error("Category status error:", error);
      alert(error.message);
    }
  }

  async function deleteCategory(category) {
    const confirmed = window.confirm(
      `Are you sure you want to deactivate "${category.name}"?`
    );

    if (!confirmed) return;

    try {
      const token = localStorage.getItem("nearshopAdminToken");

      if (!token) {
        throw new Error("Admin login expired. Please login again.");
      }

      const response = await fetch(
        `${API_URL}/categories/${category.id}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to deactivate category.");
      }

      // Backend performs soft deletion, so keep the category visible.
      setCategories((previous) =>
        previous.map((item) =>
          item.id === category.id
            ? { ...item, status: "Inactive" }
            : item
        )
      );

      alert(data.message || "Category deactivated successfully!");
    } catch (error) {
      console.error("Category delete error:", error);
      alert(error.message);
    }
  }

  return (
    <div className="acat-page">
      <div className="acat-heading">
        <div>
          <p className="acat-eyebrow">CATALOG MANAGEMENT</p>
          <h1>Categories</h1>
          <p className="acat-subtitle">
            Organize grocery products into clear categories.
          </p>
        </div>

        <div className="acat-heading-actions">
          <button
            className="acat-reset-btn"
            onClick={fetchCategories}
            type="button"
            disabled={loading}
          >
            <RefreshCw size={16} />
            {loading ? "Refreshing..." : "Refresh"}
          </button>

          <button
            className="acat-primary-btn"
            onClick={openAddModal}
            type="button"
          >
            <Plus size={18} />
            Add category
          </button>
        </div>
      </div>

      <div className="acat-stat-grid">
        <div className="acat-stat-card">
          <div className="acat-stat-icon acat-icon-green">
            <Tags size={21} />
          </div>
          <div>
            <p>Total categories</p>
            <h2>{categories.length}</h2>
            <span>All catalog categories</span>
          </div>
        </div>

        <div className="acat-stat-card">
          <div className="acat-stat-icon acat-icon-blue">
            <CheckCircle2 size={21} />
          </div>
          <div>
            <p>Active categories</p>
            <h2>{activeCount}</h2>
            <span>Currently enabled</span>
          </div>
        </div>

        <div className="acat-stat-card">
          <div className="acat-stat-icon acat-icon-orange">
            <EyeOff size={21} />
          </div>
          <div>
            <p>Inactive categories</p>
            <h2>{inactiveCount}</h2>
            <span>Currently disabled</span>
          </div>
        </div>

        <div className="acat-stat-card">
          <div className="acat-stat-icon acat-icon-purple">
            <Package size={21} />
          </div>
          <div>
            <p>Total products</p>
            <h2>{productCount}</h2>
            <span>Across all categories</span>
          </div>
        </div>
      </div>

      <section className="acat-panel">
        <div className="acat-panel-header">
          <div>
            <h2>All categories</h2>
            <p>Manage the categories shown in your marketplace.</p>
          </div>

          <span className="acat-total-pill">
            {filteredCategories.length} shown
          </span>
        </div>

        <div className="acat-toolbar">
          <div className="acat-search">
            <Search size={18} />
            <input
              type="search"
              placeholder="Search categories..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Search categories"
            />
          </div>

          <select
            className="acat-filter"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            aria-label="Filter by status"
          >
            <option value="All">All statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
        </div>

        {formError && !modalOpen && (
          <p className="acat-form-error" role="alert">
            {formError}
          </p>
        )}

        <div className="acat-category-grid">
          {filteredCategories.map((category) => (
            <article className="acat-category-card" key={category.id}>
              <div className="acat-card-top">
                <div
                  className="acat-category-photo"
                  style={{ backgroundColor: category.color }}
                >
                  <span className="acat-category-fallback">
                    {category.icon}
                  </span>

                  <img
                    src={category.image || vegetablesImage}
                    alt={`${category.name} groceries`}
                    loading="lazy"
                    onError={(event) => {
                      event.currentTarget.style.display = "none";
                    }}
                  />
                </div>

                <span
                  className={`acat-status ${
                    category.status === "Active"
                      ? "acat-status-active"
                      : "acat-status-inactive"
                  }`}
                >
                  <span className="acat-status-dot" />
                  {category.status}
                </span>
              </div>

              <h3>{category.name}</h3>
              <p className="acat-slug">/{category.slug}</p>

              <p className="acat-description">
                {category.description || "No description added."}
              </p>

              <div className="acat-card-products">
                <Package size={17} />
                <span>
                  <strong>{category.products || 0}</strong> products
                </span>
              </div>

              <div className="acat-card-actions">
                <button
                  className="acat-action-btn"
                  type="button"
                  onClick={() => openEditModal(category)}
                  title="Edit category"
                >
                  <Pencil size={15} />
                  Edit
                </button>

                <button
                  className="acat-action-btn"
                  type="button"
                  onClick={() => toggleStatus(category.id)}
                  title="Change category status"
                >
                  {category.status === "Active" ? (
                    <EyeOff size={15} />
                  ) : (
                    <Eye size={15} />
                  )}
                  {category.status === "Active" ? "Disable" : "Enable"}
                </button>

                <button
                  className="acat-delete-btn"
                  type="button"
                  onClick={() => deleteCategory(category)}
                  title="Deactivate category"
                  aria-label={`Deactivate ${category.name}`}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </article>
          ))}

          {filteredCategories.length === 0 && (
            <div className="acat-empty-state">
              <div className="acat-empty-icon">
                <Tags size={28} />
              </div>
              <h3>No categories found</h3>
              <p>Try changing your search or status filter.</p>
              <button
                type="button"
                className="acat-primary-btn"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("All");
                }}
              >
                Clear filters
              </button>
            </div>
          )}
        </div>
      </section>

      {modalOpen && (
        <div
          className="acat-modal-backdrop"
          onMouseDown={closeModal}
        >
          <section
            className="acat-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="acat-modal-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="acat-modal-header">
              <div>
                <p className="acat-eyebrow">CATEGORY SETTINGS</p>
                <h2 id="acat-modal-title">
                  {editingId !== null ? "Edit category" : "Add category"}
                </h2>
              </div>

              <button
                className="acat-modal-close"
                type="button"
                onClick={closeModal}
                aria-label="Close modal"
              >
                <X size={20} />
              </button>
            </div>

            <form className="acat-form" onSubmit={handleSubmit}>
              <label className="acat-field">
                <span>Category name *</span>
                <input
                  type="text"
                  value={form.name}
                  onChange={(event) => handleNameChange(event.target.value)}
                  placeholder="Example: Fresh Vegetables"
                  maxLength={60}
                  required
                />
              </label>

              <label className="acat-field">
                <span>Category URL *</span>
                <input
                  value={form.slug}
                  onChange={(event) =>
                    setForm((previous) => ({
                      ...previous,
                      slug: createSlug(event.target.value),
                    }))
                  }
                  placeholder="fresh-vegetables"
                  required
                />
                <small>Use a unique URL-friendly category name.</small>
              </label>

              <label className="acat-field">
                <span>Upload category photo {!editingId && "*"}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                />
                <small>JPG, PNG or WEBP. Maximum size: 5 MB.</small>
              </label>

              <label className="acat-field">
                <span>Description</span>
                <textarea
                  value={form.description}
                  onChange={(event) =>
                    setForm((previous) => ({
                      ...previous,
                      description: event.target.value,
                    }))
                  }
                  placeholder="Write a short category description..."
                  rows={3}
                  maxLength={180}
                />
              </label>

              <label className="acat-field">
                <span>Choose preview image</span>
                <select
                  value={form.image}
                  onChange={(event) => handleImageChange(event.target.value)}
                >
                  {imageOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.emoji} {option.label}
                    </option>
                  ))}
                </select>
                <small>
                  To save a new category image, upload the actual image file above.
                </small>
              </label>

              <div className="acat-image-preview">
                <img
                  src={imagePreview || form.image}
                  alt="Selected category preview"
                  onError={(event) => {
                    event.currentTarget.style.display = "none";
                  }}
                />
                <div>
                  <ImageIcon size={17} />
                  <span>Selected category image</span>
                </div>
              </div>

              <div className="acat-form-row">
                <label className="acat-field">
                  <span>Category emoji</span>
                  <select
                    value={form.icon}
                    onChange={(event) =>
                      setForm((previous) => ({
                        ...previous,
                        icon: event.target.value,
                      }))
                    }
                  >
                    <option value="🛒">🛒 Grocery</option>
                    <option value="🥦">🥦 Vegetables</option>
                    <option value="🍎">🍎 Fruits</option>
                    <option value="🥛">🥛 Dairy</option>
                    <option value="🌾">🌾 Grains</option>
                    <option value="🍞">🍞 Bakery</option>
                    <option value="🍪">🍪 Snacks</option>
                    <option value="🥤">🥤 Beverages</option>
                    <option value="🧼">🧼 Household</option>
                    <option value="🌿">🌿 Organic</option>
                  </select>
                </label>

                <label className="acat-field">
                  <span>Background color</span>
                  <select
                    value={form.color}
                    onChange={(event) =>
                      setForm((previous) => ({
                        ...previous,
                        color: event.target.value,
                      }))
                    }
                  >
                    <option value="#e9f8ec">Soft green</option>
                    <option value="#fff0e9">Soft peach</option>
                    <option value="#e9f3ff">Soft blue</option>
                    <option value="#fff7df">Soft yellow</option>
                    <option value="#f7eaff">Soft purple</option>
                    <option value="#e5f8f7">Soft teal</option>
                  </select>
                </label>
              </div>

              <label className="acat-field">
                <span>Status</span>
                <select
                  value={form.status}
                  onChange={(event) =>
                    setForm((previous) => ({
                      ...previous,
                      status: event.target.value,
                    }))
                  }
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </label>

              {formError && (
                <p className="acat-form-error" role="alert">
                  {formError}
                </p>
              )}

              <div className="acat-form-actions">
                <button
                  type="button"
                  className="acat-cancel-btn"
                  onClick={closeModal}
                >
                  Cancel
                </button>

                <button type="submit" className="acat-primary-btn">
                  {editingId !== null ? "Save changes" : "Create category"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}

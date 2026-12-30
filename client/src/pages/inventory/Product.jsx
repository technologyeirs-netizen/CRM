import React, { useEffect, useState, useMemo, useCallback } from "react";
import {
  FiPlus,
  FiEdit2,
  FiTrash2,
  FiSave,
  FiX,
  FiUploadCloud,
  FiPackage,
  FiTool,
  FiSearch,
  FiMapPin,
  FiTag,
  FiRefreshCw,
} from "react-icons/fi";
import toast from "react-hot-toast";
import Spinner from "../../components/common/Spinner";
import Modal from "../../components/common/Modal";
import DataTable from "../../components/common/DataTable";
import { productService } from "../../services/productService";
import { b2cServiceService } from "../../services/b2cServiceService";
import { godownService } from "../../services/godownService";
import { categoryService } from "../../services/categoryService";
import { subCategoryService } from "../../services/subCategoryService";

const GST_OPTIONS = [
  { label: "Not Specified", value: "", rate: 0 },
  { label: "GST 0% (0%)", value: "GST 0%", rate: 0 },
  { label: "GST 5% (5%)", value: "GST 5%", rate: 5 },
  { label: "GST 12% (12%)", value: "GST 12%", rate: 12 },
  { label: "GST 18% (18%)", value: "GST 18%", rate: 18 },
  { label: "GST 28% (28%)", value: "GST 28%", rate: 28 },
  { label: "Exempt (0%)", value: "Exempt", rate: 0 },
  { label: "Nil Rated (0%)", value: "Nil Rated", rate: 0 },
  { label: "Non-GST (0%)", value: "Non-GST", rate: 0 },
];

const PRODUCT_UNITS = ["PCS", "Nos", "Set", "Box", "Meter", "Sq. Ft", "Kg", "Pump Plate"];
const SERVICE_UNITS = ["Service", "Job", "Visit", "Month", "Year", "Sq. Ft"];

const initialProductForm = {
  productName: "",
  hsn: "",
  sku: "",
  serialNumber: "",
  category: "",
  subCategory: "",
  brand: "",
  description: "",
  modelNo: "",
  images: [],
  price: 0,
  stock: 0,
  isFeatured: false,
  discount: 0,
  gstClassification: "GST 18%",
  gstTaxRate: 18,
  godown: "",
  measuringUnit: "PCS",
};

const initialServiceForm = {
  name: "",
  description: "",
  price: 0,
  sacCode: "",
  category: "",
  serviceType: "Installation & Support",
  gstClassification: "GST 18%",
  gstTaxRate: 18,
  measuringUnit: "Service",
  image: "",
  isActive: true,
};

export default function Product() {
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("products"); // "products" | "services"
  const [products, setProducts] = useState([]);
  const [services, setServices] = useState([]);
  const [godowns, setGodowns] = useState([]);
  const [categories, setCategories] = useState([]);
  const [subCategories, setSubCategories] = useState([]);

  // Filters
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [godownFilter, setGodownFilter] = useState("");
  const [gstFilter, setGstFilter] = useState("");

  // Product Modal State
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProductId, setEditingProductId] = useState(null);
  const [productForm, setProductForm] = useState(initialProductForm);
  const [savingProduct, setSavingProduct] = useState(false);

  // Service Modal State
  const [showServiceModal, setShowServiceModal] = useState(false);
  const [editingServiceId, setEditingServiceId] = useState(null);
  const [serviceForm, setServiceForm] = useState(initialServiceForm);
  const [savingService, setSavingService] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [pRes, sRes, gRes, cRes, scRes] = await Promise.allSettled([
        productService.getAll({ page: 1, limit: 500 }),
        b2cServiceService.getAll(),
        godownService.getAll({ page: 1, limit: 200 }),
        categoryService.getAll({ page: 1, limit: 500 }),
        subCategoryService.getAll({ page: 1, limit: 500 }),
      ]);

      setProducts(
        pRes.status === "fulfilled" ? pRes.value?.data?.products || [] : []
      );
      setServices(
        sRes.status === "fulfilled" ? sRes.value?.data?.services || [] : []
      );
      setGodowns(
        gRes.status === "fulfilled" ? gRes.value?.data?.godowns || [] : []
      );
      setCategories(
        cRes.status === "fulfilled" ? cRes.value?.data?.categories || [] : []
      );
      setSubCategories(
        scRes.status === "fulfilled"
          ? scRes.value?.data?.subcategories || scRes.value?.data?.data || []
          : []
      );
    } catch (error) {
      console.error(error);
      toast.error("Failed to load inventory catalog");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const filteredSubCategories = useMemo(() => {
    if (!productForm.category) return [];
    return subCategories.filter(
      (sub) =>
        sub.category?._id === productForm.category ||
        sub.category === productForm.category
    );
  }, [productForm.category, subCategories]);

  // Summary metrics
  const summary = useMemo(() => {
    const lowStock = products.filter((p) => Number(p.stock || 0) <= 5).length;
    const totalUnits = products.reduce((acc, p) => acc + Number(p.stock || 0), 0);
    return {
      totalProducts: products.length,
      totalServices: services.length,
      lowStock,
      totalUnits,
    };
  }, [products, services]);

  const filteredProducts = useMemo(() => {
    const s = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter) {
        const cid = typeof p.category === "object" ? p.category?._id : p.category;
        if (cid !== categoryFilter) return false;
      }
      if (godownFilter) {
        const gid = typeof p.godown === "object" ? p.godown?._id : p.godown;
        if (gid !== godownFilter) return false;
      }
      if (gstFilter && p.gstClassification !== gstFilter) return false;
      if (s) {
        const hay = `${p.productName || ""} ${p.brand || ""} ${p.modelNo || ""} ${
          p.hsn || ""
        } ${p.serialNumber || ""} ${p.sku || ""} ${p.godownName || ""}`.toLowerCase();
        if (!hay.includes(s)) return false;
      }
      return true;
    });
  }, [products, search, categoryFilter, godownFilter, gstFilter]);

  const filteredServices = useMemo(() => {
    const s = search.trim().toLowerCase();
    return services.filter((srv) => {
      if (categoryFilter) {
        const cid = typeof srv.category === "object" ? srv.category?._id : srv.category;
        if (cid !== categoryFilter) return false;
      }
      if (gstFilter && srv.gstClassification !== gstFilter) return false;
      if (s) {
        const hay = `${srv.name || ""} ${srv.description || ""} ${
          srv.sacCode || ""
        } ${srv.serviceType || ""}`.toLowerCase();
        if (!hay.includes(s)) return false;
      }
      return true;
    });
  }, [services, search, categoryFilter, gstFilter]);

  // Product modal handlers
  const openCreateProduct = () => {
    setEditingProductId(null);
    setProductForm({
      ...initialProductForm,
      godown: godowns[0]?._id || "",
    });
    setShowProductModal(true);
  };

  const openEditProduct = (item) => {
    const categoryId =
      typeof item.category === "object" ? item.category?._id : item.category;
    const godownId =
      typeof item.godown === "object" ? item.godown?._id : item.godown;
    const matchedSubCategory = subCategories.find(
      (sub) =>
        (sub.category?._id || sub.category) === categoryId &&
        sub.name === item.subcategory
    );

    setEditingProductId(item._id);
    setProductForm({
      productName: item.productName || "",
      hsn: item.hsn || "",
      sku: item.sku || "",
      serialNumber: item.serialNumber || "",
      category: categoryId || "",
      subCategory: matchedSubCategory?._id || "",
      brand: item.brand || "",
      description: item.description || "",
      modelNo: item.modelNo || "",
      images: item.images || [],
      price: item.price || 0,
      stock: item.stock || 0,
      discount: item.discount || 0,
      isFeatured: item.isFeatured || false,
      gstClassification: item.gstClassification || "",
      gstTaxRate: Number(item.gstTaxRate || 0),
      godown: godownId || "",
      measuringUnit: item.measuringUnit || "PCS",
    });
    setShowProductModal(true);
  };

  const handleGenerateSerial = async () => {
    try {
      const { data } = await productService.generateSerial();
      if (data?.serialNumber) {
        setProductForm((prev) => ({ ...prev, serialNumber: data.serialNumber }));
      }
    } catch {
      toast.error("Failed to generate serial number");
    }
  };

  const handleProductImages = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length + productForm.images.length > 5) {
      return toast.error("Maximum 5 images allowed");
    }
    const readers = files.map(
      (file) =>
        new Promise((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.readAsDataURL(file);
        })
    );
    Promise.all(readers).then((imgs) => {
      setProductForm((p) => ({ ...p, images: [...p.images, ...imgs] }));
    });
  };

  const saveProduct = async (e) => {
    e.preventDefault();
    if (!productForm.productName.trim()) return toast.error("Product name is required");
    if (!productForm.category) return toast.error("Category is required");
    if (!productForm.description.trim()) return toast.error("Description is required");

    const selectedSubCategory = filteredSubCategories.find(
      (sub) => sub._id === productForm.subCategory
    );

    const payload = {
      productName: productForm.productName.trim(),
      hsn: productForm.hsn,
      sku: productForm.sku,
      serialNumber: productForm.serialNumber,
      category: productForm.category,
      subcategory: selectedSubCategory?.name || "",
      brand: productForm.brand,
      description: productForm.description,
      modelNo: productForm.modelNo,
      images: productForm.images,
      price: Number(productForm.price) || 0,
      stock: Number(productForm.stock) || 0,
      discount: Number(productForm.discount) || 0,
      isFeatured: productForm.isFeatured,
      gstClassification: productForm.gstClassification,
      gstTaxRate: Number(productForm.gstTaxRate) || 0,
      godown: productForm.godown || null,
      measuringUnit: productForm.measuringUnit || "PCS",
    };

    try {
      setSavingProduct(true);
      if (editingProductId) {
        await productService.update(editingProductId, payload);
        toast.success("Product updated successfully");
      } else {
        await productService.create(payload);
        toast.success("Product created successfully");
      }
      setShowProductModal(false);
      loadAll();
    } catch (error) {
      toast.error(error?.response?.data?.message || "Failed to save product");
    } finally {
      setSavingProduct(false);
    }
  };

  const deleteProduct = async (id, name) => {
    if (!window.confirm(`Delete product "${name}"? This also removes it from the website catalog.`)) return;
    try {
      await productService.delete(id);
      toast.success("Product deleted");
      loadAll();
    } catch (error) {
      toast.error(error?.response?.data?.message || "Delete failed");
    }
  };

  // Service modal handlers
  const openCreateService = () => {
    setEditingServiceId(null);
    setServiceForm(initialServiceForm);
    setShowServiceModal(true);
  };

  const openEditService = (srv) => {
    const categoryId =
      typeof srv.category === "object" ? srv.category?._id : srv.category;
    setEditingServiceId(srv._id);
    setServiceForm({
      name: srv.name || "",
      description: srv.description || "",
      price: Number(srv.price || 0),
      sacCode: srv.sacCode || "",
      category: categoryId || "",
      serviceType: srv.serviceType || "Installation & Support",
      gstClassification: srv.gstClassification || "",
      gstTaxRate: Number(srv.gstTaxRate || 0),
      measuringUnit: srv.measuringUnit || "Service",
      image: srv.image || "",
      isActive: srv.isActive !== false,
    });
    setShowServiceModal(true);
  };

  const handleServiceImage = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setServiceForm((p) => ({ ...p, image: reader.result }));
    reader.readAsDataURL(file);
  };

  const saveService = async (e) => {
    e.preventDefault();
    if (!serviceForm.name.trim()) return toast.error("Service name is required");
    if (!serviceForm.description.trim()) return toast.error("Description is required");

    const payload = {
      ...serviceForm,
      name: serviceForm.name.trim(),
      description: serviceForm.description.trim(),
      price: Number(serviceForm.price) || 0,
      gstTaxRate: Number(serviceForm.gstTaxRate) || 0,
      category: serviceForm.category || null,
    };

    try {
      setSavingService(true);
      if (editingServiceId) {
        await b2cServiceService.update(editingServiceId, payload);
        toast.success("Service updated successfully");
      } else {
        await b2cServiceService.create(payload);
        toast.success("Service created successfully");
      }
      setShowServiceModal(false);
      loadAll();
    } catch (error) {
      toast.error(error?.response?.data?.message || "Failed to save service");
    } finally {
      setSavingService(false);
    }
  };

  const deleteService = async (id, name) => {
    if (!window.confirm(`Delete service "${name}"?`)) return;
    try {
      await b2cServiceService.delete(id);
      toast.success("Service deleted");
      loadAll();
    } catch (error) {
      toast.error(error?.response?.data?.message || "Delete failed");
    }
  };

  const productColumns = useMemo(
    () => [
      {
        key: "productName",
        label: "Product Details",
        accessor: (p) => p.productName || "",
        render: (p) => (
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden shrink-0">
              {p.images?.[0] ? (
                <img
                  src={p.images[0]}
                  alt={p.productName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <FiPackage className="text-slate-400" size={16} />
              )}
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-slate-900">{p.productName}</div>
              <div className="text-xs text-slate-500">
                {p.hsn ? `HSN: ${p.hsn}` : "No HSN"}
                {p.modelNo ? ` • M/N: ${p.modelNo}` : ""}
              </div>
            </div>
          </div>
        ),
      },
      {
        key: "category",
        label: "Category / Brand",
        accessor: (p) =>
          `${typeof p.category === "object" ? p.category?.name : p.category || "Uncategorized"} ${p.brand || ""}`.trim(),
        render: (p) => (
          <div>
            <span className="inline-block px-2 py-0.5 rounded-md text-xs font-medium bg-indigo-50 text-indigo-700">
              {typeof p.category === "object"
                ? p.category?.name
                : p.category || "Uncategorized"}
            </span>
            <div className="text-xs text-slate-500 mt-0.5">{p.brand || "—"}</div>
          </div>
        ),
      },
      {
        key: "serialNumber",
        label: "Serial / SKU",
        accessor: (p) => `${p.serialNumber || ""} ${p.sku || ""}`.trim(),
        render: (p) => (
          <div className="text-xs">
            {p.serialNumber ? (
              <div className="font-mono font-semibold text-slate-800">S/N: {p.serialNumber}</div>
            ) : (
              <span className="text-slate-400">No S/N</span>
            )}
            {p.sku && <div className="text-slate-500">SKU: {p.sku}</div>}
          </div>
        ),
      },
      {
        key: "godown",
        label: "Godown",
        accessor: (p) => p.godown?.name || p.godownName || "Unassigned",
        render: (p) =>
          p.godown?.name || p.godownName ? (
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-xs font-medium whitespace-nowrap">
              <FiMapPin size={11} />
              {p.godown?.name || p.godownName}
            </span>
          ) : (
            <span className="text-xs text-slate-400">Unassigned</span>
          ),
      },
      {
        key: "gst",
        label: "GST",
        accessor: (p) => p.gstClassification || `${p.gstTaxRate || 0}%`,
        render: (p) => (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold whitespace-nowrap">
            <FiTag size={11} />
            {p.gstClassification || `${p.gstTaxRate || 0}%`}
          </span>
        ),
      },
      {
        key: "price",
        label: "Price",
        accessor: (p) => Number(p.price || 0),
        render: (p) => (
          <div>
            <div className="font-semibold text-slate-900 tabular-nums">
              ₹{Number(p.price || 0).toLocaleString("en-IN")}
            </div>
            {p.discount > 0 && (
              <span className="text-[11px] font-semibold text-emerald-600">-{p.discount}% off</span>
            )}
          </div>
        ),
      },
      {
        key: "stock",
        label: "Stock",
        accessor: (p) => Number(p.stock || 0),
        render: (p) => (
          <span
            className={`inline-flex items-center font-semibold text-xs px-2.5 py-1 rounded-full whitespace-nowrap ${
              p.stock > 5
                ? "bg-emerald-50 text-emerald-700"
                : p.stock > 0
                ? "bg-amber-50 text-amber-700"
                : "bg-rose-50 text-rose-700"
            }`}
          >
            {p.stock || 0} {p.measuringUnit || "PCS"}
          </span>
        ),
      },
      {
        key: "actions",
        label: "Actions",
        filterable: false,
        sortable: false,
        align: "right",
        render: (p) => (
          <div className="inline-flex gap-1.5" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => openEditProduct(p)}
              className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-indigo-50 hover:text-indigo-600"
              title="Edit Product"
            >
              <FiEdit2 size={14} />
            </button>
            <button
              type="button"
              onClick={() => deleteProduct(p._id, p.productName)}
              className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-rose-50 hover:text-rose-600"
              title="Delete Product"
            >
              <FiTrash2 size={14} />
            </button>
          </div>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [godowns, categories, subCategories]
  );

  const serviceColumns = useMemo(
    () => [
      {
        key: "name",
        label: "Service Name",
        accessor: (s) => s.name || "",
        render: (s) => (
          <div>
            <div className="font-semibold text-slate-900">{s.name}</div>
            <div className="text-xs text-slate-500 line-clamp-1 max-w-md">{s.description}</div>
          </div>
        ),
      },
      {
        key: "serviceType",
        label: "Type / Category",
        accessor: (s) => `${s.serviceType || "Service"} ${s.category?.name || ""}`.trim(),
        render: (s) => (
          <div className="text-xs">
            <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-medium">
              {s.serviceType || "Service"}
            </span>
            {s.category?.name && <div className="text-slate-500 mt-0.5">{s.category.name}</div>}
          </div>
        ),
      },
      {
        key: "sacCode",
        label: "SAC Code",
        accessor: (s) => s.sacCode || "—",
      },
      {
        key: "gst",
        label: "GST",
        accessor: (s) => s.gstClassification || `${s.gstTaxRate || 0}%`,
        render: (s) => (
          <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-xs font-semibold">
            {s.gstClassification || `${s.gstTaxRate || 0}%`}
          </span>
        ),
      },
      {
        key: "price",
        label: "Rate / Unit",
        accessor: (s) => Number(s.price || 0),
        render: (s) => (
          <span className="font-semibold text-slate-900">
            ₹{Number(s.price || 0).toLocaleString("en-IN")}{" "}
            <span className="text-xs font-normal text-slate-500">
              / {s.measuringUnit || "Service"}
            </span>
          </span>
        ),
      },
      {
        key: "isActive",
        label: "Status",
        accessor: (s) => (s.isActive !== false ? "Active" : "Inactive"),
        render: (s) => (
          <span
            className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
              s.isActive !== false
                ? "bg-emerald-50 text-emerald-700"
                : "bg-slate-100 text-slate-500"
            }`}
          >
            {s.isActive !== false ? "Active" : "Inactive"}
          </span>
        ),
      },
      {
        key: "actions",
        label: "Actions",
        filterable: false,
        sortable: false,
        align: "right",
        render: (s) => (
          <div className="inline-flex gap-1.5" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => openEditService(s)}
              className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-indigo-50 hover:text-indigo-600"
            >
              <FiEdit2 size={14} />
            </button>
            <button
              type="button"
              onClick={() => deleteService(s._id, s.name)}
              className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-rose-50 hover:text-rose-600"
            >
              <FiTrash2 size={14} />
            </button>
          </div>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  if (loading) return <Spinner text="Loading Inventory Catalog..." />;

  return (
    <div className="min-h-screen bg-[#f8fafc] p-4 sm:p-6 lg:p-8 space-y-6">
      {/* HEADER — Single Aligned Toolbar Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="min-w-0 max-w-2xl">
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Inventory — Products & Services
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage physical inventory products (with GST, Godown & Serial Numbers) and services separately — synced cleanly with the Website.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-nowrap">
          <button
            type="button"
            onClick={loadAll}
            className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 whitespace-nowrap"
          >
            <FiRefreshCw size={14} /> Refresh
          </button>

          <button
            type="button"
            onClick={openCreateService}
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-700 text-sm font-semibold hover:bg-indigo-100 transition whitespace-nowrap"
          >
            <FiTool size={14} /> Add Service
          </button>

          <button
            type="button"
            onClick={openCreateProduct}
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-indigo-600 text-white text-sm font-semibold shadow-sm hover:bg-indigo-700 transition whitespace-nowrap"
          >
            <FiPlus size={15} /> Add Product
          </button>
        </div>
      </div>

      {/* SUMMARY CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => setActiveTab("products")}
          className={`rounded-2xl border p-4 text-left bg-white shadow-sm transition ${
            activeTab === "products" ? "border-indigo-500 ring-2 ring-indigo-100" : "border-slate-200"
          }`}
        >
          <div className="text-xs font-semibold uppercase text-slate-400">Physical Products</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">{summary.totalProducts}</div>
          <div className="mt-1 text-xs text-indigo-600 font-medium">{summary.totalUnits} Total Units</div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("services")}
          className={`rounded-2xl border p-4 text-left bg-white shadow-sm transition ${
            activeTab === "services" ? "border-indigo-500 ring-2 ring-indigo-100" : "border-slate-200"
          }`}
        >
          <div className="text-xs font-semibold uppercase text-slate-400">Services</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">{summary.totalServices}</div>
          <div className="mt-1 text-xs text-emerald-600 font-medium">Non-stock billable services</div>
        </button>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-semibold uppercase text-slate-400">Active Godowns</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">{godowns.length}</div>
          <div className="mt-1 text-xs text-slate-500">Warehouses available</div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-semibold uppercase text-slate-400">Low / Out of Stock</div>
          <div className="mt-1 text-2xl font-bold text-rose-600">{summary.lowStock}</div>
          <div className="mt-1 text-xs text-slate-500">Products with qty ≤ 5</div>
        </div>
      </div>

      {/* TABS + FILTERS */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTab("products")}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition ${
                activeTab === "products"
                  ? "bg-white text-indigo-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <FiPackage size={15} /> Products ({filteredProducts.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("services")}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition ${
                activeTab === "services"
                  ? "bg-white text-indigo-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <FiTool size={15} /> Services ({filteredServices.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 flex-1 justify-end">
            <div className="relative min-w-[220px] flex-1 max-w-sm">
              <FiSearch className="absolute left-3 top-2.5 text-slate-400" size={15} />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  activeTab === "products"
                    ? "Search name, HSN, serial no, SKU, godown..."
                    : "Search service name, SAC code, type..."
                }
                className="w-full border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="border border-slate-200 rounded-xl px-3 py-2 text-sm bg-white outline-none text-slate-700"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>

            {activeTab === "products" && (
              <select
                value={godownFilter}
                onChange={(e) => setGodownFilter(e.target.value)}
                className="border border-slate-200 rounded-xl px-3 py-2 text-sm bg-white outline-none text-slate-700"
              >
                <option value="">All Godowns</option>
                {godowns.map((g) => (
                  <option key={g._id} value={g._id}>
                    {g.name}
                  </option>
                ))}
              </select>
            )}

            <select
              value={gstFilter}
              onChange={(e) => setGstFilter(e.target.value)}
              className="border border-slate-200 rounded-xl px-3 py-2 text-sm bg-white outline-none text-slate-700"
            >
              <option value="">All GST Slabs</option>
              {GST_OPTIONS.filter((g) => g.value).map((g) => (
                <option key={g.value} value={g.value}>
                  {g.value}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* DIRECTORY DATATABLE WITH COLUMN FILTER ICONS */}
      {activeTab === "products" ? (
        <DataTable
          columns={productColumns}
          data={filteredProducts}
          showGlobalSearch={false}
          emptyMessage="No products match your filters"
        />
      ) : (
        <DataTable
          columns={serviceColumns}
          data={filteredServices}
          showGlobalSearch={false}
          emptyMessage="No services found. Click Add Service to create one."
        />
      )}

      {/* ================= ADD / EDIT PRODUCT MODAL ================= */}
      <Modal
        isOpen={showProductModal}
        onClose={() => setShowProductModal(false)}
        title={editingProductId ? "Edit Product" : "Add New Product"}
        size="xl"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50"
              onClick={() => setShowProductModal(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="product-form"
              disabled={savingProduct}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-60"
            >
              <FiSave size={15} />
              {savingProduct ? "Saving..." : editingProductId ? "Update Product" : "Save Product"}
            </button>
          </div>
        }
      >
        <form id="product-form" onSubmit={saveProduct} className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* LEFT: MEDIA */}
          <div className="lg:col-span-4 space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
            <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <FiUploadCloud /> Media Gallery
            </h4>
            <p className="text-xs text-slate-500">
              Upload up to 5 images. First image is the cover thumbnail.
            </p>

            <label className="flex flex-col items-center justify-center border-2 border-dashed border-indigo-200 rounded-xl p-5 bg-white cursor-pointer hover:border-indigo-400 transition">
              <FiUploadCloud size={28} className="text-indigo-600" />
              <span className="text-xs font-semibold text-slate-700 mt-2">
                Click to upload images
              </span>
              <input
                type="file"
                multiple
                hidden
                accept="image/*"
                onChange={handleProductImages}
              />
            </label>

            {productForm.images.length > 0 && (
              <div className="grid grid-cols-3 gap-2">
                {productForm.images.map((img, i) => (
                  <div
                    key={i}
                    className="relative rounded-lg overflow-hidden border border-slate-200 aspect-square bg-white"
                  >
                    <img src={img} alt="" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() =>
                        setProductForm((p) => ({
                          ...p,
                          images: p.images.filter((_, idx) => idx !== i),
                        }))
                      }
                      className="absolute top-1 right-1 bg-black/60 text-white rounded-full p-0.5"
                    >
                      <FiX size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* RIGHT: PRODUCT FIELDS */}
          <div className="lg:col-span-8 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Product Title *
                </label>
                <input
                  required
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-100"
                  placeholder="e.g. Secureye 4CH SMPS / CCTV Camera"
                  value={productForm.productName}
                  onChange={(e) =>
                    setProductForm((p) => ({ ...p, productName: e.target.value }))
                  }
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Product Serial Number
                </label>
                <div className="flex gap-1.5">
                  <input
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm font-mono outline-none focus:ring-2 focus:ring-indigo-100"
                    placeholder="Enter or auto-generate"
                    value={productForm.serialNumber}
                    onChange={(e) =>
                      setProductForm((p) => ({ ...p, serialNumber: e.target.value }))
                    }
                  />
                  <button
                    type="button"
                    onClick={handleGenerateSerial}
                    className="px-2.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 whitespace-nowrap"
                  >
                    Auto
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  SKU / Part Code
                </label>
                <input
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-100"
                  placeholder="e.g. SKU-104"
                  value={productForm.sku}
                  onChange={(e) =>
                    setProductForm((p) => ({ ...p, sku: e.target.value }))
                  }
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  HSN Code
                </label>
                <input
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-100"
                  placeholder="e.g. 85258090"
                  value={productForm.hsn}
                  onChange={(e) =>
                    setProductForm((p) => ({ ...p, hsn: e.target.value }))
                  }
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Model Number
                </label>
                <input
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-100"
                  placeholder="e.g. PS-104"
                  value={productForm.modelNo}
                  onChange={(e) =>
                    setProductForm((p) => ({ ...p, modelNo: e.target.value }))
                  }
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Category *
                </label>
                <select
                  required
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white outline-none"
                  value={productForm.category}
                  onChange={(e) =>
                    setProductForm((p) => ({
                      ...p,
                      category: e.target.value,
                      subCategory: "",
                    }))
                  }
                >
                  <option value="">Select Category</option>
                  {categories.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Sub Category
                </label>
                <select
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white outline-none"
                  value={productForm.subCategory}
                  disabled={!productForm.category}
                  onChange={(e) =>
                    setProductForm((p) => ({ ...p, subCategory: e.target.value }))
                  }
                >
                  <option value="">Select Sub Category</option>
                  {filteredSubCategories.map((sub) => (
                    <option key={sub._id} value={sub._id}>
                      {sub.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Godown Selection
                </label>
                <select
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white outline-none"
                  value={productForm.godown}
                  onChange={(e) =>
                    setProductForm((p) => ({ ...p, godown: e.target.value }))
                  }
                >
                  <option value="">Select Godown</option>
                  {godowns.map((g) => (
                    <option key={g._id} value={g._id}>
                      {g.name} {g.city ? `(${g.city})` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  GST Classification
                </label>
                <select
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white outline-none"
                  value={productForm.gstClassification}
                  onChange={(e) => {
                    const selected = GST_OPTIONS.find(
                      (o) => o.value === e.target.value
                    );
                    setProductForm((p) => ({
                      ...p,
                      gstClassification: e.target.value,
                      gstTaxRate: selected ? selected.rate : p.gstTaxRate,
                    }));
                  }}
                >
                  {GST_OPTIONS.map((opt) => (
                    <option key={opt.label} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Brand Manufacturer
                </label>
                <input
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none"
                  placeholder="e.g. SECUREYE, HIKVISION"
                  value={productForm.brand}
                  onChange={(e) =>
                    setProductForm((p) => ({ ...p, brand: e.target.value }))
                  }
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Unit
                </label>
                <select
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white outline-none"
                  value={productForm.measuringUnit}
                  onChange={(e) =>
                    setProductForm((p) => ({ ...p, measuringUnit: e.target.value }))
                  }
                >
                  {PRODUCT_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Price (INR)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none"
                  value={productForm.price}
                  onChange={(e) =>
                    setProductForm((p) => ({ ...p, price: e.target.value }))
                  }
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Discount (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none"
                  value={productForm.discount}
                  onChange={(e) =>
                    setProductForm((p) => ({ ...p, discount: e.target.value }))
                  }
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Stock Quantity
                </label>
                <input
                  type="number"
                  min={0}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none"
                  value={productForm.stock}
                  onChange={(e) =>
                    setProductForm((p) => ({ ...p, stock: e.target.value }))
                  }
                />
              </div>

              <div className="flex items-end pb-1">
                <label className="flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={productForm.isFeatured}
                    onChange={(e) =>
                      setProductForm((p) => ({ ...p, isFeatured: e.target.checked }))
                    }
                    className="rounded text-indigo-600"
                  />
                  Featured on Website
                </label>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Product Description / Specifications *
                </label>
                <textarea
                  required
                  rows={3}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none"
                  placeholder="Enter product description & technical specifications..."
                  value={productForm.description}
                  onChange={(e) =>
                    setProductForm((p) => ({ ...p, description: e.target.value }))
                  }
                />
              </div>
            </div>
          </div>
        </form>
      </Modal>

      {/* ================= ADD / EDIT SERVICE MODAL ================= */}
      <Modal
        isOpen={showServiceModal}
        onClose={() => setShowServiceModal(false)}
        title={editingServiceId ? "Edit Service" : "Add New Service"}
        size="lg"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50"
              onClick={() => setShowServiceModal(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="service-form"
              disabled={savingService}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-60"
            >
              <FiSave size={15} />
              {savingService ? "Saving..." : editingServiceId ? "Update Service" : "Save Service"}
            </button>
          </div>
        }
      >
        <form id="service-form" onSubmit={saveService} className="space-y-4">
          <div className="rounded-xl bg-indigo-50/60 border border-indigo-100 px-3.5 py-2.5 text-xs text-indigo-800">
            Services are billed cleanly in Quotations & Invoices without affecting physical inventory stock.
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Service Name *
              </label>
              <input
                required
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none"
                placeholder="e.g. CCTV Installation & Configuration"
                value={serviceForm.name}
                onChange={(e) => setServiceForm((p) => ({ ...p, name: e.target.value }))}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                SAC Code
              </label>
              <input
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none"
                placeholder="e.g. 998719"
                value={serviceForm.sacCode}
                onChange={(e) => setServiceForm((p) => ({ ...p, sacCode: e.target.value }))}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Service Type
              </label>
              <input
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none"
                placeholder="e.g. Installation, AMC, Repair"
                value={serviceForm.serviceType}
                onChange={(e) =>
                  setServiceForm((p) => ({ ...p, serviceType: e.target.value }))
                }
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Category
              </label>
              <select
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white outline-none"
                value={serviceForm.category}
                onChange={(e) => setServiceForm((p) => ({ ...p, category: e.target.value }))}
              >
                <option value="">Select Category</option>
                {categories.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                GST Classification
              </label>
              <select
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white outline-none"
                value={serviceForm.gstClassification}
                onChange={(e) => {
                  const selected = GST_OPTIONS.find((o) => o.value === e.target.value);
                  setServiceForm((p) => ({
                    ...p,
                    gstClassification: e.target.value,
                    gstTaxRate: selected ? selected.rate : p.gstTaxRate,
                  }));
                }}
              >
                {GST_OPTIONS.map((opt) => (
                  <option key={opt.label} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Service Price (INR) *
              </label>
              <input
                type="number"
                required
                min={0}
                step="0.01"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none"
                value={serviceForm.price}
                onChange={(e) => setServiceForm((p) => ({ ...p, price: e.target.value }))}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Billing Unit
              </label>
              <select
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white outline-none"
                value={serviceForm.measuringUnit}
                onChange={(e) =>
                  setServiceForm((p) => ({ ...p, measuringUnit: e.target.value }))
                }
              >
                {SERVICE_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Service Description *
              </label>
              <textarea
                required
                rows={3}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none"
                placeholder="Describe scope of work and deliverables..."
                value={serviceForm.description}
                onChange={(e) =>
                  setServiceForm((p) => ({ ...p, description: e.target.value }))
                }
              />
            </div>

            <div className="sm:col-span-2 flex items-center justify-between gap-4">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-indigo-600 cursor-pointer">
                <FiUploadCloud size={16} />
                Upload Service Image (optional)
                <input type="file" hidden accept="image/*" onChange={handleServiceImage} />
              </label>

              <label className="flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={serviceForm.isActive}
                  onChange={(e) =>
                    setServiceForm((p) => ({ ...p, isActive: e.target.checked }))
                  }
                  className="rounded text-indigo-600"
                />
                Active Service
              </label>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}

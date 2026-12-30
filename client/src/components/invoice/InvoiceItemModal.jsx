import { X, Package, Wrench, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { productService } from "../../services/productService";
import { b2cServiceService } from "../../services/b2cServiceService";

export default function InvoiceItemModal({
  showItemModal,
  setShowItemModal,
  itemFilters,
  setItemFilters,
  handleAddItemClick,
}) {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("products"); // "products" | "services"
  const [loading, setLoading] = useState(false);
  const [productsApiList, setProductsApiList] = useState([]);
  const [servicesApiList, setServicesApiList] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState("");
  const [qtyMap, setQtyMap] = useState({});

  useEffect(() => {
    if (!showItemModal) return;

    const loadCatalog = async () => {
      try {
        setLoading(true);
        const [prodRes, srvRes] = await Promise.allSettled([
          productService.getAll({ page: 1, limit: 500 }),
          b2cServiceService.getAll(),
        ]);

        const products =
          prodRes.status === "fulfilled" ? prodRes.value?.data?.products || [] : [];
        const services =
          srvRes.status === "fulfilled" ? srvRes.value?.data?.services || [] : [];

        setProductsApiList(products);
        setServicesApiList(services);

        const uniqueCategories = [
          ...new Map(
            [...products, ...services]
              .filter((item) => item.category)
              .map((item) => [
                typeof item.category === "object"
                  ? item.category._id
                  : item.category,
                typeof item.category === "object"
                  ? item.category
                  : { _id: item.category, name: item.category },
              ])
          ).values(),
        ];

        setCategories(uniqueCategories);
      } catch (err) {
        console.log(err);
      } finally {
        setLoading(false);
      }
    };

    loadCatalog();
  }, [showItemModal]);

  const search = itemFilters?.search?.toLowerCase() || "";

  const filteredProducts = productsApiList.filter((product) => {
    const matchesSearch =
      !search ||
      product?.productName?.toLowerCase().includes(search) ||
      product?.brand?.toLowerCase().includes(search) ||
      product?.hsn?.toLowerCase().includes(search) ||
      product?.modelNo?.toLowerCase().includes(search) ||
      product?.serialNumber?.toLowerCase().includes(search) ||
      product?.sku?.toLowerCase().includes(search) ||
      product?.godownName?.toLowerCase().includes(search);

    const matchesCategory =
      !selectedCategory ||
      product?.category?._id === selectedCategory ||
      product?.category === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  const filteredServices = servicesApiList.filter((srv) => {
    const matchesSearch =
      !search ||
      srv?.name?.toLowerCase().includes(search) ||
      srv?.description?.toLowerCase().includes(search) ||
      srv?.sacCode?.toLowerCase().includes(search) ||
      srv?.serviceType?.toLowerCase().includes(search);

    const matchesCategory =
      !selectedCategory ||
      srv?.category?._id === selectedCategory ||
      srv?.category === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  const getQty = (item) => qtyMap[item._id] || 1;

  const setQty = (item, value, isService = false) => {
    const stock = Number(item.stock || 0);
    let qty = Number(value) || 1;
    if (qty < 1) qty = 1;
    if (!isService && stock > 0 && qty > stock) qty = stock;
    setQtyMap((prev) => ({ ...prev, [item._id]: qty }));
  };

  const onAddProduct = (product) => {
    const stock = Number(product.stock || 0);
    if (stock <= 0) return;

    handleAddItemClick(
      { ...product, itemType: "product", itemRefModel: "WebsiteProduct" },
      getQty(product)
    );
    setQtyMap((prev) => ({ ...prev, [product._id]: 1 }));
  };

  const onAddService = (srv) => {
    handleAddItemClick(
      {
        _id: srv._id,
        itemType: "service",
        itemRefModel: "WebsiteService",
        productName: srv.name,
        hsn: srv.sacCode || "",
        sacCode: srv.sacCode || "",
        modelNo: srv.serviceType || "",
        price: Number(srv.price || 0),
        discount: 0,
        gstTaxRate: Number(srv.gstTaxRate || 0),
        gstClassification: srv.gstClassification || "",
        measuringUnit: srv.measuringUnit || "Service",
        stock: 999999,
      },
      getQty(srv)
    );
    setQtyMap((prev) => ({ ...prev, [srv._id]: 1 }));
  };

  if (!showItemModal) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-40 p-4">
      <div className="bg-white w-full max-w-5xl rounded-xl shadow-2xl flex flex-col overflow-hidden max-h-[88vh]">
        <div className="p-4 border-b border-gray-200 flex justify-between items-center bg-white">
          <div className="flex items-center gap-4">
            <h3 className="text-lg font-bold text-gray-800">
              Add Products / Services to Document
            </h3>
            <div className="inline-flex bg-gray-100 rounded-lg p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setActiveTab("products")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md transition ${
                  activeTab === "products"
                    ? "bg-white text-indigo-700 shadow-sm"
                    : "text-gray-600 hover:text-gray-800"
                }`}
              >
                <Package size={14} /> Products ({filteredProducts.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("services")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md transition ${
                  activeTab === "services"
                    ? "bg-white text-indigo-700 shadow-sm"
                    : "text-gray-600 hover:text-gray-800"
                }`}
              >
                <Wrench size={14} /> Services ({filteredServices.length})
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowItemModal(false)}
            className="text-gray-400 hover:text-red-500 transition p-1 rounded-lg hover:bg-gray-100"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-4 bg-gray-50 border-b border-gray-200 grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative">
            <Search size={15} className="absolute left-3 top-2.5 text-gray-400" />
            <input
              type="text"
              placeholder={
                activeTab === "products"
                  ? "Search by Product / Brand / HSN / Serial No / Godown"
                  : "Search by Service Name / SAC Code / Type"
              }
              value={itemFilters.search}
              onChange={(e) =>
                setItemFilters({
                  ...itemFilters,
                  search: e.target.value,
                })
              }
              className="w-full border border-indigo-200 rounded-lg pl-9 pr-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-200 bg-white"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white outline-none text-gray-700"
            >
              <option value="">All Categories</option>
              {categories.map((category) => (
                <option key={category._id} value={category._id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <button
              type="button"
              onClick={() => {
                setShowItemModal(false);
                navigate("/inventory/products");
              }}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium py-2 rounded-lg text-sm transition"
            >
              Manage Inventory
            </button>
          </div>
        </div>

        <div className="overflow-y-auto flex-1">
          {activeTab === "products" ? (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-gray-100 border-b border-gray-200 text-gray-500 font-semibold tracking-wider uppercase sticky top-0 z-10">
                  <th className="p-3">Product / Serial / Godown</th>
                  <th className="p-3">HSN / Model</th>
                  <th className="p-3">GST</th>
                  <th className="p-3">Stock</th>
                  <th className="p-3">Sales Price</th>
                  <th className="p-3">Qty</th>
                  <th className="p-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-gray-700">
                {loading ? (
                  <tr>
                    <td colSpan="7" className="p-6 text-center text-gray-500">
                      Loading products...
                    </td>
                  </tr>
                ) : filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="p-6 text-center text-gray-500">
                      No products found
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((product) => {
                    const stock = Number(product.stock || 0);
                    const outOfStock = stock <= 0;

                    return (
                      <tr
                        key={product._id}
                        className={`hover:bg-indigo-50/40 transition ${
                          outOfStock ? "opacity-60" : ""
                        }`}
                      >
                        <td className="p-3">
                          <div className="flex items-center gap-3">
                            {product.image ? (
                              <img
                                src={product.image}
                                alt={product.productName}
                                className="w-10 h-10 rounded object-cover border"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded bg-gray-100 flex items-center justify-center text-gray-400">
                                <Package size={16} />
                              </div>
                            )}

                            <div>
                              <div className="font-semibold text-gray-900">
                                {product.productName}
                              </div>
                              <div className="text-[11px] text-gray-500">
                                {product.brand || "No Brand"}
                                {product.serialNumber ? ` • S/N: ${product.serialNumber}` : ""}
                                {(product.godown?.name || product.godownName)
                                  ? ` • Godown: ${product.godown?.name || product.godownName}`
                                  : ""}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="p-3 text-gray-500 font-mono">
                          {product.hsn || product.modelNo || "—"}
                        </td>

                        <td className="p-3">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                            {product.gstClassification || `${product.gstTaxRate || 0}%`}
                          </span>
                        </td>

                        <td className="p-3 font-medium">
                          {outOfStock ? (
                            <span className="bg-red-50 text-red-600 border border-red-200 px-2 py-1 rounded-md text-[11px] font-semibold uppercase tracking-wide">
                              Out of Stock
                            </span>
                          ) : (
                            <span className="text-gray-600">
                              {stock} {product.measuringUnit || "PCS"}
                            </span>
                          )}
                        </td>

                        <td className="p-3 text-green-700 font-semibold">
                          ₹ {Number(product.price || 0).toLocaleString("en-IN")}
                        </td>

                        <td className="p-3">
                          <input
                            type="number"
                            min={1}
                            max={stock > 0 ? stock : 1}
                            disabled={outOfStock}
                            value={getQty(product)}
                            onChange={(e) => setQty(product, e.target.value, false)}
                            className="w-16 border border-gray-200 rounded px-2 py-1 text-sm disabled:bg-gray-100 disabled:cursor-not-allowed"
                          />
                        </td>

                        <td className="p-3 text-center">
                          <button
                            type="button"
                            onClick={() => onAddProduct(product)}
                            disabled={outOfStock}
                            className={`px-3.5 py-1.5 border rounded-lg font-medium transition ${
                              outOfStock
                                ? "border-gray-200 text-gray-400 bg-gray-50 cursor-not-allowed"
                                : "border-blue-200 text-blue-600 bg-blue-50 hover:bg-blue-600 hover:text-white"
                            }`}
                          >
                            {outOfStock ? "Unavailable" : "+ Add"}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-gray-100 border-b border-gray-200 text-gray-500 font-semibold tracking-wider uppercase sticky top-0 z-10">
                  <th className="p-3">Service Details</th>
                  <th className="p-3">SAC / Type</th>
                  <th className="p-3">GST</th>
                  <th className="p-3">Service Rate</th>
                  <th className="p-3">Qty / Unit</th>
                  <th className="p-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-gray-700">
                {loading ? (
                  <tr>
                    <td colSpan="6" className="p-6 text-center text-gray-500">
                      Loading services...
                    </td>
                  </tr>
                ) : filteredServices.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="p-6 text-center text-gray-500">
                      No services found. Add services in Inventory → Products & Services.
                    </td>
                  </tr>
                ) : (
                  filteredServices.map((srv) => (
                    <tr key={srv._id} className="hover:bg-indigo-50/40 transition">
                      <td className="p-3">
                        <div className="font-semibold text-gray-900">{srv.name}</div>
                        <div className="text-[11px] text-gray-500 line-clamp-1">
                          {srv.description}
                        </div>
                      </td>
                      <td className="p-3 text-gray-500 font-mono">
                        {srv.sacCode || srv.serviceType || "Service"}
                      </td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-semibold">
                          {srv.gstClassification || `${srv.gstTaxRate || 0}%`}
                        </span>
                      </td>
                      <td className="p-3 text-green-700 font-semibold">
                        ₹ {Number(srv.price || 0).toLocaleString("en-IN")}
                      </td>
                      <td className="p-3">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={1}
                            value={getQty(srv)}
                            onChange={(e) => setQty(srv, e.target.value, true)}
                            className="w-16 border border-gray-200 rounded px-2 py-1 text-sm"
                          />
                          <span className="text-[11px] text-gray-500">
                            {srv.measuringUnit || "Service"}
                          </span>
                        </div>
                      </td>
                      <td className="p-3 text-center">
                        <button
                          type="button"
                          onClick={() => onAddService(srv)}
                          className="px-3.5 py-1.5 border border-indigo-200 text-indigo-600 bg-indigo-50 hover:bg-indigo-600 hover:text-white rounded-lg font-medium transition"
                        >
                          + Add Service
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>

        <div className="p-3 bg-gray-50 border-t border-gray-200 flex items-center justify-between text-xs text-gray-500">
          <span>
            Note: Services do not affect physical product inventory stock.
          </span>
          <button
            type="button"
            onClick={() => setShowItemModal(false)}
            className="border border-gray-300 rounded px-4 py-1.5 bg-white text-gray-700 hover:bg-gray-100 transition"
          >
            Close [ESC]
          </button>
        </div>
      </div>
    </div>
  );
}

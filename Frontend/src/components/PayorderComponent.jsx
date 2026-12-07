import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import "./PayorderComponent.css";

const BASE_URL = (process.env.REACT_APP_API_URL || "http://localhost:5000").replace(/\/+$/, "");
const API_URL = `${BASE_URL}/api/payorder`;
const STREAM_URL = `${BASE_URL}/api/payorder/stream`;
const PAGE_SIZE = 50;

const EMPTY_FORM = {
  importerName: "",
  beCNo: "",
  beCNoDt: "",
  payOrderName: "",
  payOrderAmount: "",
  payOrderMailSendDt: "",
  payOrderRecivedDt: "",
  payOrderRemark: "",
};

const STAT_CARDS = [
  { key: "totalOrders", label: "Total Orders", icon: "fa-receipt", tone: "indigo" },
  { key: "receivedCount", label: "Received Count", icon: "fa-circle-check", tone: "emerald" },
  { key: "pendingCount", label: "Pending Count", icon: "fa-clock", tone: "amber" },
];

const TABS = [
  { key: "all", label: "All Records" },
  { key: "pending", label: "Not Received" },
  { key: "received", label: "Received" },
];

const PDF_COLUMNS = [
  { label: "SL", className: "po-col-sl" },
  { label: "Importer Name", className: "po-col-importer" },
  { label: "C No", className: "po-col-cno" },
  { label: "BE C No DT", className: "po-col-becdt" },
  { label: "Pay Order Name / Bank", className: "po-col-bank" },
  { label: "Amount (BDT)", className: "po-col-amount" },
  { label: "Mail Send DT", className: "po-col-maildt" },
  { label: "Received DT", className: "po-col-recdt" },
  { label: "Status", className: "po-col-status" },
  { label: "Remark", className: "po-col-remark" },
];

const REPORT_HEADERS = PDF_COLUMNS.map((c) => c.label);
const TABLE_HEADERS = [...REPORT_HEADERS, "Actions"];

const FORM_FIELDS = [
  { name: "importerName", label: "Importer's Name *", type: "text", required: true, list: "importerSuggestions", placeholder: "e.g. Acme Corporation Ltd." },
  { name: "beCNo", label: "BE C No *", type: "text", required: true, row: 1 },
  { name: "beCNoDt", label: "BE C No DT *", type: "date", required: true, row: 1 },
  { name: "payOrderName", label: "Pay Order Name / Bank *", type: "text", required: true, list: "bankSuggestions", row: 2 },
  { name: "payOrderAmount", label: "Pay Order Amount (BDT) *", type: "number", step: "0.01", required: true, row: 2 },
  { name: "payOrderMailSendDt", label: "Mail Send DT", type: "date", row: 3 },
  { name: "payOrderRecivedDt", label: "Received DT", type: "date", row: 3 },
];

// --- Helper Functions ---

function formatDate(dateStr, sep = "-") {
  if (!dateStr) return "-";
  const parts = String(dateStr).split("-");
  return parts.length === 3 ? `${parts[2]}${sep}${parts[1]}${sep}${parts[0]}` : dateStr;
}

function isOrderReceived(po) {
  return Boolean(po?.payOrderRecivedDt && String(po.payOrderRecivedDt).trim() !== "");
}

function escapeHtml(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function recordToForm(po, isNew = false) {
  return {
    ...EMPTY_FORM,
    ...(po || {}),
    payOrderAmount: po?.payOrderAmount ?? "",
    beCNoDt: po?.beCNoDt || (isNew ? new Date().toISOString().split("T")[0] : ""),
  };
}

function formToPayload(f) {
  return {
    importerName: (f.importerName || "").trim(),
    beCNo: (f.beCNo || "").trim(),
    beCNoDt: f.beCNoDt || "",
    payOrderName: (f.payOrderName || "").trim(),
    payOrderAmount: parseFloat(f.payOrderAmount) || 0,
    payOrderMailSendDt: f.payOrderMailSendDt || "",
    payOrderRecivedDt: f.payOrderRecivedDt || "",
    payOrderRemark: (f.payOrderRemark || "").trim(),
  };
}

function buildExcelHtml(records, activeTabLabel, exportDate) {
  const rowsHtml = records
    .map((po, idx) => {
      const received = isOrderReceived(po);
      const amount = parseFloat(po.payOrderAmount) || 0;
      const bg = idx % 2 === 1 ? "#f9fafb" : "#ffffff";

      return `
        <tr style="background:${bg};">
          <td style="border:1px solid #d1d5db;padding:6px 8px;text-align:center;">${idx + 1}</td>
          <td style="border:1px solid #d1d5db;padding:6px 10px;">${escapeHtml(po.importerName)}</td>
          <td style="border:1px solid #d1d5db;padding:6px 8px;text-align:center;">${escapeHtml(po.beCNo)}</td>
          <td style="border:1px solid #d1d5db;padding:6px 8px;text-align:center;">${escapeHtml(formatDate(po.beCNoDt, "."))}</td>
          <td style="border:1px solid #d1d5db;padding:6px 10px;">${escapeHtml(po.payOrderName)}</td>
          <td style="border:1px solid #d1d5db;padding:6px 10px;text-align:right;">${amount.toLocaleString("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
          <td style="border:1px solid #d1d5db;padding:6px 8px;text-align:center;">${po.payOrderMailSendDt ? escapeHtml(formatDate(po.payOrderMailSendDt, ".")) : ""}</td>
          <td style="border:1px solid #d1d5db;padding:6px 8px;text-align:center;">${received ? escapeHtml(formatDate(po.payOrderRecivedDt, ".")) : ""}</td>
          <td style="border:1px solid #d1d5db;padding:6px 8px;text-align:center;">${received ? "Received" : "Not Received"}</td>
          <td style="border:1px solid #d1d5db;padding:6px 10px;">${escapeHtml(po.payOrderRemark || "")}</td>
        </tr>
      `;
    })
    .join("");

  return `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head><meta charset="UTF-8" /></head>
      <body style="font-family:Calibri,Arial,sans-serif;color:#111827;background:#ffffff;">
        <table style="border-collapse:collapse;width:100%;">
          <tr>
            <td colspan="10" style="font-size:16px;font-weight:bold;text-align:center;padding:8px 6px;border-bottom:2px solid #166534;">
              JOBEDA ENTERPRISE LIMITED
            </td>
          </tr>
          <tr>
            <td colspan="10" style="font-size:11px;font-weight:600;text-align:center;padding:5px 6px;color:#374151;">
              Pay Order Tracking Report (${escapeHtml(activeTabLabel)})
            </td>
          </tr>
          <tr>
            <td colspan="10" style="font-size:10px;text-align:right;padding:4px 8px;">
              Export Date: <b>${escapeHtml(exportDate)}</b>
            </td>
          </tr>
          <tr>
            <td colspan="10" style="background:#dcfce7;color:#14532d;font-size:10px;font-weight:bold;text-align:center;padding:6px;border:1px solid #d1d5db;">
              ${escapeHtml(activeTabLabel.toUpperCase())} (${records.length})
            </td>
          </tr>
          <thead>
            <tr style="background:#f9fafb;font-size:10px;font-weight:bold;text-transform:uppercase;">
              ${REPORT_HEADERS.map((h) => `<th style="border:1px solid #d1d5db;padding:7px 8px;text-align:center;">${escapeHtml(h)}</th>`).join("")}
            </tr>
          </thead>
          <tbody style="font-size:10px;">
            ${rowsHtml || `<tr><td colspan="10" style="border:1px solid #d1d5db;padding:12px;text-align:center;">No records found</td></tr>`}
          </tbody>
        </table>
      </body>
    </html>
  `;
}

// --- Main Component ---

export default function PayorderComponent() {
  const [payOrders, setPayOrders] = useState([]);
  const [currentTab, setCurrentTab] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);

  const menuRef = useRef(null);
  const fileRef = useRef(null);
  const modalOpenRef = useRef(false);

  useEffect(() => {
    modalOpenRef.current = modalOpen;
  }, [modalOpen]);

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch(API_URL, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data)) setPayOrders(data);
    } catch (err) {
      console.error("Error fetching pay orders:", err);
      window.alert("সার্ভার থেকে Pay Order ডাটা লোড করতে সমস্যা হয়েছে।");
    }
  }, []);

  const replaceAllData = useCallback(async (dataToSave) => {
    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dataToSave),
      });
      if (!res.ok) return false;
      const body = await res.json().catch(() => null);
      setPayOrders(Array.isArray(body?.data) ? body.data : dataToSave);
      return true;
    } catch (err) {
      console.error("Error saving pay orders:", err);
      window.alert("ডাটা সংরক্ষণ করতে সমস্যা হয়েছে।");
      return false;
    }
  }, []);

  // Initial load, SSE live updates & focus sync
  useEffect(() => {
    fetchData();
    let eventSource;
    try {
      eventSource = new EventSource(STREAM_URL);
      eventSource.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg?.type === "payorder_updated" && !modalOpenRef.current) fetchData();
        } catch {
          // ignore malformed stream frame
        }
      };
    } catch {
      // fallback to focus/visibility sync
    }

    const syncOnFocus = () => {
      if (document.visibilityState === "visible" && !modalOpenRef.current) fetchData();
    };
    window.addEventListener("focus", syncOnFocus);
    document.addEventListener("visibilitychange", syncOnFocus);
    return () => {
      eventSource?.close();
      window.removeEventListener("focus", syncOnFocus);
      document.removeEventListener("visibilitychange", syncOnFocus);
    };
  }, [fetchData]);

  // Close dropdown on outside click
  useEffect(() => {
    const onDocClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener("click", onDocClick);
    return () => document.removeEventListener("click", onDocClick);
  }, []);

  // Precompute searchable strings & stats once per payOrders change
  const indexedOrders = useMemo(() => {
    let receivedCount = 0;
    let pendingCount = 0;

    const items = payOrders.map((po) => {
      const received = isOrderReceived(po);
      if (received) receivedCount++;
      else pendingCount++;

      const amountNum = parseFloat(po.payOrderAmount) || 0;
      const searchText = [
        po.importerName,
        po.beCNo,
        po.payOrderName,
        po.payOrderRemark,
        po.payOrderAmount,
        amountNum.toLocaleString("en"),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return { raw: po, received, amountNum, searchText };
    });

    return {
      items,
      stats: { totalOrders: payOrders.length, receivedCount, pendingCount },
    };
  }, [payOrders]);

  const suggestions = useMemo(() => {
    const importers = new Set();
    const banks = new Set();
    payOrders.forEach((po) => {
      if (po.importerName) importers.add(po.importerName.trim());
      if (po.payOrderName) banks.add(po.payOrderName.trim());
    });
    return { importers: [...importers], banks: [...banks] };
  }, [payOrders]);

  const filteredPayOrders = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return indexedOrders.items
      .filter((entry) => {
        if (currentTab === "pending" && entry.received) return false;
        if (currentTab === "received" && !entry.received) return false;
        return !q || entry.searchText.includes(q);
      })
      .map((entry) => entry.raw);
  }, [indexedOrders.items, currentTab, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredPayOrders.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const pageStartIndex = (safePage - 1) * PAGE_SIZE;
  const displayedPayOrders = useMemo(
    () => filteredPayOrders.slice(pageStartIndex, pageStartIndex + PAGE_SIZE),
    [filteredPayOrders, pageStartIndex],
  );

  const pageNumbers = useMemo(() => {
    if (totalPages <= 1) return [];
    const pages = [];
    for (let i = 1; i <= totalPages; i++) {
      if (i === 1 || i === totalPages || Math.abs(i - safePage) <= 1) pages.push(i);
      else if (pages[pages.length - 1] !== "...") pages.push("...");
    }
    return pages;
  }, [totalPages, safePage]);

  // --- Modal & CRUD Handlers ---

  function openModal(record = null) {
    setMenuOpen(false);
    setEditingRecord(record);
    setFormData(recordToForm(record, !record));
    setModalOpen(true);
  }

  async function closeModal(sync = false) {
    setModalOpen(false);
    setEditingRecord(null);
    setFormData(EMPTY_FORM);
    if (sync) await fetchData();
  }

  async function handleFormSubmit(e) {
    e.preventDefault();
    if (isSaving) return;
    setIsSaving(true);
    const payload = formToPayload(formData);

    try {
      const isEdit = Boolean(editingRecord?.id);
      const url = isEdit ? `${API_URL}/${encodeURIComponent(editingRecord.id)}` : `${API_URL}/item`;
      const res = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(isEdit ? { data: payload, baseVersion: editingRecord.version } : payload),
      });
      const body = await res.json().catch(() => ({}));

      if (res.status === 409) {
        if (Array.isArray(body.data)) setPayOrders(body.data);
        window.alert(body.message || "এই রেকর্ডটি অন্য জায়গা থেকে ইতিমধ্যে আপডেট হয়েছে।");
        if (body.latestItem) {
          setEditingRecord(body.latestItem);
          setFormData(recordToForm(body.latestItem, false));
        }
        return;
      }

      if (!res.ok) {
        window.alert(body.message || "ডাটা সেভ করা যায়নি।");
        return;
      }

      if (Array.isArray(body.data)) setPayOrders(body.data);
      else await fetchData();
      await closeModal(false);
    } catch (err) {
      console.error("Save pay order error:", err);
      window.alert("ডাটা সেভ করতে সমস্যা হয়েছে।");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete(record) {
    if (!window.confirm("Are you sure you want to delete this record?")) return;
    try {
      if (record?.id) {
        const res = await fetch(`${API_URL}/${encodeURIComponent(record.id)}`, { method: "DELETE" });
        const body = await res.json().catch(() => ({}));
        if (res.ok) {
          if (Array.isArray(body.data)) setPayOrders(body.data);
          else await fetchData();
          return;
        }
      }
      await replaceAllData(payOrders.filter((item) => item !== record));
    } catch (err) {
      console.error("Error deleting pay order:", err);
      window.alert("রেকর্ডটি ডিলিট করতে সমস্যা হয়েছে।");
    }
  }

  // --- Export / Import Handlers ---

  const activeTabLabel = TABS.find((t) => t.key === currentTab)?.label || "All Records";

  function exportToExcel() {
    setMenuOpen(false);
    const today = new Date().toISOString().split("T")[0];
    const html = buildExcelHtml(filteredPayOrders, activeTabLabel, formatDate(today, "."));
    const blob = new Blob(["\ufeff" + html], { type: "application/vnd.ms-excel;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pay_orders_${currentTab}_${today}.xls`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportToPdfPrint() {
    setMenuOpen(false);
    window.print();
  }

  function exportBackup() {
    setMenuOpen(false);
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(payOrders, null, 2));
    const a = document.createElement("a");
    a.href = dataStr;
    a.download = `pay_orders_backup_${new Date().toISOString().split("T")[0]}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function importBackup(e) {
    setMenuOpen(false);
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        if (!Array.isArray(parsed)) return window.alert("Invalid JSON file");
        await replaceAllData(parsed);
      } catch {
        window.alert("Invalid JSON file");
      } finally {
        e.target.value = "";
      }
    };
    reader.readAsText(file);
  }

  async function clearAllData() {
    setMenuOpen(false);
    if (window.confirm("WARNING: All data will be deleted!")) {
      await replaceAllData([]);
    }
  }

  function renderFieldInput(field) {
    return (
      <div key={field.name}>
        <label className="po-label">{field.label}</label>
        <input
          type={field.type}
          step={field.step}
          list={field.list}
          required={field.required}
          placeholder={field.placeholder}
          value={formData[field.name]}
          onChange={(e) => setFormData((prev) => ({ ...prev, [field.name]: e.target.value }))}
          className="po-input"
          autoComplete="off"
        />
      </div>
    );
  }

  return (
    <>
      <div className="po-page po-screen-only">
        <datalist id="importerSuggestions">
          {suggestions.importers.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
        <datalist id="bankSuggestions">
          {suggestions.banks.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>

        <main className="po-main">
          {/* Stats */}
          <div className="po-card po-stats-grid">
            {STAT_CARDS.map(({ key, label, icon, tone }) => (
              <div key={key} className="po-stat-item">
                <div className={`po-stat-icon po-stat-icon--${tone}`}>
                  <i className={`fa-solid ${icon}`}></i>
                </div>
                <div>
                  <p className="po-stat-label">{label}</p>
                  <h3 className="po-stat-value">{indexedOrders.stats[key]}</h3>
                </div>
              </div>
            ))}
          </div>

          {/* Filter, Search & Actions */}
          <div className="po-card po-toolbar">
            <div className="po-search-wrap">
              <i className="fa-solid fa-magnifying-glass po-search-icon"></i>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search Importer, C No, Bank, Amount, Remark..."
                className="po-search-input"
              />
            </div>

            <div className="po-actions-bar">
              <div className="po-tabs">
                {TABS.map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => {
                      setCurrentTab(tab.key);
                      setCurrentPage(1);
                    }}
                    className={`po-tab-btn ${currentTab === tab.key ? "po-tab-btn--active" : ""}`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <button type="button" onClick={() => openModal()} className="po-btn-add">
                <i className="fa-solid fa-plus"></i>
                <span>Add Pay Order</span>
              </button>

              <div className="po-menu-wrap" ref={menuRef}>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMenuOpen((prev) => !prev);
                  }}
                  className="po-menu-trigger"
                  title="Options"
                >
                  <i className="fa-solid fa-ellipsis-vertical"></i>
                </button>

                {menuOpen && (
                  <div className="po-menu-dropdown">
                    <button type="button" onClick={exportToExcel} className="po-menu-item">
                      <i className="fa-solid fa-file-excel text-emerald-600 w-5"></i>
                      <span>Export Excel</span>
                    </button>
                    <button type="button" onClick={exportToPdfPrint} className="po-menu-item">
                      <i className="fa-solid fa-file-pdf text-red-600 w-5"></i>
                      <span>Export PDF / Print</span>
                    </button>
                    <button type="button" onClick={exportBackup} className="po-menu-item">
                      <i className="fa-solid fa-download text-indigo-600 w-5"></i>
                      <span>Backup (JSON)</span>
                    </button>
                    <button type="button" onClick={() => fileRef.current?.click()} className="po-menu-item">
                      <i className="fa-solid fa-upload text-emerald-600 w-5"></i>
                      <span>Restore Backup</span>
                    </button>
                    <input ref={fileRef} type="file" accept=".json" className="hidden" onChange={importBackup} />
                    <div className="po-menu-divider"></div>
                    <button type="button" onClick={clearAllData} className="po-menu-item po-menu-item--danger">
                      <i className="fa-solid fa-trash-can w-5"></i>
                      <span>Reset All Data</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Data Table */}
          <div className="po-card po-table-card">
            <div className="po-table-scroll">
              <table id="dataTable" className="po-table">
                <thead>
                  <tr>
                    {TABLE_HEADERS.map((label) => (
                      <th key={label}>{label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="text-slate-900 font-medium">
                  {displayedPayOrders.map((po, index) => {
                    const serialNo = pageStartIndex + index + 1;
                    const received = isOrderReceived(po);
                    return (
                      <tr key={po.id || `${po.beCNo || ""}-${serialNo}`}>
                        <td className="text-center font-bold text-slate-700">{serialNo}</td>
                        <td className="text-center font-bold text-slate-950 whitespace-nowrap">{po.importerName || ""}</td>
                        <td className="text-center font-mono font-bold text-red-600">{po.beCNo || ""}</td>
                        <td className="text-center text-xs font-semibold whitespace-nowrap">{formatDate(po.beCNoDt)}</td>
                        <td className="font-semibold whitespace-nowrap">{po.payOrderName || ""}</td>
                        <td className="font-bold text-slate-950 text-right whitespace-nowrap">
                          <span className="po-bdt-sign">৳</span>
                          {parseFloat(po.payOrderAmount || 0).toLocaleString("en")}
                        </td>
                        <td className="text-center text-xs font-semibold whitespace-nowrap">
                          {po.payOrderMailSendDt ? formatDate(po.payOrderMailSendDt) : <span className="text-slate-500">Not Sent</span>}
                        </td>
                        <td className="text-center text-xs font-bold text-emerald-800 bg-emerald-50/50 whitespace-nowrap">
                          {received ? formatDate(po.payOrderRecivedDt) : <span className="text-amber-700 font-semibold">Pending</span>}
                        </td>
                        <td className="text-center whitespace-nowrap">
                          <span className={`po-badge ${received ? "po-badge--received" : "po-badge--pending"}`}>
                            {received ? "Received" : "Not Received"}
                          </span>
                        </td>
                        <td className="text-xs font-medium">{po.payOrderRemark || "-"}</td>
                        <td className="text-center whitespace-nowrap">
                          <button type="button" onClick={() => openModal(po)} className="po-action-btn po-action-btn--edit" title="Edit">
                            <i className="fa-solid fa-pen-to-square"></i>
                          </button>
                          <button type="button" onClick={() => handleDelete(po)} className="po-action-btn po-action-btn--delete" title="Delete">
                            <i className="fa-solid fa-trash"></i>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {filteredPayOrders.length > 0 && (
              <div className="po-pagination">
                <div>
                  Showing <b>{pageStartIndex + 1}</b> to{" "}
                  <b>{Math.min(pageStartIndex + PAGE_SIZE, filteredPayOrders.length)}</b> of{" "}
                  <b>{filteredPayOrders.length}</b> records ({PAGE_SIZE} per page)
                </div>

                {totalPages > 1 && (
                  <div className="po-page-controls">
                    <button
                      type="button"
                      disabled={safePage === 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      className="po-page-btn"
                    >
                      Prev
                    </button>
                    {pageNumbers.map((page, idx) =>
                      page === "..." ? (
                        <span key={`e-${idx}`} className="px-1.5 font-bold text-slate-400">...</span>
                      ) : (
                        <button
                          key={page}
                          type="button"
                          onClick={() => setCurrentPage(page)}
                          className={`po-page-btn ${safePage === page ? "po-page-btn--active" : ""}`}
                        >
                          {page}
                        </button>
                      ),
                    )}
                    <button
                      type="button"
                      disabled={safePage === totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      className="po-page-btn"
                    >
                      Next
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </main>

        {/* Add / Edit Modal */}
        {modalOpen && (
          <div className="po-modal-backdrop">
            <div className="po-modal-card">
              <div className="po-modal-header">
                <h3 className="font-semibold text-lg">{editingRecord ? "Edit Pay Order" : "Add New Pay Order"}</h3>
                <button type="button" onClick={() => closeModal(true)} className="text-indigo-200 hover:text-white cursor-pointer">
                  <i className="fa-solid fa-xmark text-lg"></i>
                </button>
              </div>

              <form onSubmit={handleFormSubmit} className="po-modal-body">
                {renderFieldInput(FORM_FIELDS[0])}
                {[1, 2, 3].map((row) => (
                  <div key={row} className="po-form-grid">
                    {FORM_FIELDS.filter((f) => f.row === row).map(renderFieldInput)}
                  </div>
                ))}
                <div>
                  <label className="po-label">Remark</label>
                  <textarea
                    rows="2"
                    placeholder="Note or remark (if any)"
                    value={formData.payOrderRemark}
                    onChange={(e) => setFormData((prev) => ({ ...prev, payOrderRemark: e.target.value }))}
                    className="po-input"
                  />
                </div>
                <div className="po-modal-footer">
                  <button type="button" onClick={() => closeModal(true)} className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded-xl text-sm cursor-pointer">
                    Cancel
                  </button>
                  <button type="submit" disabled={isSaving} className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-medium rounded-xl text-sm cursor-pointer">
                    {isSaving ? "Saving..." : "Save Pay Order"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>

      {/* PDF Print View */}
      <div className="po-print-only">
        <div className="po-pdf-banner">
          <h2 className="po-pdf-title">Jobeda Enterprise Limited</h2>
          <p className="po-pdf-subtitle">Pay Order Tracking Report — {activeTabLabel}</p>
        </div>
        <table className="po-pdf-table">
          <colgroup>
            {PDF_COLUMNS.map((col) => (
              <col key={col.label} className={col.className} />
            ))}
          </colgroup>
          <thead>
            <tr>
              {PDF_COLUMNS.map((col) => (
                <th key={col.label}>{col.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filteredPayOrders.map((po, idx) => {
              const received = isOrderReceived(po);
              return (
                <tr key={po.id || idx}>
                  <td className="po-col-sl">{idx + 1}</td>
                  <td className="po-col-importer">{po.importerName || ""}</td>
                  <td className="po-col-cno po-pdf-cno">{po.beCNo || ""}</td>
                  <td className="po-col-becdt">{formatDate(po.beCNoDt, ".")}</td>
                  <td className="po-col-bank">{po.payOrderName || ""}</td>
                  <td className="po-col-amount">
                    {parseFloat(po.payOrderAmount || 0).toLocaleString("en", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </td>
                  <td className="po-col-maildt">{po.payOrderMailSendDt ? formatDate(po.payOrderMailSendDt, ".") : "-"}</td>
                  <td className="po-col-recdt">
                    {received ? formatDate(po.payOrderRecivedDt, ".") : <span className="po-pdf-pending">Pending</span>}
                  </td>
                  <td className="po-col-status">
                    <span className={received ? "po-pdf-received" : "po-pdf-pending"}>
                      {received ? "Received" : "Not Received"}
                    </span>
                  </td>
                  <td className="po-col-remark">{po.payOrderRemark || "-"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import "./PayorderComponent.css";

const BASE_URL = (process.env.REACT_APP_API_URL || "http://192.168.0.158:5000").replace(/\/+$/, "");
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

const TONE_MAP = {
  indigo: { text: "text-slate-800", icon: "bg-indigo-100 text-indigo-600" },
  emerald: { text: "text-emerald-600", icon: "bg-emerald-100 text-emerald-600" },
  amber: { text: "text-amber-600", icon: "bg-amber-100 text-amber-600" },
};

const TABS = [
  { key: "all", label: "All Records" },
  { key: "pending", label: "Not Received" },
  { key: "received", label: "Received" },
];

const REPORT_HEADERS = [
  "SL",
  "Importer Name",
  "C No",
  "BE C No DT",
  "Pay Order Name / Bank",
  "Amount (BDT)",
  "Mail Send DT",
  "Received DT",
  "Status",
  "Remark",
];

const FORM_FIELDS = [
  {
    name: "importerName",
    label: "Importer's Name *",
    type: "text",
    required: true,
    list: "importerSuggestions",
    placeholder: "e.g. Acme Corporation Ltd.",
  },
  { name: "beCNo", label: "BE C No *", type: "text", required: true, row: 1 },
  { name: "beCNoDt", label: "BE C No DT *", type: "date", required: true, row: 1 },
  {
    name: "payOrderName",
    label: "Pay Order Name / Bank *",
    type: "text",
    required: true,
    list: "bankSuggestions",
    row: 2,
  },
  {
    name: "payOrderAmount",
    label: "Pay Order Amount (BDT) *",
    type: "number",
    step: "0.01",
    required: true,
    row: 2,
  },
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

function formatAmount(amount, decimals = 0) {
  const num = parseFloat(amount || 0);
  if (decimals > 0) {
    return num.toLocaleString("en", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
  }
  return num.toLocaleString("en");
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
      const bg = idx % 2 === 1 ? "#f9fafb" : "#ffffff";

      return `
        <tr style="background:${bg};">
          <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:center;">${idx + 1}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 10px;text-align:left;">${escapeHtml(po.importerName)}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:center;">${escapeHtml(po.beCNo)}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:center;">${escapeHtml(formatDate(po.beCNoDt, "."))}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 10px;text-align:left;">${escapeHtml(po.payOrderName)}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 10px;text-align:right;">${escapeHtml(formatAmount(po.payOrderAmount, 2))}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:center;">${po.payOrderMailSendDt ? escapeHtml(formatDate(po.payOrderMailSendDt, ".")) : ""}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:center;">${received ? escapeHtml(formatDate(po.payOrderRecivedDt, ".")) : ""}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:center;">${received ? "Received" : "Not Received"}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 10px;text-align:left;">${escapeHtml(po.payOrderRemark || "")}</td>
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
            <td colspan="10" style="background:#dcfce7;color:#14532d;font-size:10px;font-weight:bold;text-align:center;padding:6px;border:1px solid #cbd5e1;">
              ${escapeHtml(activeTabLabel.toUpperCase())} (${records.length})
            </td>
          </tr>
          <thead>
            <tr style="background:#e2e8f0;color:#0f172a;font-size:10px;font-weight:bold;text-transform:uppercase;">
              ${REPORT_HEADERS.map((h) => `<th style="border:1px solid #94a3b8;padding:7px 8px;text-align:center;">${escapeHtml(h)}</th>`).join("")}
            </tr>
          </thead>
          <tbody style="font-size:10px;">
            ${rowsHtml || `<tr><td colspan="10" style="border:1px solid #cbd5e1;padding:12px;text-align:center;">No records found</td></tr>`}
          </tbody>
        </table>
      </body>
    </html>
  `;
}

function buildPdfHtml(records, activeTabLabel, exportDate) {
  const rowsHtml = records
    .map((po, idx) => {
      const received = isOrderReceived(po);

      return `
        <tr>
          <td class="po-pdf-center po-pdf-nowrap">${idx + 1}</td>
          <td class="po-pdf-center">${escapeHtml(po.importerName || "")}</td>
          <td class="po-pdf-center po-pdf-nowrap po-pdf-cno">${escapeHtml(po.beCNo || "")}</td>
          <td class="po-pdf-center po-pdf-nowrap">${escapeHtml(formatDate(po.beCNoDt, "-"))}</td>
          <td class="po-pdf-center">${escapeHtml(po.payOrderName || "")}</td>
          <td class="po-pdf-right po-pdf-nowrap">৳${escapeHtml(formatAmount(po.payOrderAmount))}</td>
          <td class="po-pdf-center po-pdf-nowrap">${po.payOrderMailSendDt ? escapeHtml(formatDate(po.payOrderMailSendDt, "-")) : `<span style="color:#64748b;">Not Sent</span>`}</td>
          <td class="po-pdf-center po-pdf-nowrap po-pdf-recdt-cell">
            ${received ? escapeHtml(formatDate(po.payOrderRecivedDt, "-")) : `<span class="po-pdf-recdt-pending">Pending</span>`}
          </td>
          <td class="po-pdf-center po-pdf-nowrap">
            <span class="po-pdf-badge ${received ? "po-pdf-badge--received" : "po-pdf-badge--pending"}">
              ${received ? "Received" : "Not Received"}
            </span>
          </td>
          <td class="po-pdf-left">${escapeHtml(po.payOrderRemark || "-")}</td>
        </tr>
      `;
    })
    .join("");

  return `
    <div class="po-pdf-header">
      <h2 class="po-pdf-title">Jobeda Enterprise Limited</h2>
      <p class="po-pdf-subtitle">Pay Order Tracking Report — ${escapeHtml(activeTabLabel)}</p>
    </div>

    <div class="po-pdf-meta">
      <span>Filter: <b>${escapeHtml(activeTabLabel)}</b> (${records.length} Records)</span>
      <span>Export Date: <b>${escapeHtml(exportDate)}</b></span>
    </div>

    <table class="po-pdf-table">
      <thead>
        <tr>
          ${REPORT_HEADERS.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}
        </tr>
      </thead>
      <tbody>
        ${rowsHtml || `<tr><td colspan="10" class="po-pdf-center">No records found</td></tr>`}
      </tbody>
    </table>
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
  const [pdfHtml, setPdfHtml] = useState("");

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

  useEffect(() => {
    const onDocClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener("click", onDocClick);
    return () => document.removeEventListener("click", onDocClick);
  }, []);

  useEffect(() => {
    const clearPdfAfterPrint = () => setPdfHtml("");
    window.addEventListener("afterprint", clearPdfAfterPrint);
    return () => window.removeEventListener("afterprint", clearPdfAfterPrint);
  }, []);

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

  const activeTabLabel = TABS.find((t) => t.key === currentTab)?.label || "All Records";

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

  function exportToPdf() {
    setMenuOpen(false);
    const today = new Date().toISOString().split("T")[0];
    const html = buildPdfHtml(filteredPayOrders, activeTabLabel, formatDate(today, "."));
    setPdfHtml(html);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.print();
      });
    });
  }

  function exportBackup() {
    setMenuOpen(false);
    const dataStr =
      "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(payOrders, null, 2));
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

  function handleTabSelect(tabKey) {
    setCurrentTab(tabKey);
    setCurrentPage(1);
  }

  function renderFieldInput(field) {
    return (
      <div key={field.name}>
        <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
          {field.label}
        </label>
        <input
          type={field.type}
          step={field.step}
          list={field.list}
          required={field.required}
          placeholder={field.placeholder}
          value={formData[field.name]}
          onChange={(e) => setFormData((prev) => ({ ...prev, [field.name]: e.target.value }))}
          className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          autoComplete="off"
        />
      </div>
    );
  }

  return (
    <>
      <div className="po-screen-ui bg-slate-100 text-slate-900 min-h-screen flex flex-col antialiased font-['Inter']">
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

        <main className="flex-1 max-w-[98%] w-full mx-auto px-2 sm:px-4 py-6 flex flex-col space-y-4">
          {/* Stats */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200/70 p-3 sm:p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
            {STAT_CARDS.map(({ key, label, icon, tone }) => (
              <div key={key} className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200/80">
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center text-lg shrink-0 ${TONE_MAP[tone].icon}`}>
                  <i className={`fa-solid ${icon}`}></i>
                </div>
                <div>
                  <p className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">{label}</p>
                  <h3 className={`text-xl font-bold mt-0.5 ${TONE_MAP[tone].text}`}>{indexedOrders.stats[key]}</h3>
                </div>
              </div>
            ))}
          </div>

          {/* Filter, Search & Actions */}
          <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200/70 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[260px] max-w-md">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <i className="fa-solid fa-magnifying-glass"></i>
              </span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search Importer, C No, Bank, Amount, Remark..."
                className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex rounded-xl bg-slate-200 p-1 text-xs sm:text-sm border border-slate-300">
                {TABS.map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => handleTabSelect(tab.key)}
                    className={
                      currentTab === tab.key
                        ? "px-3.5 py-1.5 rounded-lg font-semibold bg-white text-indigo-900 shadow-xs cursor-pointer transition"
                        : "px-3.5 py-1.5 rounded-lg font-medium bg-transparent text-slate-600 hover:bg-white/60 hover:text-slate-900 cursor-pointer transition"
                    }
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => openModal()}
                className="bg-amber-400 hover:bg-amber-500 text-slate-900 font-bold px-4 py-2 rounded-xl text-sm shadow-xs transition flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <i className="fa-solid fa-plus"></i>
                <span>Add Pay Order</span>
              </button>

              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMenuOpen((prev) => !prev);
                  }}
                  className="bg-indigo-800 hover:bg-indigo-900 text-white px-3 py-2 rounded-xl text-sm transition focus:outline-none cursor-pointer"
                  title="Options"
                >
                  <i className="fa-solid fa-ellipsis-vertical"></i>
                </button>

                {menuOpen && (
                  <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-xl border border-slate-200 z-40 text-slate-700 py-1.5">
                    <button type="button" onClick={exportToExcel} className="w-full text-left px-4 py-2.5 text-sm hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer">
                      <i className="fa-solid fa-file-excel text-emerald-600 w-5"></i>
                      <span>Export Excel</span>
                    </button>
                    <button type="button" onClick={exportToPdf} className="w-full text-left px-4 py-2.5 text-sm hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer">
                      <i className="fa-solid fa-file-pdf text-red-600 w-5"></i>
                      <span>Export PDF / Print</span>
                    </button>
                    <button type="button" onClick={exportBackup} className="w-full text-left px-4 py-2.5 text-sm hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer">
                      <i className="fa-solid fa-download text-indigo-600 w-5"></i>
                      <span>Backup (JSON)</span>
                    </button>
                    <button type="button" onClick={() => fileRef.current?.click()} className="w-full text-left px-4 py-2.5 text-sm hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer">
                      <i className="fa-solid fa-upload text-emerald-600 w-5"></i>
                      <span>Restore Backup</span>
                    </button>
                    <input ref={fileRef} type="file" accept=".json" className="hidden" onChange={importBackup} />
                    <div className="border-t border-slate-100 my-1"></div>
                    <button type="button" onClick={clearAllData} className="w-full text-left px-4 py-2.5 text-sm hover:bg-red-50 text-red-600 font-semibold flex items-center gap-2.5 cursor-pointer">
                      <i className="fa-solid fa-trash-can w-5"></i>
                      <span>Reset All Data</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Data Table */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200/70 overflow-hidden flex-1 flex flex-col">
            <div className="overflow-x-auto flex-1">
              <table id="dataTable" className="w-full text-left border-collapse border border-slate-200 text-xs">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-200 text-slate-900 font-bold uppercase tracking-wider text-[11px]">
                    <th className="py-3 px-2.5 border border-slate-200 text-center w-12">SL</th>
                    <th className="py-3 px-2.5 border border-slate-200 text-center min-w-[140px]">Importer Name</th>
                    <th className="py-3 px-2.5 border border-slate-200 text-center w-24">C No</th>
                    <th className="py-3 px-2.5 border border-slate-200 text-center w-28">BE C No DT</th>
                    <th className="py-3 px-2.5 border border-slate-200 text-center min-w-[180px]">Pay Order Name / Bank</th>
                    <th className="py-3 px-2.5 border border-slate-200 text-center w-32">Amount (BDT)</th>
                    <th className="py-3 px-2.5 border border-slate-200 text-center w-28">Mail Send DT</th>
                    <th className="py-3 px-2.5 border border-slate-200 text-center w-28">Received DT</th>
                    <th className="py-3 px-2.5 border border-slate-200 text-center w-28">Status</th>
                    <th className="py-3 px-2.5 border border-slate-200 text-center min-w-[160px]">Remark</th>
                    <th className="py-3 px-2.5 border border-slate-200 text-center w-24">Actions</th>
                  </tr>
                </thead>
                <tbody className="text-slate-900 font-medium">
                  {displayedPayOrders.map((po, index) => {
                    const serialNo = pageStartIndex + index + 1;
                    const received = isOrderReceived(po);
                    return (
                      <tr key={po.id || `${po.beCNo || ""}-${serialNo}`} className="hover:bg-slate-50 transition border-b border-slate-200">
                        <td className="py-2.5 px-2.5 border border-slate-200 text-center font-bold text-slate-700">{serialNo}</td>
                        <td className="py-2.5 px-2.5 border border-slate-200 text-center font-bold text-slate-950 cell-wrap">{po.importerName || ""}</td>
                        <td className="py-2.5 px-2.5 border border-slate-200 text-center font-mono font-bold text-red-600 whitespace-nowrap">{po.beCNo || ""}</td>
                        <td className="py-2.5 px-2.5 border border-slate-200 text-center text-xs font-semibold whitespace-nowrap">{formatDate(po.beCNoDt)}</td>
                        <td className="py-2.5 px-2.5 border border-slate-200 font-semibold cell-wrap">{po.payOrderName || ""}</td>
                        <td className="py-2.5 px-2.5 border border-slate-200 font-bold text-slate-950 text-right whitespace-nowrap">
                          <span className="inline-block text-base font-extrabold leading-none mr-0.5">৳</span>
                          {formatAmount(po.payOrderAmount)}
                        </td>
                        <td className="py-2.5 px-2.5 border border-slate-200 text-center text-xs font-semibold whitespace-nowrap">
                          {po.payOrderMailSendDt ? formatDate(po.payOrderMailSendDt) : <span className="text-slate-500">Not Sent</span>}
                        </td>
                        <td className="py-2.5 px-2.5 border border-slate-200 text-center text-xs font-bold text-emerald-800 bg-emerald-50/50 whitespace-nowrap">
                          {received ? formatDate(po.payOrderRecivedDt) : <span className="text-amber-700 font-semibold">Pending</span>}
                        </td>
                        <td className="py-2.5 px-2.5 border border-slate-200 text-center whitespace-nowrap">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold whitespace-nowrap ${
                              received ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {received ? "Received" : "Not Received"}
                          </span>
                        </td>
                        <td className="py-2.5 px-2.5 border border-slate-200 text-xs font-medium cell-wrap">{po.payOrderRemark || "-"}</td>
                        <td className="py-2.5 px-2.5 border border-slate-200 text-center whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openModal(po)}
                            className="p-1.5 mr-1.5 rounded-lg bg-slate-100 hover:bg-indigo-100 text-indigo-700 transition cursor-pointer"
                            title="Edit"
                          >
                            <i className="fa-solid fa-pen-to-square"></i>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(po)}
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-red-100 text-red-600 transition cursor-pointer"
                            title="Delete"
                          >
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
              <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
                <div>
                  Showing <b className="text-slate-900">{pageStartIndex + 1}</b> to{" "}
                  <b className="text-slate-900">{Math.min(pageStartIndex + PAGE_SIZE, filteredPayOrders.length)}</b> of{" "}
                  <b className="text-slate-900">{filteredPayOrders.length}</b> records ({PAGE_SIZE} per page)
                </div>

                {totalPages > 1 && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      disabled={safePage === 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 font-semibold hover:bg-slate-100 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition"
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
                          className={
                            safePage === page
                              ? "px-3 py-1.5 rounded-lg border border-indigo-600 bg-indigo-600 text-white font-bold cursor-pointer transition"
                              : "px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 font-semibold hover:bg-slate-100 cursor-pointer transition"
                          }
                        >
                          {page}
                        </button>
                      ),
                    )}
                    <button
                      type="button"
                      disabled={safePage === totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 font-semibold hover:bg-slate-100 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition"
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
          <div className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs z-50 flex items-center justify-center p-4">
            <div className="w-full max-w-xl bg-white rounded-2xl overflow-hidden shadow-2xl">
              <div className="px-6 py-4 bg-indigo-700 text-white flex items-center justify-between">
                <h3 className="font-semibold text-lg">{editingRecord ? "Edit Pay Order" : "Add New Pay Order"}</h3>
                <button type="button" onClick={() => closeModal(true)} className="text-indigo-200 hover:text-white cursor-pointer">
                  <i className="fa-solid fa-xmark text-lg"></i>
                </button>
              </div>

              <form onSubmit={handleFormSubmit} className="p-6 max-h-[80vh] overflow-y-auto space-y-4">
                {renderFieldInput(FORM_FIELDS[0])}
                {[1, 2, 3].map((row) => (
                  <div key={row} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {FORM_FIELDS.filter((f) => f.row === row).map(renderFieldInput)}
                  </div>
                ))}
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Remark</label>
                  <textarea
                    rows="2"
                    placeholder="Note or remark (if any)"
                    value={formData.payOrderRemark}
                    onChange={(e) => setFormData((prev) => ({ ...prev, payOrderRemark: e.target.value }))}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div className="pt-3 border-t border-slate-100 flex justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => closeModal(true)}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded-xl text-sm cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-medium rounded-xl text-sm cursor-pointer"
                  >
                    {isSaving ? "Saving..." : "Save Pay Order"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>

      {/* Pagination ছাড়া সব ডাটার PDF Print Container */}
      <div
        className="po-pdf-print-container"
        dangerouslySetInnerHTML={{ __html: pdfHtml }}
      />
    </>
  );
}
import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import "./ExportComponent.css";

const BASE_URL = (process.env.REACT_APP_API_URL || "http://192.168.0.158:5000").replace(/\/+$/, "");
const API_URL = `${BASE_URL}/api/exports`;
const STREAM_URL = `${BASE_URL}/api/exports/stream`;

const DOC_OPTIONS = ["Export", "Billing", "Bill Completed"];
const PAGE_SIZE = 50;

const TABS = [
  { key: "all", label: "All Records" },
  { key: "export", label: "Export Pending" },
  { key: "pending", label: "Bill Pending" },
  { key: "billed", label: "Billed" },
];

const STAT_CARDS = [
  { key: "totalBills", label: "Total Export Bills", icon: "fa-file-lines", color: "text-slate-900", bg: "bg-indigo-100 text-indigo-700" },
  { key: "exportDocPendingCount", label: "Export Doc. Pending", icon: "fa-file-export", color: "text-sky-700", bg: "bg-sky-100 text-sky-700" },
  { key: "billsPendingCount", label: "Bills Pending", icon: "fa-clock", color: "text-amber-700", bg: "bg-amber-100 text-amber-700" },
  { key: "billedCompletedCount", label: "Billed Completed", icon: "fa-circle-check", color: "text-emerald-700", bg: "bg-emerald-100 text-emerald-700" },
];

const EXPORT_REPORT_HEADERS = [
  "SL",
  "Importer Name",
  "JOB No",
  "BE C No",
  "SC / LC NO",
  "Goods",
  "DELIVERY DATE",
  "EXPORT DOC. REC. DT",
  "BILL DATE",
  "REMARK",
];

const emptyForm = {
  importerName: "",
  jobNo: "",
  beCNo: "",
  scLcNo: "",
  goods: "",
  deliveryDate: "",
  exportDocRecDt: "",
  billDate: "",
  docSelect: "Export",
  remarkExtraText: "",
};

// --- Helper Functions ---

function formatDate(dateStr) {
  if (!dateStr) return "-";
  const parts = String(dateStr).split("-");
  return parts.length === 3 ? `${parts[2]}.${parts[1]}.${parts[0]}` : dateStr;
}

function escapeHtml(text) {
  return String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildRemark(docSelect, extraText) {
  const doc = (docSelect || "Export").trim();
  const extra = doc === "Bill Completed" ? "" : (extraText || "").trim();
  return extra ? `Documents: ${doc} - ${extra}` : `Documents: ${doc}`;
}

function parseRemark(remarkText) {
  const raw = String(remarkText || "").replace(/^documents\s*:\s*/i, "").trim();
  const matchedDoc = DOC_OPTIONS.find((opt) => raw.toLowerCase().startsWith(opt.toLowerCase())) || "Export";
  const rest = raw.slice(matchedDoc.length).replace(/^\s*[-,]\s*/, "").trim();
  return {
    docSelect: matchedDoc,
    remarkExtraText: matchedDoc === "Bill Completed" ? "" : rest,
  };
}

function getRemarkDocType(item) {
  return parseRemark(item?.remark).docSelect;
}

function toForm(item) {
  if (!item) return emptyForm;
  return {
    importerName: item.importerName || "",
    jobNo: item.jobNo || "",
    beCNo: item.beCNo || item.cNo || "",
    scLcNo: item.scLcNo || item.lcNo || item.scNo || "",
    goods: item.goods || "",
    deliveryDate: item.deliveryDate || "",
    exportDocRecDt: item.exportDocRecDt || "",
    billDate: item.billDate || "",
    ...parseRemark(item.remark),
  };
}

function toPayload(form) {
  return {
    importerName: (form.importerName || "").trim(),
    jobNo: (form.jobNo || "").trim(),
    beCNo: (form.beCNo || "").trim(),
    scLcNo: (form.scLcNo || "").trim(),
    goods: (form.goods || "").trim(),
    deliveryDate: form.deliveryDate || "",
    exportDocRecDt: form.exportDocRecDt || "",
    billDate: form.billDate || "",
    remark: buildRemark(form.docSelect, form.remarkExtraText),
  };
}

function buildExportExcelHtml(records, tabLabel, selectedMonth, exportDate) {
  const rowsHtml = records
    .map((item, idx) => {
      const beC = item.beCNo || item.cNo || "";
      const scLc = item.scLcNo || item.lcNo || item.scNo || "";
      const isBilled = Boolean(item.billDate && String(item.billDate).trim());
      const billDateText = isBilled ? formatDate(item.billDate) : "Pending";
      const bg = idx % 2 === 1 ? "#f8fafc" : "#ffffff";

      return `
        <tr style="background:${bg};">
          <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:center;">${idx + 1}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 10px;text-align:left;font-weight:bold;">${escapeHtml(item.importerName || "")}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:center;color:#4338ca;font-weight:bold;">${escapeHtml(item.jobNo || "")}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:center;font-weight:600;">${escapeHtml(beC)}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:center;font-weight:600;">${escapeHtml(scLc)}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 10px;text-align:left;">${escapeHtml(item.goods || "")}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:center;">${escapeHtml(formatDate(item.deliveryDate))}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:center;">${escapeHtml(formatDate(item.exportDocRecDt))}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:center;font-weight:bold;color:${isBilled ? "#047857" : "#b45309"};">${escapeHtml(billDateText)}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 10px;text-align:left;">${escapeHtml(item.remark || "-")}</td>
        </tr>
      `;
    })
    .join("");

  return `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head><meta charset="UTF-8" /></head>
      <body style="font-family:Calibri,Arial,sans-serif;color:#0f172a;background:#ffffff;">
        <table style="border-collapse:collapse;width:100%;">
          <tr>
            <td colspan="10" style="font-size:16px;font-weight:bold;text-align:center;padding:8px 6px;border-bottom:2px solid #1e1b4b;">
              JOBEDA ENTERPRISE LIMITED
            </td>
          </tr>
          <tr>
            <td colspan="10" style="font-size:11px;font-weight:600;text-align:center;padding:5px 6px;color:#334155;">
              Export Bill Tracking Report (${escapeHtml(tabLabel)}${selectedMonth ? ` - ${escapeHtml(selectedMonth)}` : ""})
            </td>
          </tr>
          <tr>
            <td colspan="10" style="font-size:10px;text-align:right;padding:4px 8px;">
              Export Date: <b>${escapeHtml(exportDate)}</b>
            </td>
          </tr>
          <tr>
            <td colspan="10" style="background:#e0e7ff;color:#1e1b4b;font-size:10px;font-weight:bold;text-align:center;padding:6px;border:1px solid #cbd5e1;">
              ${escapeHtml(tabLabel.toUpperCase())} (${records.length})
            </td>
          </tr>
          <thead>
            <tr style="background:#e2e8f0;color:#0f172a;font-size:10px;font-weight:bold;text-transform:uppercase;">
              ${EXPORT_REPORT_HEADERS.map((h) => `<th style="border:1px solid #94a3b8;padding:7px 8px;text-align:center;">${escapeHtml(h)}</th>`).join("")}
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

function buildExportPdfHtml(records, tabLabel, selectedMonth, exportDate) {
  const rowsHtml = records
    .map((item, idx) => {
      const beC = item.beCNo || item.cNo || "";
      const scLc = item.scLcNo || item.lcNo || item.scNo || "";
      const isBilled = Boolean(item.billDate && String(item.billDate).trim());
      const billDateText = isBilled ? formatDate(item.billDate) : "Pending";

      return `
        <tr>
          <td class="text-center">${idx + 1}</td>
          <td class="text-left export-cell-wrap"><b>${escapeHtml(item.importerName || "")}</b></td>
          <td class="text-center job-no-cell">${escapeHtml(item.jobNo || "")}</td>
          <td class="text-center">${escapeHtml(beC)}</td>
          <td class="text-center">${escapeHtml(scLc)}</td>
          <td class="text-left export-cell-wrap">${escapeHtml(item.goods || "")}</td>
          <td class="text-center">${escapeHtml(formatDate(item.deliveryDate))}</td>
          <td class="text-center">${escapeHtml(formatDate(item.exportDocRecDt))}</td>
          <td class="text-center">
            <span class="${isBilled ? "status-billed" : "status-pending"}">${escapeHtml(billDateText)}</span>
          </td>
          <td class="text-left export-cell-wrap">${escapeHtml(item.remark || "-")}</td>
        </tr>
      `;
    })
    .join("");

  return `
    <div class="export-print-header">
      <h2>Jobeda Enterprise Limited</h2>
      <p>
        Export Bill Tracking Report — ${escapeHtml(tabLabel)}
        ${selectedMonth ? `| Month: ${escapeHtml(selectedMonth)}` : ""}
        | Total: ${records.length} | Export Date: ${escapeHtml(exportDate)}
      </p>
    </div>

    <table>
      <thead>
        <tr>
          ${EXPORT_REPORT_HEADERS.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}
        </tr>
      </thead>
      <tbody>
        ${rowsHtml || `<tr><td colspan="10" class="text-center">No records found</td></tr>`}
      </tbody>
    </table>
  `;
}

// --- Main Component ---

export default function ExportComponent() {
  const [bills, setBills] = useState([]);
  const [tab, setTab] = useState("all");
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [monthFilter, setMonthFilter] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pdfHtml, setPdfHtml] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const menuRef = useRef(null);
  const fileRef = useRef(null);
  const modalOpenRef = useRef(false);

  useEffect(() => {
    modalOpenRef.current = modalOpen;
  }, [modalOpen]);

  const fetchBills = useCallback(async () => {
    try {
      const res = await fetch(API_URL, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data)) setBills(data);
    } catch (err) {
      console.error("Fetch error:", err);
    }
  }, []);

  const replaceBills = useCallback(async (list) => {
    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(list),
      });
      if (!res.ok) return false;
      const body = await res.json().catch(() => null);
      setBills(Array.isArray(body?.data) ? body.data : list);
      return true;
    } catch (err) {
      console.error("Replace error:", err);
      return false;
    }
  }, []);

  useEffect(() => {
    fetchBills();
    let es;
    try {
      es = new EventSource(STREAM_URL);
      es.onmessage = (e) => {
        const msg = JSON.parse(e.data || "{}");
        if (msg.type === "exports_updated" && !modalOpenRef.current) fetchBills();
      };
    } catch {
      // ignore SSE error
    }

    const onVisible = () => {
      if (document.visibilityState === "visible" && !modalOpenRef.current) fetchBills();
    };
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      es?.close();
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [fetchBills]);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener("click", onClickOutside);
    return () => document.removeEventListener("click", onClickOutside);
  }, []);

  useEffect(() => {
    const clearPdfAfterPrint = () => setPdfHtml("");
    window.addEventListener("afterprint", clearPdfAfterPrint);
    return () => window.removeEventListener("afterprint", clearPdfAfterPrint);
  }, []);

  useEffect(() => {
    setPage(1);
  }, [tab, search, monthFilter]);

  const importers = useMemo(
    () => [...new Set(bills.map((b) => (b.importerName || "").trim()).filter(Boolean))],
    [bills],
  );

  const monthBills = useMemo(() => {
    if (!monthFilter) return bills;
    return bills.filter((b) => String(b.billDate || "").startsWith(monthFilter));
  }, [bills, monthFilter]);

  const stats = useMemo(() => {
    let exportDocPendingCount = 0;
    let billsPendingCount = 0;
    let billedCompletedCount = 0;

    for (const item of monthBills) {
      const docType = getRemarkDocType(item);
      if (docType === "Export") exportDocPendingCount++;
      else if (docType === "Billing") billsPendingCount++;
      else if (docType === "Bill Completed") billedCompletedCount++;
    }

    return {
      totalBills: monthBills.length,
      exportDocPendingCount,
      billsPendingCount,
      billedCompletedCount,
    };
  }, [monthBills]);

  const filteredBills = useMemo(() => {
    const q = search.toLowerCase().trim();
    return monthBills.filter((item) => {
      const docType = getRemarkDocType(item);
      if (tab === "export" && docType !== "Export") return false;
      if (tab === "pending" && docType !== "Billing") return false;
      if (tab === "billed" && docType !== "Bill Completed") return false;
      if (!q) return true;

      const beC = item.beCNo || item.cNo || "";
      const scLc = item.scLcNo || item.lcNo || item.scNo || "";
      return [item.importerName, item.jobNo, beC, scLc, item.goods, item.remark].some(
        (val) => val && String(val).toLowerCase().includes(q),
      );
    });
  }, [monthBills, tab, search]);

  const totalPages = Math.max(1, Math.ceil(filteredBills.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const visibleBills = filteredBills.slice(startIdx, startIdx + PAGE_SIZE);

  // --- Form & CRUD Handlers ---

  function openForm(item = null) {
    setMenuOpen(false);
    setEditing(item);
    setForm(toForm(item));
    setModalOpen(true);
  }

  function closeForm(sync = false) {
    setModalOpen(false);
    setEditing(null);
    setForm(emptyForm);
    if (sync) fetchBills();
  }

  function updateRemark(nextDoc, nextExtra) {
    setForm((prev) => ({
      ...prev,
      docSelect: nextDoc,
      remarkExtraText: nextDoc === "Bill Completed" ? "" : nextExtra,
    }));
  }

  function isDuplicateJob(jobNo, ignoreId = null) {
    const target = String(jobNo || "").trim().toLowerCase();
    if (!target) return false;
    return bills.some(
      (b) => b.id !== ignoreId && String(b.jobNo || "").trim().toLowerCase() === target,
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (saving) return;

    const payload = toPayload(form);
    if (!payload.jobNo) return alert("JOB No আবশ্যক।");

    if (isDuplicateJob(payload.jobNo, editing?.id || null)) {
      return alert(`সতর্কতা: JOB No "${payload.jobNo}" ইতিমধ্যে রয়েছে! ডুপ্লিকেট এন্ট্রি করা যাবে না।`);
    }

    setSaving(true);
    try {
      const isEdit = Boolean(editing?.id);
      const url = isEdit ? `${API_URL}/${encodeURIComponent(editing.id)}` : `${API_URL}/item`;
      const res = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(isEdit ? { data: payload, baseVersion: editing.version } : payload),
      });
      const data = await res.json().catch(() => ({}));

      if (res.status === 409) {
        if (Array.isArray(data.data)) setBills(data.data);
        alert(data.message || `JOB No "${payload.jobNo}" ডুপ্লিকেট বা কনফ্লিক্ট হয়েছে।`);
        return;
      }

      if (!res.ok) return alert(data.message || "ডাটা সেভ করা যায়নি।");

      if (Array.isArray(data.data)) setBills(data.data);
      else await fetchBills();
      closeForm(false);
    } catch (err) {
      console.error("Submit error:", err);
      alert("সার্ভারে সমস্যা হয়েছে।");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(item) {
    if (!window.confirm("Are you sure you want to delete this record?")) return;
    try {
      if (item?.id) {
        const res = await fetch(`${API_URL}/${encodeURIComponent(item.id)}`, { method: "DELETE" });
        const data = await res.json().catch(() => ({}));
        if (res.ok && Array.isArray(data.data)) {
          setBills(data.data);
          return;
        }
      }
      await replaceBills(bills.filter((row) => row !== item));
    } catch (err) {
      console.error("Delete error:", err);
    }
  }

  // --- Export / Import Handlers (Exports ALL filteredBills in current tab) ---

  function getActiveTabTitle() {
    return TABS.find((t) => t.key === tab)?.label || "All Records";
  }

  function exportExcel() {
    setMenuOpen(false);
    if (!filteredBills.length) return alert("Export করার মতো কোনো ডাটা নেই।");

    const today = new Date().toISOString().split("T")[0];
    const html = buildExportExcelHtml(
      filteredBills,
      getActiveTabTitle(),
      monthFilter,
      formatDate(today),
    );

    const blob = new Blob(["\ufeff" + html], { type: "application/vnd.ms-excel;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `export_bills_${tab}_${today}.xls`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportPdf() {
    setMenuOpen(false);
    if (!filteredBills.length) return alert("Print/PDF করার মতো কোনো ডাটা নেই।");

    const today = new Date().toISOString().split("T")[0];
    const html = buildExportPdfHtml(
      filteredBills,
      getActiveTabTitle(),
      monthFilter,
      formatDate(today),
    );
    setPdfHtml(html);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.print();
      });
    });
  }

  function exportJson() {
    setMenuOpen(false);
    const href = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(bills, null, 2));
    const a = document.createElement("a");
    a.href = href;
    a.download = `export_bills_backup_${new Date().toISOString().split("T")[0]}.json`;
    a.click();
  }

  function importJson(e) {
    setMenuOpen(false);
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        if (!Array.isArray(parsed)) return alert("Invalid JSON file");
        await replaceBills(parsed);
      } catch {
        alert("Invalid JSON file");
      } finally {
        e.target.value = "";
      }
    };
    reader.readAsText(file);
  }

  async function resetAll() {
    setMenuOpen(false);
    if (window.confirm("WARNING: All data will be deleted!")) await replaceBills([]);
  }

  const isCompletedDoc = form.docSelect === "Bill Completed";

  return (
    <>
      <div className="bg-slate-100 text-slate-900 min-h-screen flex flex-col antialiased font-['Inter'] no-print">
        <datalist id="importerSuggestions">
          {importers.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>

        <main className="flex-1 max-w-[98%] w-full mx-auto px-2 sm:px-4 py-6 flex flex-col space-y-4">
          {/* Stats */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200/70 p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 no-print">
            {STAT_CARDS.map((card) => (
              <div key={card.key} className="flex items-center justify-between p-3 bg-slate-100 rounded-xl border border-slate-200/70">
                <div>
                  <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">{card.label}</p>
                  <h3 className={`text-2xl font-bold mt-1 ${card.color}`}>{stats[card.key]}</h3>
                </div>
                <div className={`p-3 rounded-lg ${card.bg}`}>
                  <i className={`fa-solid ${card.icon} text-lg`}></i>
                </div>
              </div>
            ))}
          </div>

          {/* Filter & Controls */}
          <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200/70 flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3 no-print">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="relative sm:w-72">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <i className="fa-solid fa-magnifying-glass"></i>
                </span>
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search Importer, JOB No, BE C No, Goods, Remark..."
                  className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5">
                <span className="w-7 h-7 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center">
                  <i className="fa-regular fa-calendar text-xs"></i>
                </span>
                <label className="text-xs font-bold text-slate-700 whitespace-nowrap">Bill Date:</label>
                <input
                  type="month"
                  value={monthFilter}
                  onChange={(e) => setMonthFilter(e.target.value)}
                  className="bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                {monthFilter && (
                  <button
                    type="button"
                    onClick={() => setMonthFilter("")}
                    className="px-2 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 text-xs font-semibold cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between xl:justify-end gap-3">
              <div className="inline-flex rounded-xl bg-slate-200 p-1 text-xs sm:text-sm border border-slate-300">
                {TABS.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setTab(t.key)}
                    className={
                      tab === t.key
                        ? "px-3.5 py-1.5 rounded-lg font-semibold bg-white text-indigo-900 border border-indigo-200 shadow-sm cursor-pointer"
                        : "px-3.5 py-1.5 rounded-lg font-medium text-slate-700 hover:bg-white/60 cursor-pointer"
                    }
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => openForm()}
                  className="bg-amber-400 hover:bg-amber-500 text-slate-950 font-bold px-4 py-2 rounded-xl text-sm shadow flex items-center space-x-2 cursor-pointer"
                >
                  <i className="fa-solid fa-plus"></i>
                  <span>Add Export Bill</span>
                </button>

                <div className="relative" ref={menuRef}>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setMenuOpen((prev) => !prev);
                    }}
                    className="bg-indigo-800 hover:bg-indigo-900 text-white p-2.5 rounded-xl text-sm cursor-pointer shadow"
                  >
                    <i className="fa-solid fa-ellipsis-vertical"></i>
                  </button>

                  {menuOpen && (
                    <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-xl border border-slate-100 z-50 text-slate-800 font-medium py-1">
                      <button type="button" onClick={exportExcel} className="w-full text-left px-4 py-2.5 text-sm hover:bg-slate-50 flex items-center space-x-2 cursor-pointer">
                        <i className="fa-solid fa-file-excel text-emerald-600 w-5"></i>
                        <span>Export Excel</span>
                      </button>
                      <button type="button" onClick={exportPdf} className="w-full text-left px-4 py-2.5 text-sm hover:bg-slate-50 flex items-center space-x-2 cursor-pointer">
                        <i className="fa-solid fa-file-pdf text-red-600 w-5"></i>
                        <span>Export PDF / Print</span>
                      </button>
                      <button type="button" onClick={exportJson} className="w-full text-left px-4 py-2.5 text-sm hover:bg-slate-50 flex items-center space-x-2 cursor-pointer">
                        <i className="fa-solid fa-download text-indigo-600 w-5"></i>
                        <span>Backup (JSON)</span>
                      </button>
                      <button type="button" onClick={() => fileRef.current?.click()} className="w-full text-left px-4 py-2.5 text-sm hover:bg-slate-50 flex items-center space-x-2 cursor-pointer">
                        <i className="fa-solid fa-upload text-emerald-600 w-5"></i>
                        <span>Restore Backup</span>
                      </button>
                      <input ref={fileRef} type="file" accept=".json" className="hidden" onChange={importJson} />
                      <div className="border-t border-slate-100 my-1"></div>
                      <button type="button" onClick={resetAll} className="w-full text-left px-4 py-2.5 text-sm hover:bg-red-50 text-red-600 font-semibold flex items-center space-x-2 cursor-pointer">
                        <i className="fa-solid fa-trash-can w-5"></i>
                        <span>Reset All Data</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Table */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200/70 overflow-hidden flex-1 flex flex-col">
            <div className="overflow-x-auto flex-1">
              <table className="w-full text-left border-collapse border border-slate-200 text-xs sm:text-sm">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-200 text-slate-900 font-bold uppercase tracking-wider text-[11px]">
                    <th className="py-3 px-2 border border-slate-200 text-center w-10">SL</th>
                    <th className="py-3 px-3 border border-slate-200 min-w-[150px]">Importer Name</th>
                    <th className="py-3 px-2 border border-slate-200 w-28 text-center">JOB No</th>
                    <th className="py-3 px-2 border border-slate-200 w-28 text-center">BE C No</th>
                    <th className="py-3 px-3 border border-slate-200 min-w-[140px] text-center">SC / LC NO</th>
                    <th className="py-3 px-3 border border-slate-200 min-w-[170px]">Goods</th>
                    <th className="py-3 px-2 border border-slate-200 w-28 text-center">DELIVERY DATE</th>
                    <th className="py-3 px-2 border border-slate-200 w-32 text-center">EXPORT DOC. REC. DT</th>
                    <th className="py-3 px-2 border border-slate-200 w-28 text-center">BILL DATE</th>
                    <th className="py-3 px-3 border border-slate-200 min-w-[160px]">REMARK</th>
                    <th className="py-3 px-2 border border-slate-200 text-center no-print w-20">ACTIONS</th>
                  </tr>
                </thead>
                <tbody className="text-slate-900 font-medium">
                  {visibleBills.map((item, idx) => {
                    const sl = startIdx + idx + 1;
                    const beC = item.beCNo || item.cNo || "";
                    const scLc = item.scLcNo || item.lcNo || item.scNo || "";
                    const hasBillDate = Boolean(item.billDate && String(item.billDate).trim());

                    return (
                      <tr key={item.id || `${item.jobNo}-${sl}`} className="hover:bg-slate-50 border-b border-slate-200">
                        <td className="py-3 px-2 border border-slate-200 text-center font-bold text-slate-700">{sl}</td>
                        <td className="py-3 px-3 border border-slate-200 font-bold text-slate-950 export-cell-wrap">{item.importerName || ""}</td>
                        <td className="py-3 px-2 border border-slate-200 text-center font-bold text-indigo-700 whitespace-nowrap">{item.jobNo || ""}</td>
                        <td className="py-3 px-2 border border-slate-200 text-center font-semibold whitespace-nowrap">{beC}</td>
                        <td className="py-3 px-3 border border-slate-200 text-center font-semibold whitespace-nowrap">{scLc}</td>
                        <td className="py-3 px-3 border border-slate-200 text-xs export-cell-wrap">{item.goods || ""}</td>
                        <td className="py-3 px-2 border border-slate-200 text-center text-xs font-semibold whitespace-nowrap">{formatDate(item.deliveryDate)}</td>
                        <td className="py-3 px-2 border border-slate-200 text-center text-xs font-semibold whitespace-nowrap">{formatDate(item.exportDocRecDt)}</td>
                        <td className="py-3 px-2 border border-slate-200 text-center whitespace-nowrap">
                          {hasBillDate ? (
                            <span className="bg-emerald-100 text-emerald-800 text-xs px-2.5 py-1 rounded-md font-bold">
                              {formatDate(item.billDate)}
                            </span>
                          ) : (
                            <span className="bg-amber-50 text-amber-700 border border-amber-300 text-xs px-2.5 py-1 rounded-md font-semibold">
                              Pending
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 border border-slate-200 text-xs export-cell-wrap">{item.remark || "-"}</td>
                        <td className="py-3 px-2 border border-slate-200 text-center whitespace-nowrap space-x-1 no-print">
                          <button type="button" onClick={() => openForm(item)} className="p-1.5 bg-slate-100 hover:bg-indigo-50 text-indigo-700 rounded-lg cursor-pointer" title="Edit">
                            <i className="fa-solid fa-pen"></i>
                          </button>
                          <button type="button" onClick={() => handleDelete(item)} className="p-1.5 bg-slate-100 hover:bg-red-50 text-red-600 rounded-lg cursor-pointer" title="Delete">
                            <i className="fa-solid fa-trash-can"></i>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {filteredBills.length > 0 && (
              <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600 no-print">
                <div>
                  Showing <span className="font-bold text-slate-900">{startIdx + 1}</span> to{" "}
                  <span className="font-bold text-slate-900">{Math.min(startIdx + PAGE_SIZE, filteredBills.length)}</span> of{" "}
                  <span className="font-bold text-slate-900">{filteredBills.length}</span> records (50 per page)
                </div>
                {totalPages > 1 && (
                  <div className="flex items-center gap-1.5">
                    <button type="button" disabled={safePage === 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold disabled:opacity-40 cursor-pointer">
                      Prev
                    </button>
                    <span className="px-2 font-bold text-slate-800">{safePage} / {totalPages}</span>
                    <button type="button" disabled={safePage === totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold disabled:opacity-40 cursor-pointer">
                      Next
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </main>

        {/* Modal */}
        {modalOpen && (
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden">
              <div className="px-6 py-4 bg-indigo-700 text-white flex items-center justify-between">
                <h3 className="font-semibold text-lg">{editing ? "Edit Export Bill" : "Add New Export Bill"}</h3>
                <button type="button" onClick={() => closeForm(true)} className="text-indigo-200 hover:text-white p-1 cursor-pointer">
                  <i className="fa-solid fa-xmark text-lg"></i>
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Importer Name *</label>
                    <input type="text" list="importerSuggestions" required value={form.importerName} onChange={(e) => setForm({ ...form, importerName: e.target.value })} className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm" autoComplete="off" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">JOB No *</label>
                    <input type="text" required value={form.jobNo} onChange={(e) => setForm({ ...form, jobNo: e.target.value })} className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm" />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">BE C No</label>
                    <input type="text" value={form.beCNo} onChange={(e) => setForm({ ...form, beCNo: e.target.value })} className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">SC / LC NO</label>
                    <input type="text" value={form.scLcNo} onChange={(e) => setForm({ ...form, scLcNo: e.target.value })} className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Goods</label>
                  <input type="text" value={form.goods} onChange={(e) => setForm({ ...form, goods: e.target.value })} className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm" />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-slate-50 p-3.5 rounded-xl border border-slate-200/70">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">DELIVERY DATE</label>
                    <input type="date" value={form.deliveryDate} onChange={(e) => setForm({ ...form, deliveryDate: e.target.value })} className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-sky-700 uppercase mb-1">Export Doc. Rec. Dt</label>
                    <input type="date" value={form.exportDocRecDt} onChange={(e) => setForm({ ...form, exportDocRecDt: e.target.value })} className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-emerald-700 uppercase mb-1">BILL DATE</label>
                    <input type="date" value={form.billDate} onChange={(e) => setForm({ ...form, billDate: e.target.value })} className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">REMARK</label>
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2.5">
                    <div className="flex items-center gap-2.5">
                      <span className="text-sm font-semibold text-slate-800 whitespace-nowrap">Documents:</span>
                      <select
                        value={form.docSelect}
                        onChange={(e) => updateRemark(e.target.value, form.remarkExtraText)}
                        className="w-48 px-3 py-2 bg-white border border-slate-300 rounded-xl text-sm font-medium text-slate-800 cursor-pointer"
                      >
                        {DOC_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                    </div>

                    <textarea
                      rows="2"
                      disabled={isCompletedDoc}
                      value={form.remarkExtraText}
                      onChange={(e) => updateRemark(form.docSelect, e.target.value)}
                      placeholder={isCompletedDoc ? "Bill Completed selected — remark disabled" : "Write remark here..."}
                      className={
                        isCompletedDoc
                          ? "w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm bg-slate-100 text-slate-400 cursor-not-allowed"
                          : "w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm bg-white text-slate-900"
                      }
                    />
                  </div>
                </div>

                <div className="pt-4 flex items-center justify-end space-x-3 border-t border-slate-100">
                  <button type="button" onClick={() => closeForm(true)} className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded-xl text-sm cursor-pointer">
                    Cancel
                  </button>
                  <button type="submit" disabled={saving} className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-medium rounded-xl text-sm shadow cursor-pointer">
                    {saving ? "Saving..." : "Save Export Bill"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>

      {/* Pagination ছাড়া সব ডাটার PDF Print Container */}
      <div
        className="export-pdf-print-container"
        dangerouslySetInnerHTML={{ __html: pdfHtml }}
      />
    </>
  );
}

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { getModuleEndpoints } from "../services/api";
import "./ProvisionalAssessmentComponent.css";

const { apiUrl: API_URL, streamUrl: STREAM_URL } = getModuleEndpoints("provisionalassessment");

const TEXT_FIELDS = [
  "jobNo", "importerName", "customFileNo", "goodsName",
  "lcPart", "lcNo", "beCNo", "currency", "remarks",
];
const DATE_FIELDS = ["beDate", "expiryDate"];
const NUMBER_FIELDS = ["piValue", "invoiceValue", "piBalance", "bankGuaranteeAmount"];
const EXPIRY_WARNING_DAYS = 20;

const CURRENCIES = [
  { code: "USD", symbol: "$" }, { code: "EUR", symbol: "€" }, { code: "BDT", symbol: "৳" },
  { code: "GBP", symbol: "£" }, { code: "JPY", symbol: "¥" }, { code: "CNY", symbol: "CN¥" },
  { code: "AED", symbol: "AED " }, { code: "SGD", symbol: "S$" },
];
const CURRENCY_SYMBOL_MAP = Object.freeze(
  CURRENCIES.reduce((acc, c) => ({ ...acc, [c.code]: c.symbol }), {}),
);

const emptyForm = Object.freeze({
  jobNo: "", importerName: "", customFileNo: "", goodsName: "", lcPart: "",
  lcNo: "", beCNo: "", beDate: "", expiryDate: "", currency: "USD",
  piValue: "", invoiceValue: "", piBalance: "", bankGuaranteeAmount: "", remarks: "",
});

const TABS = [
  { key: "pending", label: "Pending Assessment" },
  { key: "expiring", label: "Expiring / Expired" },
  { key: "bg", label: "Bank Guarantee" },
  { key: "settled", label: "Settled" },
];

const BANNER_MAP = Object.freeze({
  pending: { title: "Pending Provisional Assessment", cls: "bg-amber-50/90 border-b border-amber-200/80 py-3 px-4 text-center text-amber-950" },
  expiring: { title: "Expiring (<= 20 Days) / Expired Assessments", cls: "bg-rose-50/90 border-b border-rose-200/80 py-3 px-4 text-center text-rose-950" },
  bg: { title: "Bank Guarantee Records", cls: "bg-purple-50/90 border-b border-purple-200/80 py-3 px-4 text-center text-purple-950" },
  settled: { title: "Settled Provisional Assessments", cls: "bg-emerald-50/90 border-b border-emerald-200/80 py-3 px-4 text-center text-emerald-950" },
});

const TABLE_HEADERS = [
  { key: "sl", label: "SL", className: "col-sl" },
  { key: "je", label: "JE NO", className: "col-je" },
  { key: "importer", label: "IMPORTER NAME", className: "col-importer" },
  { key: "file", label: "CUSTOM FILE NO", className: "col-file" },
  { key: "goods", label: "GOODS NAME", className: "col-goods" },
  { key: "lcpart", label: "LC PART", className: "col-lcpart" },
  { key: "lc", label: "LC NO", className: "col-lc" },
  { key: "bec", label: "BE C NO", className: "col-bec" },
  { key: "bedate", label: "BE DATE", className: "col-date col-bedate" },
  { key: "exp", label: "EXPAIR DT", className: "col-date col-expiry" },
  { key: "pi", label: "PI VALUE", className: "col-money col-pi" },
  { key: "inv", label: "INVOICE VALUE", className: "col-money col-inv" },
  { key: "bal", label: "PI BALANCE", className: "col-money col-bal" },
  { key: "bg", label: "BG AMOUNT (৳)", className: "col-money col-bg" },
  { key: "remarks", label: "REMARKS", className: "col-remark" },
  { key: "action", label: "ACTIONS", className: "col-action no-print" },
];

// একাধিক পার্ট থাকা LC-এর জন্য খুব হালকা ব্যাকগ্রাউন্ড ও বর্ডার প্যালেট
const LC_GROUP_PALETTE = [
  { bg: "#f0f9ff", border: "#0284c7" }, // sky
  { bg: "#f0fdf4", border: "#16a34a" }, // green
  { bg: "#fefce8", border: "#ca8a04" }, // amber
  { bg: "#faf5ff", border: "#9333ea" }, // purple
  { bg: "#fdf2f8", border: "#db2777" }, // pink
  { bg: "#f0fdfa", border: "#0d9488" }, // teal
];

const PART_WORD_RANK = Object.freeze({
  first: 1, "1st": 1, second: 2, "2nd": 2, third: 3, "3rd": 3, fourth: 4, "4th": 4, fifth: 5, "5th": 5,
});

const normalizeKey = (v) => String(v || "").trim().toLowerCase();
const toNumOrNull = (v) => (v === "" || v === null || v === undefined || Number.isNaN(Number(v)) ? null : Number(v));

function getPartOrderRank(lcPart) {
  const raw = normalizeKey(lcPart);
  if (!raw) return 500;
  if (/\b(last|final|end)\b/.test(raw)) return 999999;
  const numMatch = raw.match(/(\d+)/);
  if (numMatch) return Number(numMatch[1]);
  for (const [k, v] of Object.entries(PART_WORD_RANK)) {
    if (raw.includes(k)) return v;
  }
  return 500;
}

const isFirstPart = (lcPart) => getPartOrderRank(lcPart) === 1;

function formatDate(dateStr) {
  if (!dateStr) return "-";
  const [y, m, d] = String(dateStr).split("T")[0].split("-");
  return d && m && y ? `${d}.${m}.${y}` : String(dateStr);
}

function getDaysUntilDate(dateStr, todayStr) {
  if (!dateStr) return null;
  const t = Date.parse(`${String(dateStr).split("T")[0]}T00:00:00Z`);
  const now = Date.parse(`${todayStr}T00:00:00Z`);
  return Number.isNaN(t) || Number.isNaN(now) ? null : Math.round((t - now) / 86400000);
}

function formatMoney(val, currencyCode = "USD") {
  const n = toNumOrNull(val);
  if (n === null) return "-";
  const sym = CURRENCY_SYMBOL_MAP[currencyCode] ?? `${currencyCode} `;
  return `${sym}${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

const formatBdtMoney = (val) => formatMoney(val, "BDT");

function normalizeRecord(raw, status = "pending") {
  const record = { status };
  TEXT_FIELDS.forEach((f) => { record[f] = String(raw?.[f] ?? "").trim(); });
  if (!CURRENCY_SYMBOL_MAP[record.currency]) record.currency = "USD";
  DATE_FIELDS.forEach((f) => { record[f] = raw?.[f] ? String(raw[f]).split("T")[0] : ""; });
  NUMBER_FIELDS.forEach((f) => {
    const n = toNumOrNull(raw?.[f]);
    record[f] = n === null ? "" : n;
  });
  return record;
}

function enrichRecordsWithLcChain(records) {
  const groups = new Map();
  const groupOrder = [];

  records.forEach((item, idx) => {
    const key = normalizeKey(item.lcNo) || `__single_${item.id || idx}`;
    if (!groups.has(key)) {
      groups.set(key, []);
      groupOrder.push(key);
    }
    groups.get(key).push({ item, origIdx: idx });
  });

  const enriched = [];
  let dupGroupIndex = 0;

  for (const key of groupOrder) {
    const list = groups.get(key);
    const hasRealLc = !key.startsWith("__single_");
    const sorted = hasRealLc
      ? [...list].sort((a, b) => getPartOrderRank(a.item.lcPart) - getPartOrderRank(b.item.lcPart) || a.origIdx - b.origIdx)
      : list;

    const isDuplicateLc = hasRealLc && sorted.length > 1;
    const palette = isDuplicateLc ? LC_GROUP_PALETTE[dupGroupIndex++ % LC_GROUP_PALETTE.length] : null;

    const firstPartRow = sorted.find((x) => isFirstPart(x.item.lcPart)) || sorted[0];
    const masterPiValue = toNumOrNull(firstPartRow?.item?.piValue);
    const masterPiId = firstPartRow?.item?.id;
    const masterCurrency = firstPartRow?.item?.currency || "USD";

    const totalInvoiced = sorted.reduce((sum, { item }) => sum + (toNumOrNull(item.invoiceValue) ?? 0), 0);
    const sharedLcBalance = masterPiValue !== null ? masterPiValue - totalInvoiced : null;

    sorted.forEach(({ item }, pos) => {
      const isInheritedPart =
        isDuplicateLc && masterPiValue !== null && !(item.id && masterPiId && item.id === masterPiId) && !isFirstPart(item.lcPart);
      const effectivePiValue = masterPiValue ?? toNumOrNull(item.piValue);
      const effectivePiBalance =
        sharedLcBalance !== null
          ? sharedLcBalance
          : effectivePiValue !== null
            ? effectivePiValue - (toNumOrNull(item.invoiceValue) ?? 0)
            : toNumOrNull(item.piBalance);

      enriched.push({
        ...item,
        currency: item.currency || masterCurrency,
        piValue: effectivePiValue ?? "",
        piBalance: effectivePiBalance ?? "",
        _lcLocked: isInheritedPart,
        _isPartRow: isDuplicateLc,
        _isGroupStart: isDuplicateLc && pos === 0,
        _isGroupEnd: isDuplicateLc && pos === sorted.length - 1,
        _groupBg: palette?.bg || "",
        _groupBorder: palette?.border || "",
      });
    });
  }
  return enriched;
}

const escapeExcel = (s) =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function buildExcelHtml(title, tabKey, todayStr, dataset) {
  const rowsHtml = dataset.length
    ? dataset.map((item, idx) => {
        const bal = toNumOrNull(item.piBalance);
        const balStyle = bal === null ? "color:#475569;" : Math.abs(bal) < 0.005 ? "color:#047857;font-weight:bold;" : "color:#be123c;font-weight:bold;";
        const bgStyle = item._groupBg ? `style="background-color:${item._groupBg};"` : "";
        return `
          <tr ${bgStyle}>
            <td>${idx + 1}</td><td>${escapeExcel(item.jobNo)}</td><td>${escapeExcel(item.importerName)}</td>
            <td>${escapeExcel(item.customFileNo)}</td><td>${escapeExcel(item.goodsName)}</td>
            <td style="color:#0f766e;font-weight:bold;">${escapeExcel(item.lcPart)}</td>
            <td>${escapeExcel(item.lcNo)}</td><td>${escapeExcel(item.beCNo)}</td>
            <td style="color:#0369a1;">${escapeExcel(formatDate(item.beDate))}</td>
            <td>${escapeExcel(formatDate(item.expiryDate))}</td>
            <td style="color:#1d4ed8;font-weight:bold;">${escapeExcel(formatMoney(item.piValue, item.currency))}</td>
            <td style="color:#312e81;font-weight:bold;">${escapeExcel(formatMoney(item.invoiceValue, item.currency))}</td>
            <td style="${balStyle}">${escapeExcel(formatMoney(item.piBalance, item.currency))}</td>
            <td>${escapeExcel(formatBdtMoney(item.bankGuaranteeAmount))}</td>
            <td>${escapeExcel(item.remarks)}</td>
          </tr>`;
      }).join("")
    : `<tr><td colspan="15" style="text-align:center;color:#94a3b8;">No records found</td></tr>`;

  return `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
    <head><meta charset="utf-8"><style>
      body { font-family: 'Calibri', Arial, sans-serif; }
      table { border-collapse: collapse; width: 100%; }
      .company-title { font-size: 14pt; font-weight: bold; color: #1e293b; text-align: center; padding: 8px 0; }
      .report-title { font-size: 10pt; font-weight: 600; color: #475569; text-align: center; padding-bottom: 6px; }
      .date-badge { font-size: 9pt; font-weight: 600; color: #475569; text-align: right; padding: 4px; }
      th { background-color: #f1f5f9; color: #1e293b; font-size: 8.5pt; font-weight: bold; border: 1px solid #cbd5e1; padding: 6px 4px; text-align: center; }
      td { border: 1px solid #cbd5e1; font-size: 8.5pt; color: #0f172a; padding: 5px 4px; vertical-align: middle; }
    </style></head>
    <body><table>
      <tr><td colspan="15" class="company-title">JOBEDA ENTERPRISE LIMITED</td></tr>
      <tr><td colspan="15" class="report-title">${escapeExcel(title)} (${escapeExcel(tabKey)})</td></tr>
      <tr><td colspan="15" class="date-badge">Export Date: ${formatDate(todayStr)}</td></tr>
      <tr>
        <th>SL</th><th>JE NO</th><th>IMPORTER NAME</th><th>CUSTOM FILE NO</th><th>GOODS NAME</th>
        <th>LC PART</th><th>LC NO</th><th>BE C NO</th><th>BE DATE</th><th>EXPAIR DT</th>
        <th>PI VALUE</th><th>INVOICE VALUE</th><th>PI BALANCE</th><th>BG AMOUNT (৳)</th><th>REMARKS</th>
      </tr>
      ${rowsHtml}
    </table></body></html>`;
}

function AssessmentSectionTable({ title, bannerClass, dataset, todayStr, onEdit, onDelete, onToggleSettle }) {
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200/90 overflow-hidden">
      <div className={bannerClass}>
        <h2 className="text-sm sm:text-base font-bold tracking-wide">{title} ({dataset.length})</h2>
      </div>

      <div className="table-responsive-container">
        <table className="pa-uniform-table">
          <thead>
            <tr>
              {TABLE_HEADERS.map((h) => <th key={h.key} className={h.className}>{h.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {dataset.length === 0 ? (
              <tr><td colSpan={TABLE_HEADERS.length} className="text-center py-8 text-slate-500 font-semibold">No records found</td></tr>
            ) : (
              dataset.map((item, idx) => {
                const isSettled = item.status === "settled";
                const daysLeft = getDaysUntilDate(item.expiryDate, todayStr);
                const isWarning20 = daysLeft !== null && !isSettled && daysLeft <= EXPIRY_WARNING_DAYS;
                const hasBg = Number(item.bankGuaranteeAmount || 0) > 0;
                const balNum = toNumOrNull(item.piBalance);
                const cur = item.currency || "USD";

                const expBadgeClass = isSettled ? "status-settled" : isWarning20 ? "status-warning-20" : "status-soon";
                const expSubLabel =
                  daysLeft === null || isSettled ? "" : daysLeft < 0 ? `(${Math.abs(daysLeft)}d ago)` : daysLeft <= EXPIRY_WARNING_DAYS ? `(${daysLeft}d left)` : "";
                const balanceColorClass = balNum === null ? "text-slate-400" : Math.abs(balNum) < 0.005 ? "pi-balance-zero" : "pi-balance-due";

                const groupStyle = item._isPartRow
                  ? { "--lc-group-bg": item._groupBg, "--lc-group-border": item._groupBorder }
                  : undefined;

                return (
                  <tr
                    key={item.id || `${item.jobNo || item.beCNo || ""}-${idx}`}
                    style={groupStyle}
                    className={`transition ${item._isPartRow ? "lc-group-row" : "hover:bg-sky-50/50"} ${item._isGroupStart ? "lc-group-start" : ""} ${item._isGroupEnd ? "lc-group-end" : ""}`}
                  >
                    <td className="col-sl">{idx + 1}</td>
                    <td className="col-je font-mono">{item.jobNo || "-"}</td>
                    <td className="col-importer">{item.importerName || "-"}</td>
                    <td className="col-file">{item.customFileNo || "-"}</td>
                    <td className="col-goods uppercase">{item.goodsName || "-"}</td>
                    <td className="col-lcpart">{item.lcPart ? <span className="lcpart-badge">{item.lcPart}</span> : "-"}</td>
                    <td className="col-lc">{item.lcNo || "-"}</td>
                    <td className="col-bec">{item.beCNo || "-"}</td>
                    <td className="col-date col-bedate">{formatDate(item.beDate)}</td>
                    <td className="col-date col-expiry">
                      {item.expiryDate ? (
                        <div className={`status-pill ${expBadgeClass}`}>
                          {isWarning20 && <span className="status-warn-icon" aria-hidden="true"><i className="fa-solid fa-triangle-exclamation" /></span>}
                          <span className="status-date">{formatDate(item.expiryDate)}</span>
                          {expSubLabel && <span className="status-sub">{expSubLabel}</span>}
                        </div>
                      ) : "-"}
                    </td>
                    <td className="col-money col-pi">
                      {formatMoney(item.piValue, cur)}
                      {item._lcLocked && <i className="fa-solid fa-lock text-[9px] text-sky-600/80 ml-1" />}
                    </td>
                    <td className="col-money col-inv">{formatMoney(item.invoiceValue, cur)}</td>
                    <td className={`col-money col-bal ${balanceColorClass}`}>{formatMoney(item.piBalance, cur)}</td>
                    <td className="col-money col-bg text-emerald-700">{hasBg ? formatBdtMoney(item.bankGuaranteeAmount) : "-"}</td>
                    <td className="col-remark italic">{item.remarks || "-"}</td>
                    <td className="col-action no-print">
                      <div className="action-flex">
                        <button
                          type="button"
                          onClick={() => onToggleSettle(item)}
                          className={`w-7 h-7 rounded-md inline-flex items-center justify-center text-[11px] text-white cursor-pointer transition ${isSettled ? "bg-amber-500 hover:bg-amber-600" : "bg-emerald-600 hover:bg-emerald-700"}`}
                          title={isSettled ? "Reopen all parts of this LC" : "Mark all parts of this LC as Settled"}
                        >
                          <i className={`fa-solid ${isSettled ? "fa-rotate-left" : "fa-check"}`} />
                        </button>
                        <button type="button" onClick={() => onEdit(item)} className="w-7 h-7 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-md inline-flex items-center justify-center text-[11px] border border-indigo-200 cursor-pointer transition" title="Edit">
                          <i className="fa-solid fa-pen" />
                        </button>
                        <button type="button" onClick={() => onDelete(item)} className="w-7 h-7 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-md inline-flex items-center justify-center text-[11px] border border-rose-200 cursor-pointer transition" title="Delete">
                          <i className="fa-solid fa-trash" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function ProvisionalAssessmentComponent() {
  const [records, setRecords] = useState([]);
  const [currentTab, setCurrentTab] = useState("pending");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [formData, setFormData] = useState(emptyForm);

  const menuContainerRef = useRef(null);
  const modalOpenRef = useRef(false);
  const todayStr = useMemo(() => new Date().toISOString().split("T")[0], []);

  useEffect(() => { modalOpenRef.current = modalOpen; }, [modalOpen]);

  const fetchRecords = useCallback(async (silent = true) => {
    try {
      const res = await fetch(API_URL, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (Array.isArray(data)) { setRecords(data); return data; }
      return null;
    } catch (err) {
      console.error("Failed to fetch provisional assessments:", err);
      if (!silent) alert("ডেটা লোড করতে সমস্যা হয়েছে!");
      return null;
    }
  }, []);

  const patchRecord = useCallback(async (record, patchPayload, onConflict) => {
    if (!record?.id) return false;
    try {
      const res = await fetch(`${API_URL}/${encodeURIComponent(record.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: patchPayload, baseVersion: record.version }),
      });
      const body = await res.json().catch(() => ({}));
      if (res.status === 409) {
        if (Array.isArray(body.data)) setRecords(body.data);
        alert(body.message || "অন্য ব্রাউজার থেকে এই ডাটা আপডেট হয়েছে। লেটেস্ট ডাটা লোড করা হয়েছে।");
        if (onConflict && body.latestItem) onConflict(body.latestItem);
        return false;
      }
      if (!res.ok) { alert(body.message || "ডেটা আপডেট করা যায়নি!"); return false; }
      if (Array.isArray(body.data)) setRecords(body.data);
      else await fetchRecords(true);
      return true;
    } catch {
      alert("সার্ভারের সাথে সংযোগে সমস্যা হয়েছে!");
      return false;
    }
  }, [fetchRecords]);

  useEffect(() => {
    fetchRecords(false);
    let eventSource;
    try {
      eventSource = new EventSource(STREAM_URL);
      eventSource.onmessage = (e) => {
        try {
          const msg = JSON.parse(e.data);
          if (msg?.type === "provisionalassessment_updated" && !modalOpenRef.current) fetchRecords(true);
        } catch {}
      };
    } catch {}

    const syncOnFocus = () => {
      if (document.visibilityState === "visible" && !modalOpenRef.current) fetchRecords(true);
    };
    window.addEventListener("focus", syncOnFocus);
    document.addEventListener("visibilitychange", syncOnFocus);
    return () => {
      eventSource?.close();
      window.removeEventListener("focus", syncOnFocus);
      document.removeEventListener("visibilitychange", syncOnFocus);
    };
  }, [fetchRecords]);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener("click", handleOutsideClick);
    return () => document.removeEventListener("click", handleOutsideClick);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(searchQuery), 100);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const chainedRecords = useMemo(() => enrichRecordsWithLcChain(records), [records]);
  const uniqueImporters = useMemo(() => [...new Set(records.map((r) => r.importerName).filter(Boolean))], [records]);

  const lcLockState = useMemo(() => {
    const key = normalizeKey(formData.lcNo);
    if (!key) return { locked: false, piValue: null, balance: null };
    const matching = chainedRecords.filter((r) => normalizeKey(r.lcNo) === key);
    if (!matching.length) return { locked: false, piValue: null, balance: null };

    const firstPart = matching.find((r) => isFirstPart(r.lcPart)) || matching[0];
    const firstPi = toNumOrNull(firstPart?.piValue);
    const isEditingFirst = editingRecord?.id && firstPart?.id === editingRecord.id;
    const locked = firstPi !== null && !isEditingFirst && !isFirstPart(formData.lcPart);
    const invoiceNum = toNumOrNull(formData.invoiceValue) ?? 0;

    let balance = null;
    if (firstPi !== null) {
      const otherSum = matching.filter((r) => r.id !== editingRecord?.id).reduce((sum, r) => sum + (toNumOrNull(r.invoiceValue) ?? 0), 0);
      balance = firstPi - (otherSum + invoiceNum);
    }
    return { locked, piValue: firstPi, balance };
  }, [formData.lcNo, formData.lcPart, formData.invoiceValue, chainedRecords, editingRecord]);

  const filteredRecords = useMemo(() => {
    const q = normalizeKey(debouncedQuery);
    return chainedRecords.filter((item) => {
      const isSettled = item.status === "settled";
      const daysLeft = getDaysUntilDate(item.expiryDate, todayStr);
      const isAlertTab = daysLeft !== null && !isSettled && daysLeft <= EXPIRY_WARNING_DAYS;
      const hasBg = Number(item.bankGuaranteeAmount || 0) > 0;

      if (currentTab === "pending" && isSettled) return false;
      if (currentTab === "expiring" && !isAlertTab) return false;
      if (currentTab === "bg" && !hasBg) return false;
      if (currentTab === "settled" && !isSettled) return false;

      if (!q) return true;
      return [item.jobNo, item.importerName, item.customFileNo, item.goodsName, item.lcPart, item.lcNo, item.beCNo, item.remarks]
        .some((v) => v && String(v).toLowerCase().includes(q));
    });
  }, [chainedRecords, currentTab, debouncedQuery, todayStr]);

  const activeBanner = BANNER_MAP[currentTab] || BANNER_MAP.pending;
  const activeSymbol = CURRENCY_SYMBOL_MAP[formData.currency] || formData.currency;

  const resetAndCloseModal = useCallback(async (shouldSync = false) => {
    setModalOpen(false);
    setEditingRecord(null);
    setFormData(emptyForm);
    if (shouldSync) await fetchRecords(true);
  }, [fetchRecords]);

  const openModal = useCallback(async (record = null) => {
    if (!record) { setEditingRecord(null); setFormData(emptyForm); setModalOpen(true); return; }
    const latestList = (await fetchRecords(true)) || records;
    const freshItem = enrichRecordsWithLcChain(latestList).find((row) => (record.id ? row.id === record.id : row === record)) || record;
    setEditingRecord(freshItem);
    setFormData(normalizeRecord(freshItem, freshItem.status || "pending"));
    setModalOpen(true);
  }, [fetchRecords, records]);

  const handleFieldChange = useCallback((field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  }, []);

  const handleSubmit = useCallback(async (e) => {
    e.preventDefault();
    if (isSaving) return;

    const payload = normalizeRecord(
      {
        ...formData,
        piValue: lcLockState.locked && lcLockState.piValue !== null ? lcLockState.piValue : formData.piValue,
        piBalance: lcLockState.balance !== null ? lcLockState.balance : formData.piBalance,
      },
      editingRecord?.status || "pending",
    );

    const targetJobKey = normalizeKey(payload.jobNo);
    if (records.some((r) => normalizeKey(r.jobNo) === targetJobKey && r.id !== editingRecord?.id)) {
      alert(`JE No "${payload.jobNo}" আগে থেকেই আছে! ডুপ্লিকেট JE No এন্ট্রি করা যাবে না।`);
      return;
    }

    setIsSaving(true);
    try {
      if (editingRecord?.id) {
        const ok = await patchRecord(editingRecord, payload, (latestItem) => {
          setEditingRecord(latestItem);
          setFormData(normalizeRecord(latestItem, latestItem.status || "pending"));
        });
        if (ok) await resetAndCloseModal(false);
        return;
      }
      const res = await fetch(`${API_URL}/item`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) { alert(body.message || "নতুন রেকর্ড সেভ করা যায়নি!"); return; }
      if (Array.isArray(body.data)) setRecords(body.data);
      else await fetchRecords(true);
      await resetAndCloseModal(false);
    } catch {
      alert("সার্ভারের সাথে সংযোগে সমস্যা হয়েছে।");
    } finally {
      setIsSaving(false);
    }
  }, [isSaving, formData, editingRecord, lcLockState, records, patchRecord, resetAndCloseModal, fetchRecords]);

  const deleteRecord = useCallback(async (record) => {
    if (!record?.id || !window.confirm("Are you sure you want to delete this record?")) return;
    try {
      const res = await fetch(`${API_URL}/${encodeURIComponent(record.id)}`, { method: "DELETE" });
      const body = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(body.data)) setRecords(body.data);
      else await fetchRecords(true);
    } catch {
      alert("রেকর্ড ডিলিট করা যায়নি!");
    }
  }, [fetchRecords]);

  const toggleSettle = useCallback(async (record) => {
    const nextStatus = record.status === "settled" ? "pending" : "settled";
    const lcKey = normalizeKey(record.lcNo);
    const related = lcKey ? records.filter((r) => normalizeKey(r.lcNo) === lcKey && r.id) : record.id ? [record] : [];
    if (!related.length) return;
    if (lcKey && related.length > 1) {
      const actionLabel = nextStatus === "settled" ? "Settled" : "Pending";
      if (!window.confirm(`LC "${record.lcNo}"-এর সব (${related.length}টি) রেকর্ড ${actionLabel} করবেন?`)) return;
    }
    await Promise.all(related.map((rel) => patchRecord(rel, { status: nextStatus })));
  }, [records, patchRecord]);

  const triggerPrintPDF = useCallback(() => {
    setMenuOpen(false);
    const orig = document.title;
    document.title = `Provisional Assessment Report - ${formatDate(todayStr)}`;
    requestAnimationFrame(() => { window.print(); setTimeout(() => { document.title = orig; }, 1000); });
  }, [todayStr]);

  const downloadExcelDirect = useCallback(() => {
    setMenuOpen(false);
    const html = buildExcelHtml(activeBanner.title, currentTab, todayStr, filteredRecords);
    const blob = new Blob(["\ufeff" + html], { type: "application/vnd.ms-excel;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Provisional_Assessment_${currentTab}_${todayStr}.xls`;
    a.click();
    URL.revokeObjectURL(url);
  }, [activeBanner.title, currentTab, todayStr, filteredRecords]);

  const displayPiValue = lcLockState.locked && lcLockState.piValue !== null ? lcLockState.piValue : formData.piValue;
  const displayPiBalance = lcLockState.balance !== null ? lcLockState.balance : formData.piBalance;

  return (
    <div className="provisional-assessment-wrapper bg-slate-50/90 text-slate-800 min-h-screen flex flex-col antialiased">
      <datalist id="paImporterSuggestions">
        {uniqueImporters.map((name) => <option key={name} value={name} />)}
      </datalist>

      <div className="print-header text-center mb-4" style={{ display: "none" }}>
        <h2 className="text-xl font-bold">Jobeda Enterprise Limited</h2>
        <p className="text-xs text-slate-700 font-semibold">{activeBanner.title} — Export Date: {formatDate(todayStr)}</p>
      </div>

      <main className="flex-1 max-w-[99.5%] w-full mx-auto px-2 sm:px-3 py-4 sm:py-5 flex flex-col space-y-4">
        <div className="bg-white p-3 sm:p-4 rounded-2xl shadow-sm border border-slate-200/90 flex flex-col lg:flex-row gap-3 sm:gap-4 items-stretch lg:items-center justify-between no-print">
          <div className="w-full lg:w-1/4 relative">
            <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-indigo-500">
              <i className="fa-solid fa-magnifying-glass" />
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search JE, Importer, File, Goods, LC..."
              className="w-full pl-10 pr-4 py-2 bg-slate-50/80 border border-slate-200 rounded-xl text-xs sm:text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:bg-white transition"
            />
          </div>

          <div className="overflow-x-auto pb-1 lg:pb-0">
            <div className="inline-flex rounded-xl bg-slate-100/90 p-1 text-xs font-semibold border border-slate-200/80 whitespace-nowrap gap-1">
              {TABS.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setCurrentTab(tab.key)}
                  className={currentTab === tab.key ? "px-3 py-1.5 rounded-lg bg-indigo-600 text-white shadow-sm transition cursor-pointer font-semibold" : "px-3 py-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-white/70 transition cursor-pointer"}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end space-x-2 self-end lg:self-center">
            <button type="button" onClick={() => openModal()} className="bg-amber-400/90 hover:bg-amber-400 text-slate-900 font-semibold px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm shadow-sm transition flex items-center space-x-1.5 cursor-pointer whitespace-nowrap">
              <i className="fa-solid fa-plus" />
              <span>Add Record</span>
            </button>

            <div className="relative" ref={menuContainerRef}>
              <button type="button" onClick={(e) => { e.stopPropagation(); setMenuOpen((p) => !p); }} className="bg-indigo-600 hover:bg-indigo-700 text-white p-2.5 rounded-xl text-sm transition focus:outline-none cursor-pointer shadow-sm" title="More Options">
                <i className="fa-solid fa-ellipsis-vertical" />
              </button>
              {menuOpen && (
                <div className="absolute right-0 mt-2 w-52 bg-white rounded-xl shadow-lg border border-slate-200 z-50 text-slate-700 py-1 font-medium">
                  <button type="button" onClick={downloadExcelDirect} className="w-full text-left px-4 py-2.5 text-sm hover:bg-emerald-50 flex items-center space-x-2 cursor-pointer">
                    <i className="fa-solid fa-file-excel text-emerald-600 w-5" />
                    <span>Export Excel (.xls)</span>
                  </button>
                  <button type="button" onClick={triggerPrintPDF} className="w-full text-left px-4 py-2.5 text-sm hover:bg-rose-50 flex items-center space-x-2 cursor-pointer">
                    <i className="fa-solid fa-file-pdf text-rose-600 w-5" />
                    <span>Export PDF / Print</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <AssessmentSectionTable
          title={activeBanner.title}
          bannerClass={activeBanner.cls}
          dataset={filteredRecords}
          todayStr={todayStr}
          onEdit={openModal}
          onDelete={deleteRecord}
          onToggleSettle={toggleSettle}
        />
      </main>

      {modalOpen && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px] z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl max-w-3xl w-full overflow-hidden border border-slate-200">
            <div className="px-4 sm:px-6 py-3.5 bg-indigo-600 text-white flex items-center justify-between">
              <h3 className="font-bold text-base sm:text-lg">{editingRecord ? "Edit Provisional Assessment" : "Add Provisional Assessment"}</h3>
              <button type="button" onClick={() => resetAndCloseModal(true)} className="text-indigo-100 hover:text-white bg-indigo-700/60 hover:bg-indigo-800 p-1.5 rounded-full transition cursor-pointer">
                <i className="fa-solid fa-xmark text-sm" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-3 sm:space-y-4 max-h-[82vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">JE No *</label>
                  <input type="text" required value={formData.jobNo} onChange={(e) => handleFieldChange("jobNo", e.target.value)} className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-mono font-semibold" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Importer Name *</label>
                  <input type="text" list="paImporterSuggestions" required value={formData.importerName} onChange={(e) => handleFieldChange("importerName", e.target.value)} className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-teal-700 uppercase mb-1">Custom File No</label>
                  <input type="text" value={formData.customFileNo} onChange={(e) => handleFieldChange("customFileNo", e.target.value)} className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Goods Name *</label>
                  <input type="text" required value={formData.goodsName} onChange={(e) => handleFieldChange("goodsName", e.target.value)} className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-teal-700 uppercase mb-1">LC Part</label>
                  <input type="text" value={formData.lcPart} onChange={(e) => handleFieldChange("lcPart", e.target.value)} placeholder="1st Part, Last Part" className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-indigo-700 uppercase mb-1">LC No</label>
                  <input type="text" value={formData.lcNo} onChange={(e) => handleFieldChange("lcNo", e.target.value)} className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-purple-700 uppercase mb-1">BE C No</label>
                  <input type="text" value={formData.beCNo} onChange={(e) => handleFieldChange("beCNo", e.target.value)} className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Currency</label>
                  <select value={formData.currency} onChange={(e) => handleFieldChange("currency", e.target.value)} className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-bold text-indigo-900">
                    {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.symbol.trim()} — {c.code}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
                <div>
                  <label className="block text-xs font-bold text-sky-700 uppercase mb-1">BE Date</label>
                  <input type="date" value={formData.beDate} onChange={(e) => handleFieldChange("beDate", e.target.value)} className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-rose-700 uppercase mb-1">Expiry Date</label>
                  <input type="date" value={formData.expiryDate} onChange={(e) => handleFieldChange("expiryDate", e.target.value)} className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold" />
                </div>
              </div>

              {lcLockState.locked && (
                <div className="px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold flex items-center gap-2">
                  <i className="fa-solid fa-lock" />
                  <span>এই LC-এর 1st Part-এ PI Value ({formatMoney(lcLockState.piValue, formData.currency)}) সেট করা আছে; পরবর্তী পার্টে PI Value ও PI Balance লকড ও অটো-ক্যালকুলেটেড।</span>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-blue-700 uppercase mb-1">PI Value ({activeSymbol})</label>
                  <input type="number" step="any" value={displayPiValue} disabled={lcLockState.locked} onChange={(e) => handleFieldChange("piValue", e.target.value)} className={`w-full px-3 py-2 border border-slate-300 rounded-xl text-xs sm:text-sm font-bold ${lcLockState.locked ? "bg-slate-100 text-slate-500 cursor-not-allowed" : "bg-slate-50"}`} />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-indigo-800 uppercase mb-1">Invoice Value ({activeSymbol})</label>
                  <input type="number" step="any" value={formData.invoiceValue} onChange={(e) => handleFieldChange("invoiceValue", e.target.value)} className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-bold" />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-rose-700 uppercase mb-1">PI Balance ({activeSymbol})</label>
                  <input type="number" step="any" value={displayPiBalance} disabled={lcLockState.locked || lcLockState.balance !== null} onChange={(e) => handleFieldChange("piBalance", e.target.value)} className={`w-full px-3 py-2 border border-slate-300 rounded-xl text-xs sm:text-sm font-bold ${lcLockState.locked || lcLockState.balance !== null ? "bg-slate-100 text-slate-500 cursor-not-allowed" : "bg-slate-50"}`} />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-emerald-700 uppercase mb-1">BG Amount (৳)</label>
                  <input type="number" step="any" value={formData.bankGuaranteeAmount} onChange={(e) => handleFieldChange("bankGuaranteeAmount", e.target.value)} className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-bold" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Remarks</label>
                <textarea rows="2" value={formData.remarks} onChange={(e) => handleFieldChange("remarks", e.target.value)} className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold" />
              </div>

              <div className="pt-3 flex items-center justify-end space-x-3 border-t border-slate-100">
                <button type="button" onClick={() => resetAndCloseModal(true)} className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl text-xs sm:text-sm cursor-pointer">Cancel</button>
                <button type="submit" disabled={isSaving} className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-bold rounded-xl text-xs sm:text-sm shadow cursor-pointer">
                  {isSaving ? "Saving..." : "Save Record"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
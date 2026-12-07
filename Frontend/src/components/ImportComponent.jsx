import React, {
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
} from "react";
import "./ImportComponent.css";

const API_URL = "http://localhost:5000/api/imports";
const STREAM_URL = "http://localhost:5000/api/imports/stream";
const DOC_OPTIONS = ["Port", "Mushok", "Shipping", "Billing", "Bill Completed"];
const PAGE_SIZE = 50;
const PAGINATED_TABS = new Set(["all", "billed"]);

const emptyForm = {
  importerName: "",
  jobNo: "",
  container: "",
  blNo: "",
  lcNo: "",
  goods: "",
  deliveryDate: "",
  portDocRecDt: "",
  mushokDate: "",
  shippingDocRecDt: "",
  billDate: "",
  docSelect: "Port",
  remarkExtraText: "",
  remark: "Documents: Port",
};

const STAT_CARDS = [
  { key: "totalBills", label: "Total Imports Bill", icon: "fa-file-lines", color: "indigo" },
  { key: "portDocPendingCount", label: "Port Doc. Rec. Pending", icon: "fa-anchor", color: "sky" },
  { key: "mushokPendingCount", label: "Mushok Pending", icon: "fa-receipt", color: "purple" },
  { key: "shippingDocPendingCount", label: "Shipping Doc. Rec. Pending", icon: "fa-ship", color: "blue" },
  { key: "billsPendingCount", label: "Bills Pending", icon: "fa-clock", color: "amber" },
  { key: "billedCompletedCount", label: "Billed Completed", icon: "fa-circle-check", color: "emerald" },
];

const COLOR_MAP = {
  indigo: { text: "text-slate-800", icon: "bg-indigo-100 text-indigo-600" },
  sky: { text: "text-sky-600", icon: "bg-sky-100 text-sky-600" },
  purple: { text: "text-purple-600", icon: "bg-purple-100 text-purple-600" },
  blue: { text: "text-blue-600", icon: "bg-blue-100 text-blue-600" },
  amber: { text: "text-amber-600", icon: "bg-amber-100 text-amber-600" },
  emerald: { text: "text-emerald-600", icon: "bg-emerald-100 text-emerald-600" },
};

const TABS = [
  { key: "all", label: "Total Imports Bill" },
  { key: "port_pending", label: "Port pending" },
  { key: "mushok_pending", label: "Mushok Pending" },
  { key: "shipping_pending", label: "Shipping Pending" },
  { key: "pending", label: "Bill Pending" },
  { key: "billed", label: "Billed Completed" },
];

const REPORT_HEADERS = [
  "SL",
  "IMPORTER NAME",
  "JOB NO",
  "CONTAINER",
  "BL NO",
  "LC NO",
  "GOODS",
  "DELIVERY DATE",
  "Port Doc. Rec. DT",
  "Mushok Date",
  "Shipping Doc. Rec. Dt",
  "BILL DATE",
  "REMARK",
];

const SORTED_DOC_OPTIONS = [...DOC_OPTIONS].sort((a, b) => b.length - a.length);

function formatDate(dateStr) {
  if (!dateStr) return "-";
  const parts = String(dateStr).split("-");
  return parts.length === 3 ? `${parts[2]}.${parts[1]}.${parts[0]}` : dateStr;
}

function getBillYearMonth(billDate) {
  if (!billDate) return "";
  const match = String(billDate).trim().match(/^(\d{4}-\d{2})/);
  return match ? match[1] : "";
}

function hasRemarkDocKeyword(item, keyword) {
  const raw = (item?.remark || "").trim();
  const match = raw.match(/documents\s*:\s*(.*)$/i);
  if (!match) return false;
  return (match[1] || "").toLowerCase().includes(keyword.toLowerCase());
}

function buildCombinedRemark(docSelectVal, extraTextVal) {
  const selectedDoc = (docSelectVal || "").trim();
  const extraText = selectedDoc === "Bill Completed" ? "" : (extraTextVal || "").trim();
  const parts = [selectedDoc, extraText].filter(Boolean);
  return parts.length ? `Documents: ${parts.join(" - ")}` : "Documents: ";
}

function parseRemarkToControls(remarkValue) {
  const raw = (remarkValue || "").trim().replace(/^documents\s*:\s*/i, "").trim();
  let matchedDoc = "";
  let remainingText = raw;

  if (raw) {
    for (const opt of SORTED_DOC_OPTIONS) {
      const escapedOpt = opt.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const match = raw.match(new RegExp(`^${escapedOpt}(?:\\s*-\\s*|\\s*,\\s*|\\s+|$)(.*)$`, "i"));
      if (match) {
        matchedDoc = opt;
        remainingText = (match[1] || "").trim();
        break;
      }
    }
  }

  const extraText = matchedDoc === "Bill Completed" ? "" : remainingText;
  return {
    docSelect: matchedDoc,
    remarkExtraText: extraText,
    remark: buildCombinedRemark(matchedDoc, extraText),
  };
}

function recordToForm(item) {
  if (!item) return emptyForm;
  const parsed = parseRemarkToControls(item.remark || "");
  return {
    importerName: item.importerName || "",
    jobNo: item.jobNo || "",
    container: item.container || item.containerType || "",
    blNo: item.blNo || "",
    lcNo: item.lcNo || "",
    goods: item.goods || "",
    deliveryDate: item.deliveryDate || "",
    portDocRecDt: item.portDocRecDt || "",
    mushokDate: item.mushokDate || "",
    shippingDocRecDt: item.shippingDocRecDt || "",
    billDate: item.billDate || "",
    ...parsed,
  };
}

function formToPayload(formData) {
  return {
    importerName: (formData.importerName || "").trim(),
    jobNo: (formData.jobNo || "").trim(),
    container: (formData.container || "").trim(),
    blNo: (formData.blNo || "").trim(),
    lcNo: (formData.lcNo || "").trim(),
    goods: (formData.goods || "").trim(),
    deliveryDate: formData.deliveryDate || "",
    portDocRecDt: formData.portDocRecDt || "",
    mushokDate: formData.mushokDate || "",
    shippingDocRecDt: formData.shippingDocRecDt || "",
    billDate: formData.billDate || "",
    remark: buildCombinedRemark(formData.docSelect, formData.remarkExtraText).trim(),
  };
}

function escapeHtml(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getContainerStyle(containerText) {
  const upper = (containerText || "").toUpperCase();
  if (upper.includes("LCL")) return { color: "#dc2626", fontWeight: "700" };
  if (upper.includes("BULK")) return { color: "#7e22ce", fontWeight: "700" };
  return { color: "#0f172a", fontWeight: "600" };
}

function buildExcelHtml(records, activeTabLabel, selectedBillMonth, exportDate) {
  const rowsHtml = records
    .map((item, idx) => {
      const isBilled = Boolean(item.billDate && item.billDate.trim() !== "");
      const containerText = (item.container || item.containerType || "").trim();
      const cStyle = getContainerStyle(containerText);
      const bg = idx % 2 === 1 ? "#f8fafc" : "#ffffff";

      return `
        <tr style="background:${bg};">
          <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:center;">${idx + 1}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 10px;text-align:left;font-weight:bold;">${escapeHtml(item.importerName || "")}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:center;color:#4338ca;font-weight:bold;">${escapeHtml(item.jobNo || "")}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:center;color:${cStyle.color};font-weight:${cStyle.fontWeight};">${escapeHtml(containerText)}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:center;">${escapeHtml(item.blNo || "")}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:center;">${escapeHtml(item.lcNo || "")}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 10px;text-align:left;">${escapeHtml(item.goods || "")}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:center;">${escapeHtml(formatDate(item.deliveryDate))}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:center;">${escapeHtml(formatDate(item.portDocRecDt))}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:center;">${escapeHtml(formatDate(item.mushokDate))}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:center;">${escapeHtml(formatDate(item.shippingDocRecDt))}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:center;color:${isBilled ? "#047857" : "#b45309"};font-weight:bold;">${isBilled ? escapeHtml(formatDate(item.billDate)) : "Pending"}</td>
          <td style="border:1px solid #cbd5e1;padding:6px 10px;text-align:left;">${escapeHtml(item.remark || "-")}</td>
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
            <td colspan="13" style="font-size:16px;font-weight:bold;text-align:center;padding:8px 6px;border-bottom:2px solid #1e1b4b;">
              JOBEDA ENTERPRISE LIMITED
            </td>
          </tr>
          <tr>
            <td colspan="13" style="font-size:11px;font-weight:600;text-align:center;padding:5px 6px;color:#374151;">
              Import Bill Tracking Report (${escapeHtml(activeTabLabel)}${selectedBillMonth ? ` - ${escapeHtml(selectedBillMonth)}` : ""})
            </td>
          </tr>
          <tr>
            <td colspan="13" style="font-size:10px;text-align:right;padding:4px 8px;">
              Export Date: <b>${escapeHtml(exportDate)}</b>
            </td>
          </tr>
          <tr>
            <td colspan="13" style="background:#e0e7ff;color:#1e1b4b;font-size:10px;font-weight:bold;text-align:center;padding:6px;border:1px solid #cbd5e1;">
              ${escapeHtml(activeTabLabel.toUpperCase())} (${records.length})
            </td>
          </tr>
          <thead>
            <tr style="background:#e2e8f0;color:#0f172a;font-size:10px;font-weight:bold;text-transform:uppercase;">
              ${REPORT_HEADERS.map((h) => `<th style="border:1px solid #94a3b8;padding:7px 8px;text-align:center;">${escapeHtml(h)}</th>`).join("")}
            </tr>
          </thead>
          <tbody style="font-size:10px;">
            ${rowsHtml || `<tr><td colspan="13" style="border:1px solid #cbd5e1;padding:12px;text-align:center;">No records found</td></tr>`}
          </tbody>
        </table>
      </body>
    </html>
  `;
}

function buildPdfHtml(records, activeTabLabel, selectedBillMonth, exportDate) {
  const rowsHtml = records
    .map((item, idx) => {
      const isBilled = Boolean(item.billDate && item.billDate.trim() !== "");
      const containerText = (item.container || item.containerType || "").trim();
      const containerUpper = containerText.toUpperCase();
      const containerClass = containerUpper.includes("LCL")
        ? "container-lcl"
        : containerUpper.includes("BULK")
          ? "container-bulk"
          : "";

      return `
        <tr>
          <td class="text-center">${idx + 1}</td>
          <td class="text-center cell-wrap">${escapeHtml(item.importerName || "")}</td>
          <td class="text-center">${escapeHtml(item.jobNo || "")}</td>
          <td class="text-center ${containerClass}">${escapeHtml(containerText)}</td>
          <td class="text-center">${escapeHtml(item.blNo || "")}</td>
          <td class="text-center">${escapeHtml(item.lcNo || "")}</td>
          <td class="text-left cell-wrap">${escapeHtml(item.goods || "")}</td>
          <td class="text-center">${escapeHtml(formatDate(item.deliveryDate))}</td>
          <td class="text-center">${escapeHtml(formatDate(item.portDocRecDt))}</td>
          <td class="text-center">${escapeHtml(formatDate(item.mushokDate))}</td>
          <td class="text-center">${escapeHtml(formatDate(item.shippingDocRecDt))}</td>
          <td class="text-center">
            <span class="${isBilled ? "text-emerald-800" : "text-amber-700"}">
              ${isBilled ? escapeHtml(formatDate(item.billDate)) : "Pending"}
            </span>
          </td>
          <td class="text-left cell-wrap">${escapeHtml(item.remark || "-")}</td>
        </tr>
      `;
    })
    .join("");

  return `
    <div class="print-header">
      <h2>Jobeda Enterprise Limited</h2>
      <p>
        Import Bill Tracking Report — ${escapeHtml(activeTabLabel)}
        ${selectedBillMonth ? `(${escapeHtml(selectedBillMonth)})` : ""}
        | Total: ${records.length} | Export Date: ${escapeHtml(exportDate)}
      </p>
    </div>

    <table>
      <thead>
        <tr>
          ${REPORT_HEADERS.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}
        </tr>
      </thead>
      <tbody>
        ${rowsHtml || `<tr><td colspan="13" class="text-center">No records found</td></tr>`}
      </tbody>
    </table>
  `;
}

export default function ImportComponent() {
  const [importBills, setImportBills] = useState([]);
  const [currentTab, setCurrentTab] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [selectedBillMonth, setSelectedBillMonth] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [pdfHtml, setPdfHtml] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [formData, setFormData] = useState(emptyForm);

  const menuContainerRef = useRef(null);
  const fileInputRef = useRef(null);
  const tableRef = useRef(null);
  const modalOpenRef = useRef(false);

  useEffect(() => {
    modalOpenRef.current = modalOpen;
  }, [modalOpen]);

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch(API_URL, { cache: "no-store" });
      if (!res.ok) return null;
      const data = await res.json();
      if (Array.isArray(data)) {
        setImportBills(data);
        return data;
      }
      return null;
    } catch (err) {
      console.error("Failed to fetch import bills:", err);
      return null;
    }
  }, []);

  const replaceAllData = useCallback(async (updatedBills) => {
    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updatedBills),
      });
      if (!res.ok) return false;
      const body = await res.json().catch(() => null);
      setImportBills(Array.isArray(body?.data) ? body.data : updatedBills);
      return true;
    } catch (err) {
      console.error("Failed to save import bills:", err);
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
          if (msg?.type === "imports_updated" && !modalOpenRef.current) {
            fetchData();
          }
        } catch {
          // ignore malformed stream frame
        }
      };
    } catch {
      // fallback to focus/visibility sync if EventSource unavailable
    }

    const syncOnFocus = () => {
      if (document.visibilityState === "visible" && !modalOpenRef.current) {
        fetchData();
      }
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
    const handleOutsideClick = (event) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("click", handleOutsideClick);
    return () => document.removeEventListener("click", handleOutsideClick);
  }, []);

  useEffect(() => {
    const clearPdfAfterPrint = () => setPdfHtml("");
    window.addEventListener("afterprint", clearPdfAfterPrint);
    return () => window.removeEventListener("afterprint", clearPdfAfterPrint);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(searchQuery), 100);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    setCurrentPage(1);
  }, [currentTab, debouncedQuery, selectedBillMonth]);

  const uniqueImporters = useMemo(() => {
    const set = new Set();
    importBills.forEach((item) => {
      if (item.importerName) set.add(item.importerName.trim());
    });
    return [...set];
  }, [importBills]);

  const monthFilteredBills = useMemo(() => {
    if (!selectedBillMonth) return importBills;
    return importBills.filter((item) => getBillYearMonth(item.billDate) === selectedBillMonth);
  }, [importBills, selectedBillMonth]);

  const stats = useMemo(() => {
    const counts = {
      totalBills: monthFilteredBills.length,
      portDocPendingCount: 0,
      mushokPendingCount: 0,
      shippingDocPendingCount: 0,
      billsPendingCount: 0,
      billedCompletedCount: 0,
    };

    for (const item of monthFilteredBills) {
      if (hasRemarkDocKeyword(item, "port")) counts.portDocPendingCount++;
      if (hasRemarkDocKeyword(item, "mushok")) counts.mushokPendingCount++;
      if (hasRemarkDocKeyword(item, "shipping")) counts.shippingDocPendingCount++;
      if (hasRemarkDocKeyword(item, "billing")) counts.billsPendingCount++;
      if (hasRemarkDocKeyword(item, "bill completed")) counts.billedCompletedCount++;
    }

    return counts;
  }, [monthFilteredBills]);

  const filteredBills = useMemo(() => {
    const query = debouncedQuery.toLowerCase().trim();

    return monthFilteredBills.filter((item) => {
      if (currentTab === "port_pending" && !hasRemarkDocKeyword(item, "port")) return false;
      if (currentTab === "mushok_pending" && !hasRemarkDocKeyword(item, "mushok")) return false;
      if (currentTab === "shipping_pending" && !hasRemarkDocKeyword(item, "shipping")) return false;
      if (currentTab === "pending" && !hasRemarkDocKeyword(item, "billing")) return false;
      if (currentTab === "billed" && !hasRemarkDocKeyword(item, "bill completed")) return false;

      if (!query) return true;
      const containerVal = item.container || item.containerType || "";
      return [
        item.importerName,
        item.jobNo,
        containerVal,
        item.blNo,
        item.lcNo,
        item.goods,
        item.remark,
      ].some((val) => val && val.toLowerCase().includes(query));
    });
  }, [monthFilteredBills, currentTab, debouncedQuery]);

  const isPaginationEnabled = PAGINATED_TABS.has(currentTab);
  const totalPages = useMemo(
    () => (isPaginationEnabled ? Math.max(1, Math.ceil(filteredBills.length / PAGE_SIZE)) : 1),
    [isPaginationEnabled, filteredBills.length],
  );

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const pageStartIndex = isPaginationEnabled ? (currentPage - 1) * PAGE_SIZE : 0;

  const displayedBills = useMemo(() => {
    if (!isPaginationEnabled) return filteredBills;
    return filteredBills.slice(pageStartIndex, pageStartIndex + PAGE_SIZE);
  }, [filteredBills, isPaginationEnabled, pageStartIndex]);

  const pageNumbers = useMemo(() => {
    if (!isPaginationEnabled || totalPages <= 1) return [];
    const pages = [];
    for (let i = 1; i <= totalPages; i++) {
      if (i === 1 || i === totalPages || Math.abs(i - currentPage) <= 1) {
        pages.push(i);
      } else if (pages[pages.length - 1] !== "...") {
        pages.push("...");
      }
    }
    return pages;
  }, [isPaginationEnabled, totalPages, currentPage]);

  const activeTabLabel = TABS.find((t) => t.key === currentTab)?.label || "Total Imports Bill";

  const resetAndCloseModal = useCallback(async (shouldSync = false) => {
    setModalOpen(false);
    setEditingRecord(null);
    setFormData(emptyForm);
    if (shouldSync) await fetchData();
  }, [fetchData]);

  async function openModal(record = null) {
    if (!record) {
      setEditingRecord(null);
      setFormData(emptyForm);
      setModalOpen(true);
      return;
    }

    const latestList = await fetchData();
    const freshItem = (latestList || importBills).find((row) =>
      record.id ? row.id === record.id : row === record,
    ) || record;

    setEditingRecord(freshItem);
    setFormData(recordToForm(freshItem));
    setModalOpen(true);
  }

  function handleFieldChange(field, value) {
    setFormData((prev) => ({ ...prev, [field]: value }));
  }

  function handleRemarkUpdate(nextDocSelect, nextExtraText) {
    const remarkExtraText = nextDocSelect === "Bill Completed" ? "" : nextExtraText;
    setFormData((prev) => ({
      ...prev,
      docSelect: nextDocSelect,
      remarkExtraText,
      remark: buildCombinedRemark(nextDocSelect, remarkExtraText),
    }));
  }

  async function handleFormSubmit(event) {
    event.preventDefault();
    if (isSaving) return;

    const billPayload = formToPayload(formData);
    setIsSaving(true);

    try {
      if (editingRecord?.id) {
        const res = await fetch(`${API_URL}/${encodeURIComponent(editingRecord.id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            data: billPayload,
            baseVersion: editingRecord.version,
          }),
        });

        const body = await res.json().catch(() => ({}));

        if (res.status === 409) {
          if (Array.isArray(body.data)) setImportBills(body.data);
          alert(body.message || "অন্য ব্রাউজার থেকে এই ডাটা আপডেট হয়েছে। লেটেস্ট ডাটা লোড করা হয়েছে।");
          if (body.latestItem) {
            setEditingRecord(body.latestItem);
            setFormData(recordToForm(body.latestItem));
          }
          return;
        }

        if (!res.ok) {
          alert("ডাটা আপডেট করা যায়নি।");
          return;
        }

        if (Array.isArray(body.data)) setImportBills(body.data);
        else await fetchData();
        await resetAndCloseModal(false);
        return;
      }

      const res = await fetch(`${API_URL}/item`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(billPayload),
      });
      const body = await res.json().catch(() => ({}));

      if (!res.ok) {
        alert("নতুন বিল সেভ করা যায়নি।");
        return;
      }

      if (Array.isArray(body.data)) setImportBills(body.data);
      else await fetchData();
      await resetAndCloseModal(false);
    } catch (err) {
      console.error("Save error:", err);
      alert("সার্ভারের সাথে সংযোগে সমস্যা হয়েছে।");
    } finally {
      setIsSaving(false);
    }
  }

  async function deleteImportBill(record) {
    if (!window.confirm("Are you sure you want to delete this record?")) return;
    try {
      if (record?.id) {
        const res = await fetch(`${API_URL}/${encodeURIComponent(record.id)}`, {
          method: "DELETE",
        });
        const body = await res.json().catch(() => ({}));
        if (res.ok && Array.isArray(body.data)) {
          setImportBills(body.data);
          return;
        }
      }
      await replaceAllData(importBills.filter((row) => row !== record));
    } catch (err) {
      console.error("Failed to delete import bill:", err);
    }
  }

  function exportToExcel() {
    setMenuOpen(false);
    const today = new Date().toISOString().split("T")[0];
    const html = buildExcelHtml(
      filteredBills,
      activeTabLabel,
      selectedBillMonth,
      formatDate(today),
    );
    const blob = new Blob(["\ufeff" + html], { type: "application/vnd.ms-excel;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `import_bills_${currentTab}_${today}.xls`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportToPdf() {
    setMenuOpen(false);
    const today = new Date().toISOString().split("T")[0];
    const html = buildPdfHtml(
      filteredBills,
      activeTabLabel,
      selectedBillMonth,
      formatDate(today),
    );
    setPdfHtml(html);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.print();
      });
    });
  }

  function exportData() {
    setMenuOpen(false);
    const dataStr =
      "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(importBills, null, 2));
    const a = document.createElement("a");
    a.href = dataStr;
    a.download = `import_bills_backup_${new Date().toISOString().split("T")[0]}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function importData(event) {
    setMenuOpen(false);
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const parsed = JSON.parse(e.target.result);
        if (!Array.isArray(parsed)) return alert("Invalid JSON file");
        await replaceAllData(parsed);
      } catch {
        alert("Invalid JSON file");
      } finally {
        event.target.value = "";
      }
    };
    reader.readAsText(file);
  }

  async function clearAllData() {
    setMenuOpen(false);
    if (window.confirm("WARNING: All data will be deleted!")) await replaceAllData([]);
  }

  const isBillCompletedSelected = formData.docSelect === "Bill Completed";

  return (
    <>
      <div className="import-page-wrapper bg-slate-100 text-slate-900 min-h-screen flex flex-col antialiased font-['Inter'] no-print">
        <datalist id="importerSuggestions">
          {uniqueImporters.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>

        <main className="flex-1 max-w-[98%] w-full mx-auto px-2 sm:px-4 py-6 flex flex-col space-y-4">
          {/* Stats Section */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200/70 p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
            {STAT_CARDS.map(({ key, label, icon, color }) => (
              <div key={key} className="flex items-center justify-between p-3 bg-slate-100 rounded-xl border border-slate-100">
                <div>
                  <p className="text-[11px] font-semibold text-slate-900 uppercase tracking-wider">{label}</p>
                  <h3 className={`text-2xl font-bold mt-1 ${COLOR_MAP[color].text}`}>{stats[key]}</h3>
                </div>
                <div className={`p-2.5 rounded-lg ${COLOR_MAP[color].icon}`}>
                  <i className={`fa-solid ${icon} text-base`}></i>
                </div>
              </div>
            ))}
          </div>
          
          {/* Search, Bill Date Month Filter & Actions */}
          <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200/70 flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1 min-w-0">
              <div className="relative flex-1 min-w-[240px] max-w-md">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <i className="fa-solid fa-magnifying-glass"></i>
                </span>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search Importer, Job, BL, LC..."
                  className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
                />
              </div>

              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 shrink-0">
                <span className="w-7 h-7 rounded-lg bg-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
                  <i className="fa-regular fa-calendar text-xs"></i>
                </span>

                <label className="text-xs font-bold text-slate-700 whitespace-nowrap cursor-pointer">
                  Bill Date:
                </label>

                <input
                  type="month"
                  value={selectedBillMonth}
                  onChange={(e) => setSelectedBillMonth(e.target.value)}
                  className="bg-white border border-slate-200 focus:border-indigo-400 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition cursor-pointer"
                  title="Filter by Bill Date month"
                />

                {selectedBillMonth && (
                  <button
                    type="button"
                    onClick={() => setSelectedBillMonth("")}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 text-xs font-semibold transition cursor-pointer whitespace-nowrap"
                    title="Clear month filter"
                  >
                    <i className="fa-solid fa-xmark text-[10px]"></i>
                    <span>Clear</span>
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap xl:flex-nowrap items-center justify-end gap-3 shrink-0">
              <div className="overflow-x-auto">
                <div className="inline-flex rounded-xl bg-slate-200 p-1 text-xs sm:text-sm border border-slate-400 whitespace-nowrap">
                  {TABS.map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setCurrentTab(tab.key)}
                      className={
                        currentTab === tab.key
                          ? "px-3 py-1.5 rounded-lg font-semibold bg-white text-indigo-900 border border-indigo-200 shadow-sm cursor-pointer transition"
                          : "px-3 py-1.5 rounded-lg font-medium bg-transparent text-slate-600 hover:bg-white/60 hover:text-slate-900 cursor-pointer transition"
                      }
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => openModal()}
                  className="bg-amber-400 hover:bg-amber-500 text-slate-900 font-semibold px-4 py-2 rounded-xl text-sm shadow transition flex items-center space-x-2 cursor-pointer whitespace-nowrap"
                >
                  <i className="fa-solid fa-plus"></i>
                  <span>Add Import Bill</span>
                </button>

                <div className="relative" ref={menuContainerRef}>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setMenuOpen((prev) => !prev);
                    }}
                    className="bg-indigo-800 hover:bg-indigo-900 text-white p-2.5 rounded-xl text-sm transition focus:outline-none cursor-pointer"
                    title="Options"
                  >
                    <i className="fa-solid fa-ellipsis-vertical"></i>
                  </button>

                  {menuOpen && (
                    <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-xl border border-slate-100 z-50 text-slate-700 py-1">
                      <button type="button" onClick={exportToExcel} className="w-full text-left px-4 py-2.5 text-sm hover:bg-slate-50 flex items-center space-x-2 cursor-pointer">
                        <i className="fa-solid fa-file-excel text-emerald-600 w-5"></i>
                        <span>Export Excel</span>
                      </button>
                      <button type="button" onClick={exportToPdf} className="w-full text-left px-4 py-2.5 text-sm hover:bg-slate-50 flex items-center space-x-2 cursor-pointer">
                        <i className="fa-solid fa-file-pdf text-red-600 w-5"></i>
                        <span>Export PDF / Print</span>
                      </button>
                      <button type="button" onClick={exportData} className="w-full text-left px-4 py-2.5 text-sm hover:bg-slate-50 flex items-center space-x-2 cursor-pointer">
                        <i className="fa-solid fa-download text-indigo-600 w-5"></i>
                        <span>Backup (JSON)</span>
                      </button>
                      <button type="button" onClick={() => fileInputRef.current?.click()} className="w-full text-left px-4 py-2.5 text-sm hover:bg-slate-50 flex items-center space-x-2 cursor-pointer">
                        <i className="fa-solid fa-upload text-emerald-600 w-5"></i>
                        <span>Restore Backup</span>
                      </button>
                      <input ref={fileInputRef} type="file" accept=".json" className="hidden" onChange={importData} />
                      <div className="border-t border-slate-100 my-1"></div>
                      <button type="button" onClick={clearAllData} className="w-full text-left px-4 py-2.5 text-sm hover:bg-red-50 text-red-600 flex items-center space-x-2 cursor-pointer">
                        <i className="fa-solid fa-trash-can w-5"></i>
                        <span>Reset All Data</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Search, Bill Date Month Filter & Actions
          <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200/70 flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full xl:w-auto">
              <div className="relative sm:w-64">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <i className="fa-solid fa-magnifying-glass"></i>
                </span>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search Importer, Job, BL, LC..."
                  className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
                />
              </div>

              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5">
                <span className="w-7 h-7 rounded-lg bg-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
                  <i className="fa-regular fa-calendar text-xs"></i>
                </span>

                <label className="text-xs font-bold text-slate-700 whitespace-nowrap cursor-pointer">
                  Bill Date:
                </label>

                <input
                  type="month"
                  value={selectedBillMonth}
                  onChange={(e) => setSelectedBillMonth(e.target.value)}
                  className="bg-white border border-slate-200 focus:border-indigo-400 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition cursor-pointer"
                  title="Filter by Bill Date month"
                />

                {selectedBillMonth && (
                  <button
                    type="button"
                    onClick={() => setSelectedBillMonth("")}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 text-xs font-semibold transition cursor-pointer whitespace-nowrap"
                    title="Clear month filter"
                  >
                    <i className="fa-solid fa-xmark text-[10px]"></i>
                    <span>Clear</span>
                  </button>
                )}
              </div>
            </div>

            <div className="overflow-x-auto">
              <div className="inline-flex rounded-xl bg-slate-200 p-1 text-xs sm:text-sm border border-slate-400 whitespace-nowrap">
                {TABS.map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setCurrentTab(tab.key)}
                    className={
                      currentTab === tab.key
                        ? "px-3 py-1.5 rounded-lg font-semibold bg-white text-indigo-900 border border-indigo-200 shadow-sm cursor-pointer transition"
                        : "px-3 py-1.5 rounded-lg font-medium bg-transparent text-slate-600 hover:bg-white/60 hover:text-slate-900 cursor-pointer transition"
                    }
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end space-x-3">
              <button
                type="button"
                onClick={() => openModal()}
                className="bg-amber-400 hover:bg-amber-500 text-slate-900 font-semibold px-4 py-2 rounded-xl text-sm shadow transition flex items-center space-x-2 cursor-pointer whitespace-nowrap"
              >
                <i className="fa-solid fa-plus"></i>
                <span>Add Import Bill</span>
              </button>

              <div className="relative" ref={menuContainerRef}>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMenuOpen((prev) => !prev);
                  }}
                  className="bg-indigo-800 hover:bg-indigo-900 text-white p-2.5 rounded-xl text-sm transition focus:outline-none cursor-pointer"
                  title="Options"
                >
                  <i className="fa-solid fa-ellipsis-vertical"></i>
                </button>

                {menuOpen && (
                  <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-xl border border-slate-100 z-50 text-slate-700 py-1">
                    <button type="button" onClick={exportToExcel} className="w-full text-left px-4 py-2.5 text-sm hover:bg-slate-50 flex items-center space-x-2 cursor-pointer">
                      <i className="fa-solid fa-file-excel text-emerald-600 w-5"></i>
                      <span>Export Excel</span>
                    </button>
                    <button type="button" onClick={exportToPdf} className="w-full text-left px-4 py-2.5 text-sm hover:bg-slate-50 flex items-center space-x-2 cursor-pointer">
                      <i className="fa-solid fa-file-pdf text-red-600 w-5"></i>
                      <span>Export PDF / Print</span>
                    </button>
                    <button type="button" onClick={exportData} className="w-full text-left px-4 py-2.5 text-sm hover:bg-slate-50 flex items-center space-x-2 cursor-pointer">
                      <i className="fa-solid fa-download text-indigo-600 w-5"></i>
                      <span>Backup (JSON)</span>
                    </button>
                    <button type="button" onClick={() => fileInputRef.current?.click()} className="w-full text-left px-4 py-2.5 text-sm hover:bg-slate-50 flex items-center space-x-2 cursor-pointer">
                      <i className="fa-solid fa-upload text-emerald-600 w-5"></i>
                      <span>Restore Backup</span>
                    </button>
                    <input ref={fileInputRef} type="file" accept=".json" className="hidden" onChange={importData} />
                    <div className="border-t border-slate-100 my-1"></div>
                    <button type="button" onClick={clearAllData} className="w-full text-left px-4 py-2.5 text-sm hover:bg-red-50 text-red-600 flex items-center space-x-2 cursor-pointer">
                      <i className="fa-solid fa-trash-can w-5"></i>
                      <span>Reset All Data</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div> */}

          {/* Table Section */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200/70 overflow-hidden flex-1 flex flex-col">
            <div className="overflow-x-auto flex-1">
              <table ref={tableRef} id="dataTable" className="w-full text-left border-collapse border border-slate-200 text-xs">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-200 text-slate-900 font-bold uppercase tracking-wider text-[11px]">
                    <th className="py-3 px-2 border border-slate-200 text-center w-10">SL</th>
                    <th className="py-3 px-2 border border-slate-200 min-w-[130px]">IMPORTER NAME</th>
                    <th className="py-3 px-2 border border-slate-200 w-24 text-center">JOB NO</th>
                    <th className="py-3 px-2 border border-slate-200 min-w-[110px] text-center">CONTAINER</th>
                    <th className="py-3 px-2 border border-slate-200 w-28 text-center">BL NO</th>
                    <th className="py-3 px-2 border border-slate-200 w-32 text-center">LC NO</th>
                    <th className="py-3 px-2 border border-slate-200 min-w-[160px] max-w-[200px]">GOODS</th>
                    <th className="py-3 px-2 border border-slate-200 w-24 text-center">DELIVERY DATE</th>
                    <th className="py-3 px-2 border border-slate-200 w-28 text-center">Port Doc. Rec. DT</th>
                    <th className="py-3 px-2 border border-slate-200 w-24 text-center">Mushok Date</th>
                    <th className="py-3 px-2 border border-slate-200 w-28 text-center">Shipping Doc. Rec. Dt</th>
                    <th className="py-3 px-2 border border-slate-200 w-24 text-center">BILL DATE</th>
                    <th className="py-3 px-2 border border-slate-200 min-w-[150px] max-w-[200px]">REMARK</th>
                    <th className="py-3 px-2 border border-slate-200 text-center w-20">ACTIONS</th>
                  </tr>
                </thead>
                <tbody className="text-slate-900 font-medium">
                  {displayedBills.map((item, index) => {
                    const serialNo = pageStartIndex + index + 1;
                    const isBilled = Boolean(item.billDate && item.billDate.trim() !== "");
                    const containerText = (item.container || item.containerType || "").trim();
                    const containerUpper = containerText.toUpperCase();

                    let containerClass = "text-slate-900 font-semibold";
                    if (containerUpper.includes("LCL")) containerClass = "text-red-600 font-bold container-lcl";
                    else if (containerUpper.includes("BULK")) containerClass = "text-purple-700 font-bold container-bulk";

                    return (
                      <tr key={item.id || `${item.jobNo || ""}-${serialNo}`} className="hover:bg-slate-50 transition border-b border-slate-200">
                        <td className="py-3 px-2 border border-slate-200 text-center font-bold text-slate-700">{serialNo}</td>
                        <td className="py-3 px-2 border border-slate-200 font-bold text-slate-950 cell-wrap">{item.importerName || ""}</td>
                        <td className="py-3 px-2 border border-slate-200 text-center font-bold text-indigo-700 whitespace-nowrap">{item.jobNo || ""}</td>
                        <td className={`py-3 px-2 border border-slate-200 text-center whitespace-nowrap ${containerClass}`}>{containerText}</td>
                        <td className="py-3 px-2 border border-slate-200 text-center font-semibold text-slate-900 whitespace-nowrap">{item.blNo || ""}</td>
                        <td className="py-3 px-2 border border-slate-200 text-center font-semibold text-slate-900 whitespace-nowrap">{item.lcNo || ""}</td>
                        <td className="py-3 px-2 border border-slate-200 text-[11px] font-medium text-slate-900 cell-wrap">{item.goods || ""}</td>
                        <td className="py-3 px-2 border border-slate-200 text-center font-semibold text-slate-900 whitespace-nowrap">{formatDate(item.deliveryDate)}</td>
                        <td className="py-3 px-2 border border-slate-200 text-center font-semibold text-slate-900 whitespace-nowrap">{formatDate(item.portDocRecDt)}</td>
                        <td className="py-3 px-2 border border-slate-200 text-center font-semibold text-slate-900 whitespace-nowrap">{formatDate(item.mushokDate)}</td>
                        <td className="py-3 px-2 border border-slate-200 text-center font-semibold text-slate-900 whitespace-nowrap">{formatDate(item.shippingDocRecDt)}</td>
                        <td className="py-3 px-2 border border-slate-200 text-center whitespace-nowrap">
                          {isBilled ? (
                            <span className="bg-emerald-100 text-emerald-800 text-xs px-2.5 py-1 rounded-md font-bold">{formatDate(item.billDate)}</span>
                          ) : (
                            <span className="bg-amber-50 text-amber-700 border border-amber-300 text-xs px-2.5 py-1 rounded-md font-semibold">Pending</span>
                          )}
                        </td>
                        <td className="py-3 px-2 border border-slate-200 text-[11px] font-medium text-slate-900 cell-wrap">
                          {item.remark || <span className="text-slate-500">-</span>}
                        </td>
                        <td className="py-3 px-2 border border-slate-200 text-center whitespace-nowrap space-x-1">
                          <button type="button" onClick={() => openModal(item)} className="p-1.5 bg-slate-100 hover:bg-indigo-50 text-indigo-700 rounded-lg transition cursor-pointer" title="Edit">
                            <i className="fa-solid fa-pen"></i>
                          </button>
                          <button type="button" onClick={() => deleteImportBill(item)} className="p-1.5 bg-slate-100 hover:bg-red-50 text-red-600 rounded-lg transition cursor-pointer" title="Delete">
                            <i className="fa-solid fa-trash-can"></i>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {isPaginationEnabled && filteredBills.length > 0 && (
              <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
                <div className="font-medium">
                  Showing <span className="font-bold text-slate-900">{pageStartIndex + 1}</span> to{" "}
                  <span className="font-bold text-slate-900">
                    {Math.min(pageStartIndex + PAGE_SIZE, filteredBills.length)}
                  </span>{" "}
                  of <span className="font-bold text-slate-900">{filteredBills.length}</span> records (50 per page)
                </div>

                {totalPages > 1 && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={currentPage === 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 font-semibold hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
                    >
                      Prev
                    </button>

                    {pageNumbers.map((page, idx) =>
                      page === "..." ? (
                        <span key={`ellipsis-${idx}`} className="px-2 py-1 text-slate-400 font-bold">
                          ...
                        </span>
                      ) : (
                        <button
                          key={page}
                          type="button"
                          onClick={() => setCurrentPage(page)}
                          className={
                            currentPage === page
                              ? "px-3 py-1.5 rounded-lg border border-indigo-600 bg-indigo-600 text-white font-bold shadow-xs cursor-pointer transition"
                              : "px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 font-semibold hover:bg-slate-100 cursor-pointer transition"
                          }
                        >
                          {page}
                        </button>
                      ),
                    )}

                    <button
                      type="button"
                      disabled={currentPage === totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 font-semibold hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
                    >
                      Next
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </main>

        {/* Add/Edit Modal */}
        {modalOpen && (
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden transform transition-all">
              <div className="px-6 py-4 bg-indigo-700 text-white flex items-center justify-between">
                <h3 className="font-semibold text-lg">
                  {editingRecord ? "Edit Import Bill" : "Add New Import Bill"}
                </h3>
                <button
                  type="button"
                  onClick={() => resetAndCloseModal(true)}
                  className="text-indigo-200 hover:text-white transition p-1 cursor-pointer"
                >
                  <i className="fa-solid fa-xmark text-lg"></i>
                </button>
              </div>

              <form onSubmit={handleFormSubmit} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                      Importer Name *
                    </label>
                    <input
                      type="text"
                      list="importerSuggestions"
                      required
                      value={formData.importerName}
                      onChange={(e) => handleFieldChange("importerName", e.target.value)}
                      placeholder="e.g. Akij Ceramics Limited"
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      autoComplete="off"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                      Job No *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.jobNo}
                      onChange={(e) => handleFieldChange("jobNo", e.target.value)}
                      placeholder="e.g. 2026/824"
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                      Container
                    </label>
                    <input
                      type="text"
                      value={formData.container}
                      onChange={(e) => handleFieldChange("container", e.target.value)}
                      placeholder="e.g. 01X20' = 3 SETS / LCL / BULK"
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                      BL No
                    </label>
                    <input
                      type="text"
                      value={formData.blNo}
                      onChange={(e) => handleFieldChange("blNo", e.target.value)}
                      placeholder="e.g. 279462217"
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                      LC No
                    </label>
                    <input
                      type="text"
                      value={formData.lcNo}
                      onChange={(e) => handleFieldChange("lcNo", e.target.value)}
                      placeholder="e.g. 236126010050"
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                    Goods Description
                  </label>
                  <input
                    type="text"
                    value={formData.goods}
                    onChange={(e) => handleFieldChange("goods", e.target.value)}
                    placeholder="e.g. BRAND NEW FIRE PUMP W. STD. ACC."
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 bg-slate-50 p-3.5 rounded-xl border border-slate-200/70">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                      Delivery Date
                    </label>
                    <input
                      type="date"
                      value={formData.deliveryDate}
                      onChange={(e) => handleFieldChange("deliveryDate", e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-indigo-700 uppercase mb-1">
                      Port Doc. Rec. DT
                    </label>
                    <input
                      type="date"
                      value={formData.portDocRecDt}
                      onChange={(e) => handleFieldChange("portDocRecDt", e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-indigo-700 uppercase mb-1">
                      Mushok Date
                    </label>
                    <input
                      type="date"
                      value={formData.mushokDate}
                      onChange={(e) => handleFieldChange("mushokDate", e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-indigo-700 uppercase mb-1">
                      Shipping Doc. Rec. Dt
                    </label>
                    <input
                      type="date"
                      value={formData.shippingDocRecDt}
                      onChange={(e) => handleFieldChange("shippingDocRecDt", e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-emerald-700 uppercase mb-1">
                      Bill Date
                    </label>
                    <input
                      type="date"
                      value={formData.billDate}
                      onChange={(e) => handleFieldChange("billDate", e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                    Remark
                  </label>
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2.5 focus-within:ring-2 focus-within:ring-indigo-500">
                    <div className="flex items-center gap-2.5">
                      <span className="text-sm font-semibold text-slate-800 whitespace-nowrap">
                        Documents:
                      </span>
                      <select
                        value={formData.docSelect}
                        onChange={(e) => handleRemarkUpdate(e.target.value, formData.remarkExtraText)}
                        className="w-48 px-3 py-2 bg-white border border-slate-300 rounded-xl text-sm font-medium text-slate-800 shadow-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 cursor-pointer"
                      >
                        {DOC_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>

                    <textarea
                      rows="2"
                      disabled={isBillCompletedSelected}
                      value={formData.remarkExtraText}
                      onChange={(e) => handleRemarkUpdate(formData.docSelect, e.target.value)}
                      placeholder="Write anything else here..."
                      className={
                        isBillCompletedSelected
                          ? "w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm resize-y bg-slate-100 text-slate-400 cursor-not-allowed"
                          : "w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm resize-y bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      }
                    />
                  </div>
                </div>

                <div className="pt-4 flex items-center justify-end space-x-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => resetAndCloseModal(true)}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded-xl text-sm cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-medium rounded-xl text-sm shadow cursor-pointer"
                  >
                    {isSaving ? "Saving..." : "Save Import Bill"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>

      {/* Pagination ছাড়া সব ডাটার PDF Print Container */}
      <div
        className="import-pdf-print-container"
        dangerouslySetInnerHTML={{ __html: pdfHtml }}
      />
    </>
  );
}
import React, {
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
} from "react";
import "./PayorderComponent.css";

const BASE_URL = (process.env.REACT_APP_API_URL || "http://localhost:5000").replace(
  /\/+$/,
  "",
);
const API_URL = `${BASE_URL}/api/payorder`;
const STREAM_URL = `${BASE_URL}/api/payorder/stream`;
const PAGE_SIZE = 50;

const emptyForm = {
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
  { key: "totalOrders", label: "Total Orders", icon: "fa-receipt", color: "indigo" },
  { key: "receivedCount", label: "Received Count", icon: "fa-circle-check", color: "emerald" },
  { key: "pendingCount", label: "Pending Count", icon: "fa-clock", color: "amber" },
];

const COLOR_MAP = {
  indigo: { text: "text-slate-900", icon: "bg-indigo-100 text-indigo-700" },
  emerald: { text: "text-emerald-700", icon: "bg-emerald-100 text-emerald-700" },
  amber: { text: "text-amber-700", icon: "bg-amber-100 text-amber-700" },
};

const TABS = [
  { key: "all", label: "All Records" },
  { key: "pending", label: "Not Received" },
  { key: "received", label: "Received" },
];

function formatDate(dateStr) {
  if (!dateStr) return "-";
  const parts = String(dateStr).split("-");
  return parts.length === 3 ? `${parts[2]}-${parts[1]}-${parts[0]}` : dateStr;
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
  if (!po) {
    return {
      ...emptyForm,
      beCNoDt: isNew ? new Date().toISOString().split("T")[0] : "",
    };
  }
  return {
    importerName: po.importerName || "",
    beCNo: po.beCNo || "",
    beCNoDt: po.beCNoDt || "",
    payOrderName: po.payOrderName || "",
    payOrderAmount: po.payOrderAmount ?? "",
    payOrderMailSendDt: po.payOrderMailSendDt || "",
    payOrderRecivedDt: po.payOrderRecivedDt || "",
    payOrderRemark: po.payOrderRemark || "",
  };
}

function formToPayload(formData) {
  return {
    importerName: (formData.importerName || "").trim(),
    beCNo: (formData.beCNo || "").trim(),
    beCNoDt: formData.beCNoDt || "",
    payOrderName: (formData.payOrderName || "").trim(),
    payOrderAmount: parseFloat(formData.payOrderAmount) || 0,
    payOrderMailSendDt: formData.payOrderMailSendDt || "",
    payOrderRecivedDt: formData.payOrderRecivedDt || "",
    payOrderRemark: (formData.payOrderRemark || "").trim(),
  };
}

export default function PayorderComponent() {
  const [payOrders, setPayOrders] = useState([]);
  const [currentTab, setCurrentTab] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [formData, setFormData] = useState(emptyForm);

  const menuContainerRef = useRef(null);
  const fileInputRef = useRef(null);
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
        setPayOrders(data);
        return data;
      }
      return null;
    } catch (err) {
      console.error("Error fetching pay orders:", err);
      return null;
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
          if (msg?.type === "payorder_updated" && !modalOpenRef.current) {
            fetchData();
          }
        } catch {
          // ignore malformed stream frame
        }
      };
    } catch {
      // fallback to focus/visibility sync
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
    const timer = setTimeout(() => setDebouncedQuery(searchQuery), 100);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    setCurrentPage(1);
  }, [currentTab, debouncedQuery]);

  const uniqueImporters = useMemo(() => {
    const set = new Set();
    payOrders.forEach((po) => {
      if (po.importerName) set.add(po.importerName.trim());
    });
    return [...set];
  }, [payOrders]);

  const uniqueBanks = useMemo(() => {
    const set = new Set();
    payOrders.forEach((po) => {
      if (po.payOrderName) set.add(po.payOrderName.trim());
    });
    return [...set];
  }, [payOrders]);

  const stats = useMemo(() => {
    let receivedCount = 0;
    let pendingCount = 0;
    for (const po of payOrders) {
      if (isOrderReceived(po)) receivedCount++;
      else pendingCount++;
    }
    return {
      totalOrders: payOrders.length,
      receivedCount,
      pendingCount,
    };
  }, [payOrders]);

  const filteredPayOrders = useMemo(() => {
    const query = debouncedQuery.toLowerCase().trim();
    return payOrders.filter((po) => {
      const received = isOrderReceived(po);
      if (currentTab === "pending" && received) return false;
      if (currentTab === "received" && !received) return false;
      if (!query) return true;

      return [po.importerName, po.beCNo, po.payOrderName, po.payOrderRemark].some(
        (val) => val && String(val).toLowerCase().includes(query),
      );
    });
  }, [payOrders, currentTab, debouncedQuery]);

  const totalPages = useMemo(
    () => Math.max(1, Math.ceil(filteredPayOrders.length / PAGE_SIZE)),
    [filteredPayOrders.length],
  );

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  const pageStartIndex = (currentPage - 1) * PAGE_SIZE;

  const displayedPayOrders = useMemo(
    () => filteredPayOrders.slice(pageStartIndex, pageStartIndex + PAGE_SIZE),
    [filteredPayOrders, pageStartIndex],
  );

  const pageNumbers = useMemo(() => {
    if (totalPages <= 1) return [];
    const pages = [];
    for (let i = 1; i <= totalPages; i++) {
      if (i === 1 || i === totalPages || Math.abs(i - currentPage) <= 1) {
        pages.push(i);
      } else if (pages[pages.length - 1] !== "...") {
        pages.push("...");
      }
    }
    return pages;
  }, [totalPages, currentPage]);

  const resetAndCloseModal = useCallback(
    async (shouldSync = false) => {
      setModalOpen(false);
      setEditingRecord(null);
      setFormData(emptyForm);
      if (shouldSync) await fetchData();
    },
    [fetchData],
  );

  function openModal(record = null) {
    setMenuOpen(false);
    if (!record) {
      setEditingRecord(null);
      setFormData(recordToForm(null, true));
      setModalOpen(true);
      return;
    }

    setEditingRecord(record);
    setFormData(recordToForm(record, false));
    setModalOpen(true);
  }

  function handleFieldChange(field, value) {
    setFormData((prev) => ({ ...prev, [field]: value }));
  }

  async function handleFormSubmit(event) {
    event.preventDefault();
    if (isSaving) return;

    const poPayload = formToPayload(formData);
    setIsSaving(true);

    try {
      if (editingRecord?.id) {
        const res = await fetch(`${API_URL}/${encodeURIComponent(editingRecord.id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            data: poPayload,
            baseVersion: editingRecord.version,
          }),
        });

        const body = await res.json().catch(() => ({}));

        if (res.status === 409) {
          if (Array.isArray(body.data)) setPayOrders(body.data);
          alert(body.message || "এই রেকর্ডটি অন্য জায়গা থেকে ইতিমধ্যে আপডেট হয়েছে। লেটেস্ট ডাটা লোড করা হয়েছে।");
          if (body.latestItem) {
            setEditingRecord(body.latestItem);
            setFormData(recordToForm(body.latestItem, false));
          }
          return;
        }

        if (!res.ok) {
          alert(body.message || "ডাটা আপডেট করা যায়নি।");
          return;
        }

        if (Array.isArray(body.data)) setPayOrders(body.data);
        else await fetchData();
        await resetAndCloseModal(false);
        return;
      }

      const res = await fetch(`${API_URL}/item`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(poPayload),
      });

      const body = await res.json().catch(() => ({}));

      if (!res.ok) {
        alert(body.message || "নতুন Pay Order সেভ করা যায়নি।");
        return;
      }

      if (Array.isArray(body.data)) setPayOrders(body.data);
      else await fetchData();
      await resetAndCloseModal(false);
    } catch (err) {
      console.error("Save pay order error:", err);
      alert("ডাটা সেভ করতে সমস্যা হয়েছে।");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete(record) {
    if (!window.confirm("Are you sure you want to delete this record?")) return;
    try {
      if (record?.id) {
        const res = await fetch(`${API_URL}/${encodeURIComponent(record.id)}`, {
          method: "DELETE",
        });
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
    }
  }

  function exportToExcel() {
    setMenuOpen(false);
    const totalAmount = filteredPayOrders.reduce(
      (sum, po) => sum + (parseFloat(po.payOrderAmount) || 0),
      0,
    );
    const today = new Date().toISOString().split("T")[0];
    const activeTabLabel = TABS.find((t) => t.key === currentTab)?.label || "All Records";

    const rowsHtml = filteredPayOrders
      .map((po, idx) => {
        const received = isOrderReceived(po);
        const amount = parseFloat(po.payOrderAmount) || 0;
        const statusStyle = received
          ? "background:#dcfce7;color:#166534;font-weight:bold;"
          : "background:#fef3c7;color:#92400e;font-weight:bold;";
        const rowBg = idx % 2 === 1 ? "background:#f8fafc;" : "background:#ffffff;";

        return `
          <tr style="${rowBg}">
            <td style="border:1px solid #cbd5e1;padding:7px 8px;text-align:center;">${idx + 1}</td>
            <td style="border:1px solid #cbd5e1;padding:7px 10px;font-weight:600;color:#0f172a;">${escapeHtml(po.importerName)}</td>
            <td style="border:1px solid #cbd5e1;padding:7px 8px;text-align:center;color:#b91c1c;font-weight:600;">${escapeHtml(po.beCNo)}</td>
            <td style="border:1px solid #cbd5e1;padding:7px 8px;text-align:center;">${escapeHtml(formatDate(po.beCNoDt))}</td>
            <td style="border:1px solid #cbd5e1;padding:7px 10px;">${escapeHtml(po.payOrderName)}</td>
            <td style="border:1px solid #cbd5e1;padding:7px 10px;text-align:right;font-weight:600;">${amount.toLocaleString("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
            <td style="border:1px solid #cbd5e1;padding:7px 8px;text-align:center;">${po.payOrderMailSendDt ? escapeHtml(formatDate(po.payOrderMailSendDt)) : "Not Sent"}</td>
            <td style="border:1px solid #cbd5e1;padding:7px 8px;text-align:center;">${received ? escapeHtml(formatDate(po.payOrderRecivedDt)) : "Pending"}</td>
            <td style="border:1px solid #cbd5e1;padding:7px 8px;text-align:center;${statusStyle}">${received ? "Received" : "Not Received"}</td>
            <td style="border:1px solid #cbd5e1;padding:7px 10px;">${escapeHtml(po.payOrderRemark || "-")}</td>
          </tr>
        `;
      })
      .join("");

    const excelHtml = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office"
            xmlns:x="urn:schemas-microsoft-com:office:excel"
            xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta charset="UTF-8" />
        <!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet>
          <x:Name>Pay Orders</x:Name>
          <x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions>
        </x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]-->
      </head>
      <body style="font-family:Calibri,Arial,sans-serif;color:#1e293b;">
        <table style="border-collapse:collapse;width:100%;">
          <tr>
            <td colspan="10" style="background:#1e1b4b;color:#ffffff;font-size:16px;font-weight:bold;padding:12px;text-align:center;border:1px solid #1e1b4b;">
              Jobeda Enterprise Limited — Pay Order Tracking Report
            </td>
          </tr>
          <tr>
            <td colspan="10" style="background:#eef2ff;color:#312e81;font-size:11px;padding:6px 10px;border:1px solid #cbd5e1;">
              <b>Filter:</b> ${escapeHtml(activeTabLabel)} &nbsp;|&nbsp;
              <b>Total Records:</b> ${filteredPayOrders.length} &nbsp;|&nbsp;
              <b>Generated Date:</b> ${today}
            </td>
          </tr>
          <tr><td colspan="10" style="height:8px;border:none;"></td></tr>
          <thead>
            <tr style="background:#3730a3;color:#ffffff;font-size:11px;text-transform:uppercase;">
              <th style="border:1px solid #312e81;padding:9px 8px;text-align:center;">SL</th>
              <th style="border:1px solid #312e81;padding:9px 10px;text-align:left;">Importer Name</th>
              <th style="border:1px solid #312e81;padding:9px 8px;text-align:center;">C No</th>
              <th style="border:1px solid #312e81;padding:9px 8px;text-align:center;">BE C No DT</th>
              <th style="border:1px solid #312e81;padding:9px 10px;text-align:left;">Pay Order Name / Bank</th>
              <th style="border:1px solid #312e81;padding:9px 10px;text-align:right;">Amount (BDT)</th>
              <th style="border:1px solid #312e81;padding:9px 8px;text-align:center;">Mail Send DT</th>
              <th style="border:1px solid #312e81;padding:9px 8px;text-align:center;">Received DT</th>
              <th style="border:1px solid #312e81;padding:9px 8px;text-align:center;">Status</th>
              <th style="border:1px solid #312e81;padding:9px 10px;text-align:left;">Remark</th>
            </tr>
          </thead>
          <tbody style="font-size:11px;">
            ${rowsHtml || `<tr><td colspan="10" style="border:1px solid #cbd5e1;padding:14px;text-align:center;color:#64748b;">No records found</td></tr>`}
          </tbody>
          <tfoot>
            <tr style="background:#e2e8f0;font-weight:bold;font-size:12px;color:#0f172a;">
              <td colspan="5" style="border:1px solid #94a3b8;padding:9px 10px;text-align:right;">Total Amount (BDT):</td>
              <td style="border:1px solid #94a3b8;padding:9px 10px;text-align:right;color:#1e1b4b;">৳ ${totalAmount.toLocaleString("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
              <td colspan="4" style="border:1px solid #94a3b8;padding:9px 10px;"></td>
            </tr>
          </tfoot>
        </table>
      </body>
      </html>
    `;

    const blob = new Blob(["\ufeff" + excelHtml], { type: "application/vnd.ms-excel;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pay_orders_${today}.xls`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportToPdfPrint() {
    setMenuOpen(false);
    const styleEl = document.createElement("style");
    styleEl.id = "payorder-print-style";
    styleEl.textContent = `
      @media print {
        @page { size: A4 landscape; margin: 10mm; }
        body { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; background: #fff !important; }
        .no-print { display: none !important; }
        .print-header { display: block !important; margin-bottom: 10px !important; }
        table { width: 100% !important; font-size: 10px !important; }
        th, td { padding: 5px 6px !important; }
      }
    `;
    document.head.appendChild(styleEl);
    window.print();
    setTimeout(() => {
      document.getElementById("payorder-print-style")?.remove();
    }, 500);
  }

  function exportData() {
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
    if (window.confirm("WARNING: All data will be deleted!")) {
      await replaceAllData([]);
    }
  }

  return (
    <div className="bg-slate-100 text-slate-900 min-h-screen flex flex-col antialiased font-['Inter']">
      <datalist id="importerSuggestions">
        {uniqueImporters.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
      <datalist id="bankSuggestions">
        {uniqueBanks.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>

      <main className="flex-1 max-w-[98%] w-full mx-auto px-2 sm:px-4 py-6 flex flex-col space-y-4">
        {/* Statistics Cards */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/70 p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 no-print">
          {STAT_CARDS.map(({ key, label, icon, color }) => (
            <div
              key={key}
              className="flex items-center space-x-3 p-3 bg-slate-100 rounded-xl border border-slate-200/70"
            >
              <div className={`p-3 rounded-lg ${COLOR_MAP[color].icon}`}>
                <i className={`fa-solid ${icon} text-lg`}></i>
              </div>
              <div>
                <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">{label}</p>
                <h3 className={`text-xl font-bold ${COLOR_MAP[color].text}`}>{stats[key]}</h3>
              </div>
            </div>
          ))}
        </div>

        {/* Filter Controls, Search, Add Pay Order & Menu */}
        <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200/70 flex flex-col md:flex-row gap-4 items-center justify-between no-print">
          <div className="w-full md:w-1/3 relative">
            <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
              <i className="fa-solid fa-magnifying-glass"></i>
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by Importer, C No, or Bank..."
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto justify-between md:justify-end">
            <div className="inline-flex rounded-xl bg-slate-200 p-1 text-sm border border-slate-300">
              {TABS.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setCurrentTab(tab.key)}
                  className={
                    currentTab === tab.key
                      ? "px-4 py-1.5 rounded-lg font-semibold bg-white text-indigo-900 shadow-sm cursor-pointer transition"
                      : "px-4 py-1.5 rounded-lg font-medium text-slate-700 hover:bg-white/60 hover:text-slate-950 cursor-pointer transition"
                  }
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={() => openModal()}
                className="bg-amber-400 hover:bg-amber-500 text-slate-950 font-bold px-4 py-2 rounded-xl text-sm shadow transition flex items-center space-x-2 cursor-pointer"
              >
                <i className="fa-solid fa-plus"></i>
                <span>Add Pay Order</span>
              </button>

              <div className="relative" ref={menuContainerRef}>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMenuOpen((prev) => !prev);
                  }}
                  className="bg-indigo-800 hover:bg-indigo-900 text-white p-2.5 rounded-xl text-sm transition focus:outline-none cursor-pointer shadow"
                  title="Options"
                >
                  <i className="fa-solid fa-ellipsis-vertical"></i>
                </button>

                {menuOpen && (
                  <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-xl border border-slate-100 z-50 text-slate-800 font-medium py-1">
                    <button
                      type="button"
                      onClick={exportToExcel}
                      className="w-full text-left px-4 py-2.5 text-sm hover:bg-slate-50 flex items-center space-x-2 cursor-pointer"
                    >
                      <i className="fa-solid fa-file-excel text-emerald-600 w-5"></i>
                      <span>Export Excel</span>
                    </button>
                    <button
                      type="button"
                      onClick={exportToPdfPrint}
                      className="w-full text-left px-4 py-2.5 text-sm hover:bg-slate-50 flex items-center space-x-2 cursor-pointer"
                    >
                      <i className="fa-solid fa-file-pdf text-red-600 w-5"></i>
                      <span>Export PDF / Print</span>
                    </button>
                    <button
                      type="button"
                      onClick={exportData}
                      className="w-full text-left px-4 py-2.5 text-sm hover:bg-slate-50 flex items-center space-x-2 cursor-pointer"
                    >
                      <i className="fa-solid fa-download text-indigo-600 w-5"></i>
                      <span>Backup (JSON)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full text-left px-4 py-2.5 text-sm hover:bg-slate-50 flex items-center space-x-2 cursor-pointer"
                    >
                      <i className="fa-solid fa-upload text-emerald-600 w-5"></i>
                      <span>Restore Backup</span>
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".json"
                      className="hidden"
                      onChange={importData}
                    />
                    <div className="border-t border-slate-100 my-1"></div>
                    <button
                      type="button"
                      onClick={clearAllData}
                      className="w-full text-left px-4 py-2.5 text-sm hover:bg-red-50 text-red-600 font-semibold flex items-center space-x-2 cursor-pointer"
                    >
                      <i className="fa-solid fa-trash-can w-5"></i>
                      <span>Reset All Data</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Table View */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/70 overflow-hidden flex-1 flex flex-col">
          <div className="print-header hidden pt-2 px-4 pb-2 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-indigo-950">Jobeda Enterprise Limited</h2>
              <p className="text-xs text-slate-600 font-medium">Pay Order Tracking Report</p>
            </div>
            <p className="text-xs text-slate-600 font-semibold">
              Date: {new Date().toISOString().split("T")[0]}
            </p>
          </div>

          <div className="overflow-x-auto flex-1">
            <table
              id="dataTable"
              className="w-full text-left border-collapse border border-slate-200 text-xs sm:text-sm"
            >
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-slate-900 font-bold uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-2 border border-slate-200 text-center w-10">SL</th>
                  <th className="py-3 px-3 border border-slate-200 min-w-[150px]">Importer Name</th>
                  <th className="py-3 px-2 border border-slate-200 w-28 text-center">C No</th>
                  <th className="py-3 px-2 border border-slate-200 w-28 text-center">BE C No DT</th>
                  <th className="py-3 px-3 border border-slate-200 min-w-[180px] max-w-[220px]">
                    Pay Order Name / Bank
                  </th>
                  <th className="py-3 px-3 border border-slate-200 w-32 text-right">Amount (BDT)</th>
                  <th className="py-3 px-2 border border-slate-200 w-28 text-center">Mail Send DT</th>
                  <th className="py-3 px-2 border border-slate-200 w-28 text-center">Received DT</th>
                  <th className="py-3 px-2 border border-slate-200 w-28 text-center">Status</th>
                  <th className="py-3 px-3 border border-slate-200 min-w-[140px] max-w-[200px]">
                    Remark
                  </th>
                  <th className="py-3 px-2 border border-slate-200 text-center no-print w-20">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="text-slate-900 font-medium">
                {displayedPayOrders.map((po, index) => {
                  const serialNo = pageStartIndex + index + 1;
                  const received = isOrderReceived(po);
                  return (
                    <tr
                      key={po.id || `${po.beCNo || ""}-${serialNo}`}
                      className="hover:bg-slate-50 transition border-b border-slate-200"
                    >
                      <td className="py-3 px-2 border border-slate-200 text-center font-bold text-slate-700">
                        {serialNo}
                      </td>
                      <td className="py-3 px-3 border border-slate-200 text-center font-bold text-slate-950 whitespace-nowrap">
                        {po.importerName || ""}
                      </td>
                      <td className="py-3 px-2 border border-slate-200 text-center font-mono font-bold text-red-600">
                        {po.beCNo || ""}
                      </td>
                      <td className="py-3 px-2 border border-slate-200 text-xs font-semibold text-center text-slate-900 whitespace-nowrap">
                        {formatDate(po.beCNoDt)}
                      </td>
                      <td className="py-3 px-3 border border-slate-200 font-semibold text-slate-900 whitespace-nowrap">
                        {po.payOrderName || ""}
                      </td>
                      <td className="py-3 px-3 border border-slate-200 font-bold text-slate-950 text-right whitespace-nowrap">
                        ৳ {parseFloat(po.payOrderAmount || 0).toLocaleString("en")}
                      </td>
                      <td className="py-3 px-2 border border-slate-200 text-xs font-semibold text-center text-slate-900 whitespace-nowrap">
                        {po.payOrderMailSendDt ? (
                          formatDate(po.payOrderMailSendDt)
                        ) : (
                          <span className="text-slate-500 font-medium">Not Sent</span>
                        )}
                      </td>
                      <td className="py-3 px-2 border border-slate-200 text-xs font-bold text-center text-emerald-800 whitespace-nowrap bg-emerald-50/50">
                        {received ? (
                          formatDate(po.payOrderRecivedDt)
                        ) : (
                          <span className="text-amber-700 font-semibold">Pending</span>
                        )}
                      </td>
                      <td className="py-3 px-2 border border-slate-200 text-center whitespace-nowrap">
                        {received ? (
                          <span className="bg-emerald-100 text-emerald-800 text-xs px-2.5 py-1 rounded-full font-bold">
                            Received
                          </span>
                        ) : (
                          <span className="bg-amber-100 text-amber-800 text-xs px-2.5 py-1 rounded-full font-bold">
                            Not Received
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 border border-slate-200 text-xs font-medium text-slate-900">
                        {po.payOrderRemark ? (
                          po.payOrderRemark
                        ) : (
                          <span className="text-slate-500">-</span>
                        )}
                      </td>
                      <td className="py-3 px-2 border border-slate-200 text-center whitespace-nowrap space-x-1 no-print">
                        <button
                          type="button"
                          onClick={() => openModal(po)}
                          className="p-1.5 bg-slate-100 hover:bg-indigo-50 text-indigo-700 rounded-lg transition cursor-pointer"
                          title="Edit"
                        >
                          <i className="fa-solid fa-pen-to-square"></i>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(po)}
                          className="p-1.5 bg-slate-100 hover:bg-red-50 text-red-600 rounded-lg transition cursor-pointer"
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
            <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600 no-print">
              <div className="font-medium">
                Showing <span className="font-bold text-slate-900">{pageStartIndex + 1}</span> to{" "}
                <span className="font-bold text-slate-900">
                  {Math.min(pageStartIndex + PAGE_SIZE, filteredPayOrders.length)}
                </span>{" "}
                of <span className="font-bold text-slate-900">{filteredPayOrders.length}</span> records (50 per page)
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

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden transform transition-all">
            <div className="px-6 py-4 bg-indigo-700 text-white flex items-center justify-between">
              <h3 className="font-semibold text-lg">
                {editingRecord ? "Edit Pay Order" : "Add New Pay Order"}
              </h3>
              <button
                type="button"
                onClick={() => resetAndCloseModal(true)}
                className="text-indigo-200 hover:text-white transition p-1 cursor-pointer"
              >
                <i className="fa-solid fa-xmark text-lg"></i>
              </button>
            </div>
            <form onSubmit={handleFormSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Importer's Name *
                </label>
                <input
                  type="text"
                  list="importerSuggestions"
                  required
                  placeholder="e.g. Acme Corporation Ltd."
                  value={formData.importerName}
                  onChange={(e) => handleFieldChange("importerName", e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  autoComplete="off"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    BE C No *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.beCNo}
                    onChange={(e) => handleFieldChange("beCNo", e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    BE C No DT *
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.beCNoDt}
                    onChange={(e) => handleFieldChange("beCNoDt", e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    Pay Order Name / Bank *
                  </label>
                  <input
                    type="text"
                    list="bankSuggestions"
                    required
                    value={formData.payOrderName}
                    onChange={(e) => handleFieldChange("payOrderName", e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    autoComplete="off"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    Pay Order Amount (BDT) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={formData.payOrderAmount}
                    onChange={(e) => handleFieldChange("payOrderAmount", e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    Mail Send DT
                  </label>
                  <input
                    type="date"
                    value={formData.payOrderMailSendDt}
                    onChange={(e) => handleFieldChange("payOrderMailSendDt", e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    Received DT
                  </label>
                  <input
                    type="date"
                    value={formData.payOrderRecivedDt}
                    onChange={(e) => handleFieldChange("payOrderRecivedDt", e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Remark
                </label>
                <textarea
                  rows="2"
                  placeholder="Note or remark (if any)"
                  value={formData.payOrderRemark}
                  onChange={(e) => handleFieldChange("payOrderRemark", e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                ></textarea>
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
                  {isSaving ? "Saving..." : "Save Pay Order"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
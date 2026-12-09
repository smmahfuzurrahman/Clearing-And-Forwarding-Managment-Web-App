import React, {
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
} from "react";
import "./ShortPositionComponent.css";

const API_URL = "http://192.168.0.158:5000/api/shortposition";
const STREAM_URL = "http://192.168.0.158:5000/api/shortposition/stream";
const API_IMPORT = "http://192.168.0.158:5000/api/imports";

const TEXT_FIELDS = [
  "importerName",
  "jobNo",
  "containerType",
  "blNo",
  "lcNo",
  "itemName",
  "rotNo",
  "containerNo",
  "deliveryFrom",
  "remark",
];

const DATE_FIELDS = [
  "commonLanding",
  "assessmentCompletedDt",
  "dutyPaidDt",
  "deliveryDt",
];

const emptyForm = {
  importerName: "",
  jobNo: "",
  containerType: "",
  blNo: "",
  lcNo: "",
  itemName: "",
  rotNo: "",
  containerNo: "",
  commonLanding: "",
  deliveryFrom: "",
  assessmentCompletedDt: "",
  dutyPaidDt: "",
  deliveryDt: "",
  remark: "",
};

const TABS = [
  { key: "all", label: "All Sections" },
  { key: "today", label: "Today Delivery" },
  { key: "upcoming", label: "Upcoming" },
  { key: "assessment", label: "Assessment" },
  { key: "completed", label: "Delivery Completed" },
];

const BASE_HEADERS = [
  { key: "sl", label: "SL", className: "col-sl" },
  { key: "importer", label: "IMPORTER NAME", className: "col-importer" },
  { key: "ctype", label: "CONTAINER TYPE", className: "col-ctype" },
  { key: "bl", label: "BL NO", className: "col-bl" },
  { key: "lc", label: "LC NO", className: "col-lc" },
  { key: "item", label: "ITEM NAME", className: "col-item" },
  { key: "rot", label: "ROT.NO", className: "col-rot" },
  { key: "cno", label: "CONTAINER NO", className: "col-cno" },
  { key: "landing", label: "COMMON LANDING", className: "col-landing" },
  { key: "from", label: "DELIVERY FROM", className: "col-from" },
  { key: "asdt", label: "ASS. COM. DT", className: "col-asdt" },
  { key: "duty", label: "DUTY PAID", className: "col-duty" },
  { key: "deliv", label: "DELIVERY DT", className: "col-deliv" },
  { key: "remark", label: "REMARK", className: "col-remark" },
];

const MODAL_TEXT_INPUTS = [
  {
    row: 1,
    gridClass: "grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4",
    fields: [
      {
        name: "importerName",
        label: "Importer Name",
        required: true,
        list: "importerSuggestions",
        placeholder: "Enter Importer Name",
      },
      {
        name: "jobNo",
        label: "Job No",
        placeholder: "e.g. 501",
        mono: true,
      },
    ],
  },
  {
    row: 2,
    gridClass: "grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4",
    fields: [
      {
        name: "containerType",
        label: "Container Type",
        placeholder: "e.g. Bulk / LCL / 20x40'",
      },
      {
        name: "blNo",
        label: "BL NO",
        required: true,
        placeholder: "Enter BL Number",
      },
    ],
  },
  {
    row: 3,
    gridClass: "grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4",
    fields: [
      {
        name: "lcNo",
        label: "LC NO",
        required: true,
        placeholder: "Enter LC Number",
      },
      {
        name: "itemName",
        label: "Item Name",
        required: true,
        placeholder: "Enter Item Name",
      },
    ],
  },
  {
    row: 4,
    gridClass: "grid-cols-1 sm:grid-cols-3 gap-3",
    fields: [
      { name: "rotNo", label: "Rot.No", placeholder: "2026/4892" },
      {
        name: "containerNo",
        label: "Container NO",
        placeholder: "Container No",
      },
      {
        name: "deliveryFrom",
        label: "Delivery From",
        placeholder: "CPA / Potenga",
      },
    ],
  },
];

const MODAL_DATE_INPUTS = [
  { name: "commonLanding", label: "Common Landing" },
  { name: "assessmentCompletedDt", label: "Ass. Com. DT" },
  { name: "dutyPaidDt", label: "Duty Paid DT" },
  { name: "deliveryDt", label: "Delivery DT" },
];

function formatDate(dateStr) {
  if (!dateStr) return "";
  const parts = String(dateStr).split("-");
  return parts.length === 3 ? `${parts[2]}.${parts[1]}.${parts[0]}` : dateStr;
}

function normalizeRecord(raw, status = "active") {
  const record = { status };
  TEXT_FIELDS.forEach((field) => {
    record[field] = String(raw?.[field] || "").trim();
  });
  DATE_FIELDS.forEach((field) => {
    record[field] = raw?.[field] || "";
  });
  return record;
}

function getContainerTypeClass(cType) {
  const lower = cType.toLowerCase();
  if (lower.includes("bulk")) return "text-emerald-600 font-bold text-center";
  if (lower.includes("lcl")) return "text-rose-600 font-bold text-center";
  return "text-slate-700 text-center font-bold";
}

function formatForwardRemark(rawRemark) {
  const withoutPrefix = String(rawRemark || "")
    .trim()
    .replace(/^documents\s*:\s*/i, "")
    .trim();

  if (!withoutPrefix) return "Documents: Port";
  if (/^(port|mushok|shipping|billing|bill completed)\b/i.test(withoutPrefix)) {
    return `Documents: ${withoutPrefix}`;
  }
  return `Documents: Port - ${withoutPrefix}`;
}

function escapeExcel(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildExcelSection(
  bannerClass,
  bannerText,
  dataset,
  isCompleted = false,
) {
  const colSpan = isCompleted ? 15 : 14;
  const rowsHtml = dataset.length
    ? dataset
        .map(
          (item, index) => `
            <tr>
              <td>${index + 1}</td>
              <td>${escapeExcel(item.importerName)}</td>
              ${isCompleted ? `<td>${escapeExcel(item.jobNo || "-")}</td>` : ""}
              <td>${escapeExcel(item.containerType)}</td>
              <td>${escapeExcel(item.blNo)}</td>
              <td>${escapeExcel(item.lcNo)}</td>
              <td>${escapeExcel((item.itemName || "").toUpperCase())}</td>
              <td>${escapeExcel(item.rotNo)}</td>
              <td>${escapeExcel(item.containerNo)}</td>
              <td>${escapeExcel(formatDate(item.commonLanding))}</td>
              <td>${escapeExcel(item.deliveryFrom)}</td>
              <td>${escapeExcel(formatDate(item.assessmentCompletedDt))}</td>
              <td>${escapeExcel(formatDate(item.dutyPaidDt))}</td>
              <td>${escapeExcel(formatDate(item.deliveryDt))}</td>
              <td>${escapeExcel(item.remark)}</td>
            </tr>
          `,
        )
        .join("")
    : `<tr><td colspan="${colSpan}" style="text-align:center;color:#94a3b8;">No records found</td></tr>`;

  return `
    <tr><td colspan="${colSpan}" class="${bannerClass}">${bannerText}</td></tr>
    <tr class="table-header">
      <th style="width:35px;">SL</th>
      <th style="width:170px;">IMPORTER NAME</th>
      ${isCompleted ? '<th style="width:85px;">JOB NO</th>' : ""}
      <th style="width:95px;">CONTAINER TYPE</th>
      <th style="width:115px;">BL NO</th>
      <th style="width:105px;">LC NO</th>
      <th style="width:170px;">ITEM NAME</th>
      <th style="width:75px;">ROT.NO</th>
      <th style="width:105px;">CONTAINER NO</th>
      <th style="width:95px;">COMMON LANDING</th>
      <th style="width:85px;">DELIVERY FROM</th>
      <th style="width:90px;">ASS. COM. DT</th>
      <th style="width:90px;">DUTY PAID</th>
      <th style="width:90px;">DELIVERY DT</th>
      <th style="width:150px;">REMARK</th>
    </tr>
    ${rowsHtml}
  `;
}

function DeliverySectionTable({
  id,
  title,
  bannerClass,
  dataset,
  actionType,
  onEdit,
  onDelete,
  onComplete,
  onUndo,
  onForward,
}) {
  const isCompleted = actionType === "completedAction";
  const colSpan = isCompleted ? 16 : 15;

  const headers = useMemo(() => {
    const list = [...BASE_HEADERS];
    if (isCompleted) {
      list.splice(2, 0, { key: "job", label: "JOB NO", className: "col-job" });
    }
    list.push({
      key: "action",
      label: "ACTIONS",
      className: isCompleted
        ? "col-action-completed no-print"
        : "col-action no-print",
    });
    return list;
  }, [isCompleted]);

  return (
    <div id={id} className="bg-white rounded-2xl shadow-sm border border-slate-200/70 overflow-hidden">
      <div className={bannerClass}>
        <h2 className="text-sm sm:text-base font-bold">{title}</h2>
      </div>
      <div className="table-responsive-container">
        <table className="uniform-table">
          <thead>
            <tr>
              {headers.map((h) => (
                <th key={h.key} className={h.className}>
                  {h.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {dataset.length === 0 ? (
              <tr>
                <td colSpan={colSpan} className="text-center py-4 text-slate-400">
                  No records found
                </td>
              </tr>
            ) : (
              dataset.map((item, index) => {
                const cType = item.containerType || "";
                return (
                  <tr
                    key={item.id || `${item.jobNo || item.blNo || ""}-${index}`}
                    className="hover:bg-slate-50 transition border-b border-slate-200 text-slate-700"
                  >
                    <td className="col-sl text-center font-bold">{index + 1}</td>
                    <td className="col-importer font-bold text-slate-800">{item.importerName}</td>
                    {isCompleted && (
                      <td className="col-job text-center font-mono font-semibold text-indigo-700">
                        {item.jobNo || <span className="text-slate-300">-</span>}
                      </td>
                    )}
                    <td className={`col-ctype ${getContainerTypeClass(cType)}`}>{cType}</td>
                    <td className="col-bl font-medium">{item.blNo}</td>
                    <td className="col-lc font-medium">{item.lcNo}</td>
                    <td className="col-item font-semibold text-center uppercase">{item.itemName}</td>
                    <td className="col-rot font-semibold text-purple-700 text-center">{item.rotNo}</td>
                    <td className="col-cno font-semibold text-center">{item.containerNo}</td>
                    <td className="col-landing text-red-500 font-semibold text-center">
                      {formatDate(item.commonLanding)}
                    </td>
                    <td className="col-from font-semibold text-center">{item.deliveryFrom}</td>
                    <td className="col-asdt font-semibold text-center">
                      {formatDate(item.assessmentCompletedDt)}
                    </td>
                    <td className="col-duty text-red-700 font-semibold text-center">
                      {formatDate(item.dutyPaidDt)}
                    </td>
                    <td className="col-deliv text-center font-bold text-emerald-600">
                      {formatDate(item.deliveryDt)}
                    </td>
                    <td className="col-remark text-slate-900 font-medium italic text-[11px] text-center">
                      {item.remark}
                    </td>
                    <td
                      className={`${
                        isCompleted ? "col-action-completed" : "col-action"
                      } text-center no-print whitespace-nowrap px-1 py-2`}
                    >
                      {isCompleted ? (
                        <div className="action-grid">
                          <button
                            type="button"
                            onClick={() => onUndo(item)}
                            className="w-6 h-6 bg-amber-500 hover:bg-amber-600 text-white rounded-md inline-flex items-center justify-center text-[10px] shadow-sm transition cursor-pointer"
                            title="Undo"
                          >
                            <i className="fa-solid fa-rotate-left"></i>
                          </button>
                          {item.jobNo ? (
                            <button
                              type="button"
                              onClick={() => onForward(item)}
                              className="w-6 h-6 bg-indigo-600 hover:bg-indigo-700 text-white rounded-md inline-flex items-center justify-center text-[10px] shadow-sm transition cursor-pointer"
                              title="Forward"
                            >
                              <i className="fa-solid fa-share-from-square"></i>
                            </button>
                          ) : (
                            <span className="w-6 h-6"></span>
                          )}
                          <button
                            type="button"
                            onClick={() => onEdit(item)}
                            className="w-6 h-6 bg-slate-100 hover:bg-indigo-50 text-indigo-600 rounded-md inline-flex items-center justify-center text-[10px] border border-slate-200 transition cursor-pointer"
                            title="Edit"
                          >
                            <i className="fa-solid fa-pen text-[10px]"></i>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(item)}
                            className="w-6 h-6 bg-slate-100 hover:bg-rose-50 text-rose-600 rounded-md inline-flex items-center justify-center text-[10px] border border-slate-200 transition cursor-pointer"
                            title="Delete"
                          >
                            <i className="fa-solid fa-trash text-[10px]"></i>
                          </button>
                        </div>
                      ) : (
                        <div className="action-flex">
                          {actionType === "done" && (
                            <button
                              type="button"
                              onClick={() => onComplete(item)}
                              className="w-7 h-7 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg inline-flex items-center justify-center text-xs shadow-sm transition cursor-pointer"
                              title="Mark as Completed"
                            >
                              <i className="fa-solid fa-check"></i>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onEdit(item)}
                            className="w-7 h-7 bg-slate-100 hover:bg-indigo-50 text-indigo-600 rounded-lg inline-flex items-center justify-center text-xs border border-slate-200 transition cursor-pointer"
                            title="Edit"
                          >
                            <i className="fa-solid fa-pen text-[11px]"></i>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(item)}
                            className="w-7 h-7 bg-slate-100 hover:bg-rose-50 text-rose-600 rounded-lg inline-flex items-center justify-center text-xs border border-slate-200 transition cursor-pointer"
                            title="Delete"
                          >
                            <i className="fa-solid fa-trash text-[11px]"></i>
                          </button>
                        </div>
                      )}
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

export default function ShortPositionComponent() {
  const [records, setRecords] = useState([]);
  const [currentTab, setCurrentTab] = useState("all");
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

  useEffect(() => {
    modalOpenRef.current = modalOpen;
  }, [modalOpen]);

  const fetchRecords = useCallback(async (silent = true) => {
    try {
      const res = await fetch(API_URL, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (Array.isArray(data)) {
        setRecords(data);
        return data;
      }
      return null;
    } catch (err) {
      console.error("Failed to fetch records:", err);
      if (!silent) alert("ডেটা লোড করতে সমস্যা হয়েছে! পেজ রিলোড করে দেখুন।");
      return null;
    }
  }, []);

  const patchRecord = useCallback(
    async (record, patchPayload, onConflict) => {
      if (!record?.id) return false;
      try {
        const res = await fetch(`${API_URL}/${encodeURIComponent(record.id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            data: patchPayload,
            baseVersion: record.version,
          }),
        });
        const body = await res.json().catch(() => ({}));

        if (res.status === 409) {
          if (Array.isArray(body.data)) setRecords(body.data);
          alert(body.message || "অন্য ব্রাউজার থেকে এই ডাটা আপডেট হয়েছে। লেটেস্ট ডাটা লোড করা হয়েছে।");
          if (onConflict && body.latestItem) onConflict(body.latestItem);
          return false;
        }

        if (!res.ok) {
          alert(body.message || "ডেটা আপডেট করা যায়নি!");
          return false;
        }

        if (Array.isArray(body.data)) setRecords(body.data);
        else await fetchRecords(true);
        return true;
      } catch (err) {
        console.error("Patch error:", err);
        alert("সতর্কতা: ডেটা সার্ভারে সেভ করা যায়নি! কানেকশন চেক করুন।");
        return false;
      }
    },
    [fetchRecords],
  );

  useEffect(() => {
    fetchRecords(false);

    let eventSource;
    try {
      eventSource = new EventSource(STREAM_URL);
      eventSource.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg?.type === "shortposition_updated" && !modalOpenRef.current) {
            fetchRecords(true);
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
        fetchRecords(true);
      }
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

  const uniqueImporters = useMemo(
    () => [...new Set(records.map((r) => r.importerName).filter(Boolean))],
    [records],
  );

  const sections = useMemo(() => {
    const query = debouncedQuery.toLowerCase().trim();
    const todayArr = [];
    const nextArr = [];
    const assessmentArr = [];
    const completedArr = [];

    for (const item of records) {
      if (query) {
        const textMatch = [
          item.importerName,
          item.itemName,
          item.lcNo,
          item.blNo,
          item.jobNo,
          item.remark,
        ].some((val) => val && String(val).toLowerCase().includes(query));

        const dotDate = formatDate(item.deliveryDt);
        const dateMatch =
          Boolean(item.deliveryDt) &&
          (dotDate.includes(query) || String(item.deliveryDt).includes(query));

        if (!textMatch && !dateMatch) continue;
      }

      const isPastDelivery = Boolean(item.deliveryDt && item.deliveryDt < todayStr);

      if (item.status === "completed" || isPastDelivery) {
        completedArr.push(item);
      } else if (item.deliveryDt === todayStr) {
        todayArr.push(item);
      } else if (item.deliveryDt && item.deliveryDt > todayStr) {
        nextArr.push(item);
      } else {
        assessmentArr.push(item);
      }
    }

    const sortByDateDesc = (a, b) => {
      if (!a.deliveryDt) return 1;
      if (!b.deliveryDt) return -1;
      return b.deliveryDt.localeCompare(a.deliveryDt);
    };

    return {
      todayRecords: todayArr.sort(sortByDateDesc),
      nextRecords: nextArr.sort(sortByDateDesc),
      assessmentRecords: assessmentArr.sort(sortByDateDesc),
      completedRecords: completedArr.sort(sortByDateDesc),
    };
  }, [records, debouncedQuery, todayStr]);

  const resetAndCloseModal = useCallback(
    async (shouldSync = false) => {
      setModalOpen(false);
      setEditingRecord(null);
      setFormData(emptyForm);
      if (shouldSync) await fetchRecords(true);
    },
    [fetchRecords],
  );

  const openModal = useCallback(
    async (record = null) => {
      if (!record) {
        setEditingRecord(null);
        setFormData(emptyForm);
        setModalOpen(true);
        return;
      }

      const latestList = await fetchRecords(true);
      const freshItem =
        (latestList || records).find((row) =>
          record.id ? row.id === record.id : row === record,
        ) || record;

      setEditingRecord(freshItem);
      setFormData(normalizeRecord(freshItem, freshItem.status || "active"));
      setModalOpen(true);
    },
    [fetchRecords, records],
  );

  const handleFieldChange = useCallback((field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  }, []);

  const handleSubmit = useCallback(
    async (e) => {
      e.preventDefault();
      if (isSaving) return;

      const jobNoVal = String(formData.jobNo || "").trim();
      const currentStatus = editingRecord ? editingRecord.status || "active" : "active";
      const payload = normalizeRecord({ ...formData, jobNo: jobNoVal }, currentStatus);

      setIsSaving(true);
      try {
        if (editingRecord?.id) {
          const ok = await patchRecord(editingRecord, payload, (latestItem) => {
            setEditingRecord(latestItem);
            setFormData(normalizeRecord(latestItem, latestItem.status || "active"));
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

        if (!res.ok) {
          if (Array.isArray(body.data)) setRecords(body.data);
          alert(body.message || "নতুন রেকর্ড সেভ করা যায়নি!");
          return;
        }

        if (Array.isArray(body.data)) setRecords(body.data);
        else await fetchRecords(true);
        await resetAndCloseModal(false);
      } catch (err) {
        console.error("Submit error:", err);
        alert("সার্ভারের সাথে সংযোগে সমস্যা হয়েছে।");
      } finally {
        setIsSaving(false);
      }
    },
    [isSaving, formData, editingRecord, patchRecord, resetAndCloseModal, fetchRecords],
  );

  const deleteRecord = useCallback(
    async (record) => {
      if (!record?.id) return;
      if (!window.confirm("Are you sure you want to delete this record?")) return;
      try {
        const res = await fetch(`${API_URL}/${encodeURIComponent(record.id)}`, {
          method: "DELETE",
        });
        const body = await res.json().catch(() => ({}));
        if (res.ok && Array.isArray(body.data)) {
          setRecords(body.data);
        } else {
          await fetchRecords(true);
        }
      } catch (err) {
        console.error("Delete error:", err);
        alert("রেকর্ড ডিলিট করা যায়নি!");
      }
    },
    [fetchRecords],
  );

  const markAsCompleted = useCallback(
    async (record) => {
      if (!window.confirm("Are you sure you want to mark this delivery as completed?")) return;
      await patchRecord(record, { status: "completed" });
    },
    [patchRecord],
  );

  const undoCompleted = useCallback(
    async (record) => {
      if (
        !window.confirm(
          "Are you sure you want to undo and move this back to Today Delivery Program?",
        )
      ) {
        return;
      }
      await patchRecord(record, { status: "active", deliveryDt: todayStr });
    },
    [patchRecord, todayStr],
  );

  const forwardToImport = useCallback(
    async (item) => {
      const importerName = String(item?.importerName || "").trim();
      const jobNo = String(item?.jobNo || "").trim();

      if (!importerName || !jobNo) {
        alert("সতর্কতা: ইম্পোর্টার নাম এবং Job No খালি রেখে ফরোয়ার্ড করা যাবে না!");
        return;
      }

      try {
        const checkRes = await fetch(API_IMPORT, { cache: "no-store" });
        const importRecords = await checkRes.json();
        if (
          Array.isArray(importRecords) &&
          importRecords.some(
            (r) => r?.jobNo && r.jobNo.trim().toLowerCase() === jobNo.toLowerCase(),
          )
        ) {
          alert(`সতর্কতা: Job No "${jobNo}" টি ইতিমধ্যে Import Bill সেকশনে বিদ্যমান রয়েছে!`);
          return;
        }
      } catch (err) {
        console.error("Duplicate check error:", err);
      }

      const payload = {
        importerName,
        jobNo,
        container: String(item.containerType || "").trim(),
        blNo: String(item.blNo || "").trim(),
        lcNo: String(item.lcNo || "").trim(),
        goods: String(item.itemName || "").trim(),
        deliveryDate: item.deliveryDt || "",
        portDocRecDt: todayStr,
        mushokDate: "",
        shippingDocRecDt: "",
        billDate: "",
        remark: formatForwardRemark(item.remark),
      };

      try {
        const res = await fetch(`${API_IMPORT}/item`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => ({}));

        if (res.ok) {
          alert(
            data.success !== false
              ? "সফলভাবে Import Bill সেকশনে ফরোয়ার্ড করা হয়েছে!"
              : data.message || "ফরোয়ার্ড করতে সমস্যা হয়েছে!",
          );
        } else {
          alert(data.message || "সার্ভার থেকে ডেটা সেভ করা যায়নি!");
        }
      } catch (err) {
        console.error("Forward Error:", err);
        alert("সংযোগ ত্রুটি! সার্ভারের সাথে সংযোগ স্থাপন করা যাচ্ছে না।");
      }
    },
    [todayStr],
  );

  const exportToPDF = useCallback(() => {
    setMenuOpen(false);
    const originalTitle = document.title;
    document.title = `Short Position Report - ${formatDate(todayStr)}`;
    window.print();
    setTimeout(() => {
      document.title = originalTitle;
    }, 1000);
  }, [todayStr]);

  const exportToExcel = useCallback(() => {
    setMenuOpen(false);
    const spacer = `<tr><td colspan="14" class="spacer-row"></td></tr>`;
    const sectionMap = {
      all: {
        file: "All_Sections_Delivery_Report",
        html: [
          buildExcelSection(
            "banner-today",
            `TODAY DELIVERY PROGRAM (${formatDate(todayStr)})`,
            sections.todayRecords,
          ),
          spacer,
          buildExcelSection(
            "banner-upcoming",
            "DELIVERY PROGRAM (UPCOMING)",
            sections.nextRecords,
          ),
          spacer,
          buildExcelSection(
            "banner-assessment",
            "ASSESSMENT COMPLETED / PENDING DELIVERY",
            sections.assessmentRecords,
          ),
        ].join(""),
      },
      today: {
        file: "Today_Delivery_Report",
        html: buildExcelSection(
          "banner-today",
          `TODAY DELIVERY PROGRAM (${formatDate(todayStr)})`,
          sections.todayRecords,
        ),
      },
      upcoming: {
        file: "Upcoming_Delivery_Report",
        html: buildExcelSection(
          "banner-upcoming",
          "DELIVERY PROGRAM (UPCOMING)",
          sections.nextRecords,
        ),
      },
      assessment: {
        file: "Assessment_Completed_Report",
        html: buildExcelSection(
          "banner-assessment",
          "ASSESSMENT COMPLETED / PENDING DELIVERY",
          sections.assessmentRecords,
        ),
      },
      completed: {
        file: "Delivery_Completed_Report",
        html: buildExcelSection(
          "banner-completed",
          "DELIVERY COMPLETED RECORDS",
          sections.completedRecords,
          true,
        ),
      },
    };

    const chosen = sectionMap[currentTab] || sectionMap.all;
    const totalColSpan = currentTab === "completed" ? 15 : 14;

    const excelContent = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: 'Calibri', Arial, sans-serif; }
          table { border-collapse: collapse; width: 100%; margin-bottom: 20px; }
          .company-title { font-size: 14pt; font-weight: bold; color: #334155; text-align: center; padding: 8px 0; }
          .report-title { font-size: 10pt; font-weight: 600; color: #64748b; text-align: center; padding-bottom: 6px; }
          .date-badge { font-size: 9pt; font-weight: 600; color: #475569; text-align: right; padding: 4px; }
          .banner-today { background-color: #d1fae5; color: #065f46; font-weight: bold; text-align: center; padding: 7px; }
          .banner-upcoming { background-color: #e0e7ff; color: #3730a3; font-weight: bold; text-align: center; padding: 7px; }
          .banner-assessment { background-color: #fef3c7; color: #92400e; font-weight: bold; text-align: center; padding: 7px; }
          .banner-completed { background-color: #dbeafe; color: #1e40af; font-weight: bold; text-align: center; padding: 7px; }
          .table-header th { background-color: #f1f5f9; color: #334155; font-size: 8.5pt; font-weight: bold; border: 1px solid #cbd5e1; padding: 6px 4px; text-align: center; }
          td { border: 1px solid #e2e8f0; font-size: 8.5pt; color: #334155; padding: 5px 4px; text-align: center; vertical-align: middle; }
          .spacer-row { height: 10px; border: none !important; }
        </style>
      </head>
      <body>
        <table>
          <tr><td colspan="${totalColSpan}" class="company-title">JOBEDA ENTERPRISE LIMITED</td></tr>
          <tr><td colspan="${totalColSpan}" class="report-title">Daily Delivery Program & Short Position Report</td></tr>
          <tr><td colspan="${totalColSpan}" class="date-badge">Export Date: ${formatDate(todayStr)}</td></tr>
          <tr><td colspan="${totalColSpan}" class="spacer-row"></td></tr>
          ${chosen.html}
        </table>
      </body>
      </html>
    `;

    const blob = new Blob(["\ufeff" + excelContent], {
      type: "application/vnd.ms-excel;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${chosen.file}_${todayStr}.xls`;
    a.click();
    URL.revokeObjectURL(url);
  }, [currentTab, sections, todayStr]);

  return (
    <div className="short-position-wrapper bg-slate-100 text-slate-800 min-h-screen flex flex-col antialiased font-['Inter']">
      <datalist id="importerSuggestions">
        {uniqueImporters.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>

      <div className="print-header text-center mb-4" style={{ display: "none" }}>
        <h2 className="text-xl mb-4 font-bold">Jobeda Enterprise Limited</h2>
        <p className="text-xs text-slate-600 font-semibold">
          Daily Delivery Program & Short Position Report
        </p>
      </div>

      {/* Main Content */}
      <main className="flex-1 max-w-[98%] w-full mx-auto px-2 sm:px-4 py-4 sm:py-6 flex flex-col space-y-4 sm:space-y-6">
        <div className="bg-white p-3 sm:p-4 rounded-2xl shadow-sm border border-slate-200/70 flex flex-col lg:flex-row gap-3 sm:gap-4 items-stretch lg:items-center justify-between no-print">
          <div className="w-full lg:w-1/3 relative">
            <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
              <i className="fa-solid fa-magnifying-glass"></i>
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by Importer, Item, LC, BL, or Rot No..."
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
            />
          </div>

          <div className="overflow-x-auto pb-1 lg:pb-0">
            <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-medium border border-slate-200 whitespace-nowrap gap-1">
              {TABS.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setCurrentTab(tab.key)}
                  className={
                    currentTab === tab.key
                      ? "px-3 py-1.5 rounded-lg bg-white text-indigo-700 shadow-sm transition cursor-pointer font-bold"
                      : "px-3 py-1.5 rounded-lg text-slate-600 hover:text-slate-900 transition cursor-pointer"
                  }
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end space-x-2 self-end lg:self-center">
            <button
              type="button"
              onClick={() => openModal()}
              className="bg-amber-400 hover:bg-amber-500 text-slate-900 font-semibold px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm shadow transition flex items-center space-x-1.5 cursor-pointer whitespace-nowrap"
            >
              <i className="fa-solid fa-plus"></i>
              <span>Add Record</span>
            </button>

            <div className="relative" ref={menuContainerRef}>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setMenuOpen((prev) => !prev);
                }}
                className="bg-indigo-800 hover:bg-indigo-900 text-white p-2.5 rounded-xl text-sm transition focus:outline-none cursor-pointer"
                title="More Options"
              >
                <i className="fa-solid fa-ellipsis-vertical"></i>
              </button>
              {menuOpen && (
                <div className="absolute right-0 mt-2 w-52 bg-white rounded-xl shadow-xl border border-slate-100 z-50 text-slate-700 py-1">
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
                    onClick={exportToPDF}
                    className="w-full text-left px-4 py-2.5 text-sm hover:bg-slate-50 flex items-center space-x-2 cursor-pointer"
                  >
                    <i className="fa-solid fa-file-pdf text-red-600 w-5"></i>
                    <span>Export PDF / Print</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {(currentTab === "all" || currentTab === "today") && (
          <DeliverySectionTable
            title={`Today Delivery Program: ${formatDate(todayStr)}`}
            bannerClass="bg-emerald-50 border-b border-emerald-100 p-3 text-center text-emerald-800"
            dataset={sections.todayRecords}
            actionType="done"
            onEdit={openModal}
            onDelete={deleteRecord}
            onComplete={markAsCompleted}
          />
        )}

        {(currentTab === "all" || currentTab === "upcoming") && (
          <DeliverySectionTable
            title="Delivery Program (Upcoming)"
            bannerClass="bg-indigo-50 border-b border-indigo-100 p-3 text-center text-indigo-800"
            dataset={sections.nextRecords}
            actionType="none"
            onEdit={openModal}
            onDelete={deleteRecord}
          />
        )}

        {(currentTab === "all" || currentTab === "assessment") && (
          <DeliverySectionTable
            title="Assessment Completed / Pending Delivery"
            bannerClass="bg-amber-50 border-b border-amber-100 p-3 text-center text-amber-800"
            dataset={sections.assessmentRecords}
            actionType="none"
            onEdit={openModal}
            onDelete={deleteRecord}
          />
        )}

        {currentTab === "completed" && (
          <DeliverySectionTable
            id="sectionCompleted"
            title="Delivery Completed Records"
            bannerClass="bg-blue-50 border-b border-blue-100 p-3 text-center text-blue-800"
            dataset={sections.completedRecords}
            actionType="completedAction"
            onEdit={openModal}
            onDelete={deleteRecord}
            onUndo={undoCompleted}
            onForward={forwardToImport}
          />
        )}
      </main>

      {/* Modal Form */}
      {modalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl max-w-2xl w-full overflow-hidden border border-slate-100 transform transition-all">
            <div className="px-4 sm:px-6 py-3.5 bg-indigo-700 text-white flex items-center justify-between shadow-md">
              <div className="flex items-center space-x-2">
                <i className="fa-solid fa-pen-to-square text-indigo-200"></i>
                <h3 className="font-bold text-base sm:text-lg tracking-wide">
                  {editingRecord ? "Edit Delivery Record" : "Add Delivery Record"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => resetAndCloseModal(true)}
                className="text-indigo-200 hover:text-white bg-indigo-800/50 hover:bg-indigo-900 p-1.5 rounded-full transition cursor-pointer"
              >
                <i className="fa-solid fa-xmark text-sm"></i>
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="p-4 sm:p-6 space-y-3 sm:space-y-4 max-h-[80vh] overflow-y-auto"
            >
              {MODAL_TEXT_INPUTS.map((group) => (
                <div key={group.row} className={`grid ${group.gridClass}`}>
                  {group.fields.map((field) => (
                    <div key={field.name}>
                      <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                        {field.label}{" "}
                        {field.required && <span className="text-rose-500">*</span>}
                      </label>
                      <input
                        type="text"
                        list={field.list}
                        required={field.required}
                        value={formData[field.name]}
                        onChange={(e) => handleFieldChange(field.name, e.target.value)}
                        placeholder={field.placeholder}
                        className={`w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm ${
                          field.mono ? "font-mono " : ""
                        }focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 transition`}
                      />
                    </div>
                  ))}
                </div>
              ))}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {MODAL_DATE_INPUTS.map((field) => (
                  <div key={field.name}>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                      {field.label}
                    </label>
                    <input
                      type="date"
                      value={formData[field.name]}
                      onChange={(e) => handleFieldChange(field.name, e.target.value)}
                      className="w-full px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Remark
                </label>
                <textarea
                  rows="2"
                  value={formData.remark}
                  onChange={(e) => handleFieldChange("remark", e.target.value)}
                  placeholder="Customs Assessment Details / Duty Info..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
                />
              </div>

              <div className="pt-3 flex items-center justify-end space-x-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => resetAndCloseModal(true)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl text-xs sm:text-sm transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-semibold rounded-xl text-xs sm:text-sm shadow-md transition flex items-center space-x-1.5 cursor-pointer"
                >
                  <i className="fa-solid fa-check"></i>
                  <span>{isSaving ? "Saving..." : "Save Record"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import './PayorderComponent.css';

const API_URL = 'http://localhost:5000/api/payorder';

export default function PayorderComponent() {
  const [payOrders, setPayOrders] = useState([]);
  const [currentTab, setCurrentTab] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editIndex, setEditIndex] = useState(null);

  // Form State
  const [formData, setFormData] = useState({
    importerName: '',
    beCNo: '',
    beCNoDt: '',
    payOrderName: '',
    payOrderAmount: '',
    payOrderMailSendDt: '',
    payOrderRecivedDt: '',
    payOrderRemark: ''
  });

  const menuContainerRef = useRef(null);
  const fileInputRef = useRef(null);

  // Load Data on Mount
  useEffect(() => {
    fetchData();

    const handleClickOutside = (event) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(event.target)) {
        setIsMenuOpen(false);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  const fetchData = async () => {
    try {
      const res = await axios.get(API_URL);
      if (Array.isArray(res.data)) {
        setPayOrders(res.data);
      }
    } catch (err) {
      console.error('Error fetching pay orders:', err);
    }
  };

  const saveData = async (dataToSave) => {
    try {
      await axios.post(API_URL, dataToSave);
    } catch (err) {
      console.error('Error saving data:', err);
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    const parts = dateStr.split('-');
    if (parts.length === 3) return `${parts[2]}-${parts[1]}-${parts[0]}`;
    return dateStr;
  };

  // Suggestions Arrays
  const uniqueImporters = Array.from(
    new Set(payOrders.map((po) => po.importerName?.trim()).filter(Boolean))
  );
  const uniqueBanks = Array.from(
    new Set(payOrders.map((po) => po.payOrderName?.trim()).filter(Boolean))
  );

  // Filter Data
  const filteredPayOrders = payOrders.filter((po) => {
    const isReceived = Boolean(po.payOrderRecivedDt && po.payOrderRecivedDt.trim() !== '');
    if (currentTab === 'pending' && isReceived) return false;
    if (currentTab === 'received' && !isReceived) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const match =
        (po.importerName && po.importerName.toLowerCase().includes(q)) ||
        (po.beCNo && po.beCNo.toLowerCase().includes(q)) ||
        (po.payOrderName && po.payOrderName.toLowerCase().includes(q)) ||
        (po.payOrderRemark && po.payOrderRemark.toLowerCase().includes(q));
      if (!match) return false;
    }
    return true;
  });

  // Calculate Stats
  const totalOrders = payOrders.length;
  let receivedCount = 0;
  let pendingCount = 0;
  payOrders.forEach((po) => {
    if (po.payOrderRecivedDt && po.payOrderRecivedDt.trim() !== '') {
      receivedCount++;
    } else {
      pendingCount++;
    }
  });

  // Modal Handlers
  const handleOpenModal = (index = null) => {
    setIsMenuOpen(false);
    if (index !== null) {
      setEditIndex(index);
      const po = payOrders[index];
      setFormData({
        importerName: po.importerName || '',
        beCNo: po.beCNo || '',
        beCNoDt: po.beCNoDt || '',
        payOrderName: po.payOrderName || '',
        payOrderAmount: po.payOrderAmount || '',
        payOrderMailSendDt: po.payOrderMailSendDt || '',
        payOrderRecivedDt: po.payOrderRecivedDt || '',
        payOrderRemark: po.payOrderRemark || ''
      });
    } else {
      setEditIndex(null);
      setFormData({
        importerName: '',
        beCNo: '',
        beCNoDt: new Date().toISOString().split('T')[0],
        payOrderName: '',
        payOrderAmount: '',
        payOrderMailSendDt: '',
        payOrderRecivedDt: '',
        payOrderRemark: ''
      });
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    const poData = {
      ...formData,
      importerName: formData.importerName.trim(),
      beCNo: formData.beCNo.trim(),
      payOrderName: formData.payOrderName.trim(),
      payOrderAmount: parseFloat(formData.payOrderAmount) || 0,
      payOrderRemark: formData.payOrderRemark.trim()
    };

    let updatedList = [...payOrders];
    if (editIndex !== null) {
      updatedList[editIndex] = poData;
    } else {
      updatedList.unshift(poData);
    }

    setPayOrders(updatedList);
    await saveData(updatedList);
    handleCloseModal();
  };

  const handleDelete = async (index) => {
    if (window.confirm('Are you sure you want to delete this record?')) {
      const updatedList = payOrders.filter((_, i) => i !== index);
      setPayOrders(updatedList);
      await saveData(updatedList);
    }
  };

  // Menu Options Functions
  const exportToExcel = () => {
    setIsMenuOpen(false);
    const table = document.getElementById('dataTable');
    if (!table) return;
    let html = table.outerHTML.replace(/no-print/g, '').replace(/<button[^>]*>.*?<\/button>/g, '');
    let blob = new Blob(['\ufeff' + html], { type: 'application/vnd.ms-excel' });
    let url = URL.createObjectURL(blob);
    let a = document.createElement('a');
    a.href = url;
    a.download = 'pay_orders_' + new Date().toISOString().split('T')[0] + '.xls';
    a.click();
  };

  const exportToPDF = () => {
    setIsMenuOpen(false);
    window.print();
  };

  const exportData = () => {
    setIsMenuOpen(false);
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(payOrders, null, 2));
    const a = document.createElement('a');
    a.href = dataStr;
    a.download = 'pay_orders_backup_' + new Date().toISOString().split('T')[0] + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const importData = (event) => {
    setIsMenuOpen(false);
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const parsed = JSON.parse(e.target.result);
        if (Array.isArray(parsed)) {
          setPayOrders(parsed);
          await saveData(parsed);
        } else {
          alert('Invalid JSON structure');
        }
      } catch (err) {
        alert('Invalid JSON file');
      }
    };
    reader.readAsText(file);
  };

  const clearAllData = async () => {
    setIsMenuOpen(false);
    if (window.confirm('WARNING: All data will be deleted!')) {
      setPayOrders([]);
      await saveData([]);
    }
  };

  return (
    <div className="bg-slate-100 text-slate-800 min-h-screen flex flex-col antialiased font-['Inter']">
      <datalist id="importerSuggestions">
        {uniqueImporters.map((name, i) => (
          <option key={i} value={name} />
        ))}
      </datalist>
      <datalist id="bankSuggestions">
        {uniqueBanks.map((name, i) => (
          <option key={i} value={name} />
        ))}
      </datalist>

      {/* Main Content (ফিক্সড হেডার বা নেভবার বাদ দেওয়া হয়েছে) */}
      <main className="flex-1 max-w-[98%] w-full mx-auto px-2 sm:px-4 py-6 flex flex-col space-y-4">
        
        {/* Statistics Cards */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/70 p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 no-print">
          <div className="flex items-center space-x-3 p-3 bg-slate-50 rounded-xl border border-slate-100">
            <div className="bg-indigo-100 text-indigo-600 p-3 rounded-lg"><i className="fa-solid fa-receipt text-lg"></i></div>
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Total Orders</p>
              <h3 className="text-xl font-bold text-slate-800">{totalOrders}</h3>
            </div>
          </div>
          <div className="flex items-center space-x-3 p-3 bg-slate-50 rounded-xl border border-slate-100">
            <div className="bg-emerald-100 text-emerald-600 p-3 rounded-lg"><i className="fa-solid fa-circle-check text-lg"></i></div>
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Received Count</p>
              <h3 className="text-xl font-bold text-emerald-600">{receivedCount}</h3>
            </div>
          </div>
          <div className="flex items-center space-x-3 p-3 bg-slate-50 rounded-xl border border-slate-100">
            <div className="bg-amber-100 text-amber-600 p-3 rounded-lg"><i className="fa-solid fa-clock text-lg"></i></div>
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Pending Count</p>
              <h3 className="text-xl font-bold text-amber-600">{pendingCount}</h3>
            </div>
          </div>
        </div>

        {/* Filter Controls, Search, Add Pay Order & Three-dot Menu একসাথে সুন্দরভাবে সাজানো */}
        <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200/70 flex flex-col md:flex-row gap-4 items-center justify-between no-print">
          <div className="w-full md:w-1/3 relative">
            <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
              <i className="fa-solid fa-magnifying-glass"></i>
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by Importer, C No, or Bank..."
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto justify-between md:justify-end">
            <div className="inline-flex rounded-xl bg-slate-100 p-1 text-sm border border-slate-200">
              <button
                onClick={() => setCurrentTab('all')}
                className={currentTab === 'all' ? 'px-4 py-1.5 rounded-lg font-medium bg-white text-indigo-700 shadow-sm cursor-pointer transition' : 'px-4 py-1.5 rounded-lg font-medium text-slate-600 hover:text-slate-900 cursor-pointer transition'}
              >
                All Records
              </button>
              <button
                onClick={() => setCurrentTab('pending')}
                className={currentTab === 'pending' ? 'px-4 py-1.5 rounded-lg font-medium bg-white text-indigo-700 shadow-sm cursor-pointer transition' : 'px-4 py-1.5 rounded-lg font-medium text-slate-600 hover:text-slate-900 cursor-pointer transition'}
              >
                Not Received
              </button>
              <button
                onClick={() => setCurrentTab('received')}
                className={currentTab === 'received' ? 'px-4 py-1.5 rounded-lg font-medium bg-white text-indigo-700 shadow-sm cursor-pointer transition' : 'px-4 py-1.5 rounded-lg font-medium text-slate-600 hover:text-slate-900 cursor-pointer transition'}
              >
                Received
              </button>
            </div>

            {/* Add Pay Order Button & Three-dot Menu */}
            <div className="flex items-center space-x-2">
              <button
                onClick={() => handleOpenModal()}
                className="bg-amber-400 hover:bg-amber-500 text-slate-900 font-semibold px-4 py-2 rounded-xl text-sm shadow transition flex items-center space-x-2 cursor-pointer"
              >
                <i className="fa-solid fa-plus"></i>
                <span>Add Pay Order</span>
              </button>

              <div className="relative" ref={menuContainerRef}>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsMenuOpen(!isMenuOpen);
                  }}
                  className="bg-indigo-700 hover:bg-indigo-800 text-white p-2.5 rounded-xl text-sm transition focus:outline-none cursor-pointer shadow"
                  title="Options"
                >
                  <i className="fa-solid fa-ellipsis-vertical"></i>
                </button>
                {isMenuOpen && (
                  <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-xl border border-slate-100 z-50 text-slate-700 py-1">
                    <button onClick={exportToExcel} className="w-full text-left px-4 py-2.5 text-sm hover:bg-slate-50 flex items-center space-x-2 cursor-pointer">
                      <i className="fa-solid fa-file-excel text-emerald-600 w-5"></i>
                      <span>Export Excel</span>
                    </button>
                    <button onClick={exportToPDF} className="w-full text-left px-4 py-2.5 text-sm hover:bg-slate-50 flex items-center space-x-2 cursor-pointer">
                      <i className="fa-solid fa-file-pdf text-red-600 w-5"></i>
                      <span>Export PDF / Print</span>
                    </button>
                    <button onClick={exportData} className="w-full text-left px-4 py-2.5 text-sm hover:bg-slate-50 flex items-center space-x-2 cursor-pointer">
                      <i className="fa-solid fa-download text-indigo-600 w-5"></i>
                      <span>Backup (JSON)</span>
                    </button>
                    <label className="w-full text-left px-4 py-2.5 text-sm hover:bg-slate-50 flex items-center space-x-2 cursor-pointer">
                      <i className="fa-solid fa-upload text-emerald-600 w-5"></i>
                      <span>Restore Backup</span>
                      <input type="file" accept=".json" className="hidden" ref={fileInputRef} onChange={importData} />
                    </label>
                    <div className="border-t border-slate-100 my-1"></div>
                    <button onClick={clearAllData} className="w-full text-left px-4 py-2.5 text-sm hover:bg-red-50 text-red-600 flex items-center space-x-2 cursor-pointer">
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
          <div className="print-header hidden pt-2">
            <h2 className="text-xl font-bold text-indigo-900">Jobeda Enterprise Limited</h2>
            <p className="text-xs text-slate-600">Pay Order Tracking Report</p>
          </div>
          <div className="overflow-x-auto flex-1">
            <table id="dataTable" className="w-full text-left border-collapse border border-slate-200 text-xs sm:text-sm">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 font-semibold uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-2 border border-slate-200 text-center w-10">SL</th>
                  <th className="py-3 px-3 border border-slate-200 min-w-[150px]">Importer Name</th>
                  <th className="py-3 px-2 border border-slate-200 w-28 text-center">C No</th>
                  <th className="py-3 px-2 border border-slate-200 w-28 text-center">BE C No DT</th>
                  <th className="py-3 px-3 border border-slate-200 min-w-[180px] max-w-[220px]">Pay Order Name / Bank</th>
                  <th className="py-3 px-3 border border-slate-200 w-32 text-right">Amount (BDT)</th>
                  <th className="py-3 px-2 border border-slate-200 w-28 text-center">Mail Send DT</th>
                  <th className="py-3 px-2 border border-slate-200 w-28 text-center">Received DT</th>
                  <th className="py-3 px-2 border border-slate-200 w-28 text-center">Status</th>
                  <th className="py-3 px-3 border border-slate-200 min-w-[140px] max-w-[200px]">Remark</th>
                  <th className="py-3 px-2 border border-slate-200 text-center no-print w-20">Actions</th>
                </tr>
              </thead>
              <tbody className="text-slate-700">
                {filteredPayOrders.map((po, index) => {
                  const globalIndex = payOrders.indexOf(po);
                  const isReceived = Boolean(po.payOrderRecivedDt && po.payOrderRecivedDt.trim() !== '');
                  return (
                    <tr key={index} className="hover:bg-slate-50 transition border-b border-slate-200">
                      <td className="py-3 px-2 border border-slate-200 text-center font-semibold text-slate-500">{index + 1}</td>
                      <td className="py-3 px-3 border border-slate-200 text-center font-medium text-slate-900 whitespace-nowrap">{po.importerName}</td>
                      <td className="py-3 px-2 border border-slate-200 text-center font-mono font-semibold text-red-500">{po.beCNo}</td>
                      <td className="py-3 px-2 border border-slate-200 text-xs text-center text-slate-600 whitespace-nowrap">{formatDate(po.beCNoDt)}</td>
                      <td className="py-3 px-3 border border-slate-200 font-medium text-slate-700 whitespace-nowrap">{po.payOrderName}</td>
                      <td className="py-3 px-3 border border-slate-200 font-semibold text-slate-800 text-right whitespace-nowrap">৳ {parseFloat(po.payOrderAmount || 0).toLocaleString('en')}</td>
                      <td className="py-3 px-2 border border-slate-200 text-xs text-center text-slate-600 whitespace-nowrap">
                        {po.payOrderMailSendDt ? formatDate(po.payOrderMailSendDt) : <span className="text-slate-400 italic">Not Sent</span>}
                      </td>
                      <td className="py-3 px-2 border border-slate-200 text-xs text-center font-medium text-emerald-700 whitespace-nowrap bg-emerald-50/30">
                        {isReceived ? formatDate(po.payOrderRecivedDt) : <span className="text-amber-600 font-medium">Pending</span>}
                      </td>
                      <td className="py-3 px-2 border border-slate-200 text-center whitespace-nowrap">
                        {isReceived ? (
                          <span className="bg-emerald-50 text-emerald-700 text-xs px-2.5 py-1 rounded-full font-medium">Received</span>
                        ) : (
                          <span className="bg-amber-50 text-amber-700 text-xs px-2.5 py-1 rounded-full font-medium">Not Received</span>
                        )}
                      </td>
                      <td className="py-3 px-3 border border-slate-200 text-xs text-slate-600">
                        {po.payOrderRemark ? po.payOrderRemark : <span className="text-slate-300 italic">-</span>}
                      </td>
                      <td className="py-3 px-2 border border-slate-200 text-center whitespace-nowrap space-x-1 no-print">
                        <button onClick={() => handleOpenModal(globalIndex)} className="p-1.5 bg-slate-100 hover:bg-indigo-50 text-slate-600 hover:text-indigo-600 rounded-lg transition cursor-pointer" title="Edit">
                          <i className="fa-solid fa-pen-to-square"></i>
                        </button>
                        <button onClick={() => handleDelete(globalIndex)} className="p-1.5 bg-slate-100 hover:bg-red-50 text-slate-600 hover:text-red-600 rounded-lg transition cursor-pointer" title="Delete">
                          <i className="fa-solid fa-trash"></i>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden transform transition-all">
            <div className="px-6 py-4 bg-indigo-700 text-white flex items-center justify-between">
              <h3 className="font-semibold text-lg">{editIndex !== null ? 'Edit Pay Order' : 'Add New Pay Order'}</h3>
              <button type="button" onClick={handleCloseModal} className="text-indigo-200 hover:text-white transition p-1 cursor-pointer">
                <i className="fa-solid fa-xmark text-lg"></i>
              </button>
            </div>
            <form onSubmit={handleFormSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Importer's Name *</label>
                <input
                  type="text"
                  list="importerSuggestions"
                  required
                  placeholder="e.g. Acme Corporation Ltd."
                  value={formData.importerName}
                  onChange={(e) => setFormData({ ...formData, importerName: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  autoComplete="off"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">BE C No *</label>
                  <input
                    type="text"
                    required
                    value={formData.beCNo}
                    onChange={(e) => setFormData({ ...formData, beCNo: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">BE C No DT *</label>
                  <input
                    type="date"
                    required
                    value={formData.beCNoDt}
                    onChange={(e) => setFormData({ ...formData, beCNoDt: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Pay Order Name / Bank *</label>
                  <input
                    type="text"
                    list="bankSuggestions"
                    required
                    value={formData.payOrderName}
                    onChange={(e) => setFormData({ ...formData, payOrderName: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    autoComplete="off"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Pay Order Amount (BDT) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={formData.payOrderAmount}
                    onChange={(e) => setFormData({ ...formData, payOrderAmount: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Mail Send DT</label>
                  <input
                    type="date"
                    value={formData.payOrderMailSendDt}
                    onChange={(e) => setFormData({ ...formData, payOrderMailSendDt: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Received DT</label>
                  <input
                    type="date"
                    value={formData.payOrderRecivedDt}
                    onChange={(e) => setFormData({ ...formData, payOrderRecivedDt: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Remark</label>
                <textarea
                  rows="2"
                  placeholder="Note or remark (if any)"
                  value={formData.payOrderRemark}
                  onChange={(e) => setFormData({ ...formData, payOrderRemark: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                ></textarea>
              </div>
              <div className="pt-4 flex items-center justify-end space-x-3 border-t border-slate-100">
                <button type="button" onClick={handleCloseModal} className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded-xl text-sm cursor-pointer">
                  Cancel
                </button>
                <button type="submit" className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-xl text-sm shadow cursor-pointer">
                  Save Pay Order
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
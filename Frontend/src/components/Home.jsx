import React from 'react';
import { Link } from 'react-router-dom';

const MODULES = [
  {
    id: 1,
    title: 'Pay Order Tracking',
    desc: 'ম্যানেজ করুন পে-অর্ডার ও ব্যাংক রেকর্ড',
    path: '/payorder',
    icon: 'fa-file-invoice-dollar',
    theme: 'bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600 border-indigo-100 hover:border-indigo-400',
  },
  {
    id: 2,
    title: 'Import Bill Tracking',
    desc: 'ইম্পোর্ট বিল, কনটেইনার ও ডকুমেন্ট ট্র্যাক',
    path: '/import',
    icon: 'fa-ship',
    theme: 'bg-emerald-50 text-emerald-600 group-hover:bg-emerald-600 border-emerald-100 hover:border-emerald-400',
  },
  {
    id: 3,
    title: 'Export Bill Tracking',
    desc: 'এক্সপোর্ট বিল ও এলসি রেকর্ড পরিচালনা',
    path: '/export',
    icon: 'fa-boxes-packing',
    theme: 'bg-blue-50 text-blue-600 group-hover:bg-blue-600 border-blue-100 hover:border-blue-400',
  },
  {
    id: 4,
    title: 'Bhomra Bill Tracking',
    desc: 'ভোমরা কাস্টমস বিল ও ডেলিভারি তথ্য',
    path: '/bhomra',
    icon: 'fa-truck-fast',
    theme: 'bg-amber-50 text-amber-600 group-hover:bg-amber-600 border-amber-100 hover:border-amber-400',
  },
  {
    id: 5,
    title: 'Short Position',
    desc: 'ছোট ডকুমেন্ট ও পেন্ডিং পজিশন ট্র্যাকিং',
    path: '/shortposition',
    icon: 'fa-folder-open',
    theme: 'bg-rose-50 text-rose-600 group-hover:bg-rose-600 border-rose-100 hover:border-rose-400',
    spanFull: true,
  },
];

export default function Home() {
  return (
    <div className="min-h-[calc(100vh-4rem)] bg-gradient-to-br from-slate-50 via-indigo-50/30 to-slate-100 text-slate-800 flex flex-col justify-between antialiased font-['Inter']">
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-10 flex flex-col justify-center items-center">
        {/* Header Section */}
        <div className="text-center mb-10">
          <div className="inline-block bg-white px-7 py-2.5 rounded-full border border-indigo-100 shadow-sm mb-5">
            <span className="text-xl sm:text-2xl font-bold bg-gradient-to-r from-indigo-900 via-indigo-700 to-slate-900 bg-clip-text text-transparent">
              بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
            </span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-800 tracking-tight">
            জবেদা এন্টারপ্রাইজ লিমিটেড
          </h2>
          <p className="text-sm sm:text-base text-slate-500 mt-1.5">
            কাস্টমস ক্লিয়ারিং ও লজিস্টিকস ম্যানেজমেন্ট পোর্টাল
          </p>
        </div>

        {/* Module Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 w-full">
          {MODULES.map(({ id, title, desc, path, icon, theme, spanFull }) => (
            <Link
              key={id}
              to={path}
              className={`group relative bg-white p-5 rounded-2xl shadow-sm hover:shadow-lg border border-slate-200/80 transition-all duration-200 hover:-translate-y-0.5 flex items-center justify-between ${
                spanFull ? 'sm:col-span-2 sm:max-w-md sm:mx-auto w-full' : ''
              }`}
            >
              <div className="flex items-center space-x-4">
                <div className={`p-3.5 rounded-xl transition-colors duration-200 group-hover:text-white ${theme}`}>
                  <i className={`fa-solid ${icon} text-xl w-6 text-center`}></i>
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-slate-800 group-hover:text-indigo-700 transition-colors">
                    {id}. {title}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">{desc}</p>
                </div>
              </div>
              <i className="fa-solid fa-chevron-right text-slate-300 group-hover:text-indigo-500 group-hover:translate-x-1 transition-all text-sm"></i>
            </Link>
          ))}
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white/70 backdrop-blur-sm border-t border-slate-200/70 py-4 text-center text-xs text-slate-500">
        <div className="max-w-5xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-3">
          <span>&copy; {new Date().getFullYear()} Jobeda Enterprise Limited. All rights reserved.</span>
          <span className="hidden sm:inline text-slate-300">|</span>
          <span className="text-indigo-600 font-semibold">Customs & Logistics Portal</span>
        </div>
      </footer>
    </div>
  );
}
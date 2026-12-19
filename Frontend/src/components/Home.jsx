import React from 'react';
import { Link } from 'react-router-dom';

const THEMES = {
  indigo: {
    bar: 'from-indigo-500 to-violet-500',
    icon: 'bg-indigo-50 text-indigo-600 ring-indigo-100 group-hover:bg-indigo-600 group-hover:text-white group-hover:ring-indigo-600',
    border: 'hover:border-indigo-300',
    title: 'group-hover:text-indigo-700',
  },
  emerald: {
    bar: 'from-emerald-500 to-teal-500',
    icon: 'bg-emerald-50 text-emerald-600 ring-emerald-100 group-hover:bg-emerald-600 group-hover:text-white group-hover:ring-emerald-600',
    border: 'hover:border-emerald-300',
    title: 'group-hover:text-emerald-700',
  },
  sky: {
    bar: 'from-sky-500 to-blue-600',
    icon: 'bg-sky-50 text-sky-600 ring-sky-100 group-hover:bg-sky-600 group-hover:text-white group-hover:ring-sky-600',
    border: 'hover:border-sky-300',
    title: 'group-hover:text-sky-700',
  },
  amber: {
    bar: 'from-amber-500 to-orange-500',
    icon: 'bg-amber-50 text-amber-600 ring-amber-100 group-hover:bg-amber-600 group-hover:text-white group-hover:ring-amber-600',
    border: 'hover:border-amber-300',
    title: 'group-hover:text-amber-700',
  },
  rose: {
    bar: 'from-rose-500 to-pink-500',
    icon: 'bg-rose-50 text-rose-600 ring-rose-100 group-hover:bg-rose-600 group-hover:text-white group-hover:ring-rose-600',
    border: 'hover:border-rose-300',
    title: 'group-hover:text-rose-700',
  },
  purple: {
    bar: 'from-purple-500 to-fuchsia-600',
    icon: 'bg-purple-50 text-purple-600 ring-purple-100 group-hover:bg-purple-600 group-hover:text-white group-hover:ring-purple-600',
    border: 'hover:border-purple-300',
    title: 'group-hover:text-purple-700',
  },
};

const MODULES = [
  { title: 'Pay Order Tracking', desc: 'পে-অর্ডার ও ব্যাংক রেকর্ড', path: '/payorder', icon: 'fa-file-invoice-dollar', tone: 'indigo' },
  { title: 'Import Bill Tracking', desc: 'ইম্পোর্ট বিল ও ডকুমেন্ট ট্র্যাক', path: '/import', icon: 'fa-ship', tone: 'emerald' },
  { title: 'Export Bill Tracking', desc: 'এক্সপোর্ট বিল ও এলসি রেকর্ড', path: '/export', icon: 'fa-boxes-packing', tone: 'sky' },
  { title: 'Bhomra Bill Tracking', desc: 'ভোমরা কাস্টমস বিল ও ডেলিভারি', path: '/bhomra', icon: 'fa-truck-fast', tone: 'amber' },
  { title: 'Short Position', desc: 'পেন্ডিং পজিশন ট্র্যাকিং', path: '/shortposition', icon: 'fa-folder-open', tone: 'rose' },
  { title: 'Provisional Assessment', desc: 'সাময়িক শুল্কায়ন রিপোর্টিং', path: '/provisionalassessment', icon: 'fa-scale-balanced', tone: 'purple' },
];

export default function Home() {
  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-50 text-slate-800 flex flex-col justify-between antialiased font-['Inter']">
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-12 flex flex-col justify-center">
        <header className="text-center mb-10">
          <div className="inline-block bg-white px-6 py-2 rounded-full border border-indigo-100 shadow-sm mb-4">
            <span className="text-lg sm:text-xl font-bold bg-gradient-to-r from-indigo-900 to-indigo-600 bg-clip-text text-transparent">
              بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            জবেদা এন্টারপ্রাইজ লিমিটেড
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            কাস্টমস ক্লিয়ারিং ও লজিস্টিকস ম্যানেজমেন্ট পোর্টাল
          </p>
        </header>

        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {MODULES.map(({ title, desc, path, icon, tone }) => {
            const theme = THEMES[tone] || THEMES.indigo;

            return (
              <Link
                key={path}
                to={path}
                className={`group relative overflow-hidden bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm hover:shadow-md transition-all duration-200 hover:-translate-y-0.5 flex items-center gap-4 ${theme.border}`}
              >
                <span className={`absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r ${theme.bar}`} />

                <div className={`w-11 h-11 shrink-0 rounded-xl ring-1 flex items-center justify-center transition-colors duration-200 ${theme.icon}`}>
                  <i className={`fa-solid ${icon} text-base`} />
                </div>

                <div className="min-w-0 flex-1">
                  <h2 className={`text-sm sm:text-base font-bold text-slate-800 truncate transition-colors ${theme.title}`}>
                    {title}
                  </h2>
                  <p className="text-xs text-slate-500 truncate mt-0.5">{desc}</p>
                </div>

                <i className="fa-solid fa-chevron-right text-xs text-slate-300 group-hover:text-slate-600 group-hover:translate-x-0.5 transition-all" />
              </Link>
            );
          })}
        </section>
      </main>

      <footer className="bg-white/80 border-t border-slate-200/70 py-3.5 text-center text-xs text-slate-500">
        &copy; {new Date().getFullYear()} Jobeda Enterprise Limited · Customs &amp; Logistics Portal
      </footer>
    </div>
  );
}
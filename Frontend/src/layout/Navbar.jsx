import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { clearCurrentUser } from '../components/LoginComponent';

const NAV_ITEMS = [
  { path: '/payorder', label: 'Pay Order', title: 'Pay Order Tracking' },
  { path: '/import', label: 'Import Bill', title: 'Import Bill Tracking' },
  { path: '/export', label: 'Export Bill', title: 'Export Bill Tracking' },
  { path: '/bhomra', label: 'Bhomra Bill', title: 'Bhomra Bill Tracking' },
  { path: '/shortposition', label: 'Short Position', title: 'Short Document Position' },
  { path: '/provisionalassessment', label: 'Provisional Assessment', title: 'Provisional Assessment' },
];

const Navbar = ({ user, onLogout }) => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);

  const currentModule = NAV_ITEMS.find((item) => item.path === pathname);
  const pageTitle = currentModule
    ? currentModule.title
    : pathname === '/login'
    ? 'User Login'
    : 'Jobeda Enterprise Limited';

  const handleLogoutClick = () => {
    clearCurrentUser();
    setIsOpen(false);
    if (typeof onLogout === 'function') {
      onLogout();
    }
    navigate('/login');
  };

  return (
    <header className="bg-indigo-700 text-white shadow-md sticky top-0 z-30 no-print">
      <div className="max-w-[98%] mx-auto px-4 h-16 flex items-center justify-between">
        {/* Logo & Dynamic Title */}
        <div className="flex items-center space-x-3">
          <Link
            to="/"
            className="bg-indigo-800 hover:bg-indigo-900 text-white p-2 rounded-xl text-sm transition flex items-center justify-center"
            title="Home"
          >
            <i className="fa-solid fa-ship"></i>
          </Link>
          <h1 className="text-base sm:text-lg font-bold truncate max-w-[200px] sm:max-w-none">
            {pageTitle}
          </h1>
        </div>

        {/* Desktop Navigation */}
        <nav className="hidden md:flex items-center space-x-1.5 text-sm font-medium">
          {NAV_ITEMS.map(({ path, label }) => (
            <Link
              key={path}
              to={path}
              className={`px-3 py-1.5 rounded-lg transition ${
                pathname === path
                  ? 'bg-indigo-900 text-white shadow-sm'
                  : 'hover:bg-indigo-800 text-indigo-100'
              }`}
            >
              {label}
            </Link>
          ))}

          {user ? (
            <button
              type="button"
              onClick={handleLogoutClick}
              title={`Logout (${user.username})`}
              className="ml-2 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white transition inline-flex items-center gap-1.5"
            >
              <i className="fa-solid fa-right-from-bracket"></i>
              <span>Logout</span>
            </button>
          ) : (
            <Link
              to="/login"
              className={`px-3 py-1.5 rounded-lg transition ${
                pathname === '/login'
                  ? 'bg-indigo-900 text-white shadow-sm'
                  : 'hover:bg-indigo-800 text-indigo-100'
              }`}
            >
              Login
            </Link>
          )}
        </nav>

        {/* Mobile Menu Toggle */}
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="md:hidden p-2.5 rounded-xl bg-indigo-800 hover:bg-indigo-900 text-white focus:outline-none"
          aria-label="Toggle Menu"
        >
          <i className={`fa-solid ${isOpen ? 'fa-xmark' : 'fa-bars'} text-lg`}></i>
        </button>
      </div>

      {/* Mobile Dropdown Menu */}
      {isOpen && (
        <div className="md:hidden bg-indigo-800 border-t border-indigo-600 px-4 pt-2 pb-4 space-y-1.5 shadow-lg">
          <Link
            to="/"
            onClick={() => setIsOpen(false)}
            className={`block px-3 py-2 rounded-lg text-sm font-medium ${
              pathname === '/' ? 'bg-indigo-900 text-white' : 'text-indigo-100 hover:bg-indigo-700'
            }`}
          >
            Home
          </Link>

          {NAV_ITEMS.map(({ path, label }) => (
            <Link
              key={path}
              to={path}
              onClick={() => setIsOpen(false)}
              className={`block px-3 py-2 rounded-lg text-sm font-medium ${
                pathname === path
                  ? 'bg-indigo-900 text-white'
                  : 'text-indigo-100 hover:bg-indigo-700'
              }`}
            >
              {label}
            </Link>
          ))}

          {user ? (
            <button
              type="button"
              onClick={handleLogoutClick}
              className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium bg-rose-600 hover:bg-rose-700 text-white flex items-center gap-2"
            >
              <i className="fa-solid fa-right-from-bracket"></i>
              <span>Logout ({user.username})</span>
            </button>
          ) : (
            <Link
              to="/login"
              onClick={() => setIsOpen(false)}
              className={`block px-3 py-2 rounded-lg text-sm font-medium ${
                pathname === '/login' ? 'bg-indigo-900 text-white' : 'text-indigo-100 hover:bg-indigo-700'
              }`}
            >
              Login
            </Link>
          )}
        </div>
      )}
    </header>
  );
};

export default Navbar;
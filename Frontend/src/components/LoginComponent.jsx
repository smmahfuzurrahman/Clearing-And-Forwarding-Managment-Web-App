import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getModuleEndpoints } from "../services/api";
import axios from 'axios';
import './LoginComponent.css';

const { apiUrl: API_BASE } = getModuleEndpoints("login");
const STORAGE_KEY = 'jobeda_auth_user';

export const getCurrentUser = () => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
};

export const clearCurrentUser = () => {
  localStorage.removeItem(STORAGE_KEY);
};

const LoginComponent = ({ onAuthChange }) => {
  const navigate = useNavigate();
  const [currentUser, setCurrentUser] = useState(() => getCurrentUser());
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setCurrentUser(getCurrentUser());
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanUser = username.trim();
    const cleanPass = password;

    if (!cleanUser || !cleanPass) {
      setErrorMsg('Username এবং Password দিন।');
      return;
    }

    setLoading(true);
    try {
      const res = await axios.get(`${API_BASE}/users`);
      const list = Array.isArray(res.data) ? res.data : res.data?.data || [];

      const matched = list.find(
        (u) => u && u.username === cleanUser && u.password === cleanPass
      );

      if (!matched) {
        setErrorMsg('ভুল Username অথবা Password দিয়েছেন।');
        setLoading(false);
        return;
      }

      const userSession = {
        id: matched.id || matched.username,
        username: matched.username,
      };

      localStorage.setItem(STORAGE_KEY, JSON.stringify(userSession));
      setCurrentUser(userSession);
      if (typeof onAuthChange === 'function') {
        onAuthChange(userSession);
      }

      setUsername('');
      setPassword('');
      navigate('/');
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'লগইন করতে সমস্যা হয়েছে।');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    clearCurrentUser();
    setCurrentUser(null);
    if (typeof onAuthChange === 'function') {
      onAuthChange(null);
    }
    navigate('/login');
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-top">
          <div className="login-icon-badge">
            <i className={`fa-solid ${currentUser ? 'fa-user-check' : 'fa-lock'}`}></i>
          </div>
          <h2 className="login-title">
            {currentUser ? 'Active Session' : 'Sign In'}
          </h2>
          <p className="login-subtitle">
            {currentUser
              ? 'আপনি সফলভাবে লগইন অবস্থায় আছেন'
              : 'আপনার Username এবং Password দিয়ে প্রবেশ করুন'}
          </p>
        </div>

        {errorMsg && (
          <div className="login-alert">
            <i className="fa-solid fa-circle-exclamation"></i>
            <span>{errorMsg}</span>
          </div>
        )}

        {!currentUser ? (
          <form onSubmit={handleLogin} className="login-form">
            <div className="login-group">
              <label htmlFor="username">Username</label>
              <div className="input-with-icon">
                <i className="fa-regular fa-user input-leading-icon"></i>
                <input
                  id="username"
                  type="text"
                  placeholder="Enter username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                />
              </div>
            </div>

            <div className="login-group">
              <label htmlFor="password">Password</label>
              <div className="input-with-icon">
                <i className="fa-solid fa-key input-leading-icon"></i>
                <input
                  id="password"
                  type={showPass ? 'text' : 'password'}
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="eye-btn"
                  onClick={() => setShowPass((prev) => !prev)}
                  aria-label="Toggle password visibility"
                >
                  <i className={`fa-solid ${showPass ? 'fa-eye-slash' : 'fa-eye'}`}></i>
                </button>
              </div>
            </div>

            <button type="submit" className="login-submit-btn" disabled={loading}>
              {loading ? (
                <>
                  <i className="fa-solid fa-spinner fa-spin"></i>
                  <span>Logging in...</span>
                </>
              ) : (
                <>
                  <span>Login</span>
                  <i className="fa-solid fa-arrow-right"></i>
                </>
              )}
            </button>
          </form>
        ) : (
          <div className="session-card">
            <div className="session-info">
              <span className="session-label">Logged in user</span>
              <strong className="session-name">{currentUser.username}</strong>
            </div>

            <div className="session-btns">
              <button
                type="button"
                className="session-home-btn"
                onClick={() => navigate('/')}
              >
                <i className="fa-solid fa-house"></i>
                <span>Home</span>
              </button>
              <button
                type="button"
                className="session-logout-btn"
                onClick={handleLogout}
              >
                <i className="fa-solid fa-right-from-bracket"></i>
                <span>Logout</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default LoginComponent;
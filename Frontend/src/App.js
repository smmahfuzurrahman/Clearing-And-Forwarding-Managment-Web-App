import React, { useCallback, useEffect, useState } from 'react';
import './App.css';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Home from './components/Home';
import Navbar from './layout/Navbar';
import PayorderComponent from './components/PayorderComponent';
import ImportComponent from './components/ImportComponent';
import ExportComponent from './components/ExportComponent';
import BhomraComponent from './components/BhomraComponent';
import ShortPositionComponent from './components/ShortPositionComponent';
import ProvisionalAssessmentComponent from './components/ProvisionalAssessmentComponent';
import LoginComponent, { getCurrentUser } from './components/LoginComponent';

const PROTECTED_ROUTES = [
  { path: '/payorder', element: <PayorderComponent /> },
  { path: '/import', element: <ImportComponent /> },
  { path: '/export', element: <ExportComponent /> },
  { path: '/bhomra', element: <BhomraComponent /> },
  { path: '/shortposition', element: <ShortPositionComponent /> },
  { path: '/provisionalassessment', element: <ProvisionalAssessmentComponent /> },
];

const ProtectedRoute = ({ isAuthenticated, children }) =>
  isAuthenticated ? children : <Navigate to="/login" replace />;

function App() {
  const { pathname } = useLocation();
  const [user, setUser] = useState(() => getCurrentUser());

  useEffect(() => {
    setUser(getCurrentUser());
  }, [pathname]);

  const handleAuthChange = useCallback((authUser) => {
    setUser(authUser);
  }, []);

  const isAuthenticated = Boolean(user && user.username);

  return (
    <div className="App">
      <Navbar user={user} onLogout={() => setUser(null)} />
      <Routes>
        {/* Home উন্মুক্ত */}
        <Route path="/" element={<Home />} />
        <Route path="/home" element={<Home />} />

        {/* Login */}
        <Route
          path="/login"
          element={<LoginComponent onAuthChange={handleAuthChange} />}
        />

        {/* Protected Routes */}
        {PROTECTED_ROUTES.map(({ path, element }) => (
          <Route
            key={path}
            path={path}
            element={
              <ProtectedRoute isAuthenticated={isAuthenticated}>
                {element}
              </ProtectedRoute>
            }
          />
        ))}

        {/* Unknown Route */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}

export default App;
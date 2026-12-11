import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Loader2 } from 'lucide-react';
import GlassBackdrop from '../components/glass/GlassBackdrop';

const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center text-[var(--text-primary)]">
        <GlassBackdrop quiet />
        <Loader2 className="w-10 h-10 animate-spin text-[var(--color-accent)] mb-4" />
        <p className="text-sm text-[var(--text-muted)] font-medium animate-pulse">Loading StudySphere...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
};

export default ProtectedRoute;

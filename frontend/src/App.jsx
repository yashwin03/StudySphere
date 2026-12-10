import React, { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './routes/ProtectedRoute';
import DashboardLayout from './layouts/DashboardLayout';

import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Resources from './pages/Resources';
import StudyNotes from './pages/StudyNotes';
import Bookmarks from './pages/Bookmarks';
import Profile from './pages/Profile';
import Assistant from './pages/Assistant';
import Collections from './pages/Collections';

// The PDF viewer (pdf.js) is large; load it only when a resource is opened.
const ResourceDetail = lazy(() => import('./pages/ResourceDetail'));

const PageFallback = () => (
  <div className="flex justify-center py-20 text-sm text-[var(--text-muted)]">Loading…</div>
);

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Public Auth Routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* Protected Dashboard Shell Routes */}
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="resources" element={<Resources />} />
            <Route
              path="resources/:id"
              element={
                <Suspense fallback={<PageFallback />}>
                  <ResourceDetail />
                </Suspense>
              }
            />
            <Route path="assistant" element={<Assistant />} />
            <Route path="collections" element={<Collections />} />
            <Route path="collections/:id" element={<Collections />} />
            <Route path="bookmarks" element={<Bookmarks />} />
            <Route path="notes" element={<StudyNotes />} />
            <Route path="profile" element={<Profile />} />
          </Route>


          {/* Fallback Catch-all Route */}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;

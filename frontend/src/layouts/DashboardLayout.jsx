import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  LayoutDashboard,
  FolderKanban,
  User,
  LogOut,
  GraduationCap,
  Menu,
  X,
  BookOpen,
  Bookmark,
  FileText,
  Bot,
  FolderOpen,
} from 'lucide-react';
import Card from '../components/ui/Card';

const DashboardLayout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = [
    { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { name: 'Resources', path: '/resources', icon: FolderKanban },
    { name: 'AI Assistant', path: '/assistant', icon: Bot },
    { name: 'Collections', path: '/collections', icon: FolderOpen },
    { name: 'Bookmarks', path: '/bookmarks', icon: Bookmark },
    { name: 'Study Notes', path: '/notes', icon: FileText },
    { name: 'Profile', path: '/profile', icon: User },
  ];

  return (
    <div className="min-h-screen bg-[var(--bg-app)] text-[var(--text-primary)] flex flex-col md:flex-row font-[var(--font-family)] overflow-hidden relative">
      
      {/* Background soft ambient glows */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-[var(--color-accent)]/10 blur-[150px]"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-[var(--color-secondary)]/10 blur-[150px]"></div>
      </div>

      {/* Mobile Top Navigation */}
      <div className="md:hidden flex items-center justify-between px-5 py-4 bg-[var(--color-primary)] border-b border-[var(--border-color)] sticky top-0 z-50 w-full shadow-md">
        <div className="flex items-center space-x-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-[var(--color-accent)] to-[var(--color-secondary)] flex items-center justify-center shadow-lg">
            <GraduationCap className="w-5 h-5 text-white" />
          </div>
          <span className="font-bold text-lg tracking-tight text-white">
            StudySphere
          </span>
        </div>
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="p-2 rounded-lg text-slate-300 hover:text-white transition"
        >
          {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Overlay for mobile drawer */}
      {mobileMenuOpen && (
        <div 
          className="md:hidden fixed inset-0 bg-black/60 z-40 backdrop-blur-sm"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar Navigation */}
      <aside
        className={`fixed md:sticky top-0 md:top-4 left-0 md:left-4 z-40 w-64 h-full md:h-[calc(100vh-2rem)] bg-[var(--color-primary)]/80 backdrop-blur-md border-r border-[var(--border-color)] md:border md:rounded-[var(--radius-xl)] flex flex-col justify-between transform transition-transform duration-300 ease-in-out md:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        } shadow-[var(--shadow-3d)] md:my-4 md:ml-4 flex-shrink-0`}
      >
        <div className="p-6 flex-1 flex flex-col">
          {/* Logo Brand */}
          <div className="flex items-center space-x-3 mb-10">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[var(--color-accent)] to-[var(--color-secondary)] flex items-center justify-center shadow-[0_0_15px_rgba(139,92,246,0.3)]">
              <GraduationCap className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="font-extrabold text-lg tracking-tight text-white leading-tight">StudySphere</h1>
              <span className="text-[9px] uppercase font-extrabold tracking-wider text-[var(--color-secondary)] bg-[var(--color-secondary)]/10 px-2 py-0.5 rounded border border-[var(--color-secondary)]/20">
                Workspace
              </span>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="space-y-2 flex-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center space-x-3 px-4 py-3 rounded-xl font-bold text-sm transition-all duration-[var(--transition-fast)] ${
                      isActive
                        ? 'bg-gradient-to-r from-[var(--color-accent)] to-[var(--color-secondary)] text-white shadow-[0_0_15px_rgba(139,92,246,0.25)] translate-x-1'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                    }`
                  }
                >
                  <Icon className="w-4.5 h-4.5" />
                  <span>{item.name}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* User Card & Logout */}
        <div className="p-5 border-t border-[var(--border-color)]">
          <Card elevation="sm" className="!bg-[var(--color-surface)]/60 border border-[var(--border-color)] !p-3">
            <div className="flex items-center space-x-3 mb-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[var(--color-accent)] to-[var(--color-secondary)] flex items-center justify-center text-white font-bold shadow-md shrink-0">
                {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-extrabold text-white truncate">{user?.name || 'Student'}</p>
                <p className="text-xs text-[var(--text-muted)] truncate font-semibold">{user?.email}</p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="w-full flex items-center justify-center space-x-2 py-2 px-3 rounded-lg bg-[var(--color-primary)]/80 hover:bg-[var(--color-danger)]/10 hover:text-[var(--color-danger)] text-slate-300 hover:border-[var(--color-danger)]/25 border border-transparent text-xs font-bold transition duration-[var(--transition-fast)]"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </Card>
        </div>
      </aside>

      {/* Main Content Viewport */}
      <div className="flex-1 flex flex-col min-w-0 h-screen md:h-[calc(100vh-2rem)] overflow-y-auto relative z-10 bg-[var(--color-surface)]/40 backdrop-blur-md md:rounded-[var(--radius-xl)] md:border md:border-[var(--border-color)] md:shadow-[var(--shadow-3d)] md:my-4 md:mx-4">
        {/* Desktop Header */}
        <header className="hidden md:flex items-center justify-between px-8 py-5 sticky top-0 z-35 bg-[var(--color-surface)]/90 backdrop-blur-md border-b border-[var(--border-color)]">
          <div className="flex items-center space-x-3 text-[var(--text-secondary)] text-sm font-medium">
            <BookOpen className="w-4.5 h-4.5 text-[var(--color-secondary)]" />
            <span className="font-extrabold tracking-tight">Personal Workspace</span>
          </div>

          <div className="flex items-center space-x-4">
            <div className="px-3.5 py-1.5 rounded-full bg-[var(--color-card)] border border-[var(--border-color)] text-xs font-bold text-[var(--text-secondary)] flex items-center space-x-2 shadow-sm">
              <span className="w-2 h-2 rounded-full bg-[var(--color-success)] animate-pulse shadow-[0_0_8px_var(--color-success)]"></span>
              <span>Workspace Active</span>
            </div>
          </div>
        </header>

        {/* Page Content Outlet */}
        <main className="flex-1 p-5 md:p-8 max-w-6xl w-full mx-auto pb-24">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default DashboardLayout;

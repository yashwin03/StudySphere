import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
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
import LiquidGlass from '../components/glass/LiquidGlass';
import GlassBackdrop from '../components/glass/GlassBackdrop';
import PaletteSwitcher from '../components/glass/PaletteSwitcher';

const BrandMark = ({ className = '', iconClassName = '' }) => (
  <div
    className={`rounded-full flex items-center justify-center text-white shadow-md ${className}`}
    style={{ background: 'linear-gradient(135deg, var(--c1), var(--c2))' }}
  >
    <GraduationCap className={iconClassName} />
  </div>
);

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
    <div className="min-h-screen text-[var(--text-primary)] flex flex-col md:flex-row font-[var(--font-family)] overflow-hidden relative">
      <GlassBackdrop quiet />

      {/* Mobile Top Navigation */}
      <div className="md:hidden glass-frost flex items-center justify-between px-5 h-16 sticky top-0 z-50 w-full">
        <div className="flex items-center space-x-2">
          <BrandMark className="w-8 h-8" iconClassName="w-4.5 h-4.5" />
          <span className="font-bold text-lg tracking-tight text-[var(--text-primary)]">
            StudySphere
          </span>
        </div>
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={mobileMenuOpen}
          className="p-2 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/50 transition"
        >
          {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Overlay for mobile drawer */}
      {mobileMenuOpen && (
        <div
          className="md:hidden fixed inset-0 bg-[var(--color-overlay)] z-40 backdrop-blur-sm"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar Navigation */}
      <LiquidGlass
        as="aside"
        radius={28}
        tint="rgba(255, 255, 255, 0.38)"
        className={`!fixed md:!sticky top-16 md:top-4 left-0 z-40 w-64 h-[calc(100dvh-4rem)] md:h-[calc(100vh-2rem)] flex flex-col justify-between transform transition-transform duration-300 ease-in-out md:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        } md:my-4 md:ml-4 flex-shrink-0`}
      >
        <div className="p-6 flex-1 flex flex-col min-h-0">
          {/* Logo Brand */}
          <Link to="/" className="flex items-center space-x-3 mb-10" title="StudySphere home">
            <BrandMark className="w-10 h-10" iconClassName="w-5.5 h-5.5" />
            <div>
              <h1 className="font-extrabold text-lg tracking-tight text-[var(--text-primary)] leading-tight">StudySphere</h1>
              <span className="text-[9px] uppercase font-extrabold tracking-wider text-[var(--text-secondary)] bg-white/55 px-2 py-0.5 rounded-full">
                Workspace
              </span>
            </div>
          </Link>

          {/* Navigation Links */}
          <nav className="space-y-1.5 flex-1 overflow-y-auto -mx-1 px-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center space-x-3 px-4 py-2.5 rounded-full font-semibold text-sm transition-all duration-[var(--transition-fast)] ${
                      isActive
                        ? 'bg-[var(--color-primary)] text-white shadow-[var(--shadow-soft)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/55'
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

        {/* Palette, User Card & Logout */}
        <div className="p-5 pt-0 space-y-4">
          <div className="flex justify-center">
            <PaletteSwitcher size="sm" bare />
          </div>
          <div className="rounded-2xl bg-white/45 p-3">
            <div className="flex items-center space-x-3 mb-3">
              <div
                className="w-9 h-9 rounded-full flex items-center justify-center text-white font-bold shadow-md shrink-0"
                style={{ background: 'linear-gradient(135deg, var(--c1), var(--c2))' }}
              >
                {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-extrabold text-[var(--text-primary)] truncate">{user?.name || 'Student'}</p>
                <p className="text-xs text-[var(--text-muted)] truncate font-semibold">{user?.email}</p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="w-full flex items-center justify-center space-x-2 py-2 px-3 rounded-full bg-white/60 hover:bg-[var(--color-danger)]/10 hover:text-[var(--color-danger)] text-[var(--text-secondary)] hover:border-[var(--color-danger)]/25 border border-transparent text-xs font-bold transition duration-[var(--transition-fast)]"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </LiquidGlass>

      {/* Main Content Viewport (transparent so the glass cards refract the background) */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-y-auto relative">
        {/* Desktop Header */}
        <header className="hidden md:block sticky top-4 z-30 px-8 pt-4 max-w-6xl w-full mx-auto">
          <LiquidGlass radius={999} tint="rgba(255, 255, 255, 0.36)" className="flex items-center justify-between pl-6 pr-2 py-2">
            <div className="flex items-center space-x-3 text-[var(--text-secondary)] text-sm font-medium">
              <BookOpen className="w-4.5 h-4.5 text-[var(--color-accent)]" />
              <span className="font-extrabold tracking-tight">Personal Workspace</span>
            </div>

            <div className="px-3.5 py-2 rounded-full bg-white/55 text-xs font-bold text-[var(--text-secondary)] flex items-center space-x-2">
              <span className="w-2 h-2 rounded-full bg-[var(--color-success)] animate-pulse"></span>
              <span>Workspace Active</span>
            </div>
          </LiquidGlass>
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

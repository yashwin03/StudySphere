import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { Link } from 'react-router-dom';
import { resourceService, bookmarkService, studyNoteService, conversationService } from '../services/api';
import {
  BookOpen,
  User,
  Sparkles,
  ShieldCheck,
  GraduationCap,
  ArrowRight,
  FileText,
  Bookmark,
  PenLine,
  Plus,
  Clock,
  ChevronRight,
  Bot,
} from 'lucide-react';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';

const Dashboard = () => {
  const { user } = useAuth();
  const [resources, setResources] = useState([]);
  const [notes, setNotes] = useState([]);
  const [bookmarkCount, setBookmarkCount] = useState(0);
  const [conversationCount, setConversationCount] = useState(0);
  const [newToday, setNewToday] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const loadDashboardData = async () => {
      setLoading(true);
      try {
        const [rData, bData, nData, cData] = await Promise.all([
          resourceService.getResources().catch(() => []),
          bookmarkService.getBookmarkedIds().catch(() => ({ bookmarked_ids: [] })),
          studyNoteService.getNotes().catch(() => []),
          conversationService.getConversations().catch(() => []),
        ]);
        if (active) {
          setResources(Array.isArray(rData) ? rData : []);
          setBookmarkCount(Array.isArray(bData?.bookmarked_ids) ? bData.bookmarked_ids.length : 0);
          setNotes(Array.isArray(nData) ? nData : []);
          setConversationCount(Array.isArray(cData) ? cData.length : 0);
          // created_at is naive UTC from the API.
          const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
          setNewToday(
            (Array.isArray(rData) ? rData : []).filter(
              (r) => r.created_at && Date.parse(`${r.created_at}Z`) >= dayAgo,
            ).length,
          );
        }
      } catch (err) {
        console.error('Failed to load dashboard metrics:', err);
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadDashboardData();
    return () => {
      active = false;
    };
  }, []);

  const totalResources = resources.length;
  const totalNotes = notes.length;
  const uniqueSubjects = new Set(resources.map((r) => r.subject).filter(Boolean)).size;
  const hasAcademicProfile = user?.university || user?.branch || user?.semester;

  const recentResources = [...resources]
    .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
    .slice(0, 3);

  const recentNotes = [...notes]
    .sort((a, b) => new Date(b.updated_at || 0) - new Date(a.updated_at || 0))
    .slice(0, 3);

  const myUploads = resources.filter((r) => r.uploader_id === user?.id).length;
  const pinnedNotes = notes.filter((n) => n.pinned).length;

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* ── Immersive Futuristic Hero Card ── */}
      <div className="relative rounded-[var(--radius-xl)] bg-gradient-to-r from-slate-950 via-[#0b1024] to-[#120f2b] border border-purple-500/20 p-8 md:p-12 overflow-hidden shadow-[var(--shadow-3d)]">
        {/* Soft holographic background circles */}
        <div className="absolute top-0 right-0 -mt-24 -mr-24 w-96 h-96 bg-[var(--color-accent)]/15 rounded-full blur-[120px] pointer-events-none"></div>
        <div className="absolute bottom-0 left-0 -mb-24 -ml-24 w-96 h-96 bg-[var(--color-secondary)]/10 rounded-full blur-[120px] pointer-events-none"></div>

        {/* Floating holographic elements */}
        <div className="absolute right-10 top-1/2 -translate-y-1/2 hidden xl:flex items-center space-x-4 pointer-events-none">
          <div className="w-24 h-32 rounded-lg bg-[var(--color-card)]/40 border border-[var(--color-accent)]/30 backdrop-blur-md rotate-[-8deg] translate-y-4 shadow-2xl flex flex-col justify-between p-3">
            <div className="w-8 h-2 rounded bg-[var(--color-accent)]/40"></div>
            <div className="space-y-1.5">
              <div className="w-full h-1 bg-slate-700/50 rounded"></div>
              <div className="w-5/6 h-1 bg-slate-700/50 rounded"></div>
            </div>
            <div className="w-5 h-5 rounded-full bg-[var(--color-accent)]/20 self-end"></div>
          </div>
          <div className="w-28 h-36 rounded-lg bg-gradient-to-b from-[#15122e] to-[#090717] border-2 border-[var(--color-secondary)]/40 rotate-[6deg] -translate-y-2 shadow-2xl flex flex-col justify-between p-3">
            <div className="flex justify-between items-center">
              <div className="w-10 h-2.5 rounded bg-[var(--color-secondary)]/30"></div>
              <div className="w-2 h-2 rounded-full bg-[var(--color-secondary)] animate-ping"></div>
            </div>
            <div className="space-y-2">
              <div className="w-full h-1 bg-slate-700/80 rounded"></div>
              <div className="w-4/5 h-1 bg-slate-700/80 rounded"></div>
              <div className="w-2/3 h-1 bg-slate-700/80 rounded"></div>
            </div>
            <div className="w-7 h-1 bg-[var(--color-secondary)]/60 rounded"></div>
          </div>
        </div>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8 max-w-3xl">
          <div className="space-y-4">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-md bg-[var(--color-accent)]/10 border border-[var(--color-accent)]/25 text-[var(--color-accent)] text-xs font-bold uppercase tracking-wider shadow-sm">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Neo Academic Workspace</span>
            </div>
            <h1 className="text-3.5xl md:text-5xl font-extrabold text-[var(--text-primary)] tracking-tight leading-tight">
              Welcome back,{' '}
              <span className="bg-gradient-to-r from-[var(--color-accent)] to-[var(--color-secondary)] bg-clip-text text-transparent">
                {user?.name || 'Student'}
              </span>
            </h1>
            <p className="text-[var(--text-secondary)] text-sm md:text-base leading-relaxed max-w-xl font-medium">
              Continue learning. Build your knowledge. Upload textbooks, generate structured study guides, and curate your annotations.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3.5 shrink-0 pt-4 lg:pt-0">
            <Link to="/resources" className="w-full sm:w-auto">
              <Button className="w-full sm:w-auto bg-gradient-to-r from-[var(--color-accent)] to-[var(--color-accent-hover)] text-white shadow-[0_0_15px_rgba(139,92,246,0.3)]">
                <BookOpen className="w-4 h-4 mr-2" />
                Browse Resources
              </Button>
            </Link>
            <Link to="/notes" className="w-full sm:w-auto">
              <Button variant="secondary" className="w-full sm:w-auto border-[var(--border-color)] hover:border-[var(--color-secondary)] hover:text-[var(--color-secondary)]">
                <PenLine className="w-4 h-4 mr-2" />
                My Study Notes
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* ── Premium Floating Statistics ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
        {[
          { label: 'Library Resources', value: loading ? '...' : `${totalResources} Resources`, desc: `${uniqueSubjects} ${uniqueSubjects === 1 ? 'subject' : 'subjects'} covered`, icon: BookOpen, accent: 'text-[var(--color-secondary)] bg-[var(--color-secondary)]/10 border-[var(--color-secondary)]/20 shadow-[0_0_10px_rgba(34,211,238,0.1)]', trend: newToday ? `+${newToday} in 24h` : `${myUploads} yours` },
          { label: 'Notebook Annotation', value: loading ? '...' : `${totalNotes} Study Notes`, desc: 'Personal study guides', icon: FileText, accent: 'text-[var(--color-accent)] bg-[var(--color-accent)]/10 border-[var(--color-accent)]/20 shadow-[0_0_10px_rgba(139,92,246,0.1)]', trend: `${pinnedNotes} pinned` },
          { label: 'Bookmarks', value: loading ? '...' : `${bookmarkCount} Bookmarked`, desc: 'Pinned library content', icon: Bookmark, accent: 'text-[var(--color-warning)] bg-[var(--color-warning)]/10 border-[var(--color-warning)]/20 shadow-[0_0_10px_rgba(245,158,11,0.1)]', trend: 'Saved' },
          { label: 'AI Conversations', value: loading ? '...' : `${conversationCount} ${conversationCount === 1 ? 'Chat' : 'Chats'}`, desc: 'With the study assistant', icon: Bot, accent: 'text-[var(--color-success)] bg-[var(--color-success)]/10 border-[var(--color-success)]/20 shadow-[0_0_10px_rgba(52,211,153,0.1)]', trend: 'From your docs' },
        ].map(({ label, value, desc, icon: Icon, accent, trend }) => (
          <Card
            key={label}
            elevation="sm"
            className="!p-6 hover:border-[var(--color-accent)] transition-all duration-[var(--transition-medium)] relative group hover:-translate-y-1"
          >
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">{label}</span>
              <div className={`p-2.5 rounded-xl border ${accent}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
            <p className="text-2xl font-extrabold text-[var(--text-primary)] leading-tight">
              {value}
            </p>
            <div className="flex items-center justify-between mt-3 pt-3 border-t border-[var(--border-color)]">
              <span className="text-[10px] text-[var(--text-secondary)] font-bold">{desc}</span>
              <span className="text-[9px] uppercase tracking-wide px-2 py-0.5 rounded bg-slate-900 border border-[var(--border-color)] text-[var(--text-muted)] font-extrabold group-hover:border-[var(--color-accent)]/30 group-hover:text-[var(--text-primary)] transition-colors">
                {trend}
              </span>
            </div>
          </Card>
        ))}
      </div>

      {/* ── Central Study Workspace Area ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recently Studied Documents */}
        <Card elevation="sm" className="space-y-6 border border-[var(--border-color)] bg-[var(--color-card)]">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <div className="p-2.5 rounded-xl bg-[var(--color-secondary)]/10 text-[var(--color-secondary)] border border-[var(--color-secondary)]/20 shadow-[0_0_10px_rgba(34,211,238,0.05)]">
                <Clock className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-bold text-[var(--text-primary)]">Recently Studied</h2>
            </div>
            <Link to="/resources" className="text-xs font-extrabold text-[var(--color-secondary)] hover:text-[var(--color-secondary)]/80 flex items-center space-x-1">
              <span>View All</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="space-y-3 animate-pulse">
              {[1, 2].map((n) => (
                <div key={n} className="h-16 bg-[var(--color-surface)] rounded-xl"></div>
              ))}
            </div>
          ) : recentResources.length > 0 ? (
            <div className="space-y-3">
              {recentResources.map((resource) => (
                <Link key={resource.id} to={`/resources/${resource.id}`} className="block">
                  <div className="p-4 rounded-xl border border-[var(--border-color)] bg-[var(--color-surface)]/40 hover:bg-[var(--color-surface-hover)] hover:border-[var(--color-accent)]/45 transition-all flex items-center justify-between group">
                    <div className="flex items-center space-x-3.5 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-slate-900 border border-[var(--border-color)] flex items-center justify-center text-[var(--color-secondary)] shrink-0 shadow-sm">
                        <BookOpen className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-sm font-extrabold text-[var(--text-primary)] truncate group-hover:text-[var(--color-secondary)] transition-colors">
                          {resource.title}
                        </h4>
                        <p className="text-xs text-[var(--text-muted)] mt-0.5 font-bold truncate">
                          {resource.subject} &bull; {resource.branch || 'General'}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--color-secondary)] group-hover:translate-x-1 transition-all shrink-0" />
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="text-center py-12 border border-dashed border-[var(--border-color)] rounded-xl space-y-4">
              <BookOpen className="w-10 h-10 text-[var(--text-muted)] mx-auto opacity-60" />
              <div>
                <p className="text-sm font-extrabold text-[var(--text-primary)]">Library is Empty</p>
                <p className="text-xs text-[var(--text-muted)] mt-1 font-semibold">Upload your first textbook to begin studying.</p>
              </div>
              <Link to="/resources">
                <Button variant="secondary" className="inline-flex items-center space-x-1.5 py-1.5 text-xs">
                  <Plus className="w-3.5 h-3.5" />
                  <span>Upload Document</span>
                </Button>
              </Link>
            </div>
          )}
        </Card>

        {/* Recent Study Notes */}
        <Card elevation="sm" className="space-y-6 border border-[var(--border-color)] bg-[var(--color-card)]">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <div className="p-2.5 rounded-xl bg-[var(--color-accent)]/10 text-[var(--color-accent)] border border-[var(--color-accent)]/20 shadow-[0_0_10px_rgba(139,92,246,0.05)]">
                <FileText className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-bold text-[var(--text-primary)]">Recent Notes</h2>
            </div>
            <Link to="/notes" className="text-xs font-extrabold text-[var(--color-accent)] hover:text-[var(--color-accent)]/80 flex items-center space-x-1">
              <span>View Notebook</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="space-y-3 animate-pulse">
              {[1, 2].map((n) => (
                <div key={n} className="h-16 bg-[var(--color-surface)] rounded-xl"></div>
              ))}
            </div>
          ) : recentNotes.length > 0 ? (
            <div className="space-y-3">
              {recentNotes.map((note) => (
                <Link key={note.id} to="/notes" className="block">
                  <div className="p-4 rounded-xl border border-[var(--border-color)] bg-[var(--color-surface)]/40 hover:bg-[var(--color-surface-hover)] hover:border-[var(--color-accent)]/45 transition-all flex items-center justify-between group">
                    <div className="flex items-center space-x-3.5 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-slate-900 border border-[var(--border-color)] flex items-center justify-center text-[var(--color-accent)] shrink-0 shadow-sm">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-sm font-extrabold text-[var(--text-primary)] truncate group-hover:text-[var(--color-accent)] transition-colors">
                          {note.title || 'Untitled Note'}
                        </h4>
                        <p className="text-xs text-[var(--text-muted)] mt-0.5 font-bold truncate">
                          {note.content ? note.content.substring(0, 60) + '...' : 'No content yet'}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--color-accent)] group-hover:translate-x-1 transition-all shrink-0" />
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="text-center py-12 border border-dashed border-[var(--border-color)] rounded-xl space-y-4">
              <FileText className="w-10 h-10 text-[var(--text-muted)] mx-auto opacity-60" />
              <div>
                <p className="text-sm font-extrabold text-[var(--text-primary)]">Notebook is Empty</p>
                <p className="text-xs text-[var(--text-muted)] mt-1 font-semibold">Write down your first note to build your personal knowledge base.</p>
              </div>
              <Link to="/notes">
                <Button variant="secondary" className="inline-flex items-center space-x-1.5 py-1.5 text-xs">
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create Note</span>
                </Button>
              </Link>
            </div>
          )}
        </Card>
      </div>

      {/* ── Academic Profile Spotlight ── */}
      <Card elevation="sm" className="!p-6 md:!p-8 bg-[var(--color-card)] border border-[var(--border-color)] flex flex-col md:flex-row md:items-center justify-between gap-6 hover:border-[var(--color-secondary)]/30 transition-all duration-[var(--transition-medium)]">
        <div className="flex items-start space-x-5">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-[var(--color-accent)] to-[var(--color-secondary)] text-white flex items-center justify-center shrink-0 shadow-lg shadow-[var(--color-accent)]/15">
            <GraduationCap className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center space-x-3 mb-1">
              <h3 className="text-lg font-bold text-[var(--text-primary)]">Academic Profile</h3>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[var(--color-secondary)]/10 text-[var(--color-secondary)] border border-[var(--color-secondary)]/20 shadow-sm">
                Active Student
              </span>
            </div>
            {hasAcademicProfile ? (
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[var(--text-secondary)] mt-2 font-semibold">
                {user?.university && <span className="flex items-center"><span className="mr-1.5">🏛️</span> {user.university}</span>}
                {user?.branch && <span className="flex items-center"><span className="mr-1.5">📘</span> {user.branch}</span>}
                {user?.semester && <span className="flex items-center"><span className="mr-1.5">🗓️</span> Semester {user.semester}</span>}
              </div>
            ) : (
              <p className="text-sm text-[var(--text-secondary)] mt-2 font-medium">
                Configure your university, major, and semester to customize your workspace environment.
              </p>
            )}
          </div>
        </div>

        <Link
          to="/profile"
          className="shrink-0 w-full md:w-auto"
        >
          <Button variant="secondary" className="w-full border-[var(--border-color)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]">
            <User className="w-4 h-4 mr-2" />
            {hasAcademicProfile ? 'Edit Profile' : 'Complete Profile'}
            <ArrowRight className="w-3.5 h-3.5 ml-2 opacity-70" />
          </Button>
        </Link>
      </Card>

      {/* ── Workspace Security Status ── */}
      <Card elevation="sm" className="!p-4 bg-[var(--color-surface)] border border-[var(--border-color)] flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center space-x-4">
          <div className="p-2.5 rounded-xl bg-[var(--color-success)]/10 text-[var(--color-success)] border border-[var(--color-success)]/20 shadow-sm">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-[var(--text-primary)]">Personal Study Session Encrypted</h4>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5 font-medium">
              Your notes, bookmarked resources, and uploaded materials are safely synced and fully private.
            </p>
          </div>
        </div>
        <div className="shrink-0">
          <span className="px-3.5 py-1.5 rounded-full bg-[var(--color-card)] text-[var(--text-primary)] text-xs font-bold border border-[var(--border-color)] shadow-sm">
            Secure Sync Active
          </span>
        </div>
      </Card>
    </div>
  );
};

export default Dashboard;

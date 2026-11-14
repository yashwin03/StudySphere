import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { studyNoteService } from '../services/api';
import StudyNoteEditorModal from '../components/notes/StudyNoteEditorModal';
import SaveNoteModal from '../components/notes/SaveNoteModal';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import {
  FileText,
  Search,
  Plus,
  Trash2,
  Edit3,
  Download,
  Calendar,
  ExternalLink,
  BookOpen,
  AlertTriangle,
  Loader2,
  Pin,
  Tag,
  ArrowUpDown,
  SortAsc,
} from 'lucide-react';

const StudyNotes = () => {
  const navigate = useNavigate();

  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'pinned' | 'resource' | 'general'
  const [sortMode, setSortMode] = useState('updated'); // 'updated' | 'created' | 'az'

  // Modal States
  const [activeNote, setActiveNote] = useState(null);
  const [newNoteModalOpen, setNewNoteModalOpen] = useState(false);

  const fetchNotes = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await studyNoteService.getNotes();
      setNotes(data || []);
    } catch (err) {
      console.error('Failed to fetch study notes:', err);
      const msg = err.response?.data?.detail || 'Unable to load study notes from server.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotes();
  }, []);

  const handleUpdateNoteInState = (updatedNote) => {
    setNotes((prev) =>
      prev.map((n) => (n.id === updatedNote.id ? updatedNote : n))
    );
    if (activeNote && activeNote.id === updatedNote.id) {
      setActiveNote(updatedNote);
    }
  };

  const handleDeleteNoteInState = (noteId) => {
    setNotes((prev) => prev.filter((n) => n.id !== noteId));
    if (activeNote && activeNote.id === noteId) {
      setActiveNote(null);
    }
  };

  const handleExportSingleNoteTxt = (note, e) => {
    if (e) e.stopPropagation();

    const tags = note.tags && note.tags.length ? `Tags: ${note.tags.join(', ')}\n` : '';
    const headerText =
      `==================================================\n` +
      `STUDYSPHERE STUDY NOTE: ${note.title}\n` +
      `Created: ${new Date(note.created_at).toLocaleString()}\n` +
      `Last Updated: ${new Date(note.updated_at).toLocaleString()}\n` +
      (note.resource_id ? `Source Resource ID: #${note.resource_id}\n` : '') +
      tags +
      `==================================================\n\n`;

    const fullText = headerText + note.content;
    const blob = new Blob([fullText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    const filename = `${(note.title || 'study_note')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '_')
      .slice(0, 40)}.txt`;

    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Filter + sort notes
  const filteredNotes = notes
    .filter((note) => {
      if (activeTab === 'pinned' && !note.pinned) return false;
      if (activeTab === 'resource' && !note.resource_id) return false;
      if (activeTab === 'general' && note.resource_id) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchTitle = note.title.toLowerCase().includes(q);
        const matchContent = note.content.toLowerCase().includes(q);
        const matchTags = note.tags && note.tags.some((t) => t.toLowerCase().includes(q));
        return matchTitle || matchContent || matchTags;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortMode === 'updated') {
        return new Date(b.updated_at) - new Date(a.updated_at);
      }
      if (sortMode === 'created') {
        return new Date(b.created_at) - new Date(a.created_at);
      }
      if (sortMode === 'az') {
        return a.title.localeCompare(b.title);
      }
      return 0;
    });

  // Stats
  const pinnedCount = notes.filter((n) => n.pinned).length;
  const resourceLinkedCount = notes.filter((n) => n.resource_id).length;

  const formatDate = (isoStr) => {
    if (!isoStr) return '';
    return new Date(isoStr).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const cycleSort = () => {
    setSortMode((prev) => {
      if (prev === 'updated') return 'created';
      if (prev === 'created') return 'az';
      return 'updated';
    });
  };

  const sortLabels = { updated: 'Recently Updated', created: 'Recently Created', az: 'A → Z' };

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* ── Page Header ── */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-md bg-[var(--color-accent)]/10 border border-[var(--color-accent)]/20 text-[var(--color-accent)] text-xs font-bold uppercase tracking-wider mb-3">
            <FileText className="w-3.5 h-3.5" />
            <span>Personal Knowledge Library</span>
          </div>
          <h1 className="text-3xl md:text-4xl font-extrabold text-[var(--text-primary)] tracking-tight flex items-center space-x-3">
            <span>Study Notes</span>
            <span className="text-xs font-extrabold px-3 py-1 rounded-full bg-[var(--color-card)] text-[var(--text-primary)] border border-[var(--border-color)] shadow-sm">
              {notes.length} {notes.length === 1 ? 'Note' : 'Notes'}
            </span>
          </h1>
          <p className="text-[var(--text-secondary)] text-sm font-semibold mt-2">
            Write, pin, tag, and organize personal notes linked to your textbooks.
          </p>
        </div>

        <Button
          onClick={() => setNewNoteModalOpen(true)}
          id="btn-create-new-note"
          className="self-start md:self-auto shadow-md"
        >
          <Plus className="w-4 h-4 mr-2" />
          New Study Note
        </Button>
      </div>

      {/* ── Stats Bar ── */}
      {!loading && notes.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: 'Total Notes', value: notes.length, color: 'var(--text-primary)' },
            { label: 'Pinned', value: pinnedCount, color: 'var(--color-warning)' },
            { label: 'Resource Linked', value: resourceLinkedCount, color: 'var(--color-secondary)' },
            { label: 'General', value: notes.length - resourceLinkedCount, color: 'var(--color-success)' },
          ].map(({ label, value, color }) => (
            <Card
              key={label}
              elevation="sm"
              className="!p-5 bg-[var(--color-card)] border border-[var(--border-color)] hover:border-[var(--color-accent)]/40 transition-colors duration-[var(--transition-fast)]"
            >
              <p className="text-3xl font-extrabold" style={{ color }}>
                {value}
              </p>
              <p className="text-xs font-bold text-[var(--text-secondary)] mt-1.5">{label}</p>
            </Card>
          ))}
        </div>
      )}

      {/* ── Controls: Search, Tabs, Sort ── */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 bg-[var(--color-card)] p-2 rounded-2xl border border-[var(--border-color)] shadow-sm">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-5 h-5 text-[var(--text-muted)] absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search notes by title, content, or tag..."
            className="w-full rounded-xl bg-transparent focus:bg-[var(--bg-app)] border border-transparent focus:border-[var(--color-accent)]/30 text-[var(--text-primary)] placeholder-[var(--text-muted)] text-sm font-semibold pl-11 pr-4 py-3 outline-none transition"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Tab Filters */}
          <div className="inline-flex p-1 rounded-xl bg-[var(--bg-app)] border border-[var(--border-color)] self-start md:self-auto">
            {[
              { key: 'all', label: `All (${notes.length})` },
              { key: 'pinned', label: `Pinned (${pinnedCount})` },
              { key: 'resource', label: `Linked (${resourceLinkedCount})` },
              { key: 'general', label: `General (${notes.length - resourceLinkedCount})` },
            ].map(({ key, label }) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`px-3 py-1.5 rounded-lg text-sm font-bold transition-all ${
                  activeTab === key
                    ? 'bg-[var(--color-primary)] text-white shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Sort Toggle */}
          <Button
            variant="secondary"
            onClick={cycleSort}
            className="bg-[var(--bg-app)] border-[var(--border-color)] shadow-none hover:bg-[var(--color-surface)] px-3 text-xs"
            title="Change sort order"
          >
            <SortAsc className="w-4 h-4 mr-1.5 text-[var(--text-muted)]" />
            {sortLabels[sortMode]}
          </Button>
        </div>
      </div>

      {/* ── Main Notes Display ── */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <Card key={n} className="!p-6 space-y-4 border border-[var(--border-color)] bg-[var(--color-card)]/40">
              <div className="h-5 w-3/4 bg-[var(--color-surface)] rounded-lg"></div>
              <div className="space-y-2">
                <div className="h-3 w-full bg-[var(--color-surface)] rounded"></div>
                <div className="h-3 w-5/6 bg-[var(--color-surface)] rounded"></div>
                <div className="h-3 w-4/6 bg-[var(--color-surface)] rounded"></div>
              </div>
              <div className="h-4 w-1/3 bg-[var(--color-surface)] rounded"></div>
            </Card>
          ))}
        </div>
      ) : error ? (
        <div className="p-8 rounded-3xl bg-[var(--color-danger)]/5 border border-[var(--color-danger)]/20 text-center space-y-4">
          <AlertTriangle className="w-8 h-8 text-[var(--color-danger)] mx-auto" />
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-[var(--text-primary)]">Unable to load Study Notes</h3>
            <p className="text-[var(--text-secondary)] text-sm">{error}</p>
          </div>
          <Button
            onClick={fetchNotes}
            variant="secondary"
          >
            Retry Loading
          </Button>
        </div>
      ) : filteredNotes.length === 0 ? (
        <div className="p-16 rounded-3xl bg-[var(--color-card)]/40 border border-[var(--border-color)] text-center space-y-5 shadow-xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-[var(--color-accent)]/5 rounded-full blur-2xl"></div>
          <div className="w-20 h-20 rounded-3xl bg-[var(--color-accent)]/10 text-[var(--color-accent)] flex items-center justify-center mx-auto border border-[var(--color-accent)]/20 shadow-md">
            <FileText className="w-10 h-10 animate-pulse" />
          </div>
          <div className="space-y-2 max-w-md mx-auto">
            <h3 className="text-xl font-extrabold text-white">Your knowledge library is waiting.</h3>
            <p className="text-[var(--text-secondary)] text-sm leading-relaxed font-semibold">
              {searchQuery
                ? `No notes match "${searchQuery}". Try a different search query.`
                : activeTab === 'pinned'
                ? 'You have no pinned notes. Open a note and pin it to see it here.'
                : 'Capture ideas, save study prompts, and build your personal academic knowledge base.'}
            </p>
          </div>
          {!searchQuery && (
            <Button
              onClick={() => setNewNoteModalOpen(true)}
              className="shadow-md bg-gradient-to-r from-[var(--color-accent)] to-[var(--color-accent-hover)] text-white"
            >
              <Plus className="w-4 h-4 mr-2" />
              Create Your First Note
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredNotes.map((note) => (
            <Card
              key={note.id}
              onClick={() => setActiveNote(note)}
              className="group !p-6 flex flex-col justify-between space-y-4 cursor-pointer border border-[var(--border-color)] hover:border-[var(--color-accent)]/55 transition-all duration-[var(--transition-medium)] hover:-translate-y-1 relative shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-elevated)]"
            >
              {/* Pin indicator */}
              {note.pinned && (
                <div className="absolute top-4 right-4 z-10">
                  <Pin className="w-4 h-4 text-[var(--color-warning)] fill-[var(--color-warning)]" />
                </div>
              )}

              <div className="space-y-3">
                {/* Note Header */}
                <div className="flex items-center justify-between text-[11px] font-bold text-[var(--text-muted)] pr-5">
                  <span className="flex items-center space-x-1.5">
                    <Calendar className="w-3.5 h-3.5 opacity-70" />
                    <span>{formatDate(note.updated_at)}</span>
                  </span>
                </div>

                {/* Title */}
                <h3 className="text-base font-extrabold text-[var(--text-primary)] group-hover:text-[var(--color-accent)] transition-colors line-clamp-2 leading-snug">
                  {note.title}
                </h3>

                {/* Content Snippet */}
                <p className="text-[var(--text-secondary)] text-xs font-semibold leading-relaxed line-clamp-3">
                  {note.content}
                </p>

                {/* Tags */}
                {note.tags && note.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {note.tags.slice(0, 3).map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-md bg-[var(--color-accent)]/10 border border-[var(--color-accent)]/20 text-[var(--color-accent)] text-[10px] font-bold uppercase tracking-wide"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSearchQuery(tag);
                        }}
                      >
                        <Tag className="w-3 h-3" />
                        <span>{tag}</span>
                      </span>
                    ))}
                    {note.tags.length > 3 && (
                      <span className="text-[10px] font-semibold text-[var(--text-muted)] px-1 py-1">+{note.tags.length - 3}</span>
                    )}
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="pt-4 border-t border-[var(--border-color)] flex items-center justify-between mt-auto">
                {note.resource_id ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(`/resources/${note.resource_id}`);
                    }}
                    className="inline-flex items-center space-x-1.5 text-[11px] font-extrabold text-[var(--color-secondary)] hover:text-[var(--color-secondary)]/80 transition-colors"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Resource #{note.resource_id}</span>
                  </button>
                ) : (
                  <span className="text-[11px] font-bold text-[var(--text-muted)] italic">Standalone Note</span>
                )}

                <div className="flex items-center space-x-1">
                  <button
                    type="button"
                    onClick={(e) => handleExportSingleNoteTxt(note, e)}
                    className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--color-surface-hover)] transition-colors"
                    title="Export TXT File"
                  >
                    <Download className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveNote(note);
                    }}
                    className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--color-surface-hover)] transition-colors"
                    title="Edit Note"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* ── Modals ── */}
      <StudyNoteEditorModal
        isOpen={!!activeNote}
        onClose={() => setActiveNote(null)}
        note={activeNote}
        onUpdate={handleUpdateNoteInState}
        onDelete={handleDeleteNoteInState}
      />

      <SaveNoteModal
        isOpen={newNoteModalOpen}
        onClose={() => setNewNoteModalOpen(false)}
        initialTitle=""
        initialContent=""
        onSuccess={() => fetchNotes()}
      />
    </div>
  );
};

export default StudyNotes;

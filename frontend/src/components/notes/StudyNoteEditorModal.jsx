import React, { useState, useEffect, useRef } from 'react';
import { studyNoteService } from '../../services/api';
import {
  FileText,
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Download,
  Trash2,
  Edit3,
  Calendar,
  ExternalLink,
  Pin,
  Tag,
  Clock,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Button from '../ui/Button';

const AUTOSAVE_DELAY_MS = 2000;

const parseTags = (input) =>
  input
    .split(',')
    .map((t) => t.trim())
    .filter((t) => t.length > 0);

const formatTagsForInput = (tags) => {
  if (!tags || !Array.isArray(tags)) return '';
  return tags.join(', ');
};

const SaveStatusBadge = ({ isEditing, saveStatus }) => {
  if (!isEditing) return null;
  if (saveStatus === 'saving') {
    return (
      <span className="flex items-center space-x-1 text-[11px] text-[var(--text-muted)] font-bold">
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
        <span>Saving…</span>
      </span>
    );
  }
  if (saveStatus === 'unsaved') {
    return (
      <span className="flex items-center space-x-1 text-[11px] text-[var(--color-warning)] font-bold">
        <Clock className="w-3.5 h-3.5" />
        <span>Unsaved changes</span>
      </span>
    );
  }
  return (
    <span className="flex items-center space-x-1 text-[11px] text-[var(--color-success)] font-bold">
      <CheckCircle2 className="w-3.5 h-3.5" />
      <span>Saved</span>
    </span>
  );
};

const StudyNoteEditorModal = ({
  isOpen,
  onClose,
  note,
  onUpdate,
  onDelete,
}) => {
  const navigate = useNavigate();

  // Track the current note ID being edited to synchronize state during render without cascading effects
  const [prevNoteId, setPrevNoteId] = useState(note?.id);
  const [prevNoteUpdatedAt, setPrevNoteUpdatedAt] = useState(note?.updated_at);

  const [title, setTitle] = useState(note?.title || '');
  const [content, setContent] = useState(note?.content || '');
  const [tagsInput, setTagsInput] = useState(formatTagsForInput(note?.tags));
  const [pinned, setPinned] = useState(Boolean(note?.pinned));
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);
  const [saveStatus, setSaveStatus] = useState('saved'); // 'saved' | 'unsaved' | 'saving'

  const autosaveTimerRef = useRef(null);
  const isDirtyRef = useRef(false);

  // If the active note changes (or is refreshed), sync state directly during render
  if (note && (note.id !== prevNoteId || note.updated_at !== prevNoteUpdatedAt)) {
    setPrevNoteId(note.id);
    setPrevNoteUpdatedAt(note.updated_at);
    setTitle(note.title || '');
    setContent(note.content || '');
    setTagsInput(formatTagsForInput(note.tags));
    setPinned(Boolean(note.pinned));
    setIsEditing(false);
    setConfirmDelete(false);
    setError(null);
    setSuccessMsg(null);
    setSaveStatus('saved');
  }

  // Reset dirty flag and cleanup autosave timer on unmount / note switch
  useEffect(() => {
    isDirtyRef.current = false;
    return () => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    };
  }, [note?.id]);

  if (!isOpen || !note) return null;

  const doSave = async (titleVal, contentVal, tagsVal, pinnedVal) => {
    if (!contentVal.trim()) return;
    setSaveStatus('saving');
    try {
      const updated = await studyNoteService.updateNote(note.id, {
        title: titleVal.trim() || null,
        content: contentVal.trim(),
        pinned: pinnedVal,
        tags: tagsVal.trim() ? parseTags(tagsVal) : [],
      });
      setSaveStatus('saved');
      isDirtyRef.current = false;
      if (onUpdate) onUpdate(updated);
    } catch (err) {
      setSaveStatus('unsaved');
      console.error('Autosave failed:', err);
    }
  };

  const scheduleAutosave = (titleVal, contentVal, tagsVal, pinnedVal) => {
    isDirtyRef.current = true;
    setSaveStatus('unsaved');
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = setTimeout(() => {
      doSave(titleVal, contentVal, tagsVal, pinnedVal);
    }, AUTOSAVE_DELAY_MS);
  };

  const handleTitleChange = (e) => {
    setTitle(e.target.value);
    if (isEditing) scheduleAutosave(e.target.value, content, tagsInput, pinned);
  };

  const handleContentChange = (e) => {
    setContent(e.target.value);
    if (isEditing) scheduleAutosave(title, e.target.value, tagsInput, pinned);
  };

  const handleTagsChange = (e) => {
    setTagsInput(e.target.value);
    if (isEditing) scheduleAutosave(title, content, e.target.value, pinned);
  };

  const handlePinToggle = async () => {
    const nextPinned = !pinned;
    setPinned(nextPinned);
    if (isEditing) {
      scheduleAutosave(title, content, tagsInput, nextPinned);
    } else {
      try {
        const updated = await studyNoteService.updateNote(note.id, { pinned: nextPinned });
        if (onUpdate) onUpdate(updated);
      } catch (err) {
        setPinned(!nextPinned); // rollback
        console.error('Pin toggle failed:', err);
      }
    }
  };

  const handleManualSave = async () => {
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    setLoading(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const updated = await studyNoteService.updateNote(note.id, {
        title: title.trim() || null,
        content: content.trim(),
        pinned,
        tags: tagsInput.trim() ? parseTags(tagsInput) : [],
      });

      setSuccessMsg('Note saved!');
      setIsEditing(false);
      setSaveStatus('saved');
      isDirtyRef.current = false;
      if (onUpdate) onUpdate(updated);
      setTimeout(() => setSuccessMsg(null), 2000);
    } catch (err) {
      console.error('Failed to update note:', err);
      const detail = err.response?.data?.detail;
      setError(typeof detail === 'string' ? detail : 'Failed to update note.');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }

    setDeleting(true);
    setError(null);

    try {
      await studyNoteService.deleteNote(note.id);
      if (onDelete) onDelete(note.id);
      onClose();
    } catch (err) {
      console.error('Failed to delete note:', err);
      setError('Failed to delete study note.');
    } finally {
      setDeleting(false);
    }
  };

  const handleClose = () => {
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    if (isDirtyRef.current && isEditing) {
      doSave(title, content, tagsInput, pinned);
    }
    onClose();
  };

  const handleExportTxt = () => {
    const tags = parseTags(tagsInput);
    const headerText =
      `==================================================\n` +
      `STUDYSPHERE STUDY NOTE: ${note.title}\n` +
      `Created: ${new Date(note.created_at).toLocaleString()}\n` +
      `Last Updated: ${new Date(note.updated_at).toLocaleString()}\n` +
      (note.resource_id ? `Source Resource ID: #${note.resource_id}\n` : '') +
      (tags.length ? `Tags: ${tags.join(', ')}\n` : '') +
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

  const formatDate = (isoStr) => {
    if (!isoStr) return '';
    return new Date(isoStr).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fadeIn">
      <div className="absolute inset-0 bg-[var(--color-overlay)] backdrop-blur-sm" aria-hidden="true" />
      <div className="glass-modal relative w-full max-w-2xl rounded-3xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="p-6 border-b border-[var(--border-color)] bg-[var(--color-surface)]/60 flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[var(--color-accent)]/10 to-[var(--color-secondary)]/10 border border-[var(--color-accent)]/20 text-[var(--color-accent)] flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                <span className="text-xs font-extrabold text-[var(--text-primary)] uppercase tracking-wider">
                  Study Note #{note.id}
                </span>
                {pinned && (
                  <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded bg-[var(--color-warning)]/10 border border-[var(--color-warning)]/20 text-[var(--color-warning)] text-[10px] font-bold">
                    <Pin className="w-2.5 h-2.5 fill-[var(--color-warning)]" />
                    <span>Pinned</span>
                  </span>
                )}
              </div>
              <p className="text-[10px] text-[var(--text-muted)] mt-1 flex items-center space-x-1 font-bold">
                <Calendar className="w-3 h-3 text-[var(--text-muted)]" />
                <span>Updated {formatDate(note.updated_at)}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3.5">
            <SaveStatusBadge isEditing={isEditing} saveStatus={saveStatus} />
            <Button
              variant="secondary"
              onClick={handleExportTxt}
              className="py-1.5 px-3 text-xs shadow-sm border-[var(--border-color)] hover:border-[var(--color-secondary)] hover:text-[var(--color-secondary)]"
              title="Download as TXT file"
            >
              <Download className="w-3.5 h-3.5 mr-1 text-[var(--color-secondary)]" />
              Export TXT
            </Button>
            <button
              onClick={handleClose}
              className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--color-surface-hover)] transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1 bg-[var(--color-card)]">
          {error && (
            <div className="p-4 rounded-xl bg-[var(--color-danger)]/10 border border-[var(--color-danger)]/25 flex items-start space-x-3 text-[var(--color-danger)] text-xs font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-4 rounded-xl bg-[var(--color-success)]/10 border border-[var(--color-success)]/25 flex items-center space-x-2 text-[var(--color-success)] text-xs font-extrabold shadow-sm">
              <CheckCircle2 className="w-4 h-4" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Associated Resource Link */}
          {note.resource_id && (
            <div className="p-3.5 rounded-xl bg-[var(--color-surface)] border border-[var(--border-color)] flex items-center justify-between shadow-sm">
              <span className="text-xs font-bold text-[var(--text-secondary)]">
                Linked to Resource #{note.resource_id}
              </span>
              <button
                type="button"
                onClick={() => {
                  handleClose();
                  navigate(`/resources/${note.resource_id}`);
                }}
                className="inline-flex items-center space-x-1.5 text-xs font-extrabold text-[var(--color-secondary)] hover:text-[var(--color-secondary)]/80 transition"
              >
                <span>View Resource</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Title Editor */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider block">
                Title
              </label>
              {!isEditing && (
                <button
                  onClick={() => setIsEditing(true)}
                  className="text-xs text-[var(--color-accent)] hover:text-[var(--color-accent)]/80 font-bold inline-flex items-center space-x-1"
                >
                  <Edit3 className="w-3 h-3" />
                  <span>Edit Note</span>
                </button>
              )}
            </div>

            {isEditing ? (
              <input
                type="text"
                value={title}
                onChange={handleTitleChange}
                className="w-full rounded-xl bg-white/45 border border-[var(--border-color)] focus:border-[var(--color-accent)] focus:ring-1 focus:ring-[var(--color-accent)] text-[var(--text-primary)] font-extrabold text-base px-4 py-2.5 outline-none transition"
              />
            ) : (
              <h2 className="text-xl font-extrabold text-[var(--text-primary)] tracking-tight">
                {note.title}
              </h2>
            )}
          </div>

          {/* Tags Field (edit mode only) */}
          {isEditing && (
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider flex items-center space-x-1.5">
                <Tag className="w-3.5 h-3.5" />
                <span>Tags</span>
                <span className="text-[var(--text-muted)] font-bold normal-case">(comma-separated)</span>
              </label>
              <input
                type="text"
                value={tagsInput}
                onChange={handleTagsChange}
                placeholder="e.g. DBMS, Exam Prep, Chapter 4"
                className="w-full rounded-xl bg-white/45 border border-[var(--border-color)] focus:border-[var(--color-accent)] focus:ring-1 focus:ring-[var(--color-accent)] text-[var(--text-primary)] placeholder-[var(--text-muted)] text-sm font-semibold px-4 py-2.5 outline-none transition"
              />
            </div>
          )}

          {/* Tags Display (view mode) */}
          {!isEditing && note.tags && note.tags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {note.tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-md bg-[var(--color-accent)]/10 border border-[var(--color-accent)]/20 text-[var(--color-accent)] text-[10px] font-bold uppercase tracking-wide"
                >
                  <Tag className="w-2.5 h-2.5" />
                  <span>{tag}</span>
                </span>
              ))}
            </div>
          )}

          {/* Content Editor / Display */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider block">
                Content
              </label>
              {isEditing && (
                <span className="text-[10px] text-[var(--text-muted)] font-bold">
                  {wordCount} words · {content.length} chars
                </span>
              )}
            </div>
            {isEditing ? (
              <textarea
                value={content}
                onChange={handleContentChange}
                rows={12}
                className="w-full rounded-2xl bg-white/45 border border-[var(--border-color)] focus:border-[var(--color-accent)] focus:ring-1 focus:ring-[var(--color-accent)] text-[var(--text-secondary)] text-sm p-4 outline-none resize-none font-medium leading-relaxed"
              />
            ) : (
              <div className="p-5 rounded-2xl bg-white/50 border border-[var(--border-color)] text-[var(--text-secondary)] text-sm leading-relaxed whitespace-pre-line font-medium">
                {note.content}
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-6 border-t border-[var(--border-color)] bg-[var(--color-surface)]/60 flex items-center justify-between shrink-0">
          {/* Left: Delete + Pin */}
          <div className="flex items-center space-x-2">
            {confirmDelete ? (
              <div className="flex items-center space-x-2">
                <span className="text-xs text-[var(--color-danger)] font-bold">Confirm delete?</span>
                <button
                  onClick={handleDelete}
                  disabled={deleting}
                  className="px-3.5 py-2 rounded-xl bg-[var(--color-danger)] hover:bg-[var(--color-danger)]/80 text-white text-xs font-bold transition"
                >
                  {deleting ? 'Deleting...' : 'Yes, Delete'}
                </button>
                <button
                  onClick={() => setConfirmDelete(false)}
                  className="px-3.5 py-2 rounded-xl bg-white/60 text-[var(--text-secondary)] text-xs font-bold hover:bg-white/75"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleDelete}
                className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-[var(--color-danger)]/10 hover:bg-[var(--color-danger)]/20 text-[var(--color-danger)] border border-[var(--color-danger)]/30 text-xs font-bold transition active:scale-95"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            )}

            <button
              type="button"
              onClick={handlePinToggle}
              className={`inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold transition active:scale-95 ${
                pinned
                  ? 'bg-[var(--color-warning)]/10 border-[var(--color-warning)]/30 text-[var(--color-warning)] hover:bg-[var(--color-warning)]/20'
                  : 'bg-white/60 border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
              }`}
            >
              <Pin className={`w-3.5 h-3.5 ${pinned ? 'fill-[var(--color-warning)]' : ''}`} />
              <span>{pinned ? 'Unpin' : 'Pin'}</span>
            </button>
          </div>

          {/* Right: Save / Close */}
          <div className="flex items-center space-x-3">
            {isEditing && (
              <button
                type="button"
                onClick={() => {
                  setIsEditing(false);
                  setTitle(note.title);
                  setContent(note.content);
                  setTagsInput(formatTagsForInput(note.tags));
                  setSaveStatus('saved');
                  isDirtyRef.current = false;
                  if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
                }}
                className="px-4 py-2 rounded-xl bg-white/60 hover:bg-white/75 text-[var(--text-secondary)] text-xs font-bold transition"
              >
                Cancel Edit
              </button>
            )}

            {isEditing ? (
              <Button
                type="button"
                onClick={handleManualSave}
                disabled={loading || !content.trim()}
                className="shadow-md bg-[var(--color-primary)] hover:bg-black text-white"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <span>Save Changes</span>
                )}
              </Button>
            ) : (
              <button
                type="button"
                onClick={handleClose}
                className="px-5 py-2 rounded-xl bg-white/60 hover:bg-white/75 text-[var(--text-primary)] text-xs font-bold transition"
              >
                Close
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default StudyNoteEditorModal;

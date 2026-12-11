import React, { useState, useEffect } from 'react';
import { studyNoteService } from '../../services/api';
import { BookmarkPlus, X, Loader2, CheckCircle2, AlertCircle, Pin, Tag } from 'lucide-react';
import Button from '../ui/Button';

const SaveNoteModal = ({
  isOpen,
  onClose,
  initialTitle = '',
  initialContent = '',
  conversationId = null,
  resourceId = null,
  prefilledResourceId = null,  // new: pre-link to a resource without conversationId
  onSuccess,
}) => {
  const [title, setTitle] = useState(initialTitle);
  const [content, setContent] = useState(initialContent);
  const [tagsInput, setTagsInput] = useState('');
  const [pinned, setPinned] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState(null);

  // Reset when modal opens with new props
  useEffect(() => {
    if (isOpen) {
      setTitle(initialTitle);
      setContent(initialContent);
      setTagsInput('');
      setPinned(false);
      setSaved(false);
      setError(null);
    }
  }, [isOpen, initialTitle, initialContent]);

  if (!isOpen) return null;

  const effectiveResourceId = prefilledResourceId || resourceId;

  const parseTags = (input) => {
    return input
      .split(',')
      .map((t) => t.trim())
      .filter((t) => t.length > 0);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!content.trim() || loading) return;

    setLoading(true);
    setError(null);

    try {
      const newNote = await studyNoteService.createNote({
        title: title.trim() || null,
        content: content.trim(),
        conversation_id: conversationId ? Number(conversationId) : null,
        resource_id: effectiveResourceId ? Number(effectiveResourceId) : null,
        pinned,
        tags: tagsInput.trim() ? parseTags(tagsInput) : null,
      });

      setSaved(true);
      if (onSuccess) onSuccess(newNote);

      setTimeout(() => {
        setSaved(false);
        onClose();
      }, 1200);
    } catch (err) {
      console.error('Failed to save study note:', err);
      const detail = err.response?.data?.detail;
      setError(
        typeof detail === 'string'
          ? detail
          : 'Unable to save study note. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fadeIn">
      <div className="absolute inset-0 bg-[var(--color-overlay)] backdrop-blur-sm" aria-hidden="true" />
      <div className="glass-modal relative w-full max-w-xl rounded-3xl overflow-hidden">
        {/* Modal Header */}
        <div className="p-6 border-b border-[var(--border-color)] bg-[var(--color-surface)]/60 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[var(--color-accent)]/10 to-[var(--color-secondary)]/10 border border-[var(--color-accent)]/20 text-[var(--color-accent)] flex items-center justify-center shrink-0">
              <BookmarkPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[var(--text-primary)]">Create Study Note</h3>
              <p className="text-[10px] font-bold text-[var(--text-muted)] mt-0.5">
                {effectiveResourceId
                  ? `Linked to Resource #${effectiveResourceId}`
                  : 'Save a note to your personal library.'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={loading}
            className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--color-surface-hover)] transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="p-4 rounded-xl bg-[var(--color-danger)]/10 border border-[var(--color-danger)]/25 flex items-start space-x-3 text-[var(--color-danger)] text-xs font-semibold">
              <AlertCircle className="w-4 h-4 text-[var(--color-danger)] shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {saved && (
            <div className="p-4 rounded-xl bg-[var(--color-success)]/10 border border-[var(--color-success)]/25 flex items-center space-x-2 text-[var(--color-success)] text-xs font-extrabold shadow-sm animate-pulse">
              <CheckCircle2 className="w-4 h-4 text-[var(--color-success)]" />
              <span>Study Note saved to your library!</span>
            </div>
          )}

          {/* Title Field */}
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider block">
              Note Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Database Normalization 3NF"
              className="w-full rounded-xl bg-white/45 border border-[var(--border-color)] text-[var(--text-primary)] placeholder-[var(--text-muted)] text-sm font-semibold px-4 py-3 outline-none focus:border-[var(--color-accent)] focus:ring-1 focus:ring-[var(--color-accent)] transition"
            />
          </div>

          {/* Content Field */}
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider block">
              Note Content <span className="text-[var(--color-danger)]">*</span>
            </label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={7}
              required
              placeholder="Write your study notes here..."
              className="w-full rounded-xl bg-white/45 border border-[var(--border-color)] text-[var(--text-secondary)] placeholder-[var(--text-muted)] text-sm p-4 outline-none focus:border-[var(--color-accent)] focus:ring-1 focus:ring-[var(--color-accent)] transition resize-none font-medium"
            />
            <p className="text-[10px] font-bold text-[var(--text-muted)] text-right">{content.length} chars</p>
          </div>

          {/* Tags Field */}
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider flex items-center space-x-1.5">
              <Tag className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              <span>Tags</span>
              <span className="text-[var(--text-muted)] font-bold normal-case">(comma-separated, optional)</span>
            </label>
            <input
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="e.g. DBMS, Exam Prep, Semester 5"
              className="w-full rounded-xl bg-white/45 border border-[var(--border-color)] text-[var(--text-primary)] placeholder-[var(--text-muted)] text-sm font-semibold px-4 py-2.5 outline-none focus:border-[var(--color-accent)] focus:ring-1 focus:ring-[var(--color-accent)] transition"
            />
          </div>

          {/* Pin Toggle */}
          <div className="flex items-center space-x-3">
            <button
              type="button"
              onClick={() => setPinned(!pinned)}
              className={`flex items-center space-x-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
                pinned
                  ? 'bg-[var(--color-warning)]/10 border-[var(--color-warning)]/30 text-[var(--color-warning)]'
                  : 'bg-white/60 border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
              }`}
            >
              <Pin className={`w-3.5 h-3.5 ${pinned ? 'fill-[var(--color-warning)]' : ''}`} />
              <span>{pinned ? 'Pinned' : 'Pin this note'}</span>
            </button>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end space-x-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2.5 rounded-xl bg-white/60 hover:bg-white/75 text-[var(--text-secondary)] text-xs font-bold transition"
            >
              Cancel
            </button>

            <Button
              type="submit"
              disabled={loading || !content.trim() || saved}
              className="shadow-md bg-[var(--color-primary)] hover:bg-black text-white"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : saved ? (
                <>
                  <CheckCircle2 className="w-4 h-4 mr-2 text-white" />
                  <span>Saved</span>
                </>
              ) : (
                <>
                  <BookmarkPlus className="w-4 h-4 mr-2" />
                  <span>Save Note</span>
                </>
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default SaveNoteModal;

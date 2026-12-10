import React, { useState, useEffect } from 'react';
import { collectionService } from '../../services/api';
import {
  FolderPlus,
  X,
  Check,
  Plus,
  Loader2,
  FolderKanban,
  AlertCircle,
} from 'lucide-react';

const AddToCollectionModal = ({ isOpen, onClose, resourceId, resourceTitle }) => {
  const [collections, setCollections] = useState([]);
  const [memberCollectionIds, setMemberCollectionIds] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [togglingId, setTogglingId] = useState(null);
  const [error, setError] = useState(null);

  // New collection form inline state
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!isOpen || !resourceId) return;

    let active = true;
    const fetchData = async () => {
      setLoading(true);
      setError(null);
      try {
        const [cols, memberships] = await Promise.all([
          collectionService.getCollections(),
          collectionService.getResourceMemberships(resourceId),
        ]);
        if (active) {
          setCollections(Array.isArray(cols) ? cols : []);
          setMemberCollectionIds(
            new Set(Array.isArray(memberships?.collection_ids) ? memberships.collection_ids : [])
          );
        }
      } catch (err) {
        console.error('Failed to load collections for modal:', err);
        if (active) setError('Failed to load your collections.');
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchData();
    return () => {
      active = false;
    };
  }, [isOpen, resourceId]);

  if (!isOpen) return null;

  const handleToggleMembership = async (collectionId) => {
    if (togglingId) return;
    setTogglingId(collectionId);
    const isMember = memberCollectionIds.has(collectionId);

    // Optimistic toggle
    setMemberCollectionIds((prev) => {
      const next = new Set(prev);
      if (isMember) next.delete(collectionId);
      else next.add(collectionId);
      return next;
    });

    try {
      if (isMember) {
        await collectionService.removeResourceFromCollection(collectionId, resourceId);
      } else {
        await collectionService.addResourceToCollection(collectionId, resourceId);
      }
    } catch (err) {
      console.error('Failed to update collection item:', err);
      // Rollback
      setMemberCollectionIds((prev) => {
        const next = new Set(prev);
        if (isMember) next.add(collectionId);
        else next.delete(collectionId);
        return next;
      });
    } finally {
      setTogglingId(null);
    }
  };

  const handleCreateCollection = async (e) => {
    e.preventDefault();
    if (!newTitle.trim() || creating) return;

    setCreating(true);
    setError(null);
    try {
      const col = await collectionService.createCollection({
        title: newTitle.trim(),
        description: newDescription.trim() || null,
      });

      // Automatically add the resource to the newly created collection
      await collectionService.addResourceToCollection(col.id, resourceId);

      setCollections((prev) => [col, ...prev]);
      setMemberCollectionIds((prev) => new Set([...prev, col.id]));

      setNewTitle('');
      setNewDescription('');
      setShowCreateForm(false);
    } catch (err) {
      console.error('Failed to create collection:', err);
      setError(err.response?.data?.detail || 'Failed to create collection.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in">
      <div className="absolute inset-0 bg-[var(--color-overlay)] backdrop-blur-sm" aria-hidden="true" />
      <div className="glass-modal relative w-full max-w-md rounded-3xl overflow-hidden flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="p-6 border-b border-[var(--border-color)] flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 rounded-xl bg-[var(--color-accent)]/10 text-[var(--color-accent)] border border-[var(--color-accent)]/20">
              <FolderPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[var(--text-primary)] leading-tight">Add to Collection</h3>
              <p className="text-xs text-[var(--text-muted)] truncate max-w-[220px]">
                {resourceTitle || `Resource #${resourceId}`}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-white/60 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-4 overflow-y-auto flex-1">
          {error && (
            <div className="p-3 rounded-xl bg-[var(--color-danger)]/10 border border-[var(--color-danger)]/20 text-[var(--color-danger)] text-xs flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {loading ? (
            <div className="py-8 text-center text-[var(--text-muted)] space-y-2">
              <Loader2 className="w-6 h-6 animate-spin mx-auto text-[var(--color-accent)]" />
              <p className="text-xs">Loading collections…</p>
            </div>
          ) : (
            <>
              {/* Collection Checklist */}
              {collections.length === 0 && !showCreateForm ? (
                <div className="py-6 text-center space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-white/60 text-[var(--text-muted)] flex items-center justify-center mx-auto">
                    <FolderKanban className="w-6 h-6" />
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">You have no collections yet.</p>
                  <button
                    onClick={() => setShowCreateForm(true)}
                    className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-[var(--color-accent)] hover:bg-[var(--color-accent)] text-white text-xs font-semibold transition"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Create Your First Collection</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {collections.map((col) => {
                    const isMember = memberCollectionIds.has(col.id);
                    const isToggling = togglingId === col.id;

                    return (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() => handleToggleMembership(col.id)}
                        disabled={isToggling}
                        className={`w-full flex items-center justify-between p-3.5 rounded-2xl border text-left transition ${
                          isMember
                            ? 'bg-[var(--color-accent)]/10 border-[var(--color-accent)]/30 text-[var(--text-primary)]'
                            : 'bg-white/40 border-[var(--border-color)] text-[var(--text-secondary)] hover:border-[var(--border-color)] hover:bg-white/60'
                        } ${isToggling ? 'opacity-50' : ''}`}
                      >
                        <div className="min-w-0 pr-3">
                          <h4 className="text-xs font-bold text-[var(--text-primary)] truncate">{col.title}</h4>
                          {col.description && (
                            <p className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                              {col.description}
                            </p>
                          )}
                        </div>

                        <div
                          className={`w-5 h-5 rounded-lg flex items-center justify-center border transition shrink-0 ${
                            isMember
                              ? 'bg-[var(--color-accent)] border-[var(--color-accent)] text-white'
                              : 'border-[var(--border-color)] bg-white/60'
                          }`}
                        >
                          {isMember && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Inline Create Collection Form Toggle */}
              {!showCreateForm && collections.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowCreateForm(true)}
                  className="w-full py-2.5 rounded-2xl border border-dashed border-[var(--border-color)] hover:border-[var(--color-accent)]/50 text-[var(--text-muted)] hover:text-[var(--color-accent)] text-xs font-semibold flex items-center justify-center space-x-2 transition"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create New Collection</span>
                </button>
              )}

              {/* Create Collection Form */}
              {showCreateForm && (
                <form
                  onSubmit={handleCreateCollection}
                  className="p-4 rounded-2xl bg-white/45 border border-[var(--border-color)] space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[var(--text-primary)]">New Collection</span>
                    <button
                      type="button"
                      onClick={() => setShowCreateForm(false)}
                      className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      Cancel
                    </button>
                  </div>

                  <input
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Collection title (e.g. Midterm Prep)"
                    required
                    className="w-full px-3 py-2 rounded-xl bg-white/50 border border-[var(--border-color)] text-[var(--text-primary)] text-xs placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--color-accent)]"
                  />

                  <textarea
                    value={newDescription}
                    onChange={(e) => setNewDescription(e.target.value)}
                    placeholder="Description (optional)"
                    rows={2}
                    className="w-full px-3 py-2 rounded-xl bg-white/50 border border-[var(--border-color)] text-[var(--text-primary)] text-xs placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--color-accent)] resize-none"
                  />

                  <button
                    type="submit"
                    disabled={creating || !newTitle.trim()}
                    className="w-full py-2 rounded-xl bg-[var(--color-accent)] hover:bg-[var(--color-accent)] text-white text-xs font-bold transition disabled:opacity-50 flex items-center justify-center space-x-2"
                  >
                    {creating ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        <Plus className="w-4 h-4" />
                        <span>Create & Add Resource</span>
                      </>
                    )}
                  </button>
                </form>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-[var(--border-color)] bg-white/45 flex justify-end shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-white/60 hover:bg-white/75 text-[var(--text-secondary)] text-xs font-semibold transition"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

export default AddToCollectionModal;

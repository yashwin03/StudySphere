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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="p-6 border-b border-slate-800/80 flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              <FolderPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white leading-tight">Add to Collection</h3>
              <p className="text-xs text-slate-400 truncate max-w-[220px]">
                {resourceTitle || `Resource #${resourceId}`}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-4 overflow-y-auto flex-1">
          {error && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {loading ? (
            <div className="py-8 text-center text-slate-400 space-y-2">
              <Loader2 className="w-6 h-6 animate-spin mx-auto text-indigo-400" />
              <p className="text-xs">Loading collections…</p>
            </div>
          ) : (
            <>
              {/* Collection Checklist */}
              {collections.length === 0 && !showCreateForm ? (
                <div className="py-6 text-center space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-slate-800 text-slate-400 flex items-center justify-center mx-auto">
                    <FolderKanban className="w-6 h-6" />
                  </div>
                  <p className="text-xs text-slate-400">You have no collections yet.</p>
                  <button
                    onClick={() => setShowCreateForm(true)}
                    className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition"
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
                            ? 'bg-indigo-500/10 border-indigo-500/30 text-white'
                            : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700 hover:bg-slate-800/40'
                        } ${isToggling ? 'opacity-50' : ''}`}
                      >
                        <div className="min-w-0 pr-3">
                          <h4 className="text-xs font-bold text-white truncate">{col.title}</h4>
                          {col.description && (
                            <p className="text-[11px] text-slate-400 truncate mt-0.5">
                              {col.description}
                            </p>
                          )}
                        </div>

                        <div
                          className={`w-5 h-5 rounded-lg flex items-center justify-center border transition shrink-0 ${
                            isMember
                              ? 'bg-indigo-600 border-indigo-500 text-white'
                              : 'border-slate-700 bg-slate-800'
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
                  className="w-full py-2.5 rounded-2xl border border-dashed border-slate-700 hover:border-indigo-500/50 text-slate-400 hover:text-indigo-400 text-xs font-semibold flex items-center justify-center space-x-2 transition"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create New Collection</span>
                </button>
              )}

              {/* Create Collection Form */}
              {showCreateForm && (
                <form
                  onSubmit={handleCreateCollection}
                  className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white">New Collection</span>
                    <button
                      type="button"
                      onClick={() => setShowCreateForm(false)}
                      className="text-xs text-slate-400 hover:text-white"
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
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                  />

                  <textarea
                    value={newDescription}
                    onChange={(e) => setNewDescription(e.target.value)}
                    placeholder="Description (optional)"
                    rows={2}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs placeholder-slate-500 focus:outline-none focus:border-indigo-500 resize-none"
                  />

                  <button
                    type="submit"
                    disabled={creating || !newTitle.trim()}
                    className="w-full py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition disabled:opacity-50 flex items-center justify-center space-x-2"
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
        <div className="p-4 border-t border-slate-800 bg-slate-950/50 flex justify-end shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

export default AddToCollectionModal;

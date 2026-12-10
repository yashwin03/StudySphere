import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  FolderOpen,
  Plus,
  Trash2,
  Pencil,
  ArrowLeft,
  FileText,
  Loader2,
  AlertCircle,
  X,
  Check,
} from 'lucide-react';
import { collectionService, apiErrorMessage } from '../services/api';

const inputCls =
  'w-full px-3 py-2.5 bg-[var(--color-surface)] border border-[var(--border-color)] rounded-[var(--radius-md)] text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--border-color-focus)]';

const ErrorNote = ({ message }) =>
  message ? (
    <p role="alert" className="flex items-center gap-2 text-sm text-[var(--color-danger)]">
      <AlertCircle className="w-4 h-4 shrink-0" /> {message}
    </p>
  ) : null;

// ─── One collection: its resources, rename, remove items ─────────────────────
const CollectionDetail = ({ id }) => {
  const navigate = useNavigate();
  const [collection, setCollection] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ title: '', description: '' });

  const load = useCallback(async () => {
    try {
      const data = await collectionService.getCollection(id);
      setCollection(data);
      setForm({ title: data.title, description: data.description || '' });
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not load this collection.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const save = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    try {
      const updated = await collectionService.updateCollection(id, form);
      setCollection((prev) => ({ ...prev, ...updated }));
      setEditing(false);
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not save changes.'));
    }
  };

  const removeItem = async (resourceId) => {
    try {
      await collectionService.removeResourceFromCollection(id, resourceId);
      setCollection((prev) => ({
        ...prev,
        resources: prev.resources.filter((r) => r.id !== resourceId),
        item_count: prev.item_count - 1,
      }));
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not remove the resource.'));
    }
  };

  const remove = async () => {
    if (!window.confirm(`Delete the collection "${collection.title}"? The resources themselves are kept.`)) return;
    try {
      await collectionService.deleteCollection(id);
      navigate('/collections');
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not delete the collection.'));
    }
  };

  if (loading) {
    return <div className="flex justify-center py-20"><Loader2 className="w-6 h-6 animate-spin text-[var(--text-muted)]" /></div>;
  }
  if (!collection) {
    return (
      <div className="space-y-4">
        <Link to="/collections" className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
          <ArrowLeft className="w-4 h-4" /> All collections
        </Link>
        <ErrorNote message={error || 'Collection not found.'} />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <Link to="/collections" className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
        <ArrowLeft className="w-4 h-4" /> All collections
      </Link>

      {editing ? (
        <form onSubmit={save} className="space-y-3 bg-[var(--color-card)] border border-[var(--border-color)] rounded-[var(--radius-lg)] p-5">
          <label className="block text-xs font-semibold text-[var(--text-secondary)]">
            Name
            <input className={`${inputCls} mt-1`} value={form.title} maxLength={200} required
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
          </label>
          <label className="block text-xs font-semibold text-[var(--text-secondary)]">
            Description
            <textarea className={`${inputCls} mt-1`} rows={2} value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
          </label>
          <div className="flex gap-2">
            <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[var(--radius-md)] text-sm font-bold bg-[var(--color-accent)] text-white hover:bg-[var(--color-accent-hover)]">
              <Check className="w-4 h-4" /> Save
            </button>
            <button type="button" onClick={() => setEditing(false)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[var(--radius-md)] text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
              <X className="w-4 h-4" /> Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-3xl font-extrabold text-[var(--text-primary)] break-words">{collection.title}</h1>
            {collection.description && <p className="mt-1 text-[var(--text-secondary)]">{collection.description}</p>}
            <p className="mt-1 text-xs text-[var(--text-muted)]">{collection.item_count} {collection.item_count === 1 ? 'resource' : 'resources'}</p>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => setEditing(true)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[var(--radius-md)] text-sm font-semibold bg-[var(--color-card)] border border-[var(--border-color)] text-[var(--text-primary)] hover:bg-[var(--color-surface-hover)]">
              <Pencil className="w-4 h-4" /> Rename
            </button>
            <button type="button" onClick={remove} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[var(--radius-md)] text-sm font-semibold border border-[var(--color-danger)]/40 text-[var(--color-danger)] hover:bg-[var(--color-danger)]/10">
              <Trash2 className="w-4 h-4" /> Delete
            </button>
          </div>
        </div>
      )}

      <ErrorNote message={error} />

      {collection.resources.length === 0 ? (
        <div className="text-center py-14 bg-[var(--color-card)] border border-dashed border-[var(--border-color)] rounded-[var(--radius-lg)]">
          <p className="font-semibold text-[var(--text-primary)]">This collection is empty</p>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Open any resource in the <Link to="/resources" className="text-[var(--color-secondary)] hover:underline">library</Link> and choose “Add to collection”.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {collection.resources.map((r) => (
            <li key={r.id} className="flex items-center gap-3 p-4 bg-[var(--color-card)] border border-[var(--border-color)] rounded-[var(--radius-md)]">
              <FileText className="w-5 h-5 shrink-0 text-[var(--color-accent)]" aria-hidden="true" />
              <Link to={`/resources/${r.id}`} className="flex-1 min-w-0">
                <span className="block font-semibold text-[var(--text-primary)] truncate hover:underline">{r.title}</span>
                <span className="block text-xs text-[var(--text-muted)] truncate">
                  {[r.subject, r.semester && `Semester ${r.semester}`, r.uploader_name && `by ${r.uploader_name}`].filter(Boolean).join(' · ') || r.file_name}
                </span>
              </Link>
              <button type="button" onClick={() => removeItem(r.id)} aria-label={`Remove ${r.title} from this collection`}
                className="p-2 rounded-md text-[var(--text-muted)] hover:text-[var(--color-danger)]">
                <X className="w-4 h-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

// ─── All collections ─────────────────────────────────────────────────────────
const CollectionList = () => {
  const [collections, setCollections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ title: '', description: '' });

  useEffect(() => {
    let active = true;
    collectionService
      .getCollections()
      .then((data) => active && setCollections(Array.isArray(data) ? data : []))
      .catch((err) => active && setError(apiErrorMessage(err, 'Could not load your collections.')))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const create = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    try {
      const created = await collectionService.createCollection(form);
      setCollections((prev) => [created, ...prev]);
      setForm({ title: '', description: '' });
      setCreating(false);
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not create the collection.'));
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-extrabold text-[var(--text-primary)] tracking-tight">Collections</h1>
          <p className="mt-2 text-[var(--text-secondary)]">Group resources for an exam, a subject or a project.</p>
        </div>
        {!creating && (
          <button type="button" onClick={() => setCreating(true)} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[var(--radius-md)] text-sm font-bold bg-[var(--color-accent)] text-white hover:bg-[var(--color-accent-hover)]">
            <Plus className="w-4 h-4" /> New collection
          </button>
        )}
      </div>

      {creating && (
        <form onSubmit={create} className="space-y-3 bg-[var(--color-card)] border border-[var(--border-color)] rounded-[var(--radius-lg)] p-5">
          <label className="block text-xs font-semibold text-[var(--text-secondary)]">
            Name
            <input autoFocus className={`${inputCls} mt-1`} placeholder="e.g. DBMS end-semester" maxLength={200} required
              value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
          </label>
          <label className="block text-xs font-semibold text-[var(--text-secondary)]">
            Description (optional)
            <textarea className={`${inputCls} mt-1`} rows={2}
              value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
          </label>
          <div className="flex gap-2">
            <button type="submit" disabled={!form.title.trim()} className="px-4 py-2 rounded-[var(--radius-md)] text-sm font-bold bg-[var(--color-accent)] text-white hover:bg-[var(--color-accent-hover)] disabled:opacity-50">Create</button>
            <button type="button" onClick={() => setCreating(false)} className="px-4 py-2 rounded-[var(--radius-md)] text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]">Cancel</button>
          </div>
        </form>
      )}

      <ErrorNote message={error} />

      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="w-6 h-6 animate-spin text-[var(--text-muted)]" /></div>
      ) : collections.length === 0 ? (
        <div className="text-center py-16 bg-[var(--color-card)] border border-dashed border-[var(--border-color)] rounded-[var(--radius-lg)]">
          <FolderOpen className="w-10 h-10 mx-auto text-[var(--color-accent)]" aria-hidden="true" />
          <p className="mt-3 font-semibold text-[var(--text-primary)]">No collections yet</p>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">Create one here, or add a resource to a new collection from its page.</p>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {collections.map((c) => (
            <li key={c.id}>
              <Link to={`/collections/${c.id}`} className="block h-full p-5 bg-[var(--color-card)] border border-[var(--border-color)] rounded-[var(--radius-lg)] shadow-[var(--shadow-soft)] hover:border-[var(--color-accent)]/40 hover:-translate-y-0.5 transition-all">
                <FolderOpen className="w-6 h-6 text-[var(--color-accent)]" aria-hidden="true" />
                <h2 className="mt-3 font-bold text-[var(--text-primary)] break-words">{c.title}</h2>
                {c.description && <p className="mt-1 text-sm text-[var(--text-secondary)] line-clamp-2">{c.description}</p>}
                <p className="mt-3 text-xs font-semibold text-[var(--text-muted)]">{c.item_count} {c.item_count === 1 ? 'resource' : 'resources'}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

const Collections = () => {
  const { id } = useParams();
  return id ? <CollectionDetail key={id} id={id} /> : <CollectionList />;
};

export default Collections;

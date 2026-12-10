import React, { useState, useEffect, useCallback } from 'react';
import { resourceService, bookmarkService } from '../services/api';
import ResourceFilter from '../components/resources/ResourceFilter';
import ResourceList from '../components/resources/ResourceList';
import ResourceUpload from '../components/resources/ResourceUpload';
import AddToCollectionModal from '../components/collections/AddToCollectionModal';
import SemanticSearch from '../components/resources/SemanticSearch';
import { BookOpen, FolderKanban, Upload } from 'lucide-react';
import Button from '../components/ui/Button';

const Resources = () => {
  const [resources, setResources] = useState([]);
  const [bookmarkedIds, setBookmarkedIds] = useState(new Set());
  const [filters, setFilters] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [collectionResource, setCollectionResource] = useState(null);

  const fetchBookmarkedIds = useCallback(async () => {
    try {
      const res = await bookmarkService.getBookmarkedIds();
      if (res && Array.isArray(res.bookmarked_ids)) {
        setBookmarkedIds(new Set(res.bookmarked_ids));
      }
    } catch (err) {
      console.error('Failed to fetch bookmarked IDs:', err);
    }
  }, []);

  const fetchResources = useCallback(async (currentFilters) => {
    setLoading(true);
    setError(null);
    try {
      const data = await resourceService.getResources(currentFilters);
      setResources(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to fetch resources:', err);
      const msg =
        err.response?.data?.detail ||
        'Unable to connect to resource repository. Please check your backend connection.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchResources(filters);
    fetchBookmarkedIds();
  }, [filters, fetchResources, fetchBookmarkedIds]);

  const handleToggleBookmark = async (resourceId, isBookmarked) => {
    // Optimistic state update
    setBookmarkedIds((prev) => {
      const next = new Set(prev);
      if (isBookmarked) {
        next.delete(resourceId);
      } else {
        next.add(resourceId);
      }
      return next;
    });

    try {
      if (isBookmarked) {
        await bookmarkService.removeBookmark(resourceId);
      } else {
        await bookmarkService.addBookmark(resourceId);
      }
    } catch (err) {
      console.error('Failed to update bookmark state on server:', err);
      // Rollback on error
      setBookmarkedIds((prev) => {
        const next = new Set(prev);
        if (isBookmarked) {
          next.add(resourceId);
        } else {
          next.delete(resourceId);
        }
        return next;
      });
    }
  };

  const handleFilterChange = (newFilters) => {
    setFilters(newFilters);
  };

  const handleResetFilters = () => {
    setFilters({});
  };

  // Called by ResourceUpload after a successful upload.
  // Refreshes the list while keeping the active filters intact.
  const handleUploadSuccess = () => {
    fetchResources(filters);
  };

  return (
    <div className="space-y-8">
      {/* ── Page header ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <div className="inline-flex items-center space-x-2 px-3 py-1.5 rounded-full bg-[var(--color-primary)]/10 border border-[var(--color-primary)]/20 text-[var(--color-primary)] text-xs font-bold mb-3 shadow-sm">
            <FolderKanban className="w-3.5 h-3.5" />
            <span>Academic Library</span>
          </div>
          <h1 className="text-3xl md:text-4xl font-extrabold text-[var(--text-primary)] tracking-tight">
            Academic Resources
          </h1>
          <p className="text-[var(--text-secondary)] text-base mt-2 max-w-2xl">
            Browse notes, past papers, and study material contributed by fellow students.
          </p>
        </div>

        {/* Right-hand action area */}
        <div className="flex flex-wrap items-center gap-4 shrink-0">
          {/* Material count badge */}
          <div className="px-4 py-2 rounded-xl bg-[var(--color-surface)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] font-semibold flex items-center space-x-2 shadow-sm">
            <BookOpen className="w-4 h-4 text-[var(--color-accent)]" />
            <span>{loading ? 'Loading…' : `${resources.length} Materials Available`}</span>
          </div>

          {/* Upload trigger */}
          <Button
            onClick={() => setUploadOpen(true)}
            className="shadow-md hover:shadow-lg"
          >
            <Upload className="w-4 h-4 mr-2" />
            Upload Resource
          </Button>
        </div>
      </div>

      {/* ── Search by meaning inside document text ── */}
      <SemanticSearch />

      {/* ── Filter bar ── */}
      <ResourceFilter
        activeFilters={filters}
        onFilterChange={handleFilterChange}
        onReset={handleResetFilters}
      />

      {/* ── Resource grid ── */}
      <ResourceList
        resources={resources}
        loading={loading}
        error={error}
        onRetry={() => fetchResources(filters)}
        onResetFilters={handleResetFilters}
        bookmarkedIds={bookmarkedIds}
        onToggleBookmark={handleToggleBookmark}
        onAddToCollection={(res) => setCollectionResource(res)}
      />

      {/* ── Upload modal (portal-style, rendered at end of tree) ── */}
      <ResourceUpload
        isOpen={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onUploadSuccess={handleUploadSuccess}
      />

      {/* ── Add to Collection Modal ── */}
      <AddToCollectionModal
        isOpen={Boolean(collectionResource)}
        onClose={() => setCollectionResource(null)}
        resourceId={collectionResource?.id}
        resourceTitle={collectionResource?.title}
      />
    </div>
  );
};

export default Resources;

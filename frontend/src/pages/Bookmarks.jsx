import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { bookmarkService } from '../services/api';
import ResourceList from '../components/resources/ResourceList';
import { Bookmark, Search, BookmarkCheck, RefreshCw } from 'lucide-react';
import Card from '../components/ui/Card';

const Bookmarks = () => {
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  const fetchBookmarks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await bookmarkService.getBookmarks();
      setResources(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to fetch bookmarks:', err);
      const msg =
        err.response?.data?.detail ||
        'Unable to load your saved bookmarks. Please check your network connection.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBookmarks();
  }, [fetchBookmarks]);

  const handleToggleBookmark = async (resourceId, isBookmarked) => {
    // If it was bookmarked, removing it should remove it from the list
    setResources((prev) => prev.filter((r) => r.id !== resourceId));

    try {
      if (isBookmarked) {
        await bookmarkService.removeBookmark(resourceId);
      } else {
        await bookmarkService.addBookmark(resourceId);
        fetchBookmarks();
      }
    } catch (err) {
      console.error('Failed to update bookmark:', err);
      // Refetch on error to sync with server
      fetchBookmarks();
    }
  };

  const filteredResources = useMemo(() => {
    if (!searchQuery.trim()) return resources;
    const query = searchQuery.toLowerCase().trim();
    return resources.filter(
      (r) =>
        r.title?.toLowerCase().includes(query) ||
        r.subject?.toLowerCase().includes(query) ||
        r.description?.toLowerCase().includes(query) ||
        r.branch?.toLowerCase().includes(query) ||
        r.university?.toLowerCase().includes(query)
    );
  }, [resources, searchQuery]);

  const bookmarkedIdsSet = useMemo(() => {
    return new Set(resources.map((r) => r.id));
  }, [resources]);

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* ── Page Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-md bg-[var(--color-warning)]/10 border border-[var(--color-warning)]/20 text-[var(--color-warning)] text-xs font-bold uppercase tracking-wider mb-3">
            <BookmarkCheck className="w-3.5 h-3.5" />
            <span>Saved Materials</span>
          </div>
          <h1 className="text-3xl md:text-4xl font-extrabold text-[var(--text-primary)] tracking-tight">
            Bookmarked Resources
          </h1>
          <p className="text-[var(--text-secondary)] text-sm font-semibold mt-2">
            Access your saved textbooks, study guides, and notes
          </p>
        </div>

        {/* Count Badge */}
        <div className="flex items-center space-x-3 shrink-0">
          <Card elevation="sm" className="!px-4 !py-2 bg-[var(--color-card)] border border-[var(--border-color)] flex items-center space-x-2.5">
            <Bookmark className="w-4 h-4 text-[var(--color-warning)]" />
            <span className="text-xs font-extrabold text-[var(--text-primary)]">{loading ? 'Loading…' : `${resources.length} Saved Items`}</span>
          </Card>
        </div>
      </div>

      {/* ── Search Bar ── */}
      <div className="relative max-w-2xl">
        <Search className="w-5 h-5 text-[var(--text-muted)] absolute left-4 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Filter bookmarks by title, subject, or branch..."
          className="w-full pl-12 pr-12 py-3.5 rounded-xl bg-[var(--color-card)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder-[var(--text-muted)] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)] focus:border-transparent transition shadow-sm"
        />
        {searchQuery && (
          <button
            onClick={() => setSearchQuery('')}
            className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-extrabold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            Clear
          </button>
        )}
      </div>

      {/* ── Resource List ── */}
      <ResourceList
        resources={filteredResources}
        loading={loading}
        error={error}
        onRetry={fetchBookmarks}
        onResetFilters={() => setSearchQuery('')}
        bookmarkedIds={bookmarkedIdsSet}
        onToggleBookmark={handleToggleBookmark}
      />
    </div>
  );
};

export default Bookmarks;

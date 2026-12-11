import React from 'react';
import ResourceCard from './ResourceCard';
import { AlertCircle, FolderSearch, RefreshCw } from 'lucide-react';

const ResourceList = ({
  resources,
  loading,
  error,
  onRetry,
  onResetFilters,
  bookmarkedIds,
  onToggleBookmark,
  onAddToCollection,
}) => {
  // Loading State: Skeleton Cards
  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div
            key={i}
            className="p-6 rounded-2xl bg-[var(--color-card)]/40 border border-[var(--border-color)] animate-pulse space-y-4 shadow-sm"
          >
            <div className="flex justify-between items-center">
              <div className="h-5 bg-[var(--color-surface)] rounded w-1/4"></div>
              <div className="h-4 bg-[var(--color-surface)] rounded w-1/6"></div>
            </div>
            <div className="h-6 bg-[var(--color-surface)] rounded w-3/4"></div>
            <div className="h-12 bg-[var(--color-surface)]/60 rounded w-full"></div>
            <div className="space-y-2 pt-3 border-t border-[var(--border-color)]">
              <div className="h-4 bg-[var(--color-surface)] rounded w-1/2"></div>
              <div className="h-4 bg-[var(--color-surface)] rounded w-2/3"></div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  // Error State
  if (error) {
    return (
      <div className="p-8 rounded-3xl bg-[var(--color-danger)]/10 border border-[var(--color-danger)]/25 text-center max-w-xl mx-auto space-y-4 shadow-xl">
        <div className="w-14 h-14 rounded-2xl bg-[var(--color-danger)]/20 text-[var(--color-danger)] flex items-center justify-center mx-auto">
          <AlertCircle className="w-7 h-7" />
        </div>
        <h3 className="text-lg font-bold text-[var(--text-primary)]">Failed to Load Resources</h3>
        <p className="text-[var(--text-secondary)] text-xs leading-relaxed font-semibold">{error}</p>
        <button
          onClick={onRetry}
          className="inline-flex items-center space-x-2 px-4 py-2 rounded-xl bg-[var(--color-danger)] hover:bg-[var(--color-danger)]/80 text-white text-xs font-semibold shadow-md transition"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Try Again</span>
        </button>
      </div>
    );
  }

  // Empty State
  if (!resources || resources.length === 0) {
    return (
      <div className="p-12 rounded-3xl bg-[var(--color-card)]/40 border border-[var(--border-color)] text-center max-w-xl mx-auto space-y-5 shadow-xl relative overflow-hidden">
        {/* Soft background glow */}
        <div className="absolute top-0 right-0 w-32 h-32 bg-[var(--color-secondary)]/5 rounded-full blur-2xl"></div>
        <div className="w-16 h-16 rounded-2xl bg-[var(--color-secondary)]/10 border border-[var(--color-secondary)]/20 text-[var(--color-secondary)] flex items-center justify-center mx-auto shadow-md">
          <FolderSearch className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <h3 className="text-xl font-extrabold text-[var(--text-primary)]">Your knowledge library is waiting.</h3>
          <p className="text-[var(--text-secondary)] text-sm leading-relaxed max-w-md mx-auto font-semibold">
            No study materials found. Capture ideas, save study prompts, and build your personal academic knowledge base.
          </p>
        </div>
        {onResetFilters && (
          <button
            onClick={onResetFilters}
            className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-[var(--color-primary)] hover:bg-[var(--color-surface-hover)] text-[var(--color-secondary)] text-xs font-extrabold border border-[var(--border-color)] transition shadow-md"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Clear Filter Search</span>
          </button>
        )}
      </div>
    );
  }

  // Loaded State: Grid of Resources
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {resources.map((resource) => (
        <ResourceCard
          key={resource.id}
          resource={resource}
          isBookmarked={bookmarkedIds ? bookmarkedIds.has(resource.id) : false}
          onToggleBookmark={onToggleBookmark}
          onAddToCollection={onAddToCollection}
        />
      ))}
    </div>
  );
};

export default ResourceList;

import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  BookOpen,
  Building2,
  User,
  Layers,
  Bookmark,
  FolderPlus,
  ArrowRight,
  BookMarked,
} from 'lucide-react';

const ResourceCard = ({
  resource,
  isBookmarked = false,
  onToggleBookmark,
  onAddToCollection,
}) => {
  const [loadingBookmark, setLoadingBookmark] = useState(false);

  const {
    id,
    title,
    description,
    file_name,
    file_type,
    subject,
    semester,
    university,
    college,
    branch,
  } = resource;

  const isPdf = file_type?.includes('pdf') || file_name?.toLowerCase().endsWith('.pdf');

  const handleBookmarkClick = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (loadingBookmark || !onToggleBookmark) return;
    setLoadingBookmark(true);
    try {
      await onToggleBookmark(id, isBookmarked);
    } catch (err) {
      console.error('Failed to toggle bookmark:', err);
    } finally {
      setLoadingBookmark(false);
    }
  };

  const handleAddToCollectionClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (onAddToCollection) {
      onAddToCollection(resource);
    }
  };

  return (
    <Link
      to={`/resources/${id}`}
      className="group rounded-[var(--radius-lg)] bg-gradient-to-br from-[var(--color-card)] to-[var(--color-surface)]/20 border border-[var(--border-color)] hover:border-[var(--color-accent)]/50 transition-all duration-[var(--transition-medium)] p-6 pl-8 flex flex-col justify-between shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-elevated)] hover:-translate-y-[4px] relative overflow-hidden block"
    >
      {/* Book Spine Accent with Neon Glow on Hover */}
      <div 
        className="absolute top-0 left-0 bottom-0 w-2 transition-all duration-[var(--transition-medium)]"
        style={{ 
          backgroundColor: isPdf ? 'var(--color-danger)' : 'var(--color-secondary)',
          boxShadow: isPdf ? '0 0 0 rgba(236,72,153,0)' : '0 0 0 rgba(34,211,238,0)'
        }}
      ></div>

      <div>
        {/* Header Badges & Actions */}
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center space-x-2">
            <span
              className={`inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide border ${
                isPdf
                  ? 'bg-[var(--color-danger)]/10 text-[var(--color-danger)] border-[var(--color-danger)]/25'
                  : 'bg-[var(--color-secondary)]/10 text-[var(--color-secondary)] border-[var(--color-secondary)]/25'
              }`}
            >
              <FileText className="w-3 h-3 group-hover:animate-pulse" />
              <span>{isPdf ? 'PDF Book' : file_type || 'Study Guide'}</span>
            </span>

            {semester && (
              <span className="px-2.5 py-0.5 rounded-md bg-[var(--color-surface)] text-[var(--text-secondary)] text-[10px] font-bold uppercase tracking-wide border border-[var(--border-color)]">
                Sem {semester}
              </span>
            )}
          </div>

          <div className="flex items-center space-x-1.5 z-10 relative">
            {onAddToCollection && (
              <button
                type="button"
                onClick={handleAddToCollectionClick}
                title="Add to Collection"
                className="p-1.5 rounded-lg border bg-[var(--color-card)] border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--color-accent)] hover:bg-[var(--color-surface-hover)] transition-colors shadow-sm"
              >
                <FolderPlus className="w-3.5 h-3.5" />
              </button>
            )}
            {onToggleBookmark && (
              <button
                type="button"
                onClick={handleBookmarkClick}
                disabled={loadingBookmark}
                title={isBookmarked ? 'Remove Bookmark' : 'Bookmark Resource'}
                className={`p-1.5 rounded-lg border transition-colors shadow-sm ${
                  isBookmarked
                    ? 'bg-[var(--color-warning)]/10 border-[var(--color-warning)]/30 text-[var(--color-warning)] hover:bg-[var(--color-warning)]/20'
                    : 'bg-[var(--color-card)] border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--color-surface-hover)]'
                } ${loadingBookmark ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-[var(--color-warning)]' : ''}`} />
              </button>
            )}
          </div>
        </div>

        {/* Title */}
        <h3 className="text-base font-extrabold text-[var(--text-primary)] group-hover:text-[var(--color-accent)] transition-colors line-clamp-2 mb-2 leading-snug">
          {title}
        </h3>

        {/* Description */}
        {description ? (
          <p className="text-xs text-[var(--text-secondary)] line-clamp-2 mb-4 leading-relaxed font-semibold">
            {description}
          </p>
        ) : (
          <p className="text-xs text-[var(--text-muted)] italic mb-4 font-semibold">No description provided</p>
        )}

        {/* Metadata section */}
        <div className="space-y-1.5 mb-5 pt-4 border-t border-[var(--border-color)]">
          {subject && (
            <div className="flex items-center space-x-2 text-xs text-[var(--text-secondary)] font-bold">
              <BookOpen className="w-3.5 h-3.5 text-[var(--color-secondary)] shrink-0" />
              <span className="truncate">{subject}</span>
            </div>
          )}

          {branch && (
            <div className="flex items-center space-x-2 text-xs text-[var(--text-secondary)] font-bold">
              <Layers className="w-3.5 h-3.5 text-[var(--color-accent)] shrink-0" />
              <span className="truncate">{branch}</span>
            </div>
          )}

          {(university || college) && (
            <div className="flex items-center space-x-2 text-xs text-[var(--text-secondary)] font-semibold">
              <Building2 className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
              <span className="truncate text-xs">
                {[college, university].filter(Boolean).join(', ')}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Footer info */}
      <div className="pt-3 border-t border-[var(--border-color)] flex items-center justify-between text-[11px] text-[var(--text-muted)] font-bold">
        <div className="flex items-center space-x-1 truncate max-w-[65%]">
          <BookMarked className="w-3.5 h-3.5 shrink-0 opacity-60" />
          <span className="truncate">{file_name}</span>
        </div>

        <div className="flex items-center space-x-1 shrink-0">
          <span className="font-mono bg-[var(--color-surface)] px-1.5 py-0.5 rounded border border-[var(--border-color)] text-[10px]">Doc #{id}</span>
        </div>
      </div>
    </Link>
  );
};

export default ResourceCard;

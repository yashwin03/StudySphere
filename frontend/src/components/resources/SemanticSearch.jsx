import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Search, Loader2, X, FileText, AlertCircle } from 'lucide-react';
import { resourceService, apiErrorMessage } from '../../services/api';

// Show a short excerpt of a matched passage.
const excerpt = (text, max = 280) => {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max).trimEnd()}…` : clean;
};

/**
 * Search the whole library by meaning (FAISS embeddings), not by keywords.
 * Each hit is a passage from a document, linked to that resource.
 */
const SemanticSearch = () => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null); // null = no search yet
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [lastQuery, setLastQuery] = useState('');

  const runSearch = async (e) => {
    e.preventDefault();
    const q = query.trim();
    if (!q || loading) return;
    setLoading(true);
    setError(null);
    try {
      const data = await resourceService.searchResources(q, 10);
      setResults(Array.isArray(data?.results) ? data.results : []);
      setLastQuery(q);
    } catch (err) {
      setError(apiErrorMessage(err, 'Search failed. Please try again.'));
      setResults(null);
    } finally {
      setLoading(false);
    }
  };

  const clear = () => {
    setQuery('');
    setResults(null);
    setError(null);
    setLastQuery('');
  };

  return (
    <section
      aria-labelledby="semantic-search-heading"
      className="bg-[var(--color-card)] border border-[var(--border-color)] rounded-[var(--radius-lg)] p-5 shadow-[var(--shadow-soft)] space-y-4"
    >
      <div className="flex items-center gap-2">
        <Sparkles className="w-4 h-4 text-[var(--color-secondary)]" aria-hidden="true" />
        <h2 id="semantic-search-heading" className="text-sm font-bold text-[var(--text-primary)]">
          Search inside documents
        </h2>
        <span className="text-xs text-[var(--text-muted)]">finds passages by meaning, not exact words</span>
      </div>

      <form onSubmit={runSearch} className="flex flex-col sm:flex-row gap-3" role="search">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <label htmlFor="semantic-query" className="sr-only">Search inside documents</label>
          <input
            id="semantic-query"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            maxLength={500}
            placeholder="e.g. how does a deadlock happen?"
            className="w-full pl-10 pr-10 py-2.5 bg-[var(--color-surface)] border border-[var(--border-color)] rounded-[var(--radius-md)] text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--border-color-focus)]"
          />
          {(query || results) && (
            <button
              type="button"
              onClick={clear}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <button
          type="submit"
          disabled={!query.trim() || loading}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-[var(--radius-md)] text-sm font-bold bg-[var(--color-accent)] text-white hover:bg-[var(--color-accent-hover)] disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
          Search
        </button>
      </form>

      {error && (
        <p role="alert" className="flex items-center gap-2 text-sm text-[var(--color-danger)]">
          <AlertCircle className="w-4 h-4 shrink-0" /> {error}
        </p>
      )}

      {results && (
        <div aria-live="polite">
          {results.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)]">
              No passages closely match “{lastQuery}”. Try different wording.
            </p>
          ) : (
            <ol className="space-y-3">
              {results.map((hit, i) => (
                <li key={`${hit.resource_id}-${i}`}>
                  <Link
                    to={`/resources/${hit.resource_id}`}
                    className="block p-4 rounded-[var(--radius-md)] bg-[var(--color-surface)] border border-[var(--border-color)] hover:border-[var(--color-secondary)]/50 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-3 mb-1.5">
                      <span className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)] min-w-0">
                        <FileText className="w-4 h-4 shrink-0 text-[var(--color-accent)]" aria-hidden="true" />
                        <span className="truncate">{hit.title || `Resource #${hit.resource_id}`}</span>
                      </span>
                      <span className="text-xs font-semibold text-[var(--color-secondary)] shrink-0">
                        {Math.round(hit.score * 100)}% match
                      </span>
                    </div>
                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{excerpt(hit.chunk)}</p>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </section>
  );
};

export default SemanticSearch;

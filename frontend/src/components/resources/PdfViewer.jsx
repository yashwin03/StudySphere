import React, { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { Loader2, AlertTriangle, ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from 'lucide-react';
import Button from '../ui/Button';

// Configure worker using local bundled worker script
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

const PdfViewer = ({ url, data, title, onDownload }) => {
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [scale, setScale] = useState(1.2);
  const [loading, setLoading] = useState(true);
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState(null);

  const canvasRef = useRef(null);
  const renderTaskRef = useRef(null);
  const pdfDocRef = useRef(null);

  // Load Document
  useEffect(() => {
    let active = true;
    let loadingTask = null;

    if (!url && !data) {
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);
    setCurrentPage(1);

    const docSource = data
      ? { data: new Uint8Array(data.slice ? data.slice(0) : data) }
      : { url };

    loadingTask = pdfjsLib.getDocument({
      ...docSource,
      cMapUrl: `https://cdn.jsdelivr.net/npm/pdfjs-dist@${pdfjsLib.version}/cmaps/`,
      cMapPacked: true,
    });

    loadingTask.promise
      .then((pdfDoc) => {
        if (!active) {
          pdfDoc.destroy();
          return;
        }
        pdfDocRef.current = pdfDoc;
        setCurrentPage(1);
        setNumPages(pdfDoc.numPages);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        const msg = err?.message || '';
        if (
          err?.name === 'RenderingCancelledException' ||
          msg.includes('Loading aborted') ||
          msg.includes('Worker was destroyed')
        ) {
          return;
        }
        console.error('PDF.js document load error:', err);
        setError(msg || 'Failed to parse and load PDF document.');
        setLoading(false);
      });

    return () => {
      active = false;
      if (loadingTask) {
        loadingTask.destroy();
      }
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
      }
      if (pdfDocRef.current) {
        pdfDocRef.current.destroy();
        pdfDocRef.current = null;
      }
    };
  }, [url, data]);

  // Render Page on page or scale change
  useEffect(() => {
    if (!pdfDocRef.current || loading || !canvasRef.current) return;

    let isMounted = true;
    setRendering(true);

    if (renderTaskRef.current) {
      renderTaskRef.current.cancel();
    }

    pdfDocRef.current.getPage(currentPage).then((page) => {
      if (!isMounted) return;

      const canvas = canvasRef.current;
      if (!canvas) return;
      const viewport = page.getViewport({ scale });

      canvas.height = viewport.height;
      canvas.width = viewport.width;

      const renderContext = {
        canvas,
        viewport,
      };

      const renderTask = page.render(renderContext);
      renderTaskRef.current = renderTask;

      renderTask.promise
        .then(() => {
          if (isMounted) setRendering(false);
        })
        .catch((err) => {
          if (err?.name !== 'RenderingCancelledException') {
            console.error('PDF page render error:', err);
          }
          if (isMounted) setRendering(false);
        });
    }).catch((err) => {
      if (isMounted) {
        setError(err.message || 'Could not render this page.');
        setRendering(false);
      }
    });

    return () => {
      isMounted = false;
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
      }
    };
  }, [currentPage, scale, loading]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-[var(--text-secondary)] space-y-3 min-h-[400px]">
        <Loader2 className="w-8 h-8 animate-spin text-[var(--color-accent)]" />
        <span className="text-xs font-bold">Rendering textbook pages...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center text-[var(--text-secondary)] space-y-3 min-h-[400px]">
        <AlertTriangle className="w-8 h-8 text-[var(--color-warning)]" />
        <span className="text-sm font-bold text-[var(--text-primary)]">Could not load preview</span>
        <p className="text-xs text-[var(--text-muted)] max-w-sm">{error}</p>
        {onDownload && (
          <button
            onClick={onDownload}
            className="text-xs text-[var(--color-accent)] hover:underline font-bold mt-2"
          >
            Download & Open locally
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full w-full bg-white/50 overflow-hidden">
      {/* Viewer Toolbar */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-white/60 border-b border-[var(--border-color)] text-xs text-[var(--text-secondary)] shrink-0">
        <div className="flex items-center space-x-2">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={currentPage <= 1 || rendering}
            className="!p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            title="Previous Page"
          >
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <span className="font-mono text-xs font-semibold px-1">
            Page {currentPage} of {numPages}
          </span>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setCurrentPage((p) => Math.min(numPages, p + 1))}
            disabled={currentPage >= numPages || rendering}
            className="!p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            title="Next Page"
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>

        <div className="flex items-center space-x-1.5">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setScale((s) => Math.max(0.7, s - 0.2))}
            disabled={scale <= 0.7}
            className="!p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            title="Zoom Out"
          >
            <ZoomOut className="w-4 h-4" />
          </Button>
          <span className="font-mono text-[11px] font-semibold text-[var(--text-muted)] w-12 text-center">
            {Math.round(scale * 100)}%
          </span>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setScale((s) => Math.min(2.5, s + 0.2))}
            disabled={scale >= 2.5}
            className="!p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            title="Zoom In"
          >
            <ZoomIn className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Canvas Viewport */}
      <div className="flex-1 overflow-auto flex items-start justify-center p-4 bg-[rgba(40,40,90,0.08)]">
        <div className="relative shadow-2xl rounded-sm overflow-hidden border border-[var(--border-color)] bg-white">
          {rendering && (
            <div className="absolute inset-0 bg-white/50 backdrop-blur-[1px] flex items-center justify-center z-10">
              <Loader2 className="w-6 h-6 animate-spin text-[var(--color-accent)]" />
            </div>
          )}
          <canvas
            ref={canvasRef}
            className="block max-w-full h-auto"
            aria-label={title || 'PDF document viewer'}
          />
        </div>
      </div>
    </div>
  );
};

export default PdfViewer;

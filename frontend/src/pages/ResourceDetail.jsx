import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { resourceService, bookmarkService, apiErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import StudyPromptSection from '../components/resources/StudyPromptSection';
import PdfViewer from '../components/resources/PdfViewer';
import AddToCollectionModal from '../components/collections/AddToCollectionModal';
import SaveNoteModal from '../components/notes/SaveNoteModal';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import {
  ArrowLeft,
  BookOpen,
  GraduationCap,
  Building2,
  FileText,
  AlertTriangle,
  FolderOpen,
  Bookmark,
  Download,
  Loader2,
  FolderPlus,
  PenLine,
  Eye,
  Bot,
  Trash2,
} from 'lucide-react';

const ResourceDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [deleting, setDeleting] = useState(false);
  
  const [resource, setResource] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [isBookmarked, setIsBookmarked] = useState(false);
  const [togglingBookmark, setTogglingBookmark] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [collectionModalOpen, setCollectionModalOpen] = useState(false);
  const [createNoteOpen, setCreateNoteOpen] = useState(false);

  const [loadingPdf, setLoadingPdf] = useState(false);

  useEffect(() => {
    let active = true;
    const fetchDetail = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await resourceService.getResource(id);
        if (active) {
          setResource(data);
        }
        const status = await bookmarkService.getBookmarkStatus(id);
        if (active && status) {
          setIsBookmarked(Boolean(status.is_bookmarked));
        }
      } catch (err) {
        console.error(`Failed to fetch resource #${id}:`, err);
        if (active) {
          const msg = err.response?.data?.detail || 'Resource not found or database connection failure.';
          setError(msg);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchDetail();
    return () => {
      active = false;
    };
  }, [id]);

  const [pdfData, setPdfData] = useState(null);
  const [pdfError, setPdfError] = useState(null);

  const isPdf = resource?.file_type?.includes('pdf') || resource?.file_name?.toLowerCase().endsWith('.pdf');

  useEffect(() => {
    let active = true;

    if (resource && isPdf) {
      const fetchPdfBlob = async () => {
        setLoadingPdf(true);
        setPdfError(null);
        try {
          const rawBlob = await resourceService.fetchResourceBlob(id);
          if (active) {
            // A JSON body here is an API error wrapped in a Blob.
            if (rawBlob?.type?.includes('application/json')) {
              const text = await rawBlob.text();
              let detail = null;
              try {
                detail = JSON.parse(text)?.detail;
              } catch {
                detail = null;
              }
              throw new Error(typeof detail === 'string' ? detail : 'Failed to load the PDF.');
            }

            const buffer = await rawBlob.arrayBuffer();
            if (!buffer || buffer.byteLength === 0) {
              throw new Error(`Received empty PDF data (0 bytes). Blob type: ${rawBlob?.type}`);
            }
            setPdfData(buffer);
          }
        } catch (err) {
          if (active) {
            const msg = err.response ? 'Could not load the preview.' : err.message || 'Could not load the preview.';
            setPdfError(msg);
            setPdfData(null);
          }
        } finally {
          if (active) {
            setLoadingPdf(false);
          }
        }
      };
      fetchPdfBlob();
    } else {
      setPdfData(null);
      setPdfError(null);
    }

    return () => {
      active = false;
    };
  }, [resource, id, isPdf]);

  const handleToggleBookmark = async () => {
    if (togglingBookmark) return;
    const nextState = !isBookmarked;
    setIsBookmarked(nextState);
    setTogglingBookmark(true);
    try {
      if (nextState) {
        await bookmarkService.addBookmark(id);
      } else {
        await bookmarkService.removeBookmark(id);
      }
    } catch (err) {
      console.error('Failed to toggle bookmark:', err);
      setIsBookmarked(!nextState); // Rollback
    } finally {
      setTogglingBookmark(false);
    }
  };

  const handleDownload = async () => {
    if (downloading || !resource) return;
    setDownloading(true);
    try {
      await resourceService.downloadResource(id, resource.file_name);
    } catch (err) {
      console.error('Download failed:', err);
      alert(err.message || 'Failed to download file.');
    } finally {
      setDownloading(false);
    }
  };

  const handleDelete = async () => {
    if (!resource || deleting) return;
    if (!window.confirm(`Delete "${resource.title}" for everyone? This removes the file, its search index and any bookmarks. This cannot be undone.`)) return;
    setDeleting(true);
    try {
      await resourceService.deleteResource(id);
      navigate('/resources', { replace: true });
    } catch (err) {
      alert(apiErrorMessage(err, 'Could not delete this resource.'));
      setDeleting(false);
    }
  };

  const handleBack = () => {
    if (window.history.state && window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/resources');
    }
  };

  // Render skeleton loading state
  if (loading) {
    return (
      <div className="space-y-8 max-w-7xl mx-auto animate-pulse">
        <div className="h-10 w-24 bg-[var(--color-card)] border border-[var(--border-color)] rounded-xl"></div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-4 space-y-6">
            <div className="h-44 bg-[var(--color-card)] border border-[var(--border-color)] rounded-xl"></div>
            <div className="h-64 bg-[var(--color-card)] border border-[var(--border-color)] rounded-xl"></div>
          </div>
          <div className="lg:col-span-8 h-[600px] bg-[var(--color-card)] border border-[var(--border-color)] rounded-xl"></div>
        </div>
      </div>
    );
  }

  // Render error/not found state
  if (error || !resource) {
    return (
      <div className="max-w-md mx-auto py-16 text-center space-y-6">
        <div className="w-16 h-16 rounded-3xl bg-[var(--color-danger)]/10 border border-[var(--color-danger)]/20 text-[var(--color-danger)] flex items-center justify-center mx-auto shadow-lg">
          <AlertTriangle className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <h2 className="text-xl font-bold text-[var(--text-primary)]">Resource Unavailable</h2>
          <p className="text-[var(--text-secondary)] text-sm leading-relaxed">
            {error || 'The resource you are looking for does not exist or has been deleted.'}
          </p>
        </div>
        <div className="pt-2">
          <Button
            onClick={() => navigate('/resources')}
            className="inline-flex items-center space-x-2"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Return to Resources</span>
          </Button>
        </div>
      </div>
    );
  }

  const {
    title,
    description,
    file_name,
    file_type,
    subject,
    semester,
    university,
    college,
    branch,
    uploader_id,
    uploader_name,
  } = resource;
  const isOwner = user?.id === uploader_id;

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* ── Top Navigation Toolbar ── */}
      <div className="flex items-center justify-between gap-4 flex-wrap pb-4 border-b border-[var(--border-color)]">
        <Button
          variant="secondary"
          onClick={handleBack}
          className="shadow-sm"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Go Back
        </Button>

        <div className="flex items-center space-x-2 flex-wrap gap-y-2">
          <Button
            variant="secondary"
            onClick={() => navigate(`/assistant?resource=${id}`)}
            className="shadow-sm"
          >
            <Bot className="w-4 h-4 text-[var(--color-secondary)] mr-2" />
            Ask AI about this
          </Button>

          <Button
            variant="secondary"
            onClick={() => setCollectionModalOpen(true)}
            className="shadow-sm"
          >
            <FolderPlus className="w-4 h-4 text-[var(--color-secondary)] mr-2" />
            Add to Collection
          </Button>

          <Button
            variant="secondary"
            onClick={() => setCreateNoteOpen(true)}
            id="btn-create-note-from-resource"
            className="shadow-sm"
          >
            <PenLine className="w-4 h-4 text-[var(--color-warning)] mr-2" />
            Create Note
          </Button>

          <Button
            variant="secondary"
            onClick={handleToggleBookmark}
            disabled={togglingBookmark}
            className={`shadow-sm transition-colors ${
              isBookmarked
                ? 'bg-[var(--color-warning)]/10 border-[var(--color-warning)]/30 text-[var(--color-warning)] hover:bg-[var(--color-warning)]/20'
                : ''
            }`}
          >
            <Bookmark className={`w-4 h-4 mr-2 ${isBookmarked ? 'fill-[var(--color-warning)] text-[var(--color-warning)]' : 'text-[var(--text-muted)]'}`} />
            {isBookmarked ? 'Saved' : 'Save Bookmark'}
          </Button>

          <Button
            onClick={handleDownload}
            disabled={downloading}
            className="shadow-md"
          >
            {downloading ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Download className="w-4 h-4 mr-2" />
            )}
            {downloading ? 'Downloading…' : 'Download PDF'}
          </Button>

          {isOwner && (
            <Button
              variant="secondary"
              onClick={handleDelete}
              disabled={deleting}
              className="shadow-sm !text-[var(--color-danger)] !border-[var(--color-danger)]/40"
              title="Delete this resource"
            >
              {deleting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Trash2 className="w-4 h-4 mr-2" />}
              Delete
            </Button>
          )}
        </div>
      </div>

      {/* ── Document Study Workspace Layout ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Panel: Chapters Navigation & Metadata (col-span-4) */}
        <div className="lg:col-span-4 space-y-6">
          {/* Main Info Card */}
          <Card elevation="sm" className="space-y-4 !p-6">
            <div className="flex items-center space-x-2">
              <span
                className={`inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide border ${
                  isPdf
                    ? 'bg-[var(--color-danger)]/10 text-[var(--color-danger)] border-[var(--color-danger)]/25'
                    : 'bg-[var(--color-secondary)]/10 text-[var(--color-secondary)] border-[var(--color-secondary)]/25'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{isPdf ? 'PDF Book' : file_type || 'Study Guide'}</span>
              </span>

              {semester && (
                <span className="px-2.5 py-0.5 rounded-md bg-[var(--color-surface)] text-[var(--text-secondary)] text-[10px] font-bold uppercase tracking-wide border border-[var(--border-color)]">
                  Sem {semester}
                </span>
              )}
            </div>

            <h1 className="text-xl font-extrabold text-[var(--text-primary)] leading-snug">
              {title}
            </h1>

            <div className="flex flex-col space-y-2 text-xs text-[var(--text-secondary)] border-t border-[var(--border-color)] pt-3">
              <div className="flex items-center justify-between font-semibold">
                <span className="text-[var(--text-muted)]">Document ID:</span>
                <span className="font-mono">#{id}</span>
              </div>
              <div className="flex items-center justify-between font-semibold">
                <span className="text-[var(--text-muted)]">Contributed by:</span>
                <span>{isOwner ? 'You' : uploader_name || `User #${uploader_id}`}</span>
              </div>
            </div>
          </Card>

          {/* Description Block */}
          <Card elevation="sm" className="space-y-3 !p-6">
            <h4 className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider flex items-center">
              <FolderOpen className="w-4 h-4 mr-2 text-[var(--color-secondary)]" />
              Study Summary
            </h4>
            {description ? (
              <p className="text-sm text-[var(--text-primary)] leading-relaxed whitespace-pre-line font-medium">
                {description}
              </p>
            ) : (
              <p className="text-xs text-[var(--text-muted)] italic font-semibold">No summary provided for this resource.</p>
            )}
          </Card>

          {/* Classification details */}
          <Card elevation="sm" className="space-y-4 !p-6">
            <h4 className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider flex items-center pb-2 border-b border-[var(--border-color)]">
              <GraduationCap className="w-4.5 h-4.5 mr-2 text-[var(--color-accent)]" />
              Academic Details
            </h4>
            <div className="space-y-3">
              <div>
                <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase block mb-1">Subject Area</span>
                <span className="text-xs font-extrabold text-[var(--text-primary)] block bg-[var(--color-surface)] px-3 py-2 rounded-md border border-[var(--border-color)] truncate">
                  {subject || 'General Studies'}
                </span>
              </div>

              <div>
                <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase block mb-1">Department / Branch</span>
                <span className="text-xs font-extrabold text-[var(--text-primary)] block bg-[var(--color-surface)] px-3 py-2 rounded-md border border-[var(--border-color)] truncate">
                  {branch || 'Unclassified'}
                </span>
              </div>

              {(university || college) && (
                <div>
                  <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase block mb-1">Institution</span>
                  <div className="text-xs font-bold text-[var(--text-primary)] bg-[var(--color-surface)] px-3 py-2 rounded-md border border-[var(--border-color)] space-y-1">
                    {university && <div className="flex items-center"><Building2 className="w-3.5 h-3.5 mr-1 text-[var(--text-muted)] shrink-0" /> <span className="truncate">{university}</span></div>}
                    {college && <div className="text-[10px] text-[var(--text-secondary)] font-medium truncate">{college}</div>}
                  </div>
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Right Panel: Large PDF Viewer Desk (col-span-8) */}
        <div className="lg:col-span-8">
          <Card elevation="lg" className="overflow-hidden border-2 border-[var(--border-color)] !p-0">
            {/* Viewer Desk Header */}
            <div className="flex items-center justify-between px-5 py-3.5 bg-[var(--color-surface)] border-b border-[var(--border-color)]">
              <div className="flex items-center space-x-2 text-xs font-bold text-[var(--text-secondary)]">
                <Eye className="w-4 h-4 text-[var(--color-secondary)]" />
                <span>Textbook View Desk</span>
              </div>
              <span className="text-[10px] font-bold bg-[var(--color-accent)]/10 text-[var(--color-accent)] px-2 py-0.5 rounded border border-[var(--color-accent)]/20 uppercase tracking-wide">
                Inline Desk Reader
              </span>
            </div>

            {/* Viewer Container */}
            <div className="bg-[rgba(40,40,90,0.08)] flex items-center justify-center relative min-h-[500px] lg:min-h-[600px] h-[calc(100vh-20rem)]">
              {isPdf ? (
                loadingPdf ? (
                  <div className="flex flex-col items-center space-y-3 text-[var(--text-muted)]">
                    <Loader2 className="w-8 h-8 animate-spin text-[var(--color-accent)]" />
                    <span className="text-xs font-bold">Preparing textbook workspace...</span>
                  </div>
                ) : pdfData ? (
                  <PdfViewer
                    data={pdfData}
                    title={title}
                    onDownload={handleDownload}
                  />
                ) : (
                  <div className="flex flex-col items-center space-y-2 text-[var(--text-muted)] p-8 text-center">
                    <AlertTriangle className="w-8 h-8 text-[var(--color-warning)]" />
                    <span className="text-xs font-bold">{pdfError || 'Could not load preview.'}</span>
                    <button onClick={handleDownload} className="text-xs text-[var(--color-accent)] underline font-bold mt-1">Download & Open locally</button>
                  </div>
                )
              ) : (
                <div className="p-8 text-center space-y-4 max-w-sm text-[var(--text-secondary)]">
                  <div className="w-12 h-12 rounded-full bg-white/60 flex items-center justify-center mx-auto text-[var(--text-muted)]">
                    <BookOpen className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-[var(--text-primary)]">Document Study Desk</h4>
                    <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                      Only PDF documents can be loaded inline in this study workspace. Download the guide to study it locally.
                    </p>
                  </div>
                  <Button onClick={handleDownload} variant="primary" className="py-2 text-xs">
                    <Download className="w-3.5 h-3.5 mr-1.5" />
                    Download {file_name}
                  </Button>
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>

      {/* ── Deep Study Prompt Generator (Bottom full row) ── */}
      <div className="pt-6">
        <StudyPromptSection
          resourceId={Number(id)}
          resourceTitle={title}
        />
      </div>

      {/* ── Add to Collection Modal ── */}
      <AddToCollectionModal
        isOpen={collectionModalOpen}
        onClose={() => setCollectionModalOpen(false)}
        resourceId={Number(id)}
        resourceTitle={title}
      />

      {/* ── Create Note Modal ── */}
      <SaveNoteModal
        isOpen={createNoteOpen}
        onClose={() => setCreateNoteOpen(false)}
        initialTitle=""
        initialContent=""
        prefilledResourceId={Number(id)}
        onSuccess={() => setCreateNoteOpen(false)}
      />
    </div>
  );
};

export default ResourceDetail;

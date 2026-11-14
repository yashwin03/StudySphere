import React, { useState, useRef, useEffect } from 'react';
import { resourceService } from '../../services/api';
import {
  X,
  Upload,
  FileText,
  AlertCircle,
  CheckCircle2,
  Loader2,
  BookOpen,
  GraduationCap,
  Building2,
  Layers,
  Hash,
  AlignLeft,
  FilePlus2,
} from 'lucide-react';

// ─── Constants ───────────────────────────────────────────────────────────────
const ACCEPTED_MIME = 'application/pdf';
const ACCEPTED_EXT = '.pdf';
const MAX_FILE_MB = 50;
const MAX_FILE_BYTES = MAX_FILE_MB * 1024 * 1024;

const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

const EMPTY_FORM = {
  title: '',
  description: '',
  subject: '',
  semester: '',
  university: '',
  college: '',
  branch: '',
};

// ─── Small reusable field wrapper ────────────────────────────────────────────
const Field = ({ label, icon: Icon, children, required }) => (
  <div>
    <label className="flex items-center space-x-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
      {Icon && <Icon className="w-3.5 h-3.5" />}
      <span>{label}</span>
      {required && <span className="text-indigo-400 ml-0.5">*</span>}
    </label>
    {children}
  </div>
);

const inputCls =
  'w-full px-3 py-2.5 bg-slate-800/90 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm transition';

// ─── Main component ───────────────────────────────────────────────────────────
const ResourceUpload = ({ isOpen, onClose, onUploadSuccess }) => {
  const [form, setForm] = useState(EMPTY_FORM);
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState('');
  const [formErrors, setFormErrors] = useState({});
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [apiError, setApiError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);

  const fileInputRef = useRef(null);
  const modalRef = useRef(null);

  // If modal transitions from closed to open, reset all form fields directly during render
  if (isOpen && !prevIsOpen) {
    setPrevIsOpen(true);
    setForm(EMPTY_FORM);
    setFile(null);
    setFileError('');
    setFormErrors({});
    setUploading(false);
    setProgress(0);
    setApiError('');
    setSuccessMsg('');
  } else if (!isOpen && prevIsOpen) {
    setPrevIsOpen(false);
  }

  // Close on Escape key
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen && !uploading) onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, uploading, onClose]);

  // Prevent body scroll while modal is open
  useEffect(() => {
    document.body.style.overflow = isOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [isOpen]);

  if (!isOpen) return null;

  // ─── Handlers ──────────────────────────────────────────────────────────────
  const handleFieldChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (formErrors[name]) setFormErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const handleFileChange = (e) => {
    const selected = e.target.files?.[0];
    setFile(null);
    setFileError('');

    if (!selected) return;

    if (selected.type !== ACCEPTED_MIME && !selected.name.toLowerCase().endsWith(ACCEPTED_EXT)) {
      setFileError('Only PDF files are supported. The backend AI pipeline processes PDFs exclusively.');
      e.target.value = '';
      return;
    }
    if (selected.size > MAX_FILE_BYTES) {
      setFileError(`File exceeds the ${MAX_FILE_MB} MB limit. Please choose a smaller file.`);
      e.target.value = '';
      return;
    }
    setFile(selected);
  };

  const validate = () => {
    const errors = {};
    if (!form.title.trim()) errors.title = 'Title is required.';
    if (!file) errors.file = 'Please select a PDF file to upload.';
    return errors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError('');
    setSuccessMsg('');

    const errors = validate();
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      if (errors.file) setFileError(errors.file);
      return;
    }

    // Build FormData — backend expects multipart/form-data
    const data = new FormData();
    data.append('title', form.title.trim());
    if (form.description.trim()) data.append('description', form.description.trim());
    if (form.subject.trim()) data.append('subject', form.subject.trim());
    if (form.semester) data.append('semester', String(form.semester));
    if (form.university.trim()) data.append('university', form.university.trim());
    if (form.college.trim()) data.append('college', form.college.trim());
    if (form.branch.trim()) data.append('branch', form.branch.trim());
    data.append('file', file);

    setUploading(true);
    setProgress(0);

    try {
      const newResource = await resourceService.uploadResource(data, (evt) => {
        if (evt.total) {
          setProgress(Math.round((evt.loaded / evt.total) * 100));
        }
      });

      setProgress(100);
      setSuccessMsg(`"${newResource.title}" uploaded successfully and indexed by the AI pipeline.`);

      // Brief pause so user sees success, then close and refresh list
      setTimeout(() => {
        onClose();
        onUploadSuccess();
      }, 1800);
    } catch (err) {
      console.error('Upload failed:', err);
      const msg =
        err.response?.data?.detail ||
        err.response?.data?.message ||
        'Upload failed. Please check your connection and try again.';
      setApiError(Array.isArray(msg) ? msg.map((m) => m.msg).join(' ') : msg);
      setProgress(0);
    } finally {
      setUploading(false);
    }
  };

  // ─── Render ────────────────────────────────────────────────────────────────
  return (
    // Backdrop
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      aria-modal="true"
      role="dialog"
    >
      {/* Dim overlay — click to close (only if not uploading) */}
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={() => { if (!uploading) onClose(); }}
      />

      {/* Modal panel */}
      <div
        ref={modalRef}
        className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-slate-950 border border-slate-800 shadow-2xl shadow-black/60 flex flex-col"
      >
        {/* ── Header ── */}
        <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-slate-800 shrink-0">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-600/30">
              <FilePlus2 className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">Upload Resource</h2>
              <p className="text-xs text-slate-400">Share academic material with the community</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => { if (!uploading) onClose(); }}
            disabled={uploading}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition disabled:opacity-40"
            aria-label="Close upload modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* ── Body ── */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 px-6 py-5 space-y-5">

          {/* API Error banner */}
          {apiError && (
            <div className="flex items-start space-x-3 p-4 rounded-2xl bg-red-500/10 border border-red-500/30">
              <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
              <p className="text-red-300 text-sm leading-relaxed">{apiError}</p>
            </div>
          )}

          {/* Success banner */}
          {successMsg && (
            <div className="flex items-start space-x-3 p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <p className="text-emerald-300 text-sm leading-relaxed">{successMsg}</p>
            </div>
          )}

          {/* ── File picker ── */}
          <div>
            <label className="flex items-center space-x-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
              <FileText className="w-3.5 h-3.5" />
              <span>Document</span>
              <span className="text-indigo-400 ml-0.5">*</span>
            </label>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className={`w-full flex items-center justify-center space-x-3 px-4 py-5 rounded-2xl border-2 border-dashed transition
                ${file
                  ? 'border-indigo-500/60 bg-indigo-500/5 text-indigo-300'
                  : 'border-slate-700 bg-slate-900/40 text-slate-400 hover:border-indigo-500/40 hover:bg-slate-900/60'
                }
                disabled:opacity-50`}
            >
              {file ? (
                <>
                  <FileText className="w-5 h-5 shrink-0" />
                  <span className="text-sm font-medium truncate max-w-xs">{file.name}</span>
                  <span className="text-xs text-slate-500 shrink-0">
                    ({(file.size / 1024 / 1024).toFixed(2)} MB)
                  </span>
                </>
              ) : (
                <>
                  <Upload className="w-5 h-5 shrink-0" />
                  <div className="text-left">
                    <p className="text-sm font-medium">Click to select a PDF</p>
                    <p className="text-xs text-slate-500">PDF only · max {MAX_FILE_MB} MB · AI-processed on upload</p>
                  </div>
                </>
              )}
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED_EXT}
              onChange={handleFileChange}
              className="hidden"
              disabled={uploading}
            />

            {fileError && (
              <p className="mt-1.5 text-xs text-red-400 flex items-center space-x-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{fileError}</span>
              </p>
            )}
          </div>

          {/* ── Title ── */}
          <Field label="Title" icon={AlignLeft} required>
            <input
              type="text"
              name="title"
              value={form.title}
              onChange={handleFieldChange}
              placeholder="e.g. Database Systems — Semester 5 Notes"
              disabled={uploading}
              className={inputCls}
              maxLength={255}
            />
            {formErrors.title && (
              <p className="mt-1 text-xs text-red-400">{formErrors.title}</p>
            )}
          </Field>

          {/* ── Description ── */}
          <Field label="Description" icon={AlignLeft}>
            <textarea
              name="description"
              value={form.description}
              onChange={handleFieldChange}
              placeholder="Brief description of what this resource covers…"
              disabled={uploading}
              rows={3}
              className={`${inputCls} resize-none`}
            />
          </Field>

          {/* ── Academic metadata — 2-column grid ── */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Subject" icon={BookOpen}>
              <input
                type="text"
                name="subject"
                value={form.subject}
                onChange={handleFieldChange}
                placeholder="e.g. Computer Science"
                disabled={uploading}
                className={inputCls}
              />
            </Field>

            <Field label="Semester" icon={Hash}>
              <select
                name="semester"
                value={form.semester}
                onChange={handleFieldChange}
                disabled={uploading}
                className={inputCls}
              >
                <option value="">Select semester</option>
                {SEMESTERS.map((s) => (
                  <option key={s} value={s}>Semester {s}</option>
                ))}
              </select>
            </Field>

            <Field label="University" icon={GraduationCap}>
              <input
                type="text"
                name="university"
                value={form.university}
                onChange={handleFieldChange}
                placeholder="e.g. Stanford University"
                disabled={uploading}
                className={inputCls}
              />
            </Field>

            <Field label="College" icon={Building2}>
              <input
                type="text"
                name="college"
                value={form.college}
                onChange={handleFieldChange}
                placeholder="e.g. School of Engineering"
                disabled={uploading}
                className={inputCls}
              />
            </Field>

            <Field label="Branch" icon={Layers} className="sm:col-span-2">
              <input
                type="text"
                name="branch"
                value={form.branch}
                onChange={handleFieldChange}
                placeholder="e.g. Computer Science & Engineering"
                disabled={uploading}
                className={inputCls}
              />
            </Field>
          </div>

          {/* ── Upload progress bar ── */}
          {uploading && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="flex items-center space-x-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-400" />
                  <span>Uploading and processing…</span>
                </span>
                <span className="font-semibold text-indigo-400">{progress}%</span>
              </div>
              <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-indigo-500 to-violet-500 rounded-full transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-500">
                The backend is extracting text, generating embeddings, and indexing your PDF. This may take a moment.
              </p>
            </div>
          )}

          {/* ── Footer actions ── */}
          <div className="flex items-center justify-end space-x-3 pt-2 border-t border-slate-800 shrink-0">
            <button
              type="button"
              onClick={() => { if (!uploading) onClose(); }}
              disabled={uploading}
              className="px-5 py-2.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 font-semibold text-sm transition disabled:opacity-40"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={uploading}
              className="inline-flex items-center space-x-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-semibold text-sm shadow-lg shadow-indigo-600/30 transition disabled:opacity-50 disabled:cursor-not-allowed active:scale-95"
            >
              {uploading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Uploading…</span>
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4" />
                  <span>Upload Resource</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ResourceUpload;

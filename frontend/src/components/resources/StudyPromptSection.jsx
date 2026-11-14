import React, { useState, useEffect } from 'react';
import { studyPromptService } from '../../services/api';
import SaveNoteModal from '../notes/SaveNoteModal';
import {
  Sparkles,
  Loader2,
  AlertTriangle,
  Copy,
  Check,
  Download,
  RefreshCw,
  BookOpen,
  Info,
  WifiOff,
  FileText,
  BookMarked,
  Brain,
  GraduationCap,
  CheckCircle,
} from 'lucide-react';

import Card from '../ui/Card';
import Button from '../ui/Button';

const StudyPromptSection = ({ resourceId, resourceTitle }) => {
  const [prompt, setPrompt] = useState(null);
  const [charCount, setCharCount] = useState(0);
  const [generating, setGenerating] = useState(false);
  const [generationStep, setGenerationStep] = useState(0);
  const [error, setError] = useState(null);
  const [errorType, setErrorType] = useState(null);
  const [copied, setCopied] = useState(false);
  const [saveNoteOpen, setSaveNoteOpen] = useState(false);

  useEffect(() => {
    let interval;
    if (generating) {
      setGenerationStep(0);
      interval = setInterval(() => {
        setGenerationStep((prev) => (prev < 3 ? prev + 1 : prev));
      }, 3000);
    } else {
      setGenerationStep(0);
    }
    return () => clearInterval(interval);
  }, [generating]);

  const handleGenerate = async () => {
    if (generating) return;
    setGenerating(true);
    setError(null);
    setErrorType(null);
    setPrompt(null);

    try {
      const data = await studyPromptService.generate(resourceId);
      setPrompt(data.prompt);
      setCharCount(data.character_count);
    } catch (err) {
      const status = err.response?.status;
      const detail = err.response?.data?.detail || 'An unexpected error occurred.';

      if (status === 422) {
        setErrorType('no_text');
        setError(detail);
      } else if (status === 503) {
        setErrorType('service_unavailable');
        setError(detail);
      } else {
        setErrorType('unknown');
        setError(detail);
      }
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async () => {
    if (!prompt) return;
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback
      const textarea = document.createElement('textarea');
      textarea.value = prompt;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleDownload = () => {
    if (!prompt) return;
    const safeName = (resourceTitle || 'resource')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '_')
      .slice(0, 40);
    const filename = `study_prompt_${safeName}.txt`;
    const blob = new Blob([prompt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const steps = [
    { title: 'Document Parsing', desc: 'Processing full text and layout from the academic resource' },
    { title: 'Semantic Concept Extraction', desc: 'Mapping key definitions, formulas, and relationships' },
    { title: 'Pedagogical Plan Formulation', desc: 'Structuring active-recall questions, analogies, and spaced review guidelines' },
    { title: 'Tutor Prompt Compilation', desc: 'Assembling the deep personalized study shell' },
  ];

  return (
    <Card elevation="lg" className="!p-0 border border-[var(--border-color)] overflow-hidden shadow-[var(--shadow-3d)] relative">
      {/* Section Header */}
      <div className="relative px-8 py-8 bg-[var(--color-primary)] overflow-hidden">
        {/* Soft Background Accent */}
        <div className="absolute top-0 right-0 -mt-10 -mr-10 w-64 h-64 bg-[var(--color-secondary)]/20 rounded-full blur-3xl pointer-events-none"></div>
        
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start space-x-5">
            <div className="w-12 h-12 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center shadow-lg shrink-0">
              <Sparkles className="w-6 h-6 text-indigo-400" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-white tracking-tight">
                Study Prompt Generator
              </h2>
              <p className="text-slate-300 text-sm mt-1.5 leading-relaxed max-w-lg font-medium">
                Transform this document into a structured study prompt. Copy and paste the prompt into external AI models to act as a deep personal tutor.
              </p>
            </div>
          </div>

          {/* Generate / Regenerate Button */}
          {!generating && (
            <Button
              id="btn-generate-study-prompt"
              onClick={handleGenerate}
              disabled={generating}
              className="bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] text-white shadow-lg shrink-0"
            >
              {prompt ? (
                <>
                  <RefreshCw className="w-4 h-4 mr-2" />
                  Regenerate
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 mr-2" />
                  Create My Study Prompt
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      {/* Body Content */}
      <div className="p-8 space-y-6 bg-[var(--color-surface)]">

        {/* ── Idle State (no prompt generated yet) ── */}
        {!prompt && !generating && !error && (
          <div className="flex flex-col md:flex-row items-start md:items-center gap-6 p-6 rounded-xl bg-[var(--bg-app)] border border-[var(--border-color)]">
            <div className="flex items-center space-x-3.5 text-[var(--text-secondary)]">
              <Info className="w-5 h-5 text-[var(--color-accent)] shrink-0" />
              <p className="text-sm leading-relaxed font-semibold">
                Click <strong className="text-[var(--text-primary)]">Create My Study Prompt</strong> above to extract chapters, key formulas, and concepts. It generates a comprehensive AI tutor prompt optimized for external assistants.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              {['ChatGPT', 'Claude', 'Gemini'].map((llm) => (
                <span
                  key={llm}
                  className="px-2.5 py-1 rounded-md bg-[var(--color-card)] border border-[var(--border-color)] text-[var(--text-primary)] text-[10px] font-bold shadow-sm"
                >
                  {llm}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* ── Generating State (Premium Step Planning UX) ── */}
        {generating && (
          <div className="p-6 md:p-8 rounded-xl bg-[var(--bg-app)] border border-[var(--border-color)] space-y-6 shadow-inner">
            <div className="flex items-center space-x-4">
              <div className="p-3 rounded-xl bg-[var(--color-card)] border border-[var(--border-color)] flex items-center justify-center shrink-0 shadow-sm">
                <Loader2 className="w-6 h-6 text-[var(--color-accent)] animate-spin" />
              </div>
              <div>
                <h4 className="text-sm font-extrabold text-[var(--text-primary)]">Analyzing Study Guide</h4>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5 font-medium">Extracting subject knowledge to structure tutor prompt</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {steps.map((step, idx) => {
                const isActive = idx === generationStep;
                const isCompleted = idx < generationStep;
                const isPending = idx > generationStep;

                return (
                  <div
                    key={step.title}
                    className={`p-4 rounded-xl border transition-all duration-[var(--transition-medium)] ${
                      isActive 
                        ? 'bg-[var(--color-card)] border-[var(--color-accent)]/40 shadow-sm scale-[1.02]' 
                        : isCompleted
                        ? 'bg-[var(--color-card)]/50 border-[var(--color-success)]/20 opacity-80'
                        : 'bg-[var(--color-card)]/20 border-[var(--border-color)] opacity-50'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">Step {idx + 1}</span>
                      {isCompleted ? (
                        <CheckCircle className="w-4.5 h-4.5 text-[var(--color-success)]" />
                      ) : isActive ? (
                        <Loader2 className="w-4 h-4 text-[var(--color-accent)] animate-spin" />
                      ) : (
                        <div className="w-4 h-4 rounded-full border-2 border-[var(--border-color)]" />
                      )}
                    </div>
                    <h5 className="text-xs font-extrabold text-[var(--text-primary)] mb-1">{step.title}</h5>
                    <p className="text-[10px] text-[var(--text-secondary)] leading-relaxed font-semibold">{step.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── Error States ── */}
        {error && !generating && (
          <div className={`p-6 rounded-xl border space-y-3 shadow-sm ${
            errorType === 'no_text'
              ? 'bg-[var(--color-warning)]/5 border-[var(--color-warning)]/20'
              : 'bg-[var(--color-danger)]/5 border-[var(--color-danger)]/20'
          }`}>
            <div className="flex items-start space-x-3">
              {errorType === 'service_unavailable' ? (
                <WifiOff className="w-5 h-5 text-[var(--color-danger)] shrink-0 mt-0.5" />
              ) : errorType === 'no_text' ? (
                <FileText className="w-5 h-5 text-[var(--color-warning)] shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-[var(--color-danger)] shrink-0 mt-0.5" />
              )}
              <div>
                <p className={`text-sm font-bold ${
                  errorType === 'no_text' ? 'text-[var(--color-warning)]' : 'text-[var(--color-danger)]'
                }`}>
                  {errorType === 'no_text'
                    ? 'No Extractable Text'
                    : errorType === 'service_unavailable'
                    ? 'AI Service Unavailable'
                    : 'Generation Failed'}
                </p>
                <p className="text-[var(--text-secondary)] text-sm mt-1 leading-relaxed font-semibold">{error}</p>
              </div>
            </div>
            {errorType !== 'no_text' && (
              <Button
                onClick={handleGenerate}
                variant="secondary"
                className="mt-2"
              >
                <RefreshCw className="w-3.5 h-3.5 mr-2" />
                Retry
              </Button>
            )}
          </div>
        )}

        {/* ── Prompt Result ── */}
        {prompt && !generating && (
          <div className="space-y-4">
            {/* Metadata Bar */}
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center space-x-3">
                <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-md bg-[var(--color-success)]/10 border border-[var(--color-success)]/20 text-[var(--color-success)] text-xs font-bold shadow-sm">
                  <Check className="w-3.5 h-3.5" />
                  <span>Prompt Ready</span>
                </span>
                <span className="text-[var(--text-secondary)] text-xs font-bold">
                  {charCount.toLocaleString()} characters (Editable below)
                </span>
              </div>
              {/* Action Buttons */}
              <div className="flex items-center gap-2 flex-wrap">
                <Button
                  id="btn-copy-study-prompt"
                  onClick={handleCopy}
                  variant="secondary"
                  className={copied ? '!bg-[var(--color-success)]/10 !border-[var(--color-success)]/30 !text-[var(--color-success)]' : ''}
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4 mr-2" />
                      Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 mr-2" />
                      Copy Prompt
                    </>
                  )}
                </Button>

                <Button
                  id="btn-download-study-prompt"
                  onClick={handleDownload}
                  variant="secondary"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Download .txt
                </Button>

                <Button
                  id="btn-save-prompt-as-note"
                  onClick={() => setSaveNoteOpen(true)}
                  className="bg-[var(--color-secondary)]/10 text-[var(--color-secondary)] hover:bg-[var(--color-secondary)]/20 hover:text-[var(--color-secondary)] border-transparent shadow-none"
                >
                  <FileText className="w-4 h-4 mr-2" />
                  Save to Notes
                </Button>
              </div>
            </div>

            {/* Prompt Textarea */}
            <div className="relative">
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                id="study-prompt-output"
                rows={15}
                className="w-full rounded-xl bg-[var(--bg-app)] border border-[var(--border-color)] focus:border-[var(--color-accent)] focus:ring-1 focus:ring-[var(--color-accent)] text-[var(--text-primary)] text-sm font-mono leading-relaxed p-6 outline-none resize-y transition shadow-inner font-medium"
                style={{ minHeight: '300px' }}
              />
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between flex-wrap gap-2 pt-2 border-t border-[var(--border-color)]">
              <p className="text-[var(--text-muted)] text-[11px] font-semibold flex items-center space-x-1">
                <Brain className="w-3.5 h-3.5 text-[var(--color-secondary)]" />
                <span>Works with ChatGPT, Claude, Gemini, and all major LLM assistants.</span>
              </p>
              <button
                onClick={handleGenerate}
                className="inline-flex items-center space-x-1.5 text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--color-accent)] transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Regenerate Prompt</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Save as Note Modal */}
      <SaveNoteModal
        isOpen={saveNoteOpen}
        onClose={() => setSaveNoteOpen(false)}
        initialTitle={`Study Prompt: ${resourceTitle || 'Untitled Resource'}`}
        initialContent={prompt || ''}
        prefilledResourceId={resourceId}
        onSuccess={() => setSaveNoteOpen(false)}
      />
    </Card>
  );
};

export default StudyPromptSection;

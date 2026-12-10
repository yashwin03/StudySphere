import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Bot,
  Plus,
  Send,
  Square,
  Trash2,
  Loader2,
  AlertCircle,
  FileText,
  Library,
  BookmarkPlus,
  MessageSquare,
} from 'lucide-react';
import { conversationService, resourceService, apiErrorMessage } from '../services/api';
import SaveNoteModal from '../components/notes/SaveNoteModal';

const MAX_QUESTION = 2000;

// Sources arrive as [{ resource_id, title, score }].
const SourceChips = ({ sources }) => {
  if (!sources?.length) return null;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">Sources</span>
      {sources.map((s) => (
        <Link
          key={s.resource_id}
          to={`/resources/${s.resource_id}`}
          className="inline-flex items-center gap-1.5 max-w-[16rem] px-2.5 py-1 rounded-full text-xs font-semibold bg-[var(--color-surface)] border border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--color-secondary)]/50"
        >
          <FileText className="w-3 h-3 shrink-0" aria-hidden="true" />
          <span className="truncate">{s.title || `Resource #${s.resource_id}`}</span>
        </Link>
      ))}
    </div>
  );
};

const Message = ({ message, onSave }) => {
  const isUser = message.role === 'user';
  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[85%] rounded-[var(--radius-lg)] px-4 py-3 text-sm leading-relaxed ${
          isUser
            ? 'bg-[var(--color-accent)] text-white'
            : 'bg-[var(--color-card)] border border-[var(--border-color)] text-[var(--text-primary)]'
        }`}
      >
        {!isUser && (
          <div className="flex items-center gap-1.5 mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--color-secondary)]">
            <Bot className="w-3.5 h-3.5" aria-hidden="true" /> StudySphere AI
          </div>
        )}
        <p className="whitespace-pre-wrap break-words">
          {message.content}
          {message.streaming && <span className="inline-block w-2 h-4 ml-0.5 align-text-bottom bg-[var(--color-secondary)] animate-pulse" aria-hidden="true" />}
        </p>
        {!isUser && <SourceChips sources={message.sources} />}
        {!isUser && !message.streaming && message.content && onSave && (
          <button
            type="button"
            onClick={() => onSave(message)}
            className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <BookmarkPlus className="w-3.5 h-3.5" /> Save as note
          </button>
        )}
      </div>
    </div>
  );
};

const Assistant = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const [resources, setResources] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  // '' = whole library, else a resource id. /assistant?resource=12 preselects one.
  const [scope, setScope] = useState(() => searchParams.get('resource') || '');

  const [question, setQuestion] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [error, setError] = useState(null);
  const [noteFor, setNoteFor] = useState(null);

  const abortRef = useRef(null);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  const resourceTitle = useCallback(
    (id) => resources.find((r) => r.id === id)?.title || `Resource #${id}`,
    [resources],
  );
  const activeConversation = conversations.find((c) => c.id === activeId) || null;

  // Initial load: conversations + resources (for the scope picker).
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [convs, res] = await Promise.all([
          conversationService.getConversations(),
          resourceService.getResources().catch(() => []),
        ]);
        if (!active) return;
        setConversations(Array.isArray(convs) ? convs : []);
        setResources(Array.isArray(res) ? res : []);
      } catch (err) {
        if (active) setError(apiErrorMessage(err, 'Could not load your conversations.'));
      } finally {
        if (active) setLoadingList(false);
      }
    })();
    return () => {
      active = false;
      abortRef.current?.abort();
    };
  }, []);

  // Drop the deep-link parameter once it has been read.
  useEffect(() => {
    if (searchParams.has('resource')) {
      setSearchParams({}, { replace: true });
      inputRef.current?.focus();
    }
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages]);

  const openConversation = async (id) => {
    if (sending || id === activeId) return;
    setActiveId(id);
    setError(null);
    setLoadingThread(true);
    try {
      const detail = await conversationService.getConversation(id);
      setMessages(detail.messages || []);
      setScope(detail.resource_id ? String(detail.resource_id) : '');
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not open this conversation.'));
      setMessages([]);
    } finally {
      setLoadingThread(false);
    }
  };

  const startNewChat = () => {
    if (sending) return;
    setActiveId(null);
    setMessages([]);
    setError(null);
    inputRef.current?.focus();
  };

  const deleteConversation = async (id) => {
    if (!window.confirm('Delete this conversation? This cannot be undone.')) return;
    try {
      await conversationService.deleteConversation(id);
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (id === activeId) startNewChat();
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not delete the conversation.'));
    }
  };

  const updateLastAssistant = (patch) =>
    setMessages((prev) => {
      const next = [...prev];
      const last = next[next.length - 1];
      if (last?.role === 'assistant') next[next.length - 1] = { ...last, ...patch(last) };
      return next;
    });

  const send = async (e) => {
    e?.preventDefault();
    const q = question.trim();
    if (!q || sending) return;

    setError(null);
    setSending(true);

    let conversationId = activeId;
    const isNewConversation = !conversationId;
    try {
      if (isNewConversation) {
        const created = await conversationService.createConversation(scope ? Number(scope) : null);
        conversationId = created.id;
        setActiveId(created.id);
        setConversations((prev) => [created, ...prev]);
      }
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not start a conversation.'));
      setSending(false);
      return;
    }

    setQuestion('');
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', content: q },
      { id: `a-${Date.now()}`, role: 'assistant', content: '', streaming: true, sources: [] },
    ]);

    const controller = new AbortController();
    abortRef.current = controller;
    let failed = null;

    try {
      await conversationService.sendMessageStream(conversationId, q, {
        signal: controller.signal,
        onSources: (sources) => updateLastAssistant(() => ({ sources })),
        onToken: (text) => updateLastAssistant((last) => ({ content: last.content + text })),
        onComplete: (data) =>
          updateLastAssistant((last) => ({
            id: data.message_id ?? last.id,
            streaming: false,
            sources: data.sources?.length ? data.sources : last.sources,
          })),
        onError: (message) => {
          failed = message;
        },
      });
    } catch (err) {
      failed = err.name === 'AbortError' ? 'stopped' : apiErrorMessage(err, err.message || 'The assistant could not answer.');
    } finally {
      abortRef.current = null;
    }

    if (failed) {
      // Nothing was saved server-side: drop the unfinished pair and give the
      // question back so the student can retry without retyping it.
      setMessages((prev) => prev.slice(0, -2));
      setQuestion(q);
      if (failed !== 'stopped') setError(failed);
      // A conversation created for this question has nothing in it: remove it
      // rather than leave an empty entry in the list.
      if (isNewConversation) {
        conversationService.deleteConversation(conversationId).catch(() => {});
        setConversations((prev) => prev.filter((c) => c.id !== conversationId));
        setActiveId(null);
      }
    } else {
      setConversations((prev) => {
        const current = prev.find((c) => c.id === conversationId);
        const rest = prev.filter((c) => c.id !== conversationId);
        return current ? [{ ...current, title: current.title || q.slice(0, 160) }, ...rest] : prev;
      });
    }
    setSending(false);
    inputRef.current?.focus();
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send();
    }
  };

  const scopeLabel = activeConversation
    ? activeConversation.resource_id
      ? resourceTitle(activeConversation.resource_id)
      : 'Whole library'
    : scope
      ? resourceTitle(Number(scope))
      : 'Whole library';

  return (
    <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 lg:h-[calc(100vh-8rem)]">
      {/* ── Conversation list ── */}
      <aside className="lg:col-span-4 xl:col-span-3 flex flex-col bg-[var(--color-card)] border border-[var(--border-color)] rounded-[var(--radius-lg)] shadow-[var(--shadow-soft)] min-h-0 max-h-80 lg:max-h-none">
        <div className="p-4 border-b border-[var(--border-color)]">
          <button
            type="button"
            onClick={startNewChat}
            disabled={sending}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[var(--radius-md)] text-sm font-bold bg-[var(--color-accent)] text-white hover:bg-[var(--color-accent-hover)] disabled:opacity-50"
          >
            <Plus className="w-4 h-4" /> New chat
          </button>
        </div>
        <nav aria-label="Conversations" className="flex-1 overflow-y-auto p-2">
          {loadingList ? (
            <div className="flex justify-center py-8"><Loader2 className="w-5 h-5 animate-spin text-[var(--text-muted)]" /></div>
          ) : conversations.length === 0 ? (
            <p className="px-3 py-6 text-sm text-center text-[var(--text-muted)]">No conversations yet.</p>
          ) : (
            <ul className="space-y-1">
              {conversations.map((c) => (
                <li key={c.id} className="group relative">
                  <button
                    type="button"
                    onClick={() => openConversation(c.id)}
                    aria-current={c.id === activeId ? 'true' : undefined}
                    className={`w-full text-left pl-3 pr-10 py-2.5 rounded-[var(--radius-md)] transition-colors ${
                      c.id === activeId
                        ? 'bg-[var(--color-accent)]/15 text-[var(--text-primary)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--color-surface-hover)]'
                    }`}
                  >
                    <span className="block text-sm font-semibold truncate">{c.title || 'New conversation'}</span>
                    <span className="flex items-center gap-1 text-[11px] text-[var(--text-muted)] truncate">
                      {c.resource_id ? <FileText className="w-3 h-3 shrink-0" /> : <Library className="w-3 h-3 shrink-0" />}
                      {c.resource_id ? resourceTitle(c.resource_id) : 'Whole library'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteConversation(c.id)}
                    aria-label={`Delete conversation: ${c.title || 'New conversation'}`}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-[var(--text-muted)] opacity-100 lg:opacity-0 lg:group-hover:opacity-100 focus:opacity-100 hover:text-[var(--color-danger)]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </nav>
      </aside>

      {/* ── Chat panel ── */}
      <section className="lg:col-span-8 xl:col-span-9 flex flex-col bg-[var(--color-surface)] border border-[var(--border-color)] rounded-[var(--radius-lg)] shadow-[var(--shadow-soft)] min-h-[60vh] lg:min-h-0">
        <header className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-[var(--border-color)]">
          <div className="min-w-0">
            <h1 className="text-lg font-extrabold text-[var(--text-primary)] flex items-center gap-2">
              <Bot className="w-5 h-5 text-[var(--color-secondary)]" aria-hidden="true" /> AI Study Assistant
            </h1>
            <p className="text-xs text-[var(--text-muted)] truncate">
              Answers only from your library’s documents · Searching: <span className="text-[var(--text-secondary)] font-semibold">{scopeLabel}</span>
            </p>
          </div>
          {!activeConversation && (
            <label className="flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)]">
              Ask about
              <select
                value={scope}
                onChange={(e) => setScope(e.target.value)}
                disabled={sending}
                className="max-w-[14rem] px-3 py-2 bg-[var(--color-card)] border border-[var(--border-color)] rounded-[var(--radius-md)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--border-color-focus)]"
              >
                <option value="">Whole library</option>
                {resources.map((r) => (
                  <option key={r.id} value={String(r.id)}>{r.title}</option>
                ))}
              </select>
            </label>
          )}
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-6 space-y-4" aria-live="polite">
          {loadingThread ? (
            <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-[var(--text-muted)]" /></div>
          ) : messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 px-4">
              <MessageSquare className="w-10 h-10 text-[var(--color-accent)] mb-4" aria-hidden="true" />
              <p className="text-base font-bold text-[var(--text-primary)]">Ask anything about your study material</p>
              <p className="mt-1 text-sm text-[var(--text-secondary)] max-w-md">
                Answers are grounded in the uploaded documents and list the sources they came from.
                Pick one resource above to keep the conversation focused on it.
              </p>
            </div>
          ) : (
            messages.map((m) => (
              <Message
                key={m.id}
                message={m}
                onSave={(msg) => setNoteFor(msg)}
              />
            ))
          )}
          <div ref={bottomRef} />
        </div>

        {error && (
          <div role="alert" className="mx-5 mb-3 flex items-start gap-2 px-4 py-3 rounded-[var(--radius-md)] bg-[var(--color-danger)]/10 border border-[var(--color-danger)]/30 text-sm text-[var(--text-primary)]">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-[var(--color-danger)]" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={send} className="px-5 pb-5">
          <div className="flex items-end gap-3 p-2 bg-[var(--color-card)] border border-[var(--border-color)] rounded-[var(--radius-lg)] focus-within:ring-2 focus-within:ring-[var(--border-color-focus)]">
            <label htmlFor="assistant-question" className="sr-only">Your question</label>
            <textarea
              id="assistant-question"
              ref={inputRef}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={onKeyDown}
              rows={2}
              maxLength={MAX_QUESTION}
              placeholder="Ask a question… (Enter to send, Shift+Enter for a new line)"
              className="flex-1 resize-none bg-transparent px-3 py-2 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none"
            />
            {sending ? (
              <button
                type="button"
                onClick={() => abortRef.current?.abort()}
                aria-label="Stop generating"
                className="p-3 rounded-[var(--radius-md)] bg-[var(--color-surface-hover)] text-[var(--text-primary)] hover:bg-[var(--color-danger)]/20"
              >
                <Square className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!question.trim()}
                aria-label="Send question"
                className="p-3 rounded-[var(--radius-md)] bg-[var(--color-accent)] text-white hover:bg-[var(--color-accent-hover)] disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Send className="w-4 h-4" />
              </button>
            )}
          </div>
          <p className="mt-1.5 text-right text-[11px] text-[var(--text-muted)]">{question.length}/{MAX_QUESTION}</p>
        </form>
      </section>

      <SaveNoteModal
        isOpen={Boolean(noteFor)}
        onClose={() => setNoteFor(null)}
        initialTitle={activeConversation?.title || ''}
        initialContent={noteFor?.content || ''}
        conversationId={activeId}
        resourceId={activeConversation?.resource_id || null}
        onSuccess={() => setNoteFor(null)}
      />
    </div>
  );
};

export default Assistant;

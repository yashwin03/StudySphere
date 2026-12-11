import React, { useCallback, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Bot,
  FileSearch,
  FileText,
  FolderOpen,
  GraduationCap,
  Library,
  Plus,
  ScanText,
  Sparkles,
  Upload,
  MessageSquareText,
  NotebookPen,
} from 'lucide-react';
import LiquidGlass from '../components/glass/LiquidGlass';
import GlassBackdrop from '../components/glass/GlassBackdrop';
import PaletteSwitcher from '../components/glass/PaletteSwitcher';
import { useAuth } from '../context/AuthContext';

const FEATURES = [
  { icon: Library, title: 'One shared library', body: 'Notes, past papers and lab manuals from your class in one place, filterable by subject, semester and branch.' },
  { icon: FileSearch, title: 'Search by meaning', body: 'Ask “how does a deadlock happen?” and find the right passage, even when the notes never use those words.' },
  { icon: Bot, title: 'AI that cites sources', body: 'The assistant answers only from your uploaded documents and links every answer to the PDF it came from.' },
  { icon: Sparkles, title: 'Study prompts', body: 'Turn any document into a ready-made tutor prompt for ChatGPT, Claude or Gemini, without uploading it again.' },
  { icon: NotebookPen, title: 'Notes & collections', body: 'Save good answers as notes, tag and pin them, and group resources into collections for each exam.' },
  { icon: ScanText, title: 'Scanned PDFs too', body: 'Photographed or scanned handouts are read with OCR, so they become searchable like any other document.' },
];

const STEPS = [
  { icon: Upload, title: 'Upload', body: 'Add a PDF with its subject and semester. StudySphere extracts and indexes the text in seconds.' },
  { icon: MessageSquareText, title: 'Ask', body: 'Question the whole library or a single document. Answers stream in with their sources.' },
  { icon: BookOpen, title: 'Revise', body: 'Keep the best answers as notes and build collections for the night before the exam.' },
];

const FAQS = [
  {
    q: 'Where do the AI’s answers come from?',
    a: 'Only from passages retrieved from documents uploaded to StudySphere. Each answer lists the resources it used, and when the documents don’t cover a question the assistant says so instead of guessing.',
  },
  {
    q: 'Who can see what I upload?',
    a: 'Uploaded resources are shared with every signed-in student, which is what makes the library useful. Your notes, bookmarks, collections and AI conversations are private to your account.',
  },
  {
    q: 'What can I upload?',
    a: 'PDF files up to 50 MB. Text-based PDFs are indexed straight away; scanned pages are read with OCR. Other formats such as Word or PowerPoint aren’t supported yet; export them to PDF first.',
  },
  {
    q: 'Can I use my own AI assistant instead?',
    a: 'Yes. Open a resource and use the study prompt generator: it writes a detailed tutoring prompt from the document that you can paste into ChatGPT, Claude or Gemini.',
  },
  {
    q: 'Does the glass effect work in every browser?',
    a: 'The full refraction runs in Chrome, Edge and other Chromium browsers. Safari and Firefox show frosted glass instead, and everything works the same.',
  },
];

const scrollToId = (id) => (e) => {
  const el = document.getElementById(id);
  if (!el) return;
  e.preventDefault();
  el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  history.replaceState(null, '', `#${id}`);
};

// ─── Draggable refracting lens over the headline ─────────────────────────────
const Lens = ({ boundsRef }) => {
  const [pos, setPos] = useState({ x: 0.66, y: 0.32 }); // fraction of the bounds
  const drag = useRef(null);

  const onPointerDown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId };
  };
  const onPointerMove = useCallback(
    (e) => {
      if (!drag.current || !boundsRef.current) return;
      const r = boundsRef.current.getBoundingClientRect();
      setPos({
        x: Math.min(0.95, Math.max(0.05, (e.clientX - r.left) / r.width)),
        y: Math.min(0.9, Math.max(0.05, (e.clientY - r.top) / r.height)),
      });
    },
    [boundsRef],
  );
  const onPointerUp = () => {
    drag.current = null;
  };

  return (
    <div
      className="absolute z-10 hidden md:block -translate-x-1/2 -translate-y-1/2 touch-none cursor-grab active:cursor-grabbing"
      style={{ left: `${pos.x * 100}%`, top: `${pos.y * 100}%` }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      aria-hidden="true"
    >
      <LiquidGlass radius={95} profile="lens" bezel={60} strength={1.15} blur={0} tint="rgba(255,255,255,0.04)" className="size-[150px] lg:size-[190px]" />
      <p className="mt-3 text-center font-mono text-[11px] tracking-wide text-[var(--ink-muted)] select-none">← drag me →</p>
    </div>
  );
};

// ─── Product illustration inside a glass panel ───────────────────────────────
const Preview = () => (
  <LiquidGlass radius={32} className="mx-auto max-w-5xl overflow-hidden text-[var(--ink)]">
    <div className="grid min-h-[420px] grid-cols-1 md:grid-cols-[220px_1fr]">
      <div className="hidden md:flex flex-col gap-1 border-r border-white/40 p-5 text-sm">
        <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">Conversations</p>
        {['Normal forms in DBMS', 'TCP vs UDP', 'Deadlock conditions'].map((t, i) => (
          <div key={t} className={`rounded-xl px-3 py-2 ${i === 0 ? 'bg-white/55 font-semibold' : 'text-[var(--ink-soft)]'}`}>
            <span className="block truncate">{t}</span>
          </div>
        ))}
        <p className="mt-5 mb-2 text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">Collections</p>
        {['DBMS end-sem', 'Computer Networks'].map((t) => (
          <div key={t} className="flex items-center gap-2 rounded-xl px-3 py-2 text-[var(--ink-soft)]">
            <FolderOpen className="size-4" /> <span className="truncate">{t}</span>
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-4 p-6 md:p-8">
        <div className="self-end max-w-md rounded-2xl rounded-br-md bg-[var(--ink)] px-4 py-3 text-sm text-white">
          What’s the difference between 3NF and BCNF?
        </div>
        <div className="max-w-xl rounded-2xl rounded-bl-md bg-white/60 px-5 py-4 text-sm leading-relaxed">
          <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
            <Bot className="size-3.5" /> StudySphere AI
          </p>
          <p>
            Both remove redundancy, but BCNF is stricter. A table is in 3NF if every non-key attribute depends only on keys,
            while BCNF requires that the left side of <em>every</em> functional dependency is a superkey.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">Sources</span>
            {['DBMS Module 2 Notes', 'Normalization handout'].map((s) => (
              <span key={s} className="inline-flex items-center gap-1 rounded-full bg-white/70 px-2.5 py-1 text-xs font-semibold text-[var(--ink-soft)]">
                <FileText className="size-3" /> {s}
              </span>
            ))}
          </div>
        </div>
        <div className="mt-auto flex items-center gap-3 rounded-2xl bg-white/45 px-4 py-3 text-sm text-[var(--ink-muted)]">
          Ask a follow-up…
          <span className="ml-auto grid size-8 place-items-center rounded-xl bg-[var(--ink)] text-white">
            <ArrowRight className="size-4" />
          </span>
        </div>
      </div>
    </div>
  </LiquidGlass>
);

const FaqItem = ({ item, open, onToggle, index }) => (
  <LiquidGlass radius={22} className="text-[var(--ink)]">
    <h3>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={`faq-panel-${index}`}
        id={`faq-button-${index}`}
        className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left text-base font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ink)] rounded-[22px]"
      >
        {item.q}
        <span className={`grid size-7 shrink-0 place-items-center rounded-full bg-white/70 transition-transform duration-300 ${open ? 'rotate-45' : ''}`}>
          <Plus className="size-4" aria-hidden="true" />
        </span>
      </button>
    </h3>
    <div id={`faq-panel-${index}`} role="region" aria-labelledby={`faq-button-${index}`} className="landing-faq-answer" data-open={open}>
      <div>
        <p className="px-6 pb-5 text-[15px] leading-relaxed text-[var(--ink-soft)]">{item.a}</p>
      </div>
    </div>
  </LiquidGlass>
);

const Landing = () => {
  const { isAuthenticated } = useAuth();
  const heroRef = useRef(null);
  const [openFaq, setOpenFaq] = useState(0);

  const primaryCta = isAuthenticated
    ? { to: '/dashboard', label: 'Open StudySphere' }
    : { to: '/register', label: 'Start for free' };

  return (
    <div className="landing relative min-h-screen overflow-x-hidden">
      <GlassBackdrop />

      {/* ── Navigation ── */}
      <header className="sticky top-4 z-40 px-4">
        <LiquidGlass as="nav" radius={999} aria-label="Main" className="mx-auto flex max-w-[860px] items-center gap-2 py-2 pl-5 pr-2">
          <Link to="/" className="flex items-center gap-2 font-bold text-[var(--ink)]">
            <span className="grid size-7 place-items-center rounded-full text-white" style={{ background: 'linear-gradient(135deg, var(--c1), var(--c2))' }}>
              <GraduationCap className="size-4" aria-hidden="true" />
            </span>
            StudySphere
          </Link>
          <div className="ml-6 hidden items-center gap-1 text-[15px] font-medium sm:flex">
            {[['features', 'Features'], ['how', 'How it works'], ['faq', 'FAQ']].map(([id, label]) => (
              <a key={id} href={`#${id}`} onClick={scrollToId(id)} className="rounded-full px-3 py-1.5 text-[var(--ink-soft)] hover:bg-white/50 hover:text-[var(--ink)]">
                {label}
              </a>
            ))}
          </div>
          <div className="ml-auto flex items-center gap-1">
            {!isAuthenticated && (
              <Link to="/login" className="rounded-full px-4 py-2 text-[15px] font-medium text-[var(--ink-soft)] hover:bg-white/50 hover:text-[var(--ink)]">
                Log in
              </Link>
            )}
            <Link to={primaryCta.to} className="rounded-full bg-[var(--ink)] px-5 py-2.5 text-[15px] font-semibold text-white hover:bg-black">
              {isAuthenticated ? 'Open app' : 'Get started'}
            </Link>
          </div>
        </LiquidGlass>
      </header>

      <main>
        {/* ── Hero ── */}
        <section id="top" className="relative px-6 pt-24 pb-20 text-center md:pt-28">
          <LiquidGlass radius={999} className="mx-auto inline-flex items-center gap-2 px-4 py-2 text-sm font-medium">
            <span className="size-2 rounded-full" style={{ background: 'var(--c2)' }} aria-hidden="true" />
            AI study assistant that cites your class notes
          </LiquidGlass>

          <div ref={heroRef} className="relative mx-auto mt-8 max-w-5xl">
            <h1 className="text-[clamp(3rem,9vw,7.5rem)] font-black leading-[0.95] tracking-[-0.04em]">
              Your class notes,
              <br />
              made <span className="glass-gradient-text">answerable</span>.
            </h1>
            <Lens boundsRef={heroRef} />
          </div>

          <p className="mx-auto mt-8 max-w-xl text-lg leading-relaxed text-[var(--ink-soft)]">
            StudySphere puts your class’s PDFs in one library, finds passages by meaning, and answers your questions with an AI that shows exactly which document it used.
          </p>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
            <Link to={primaryCta.to} className="inline-flex items-center gap-2 rounded-full bg-[var(--ink)] px-7 py-4 text-base font-semibold text-white shadow-lg shadow-black/10 hover:bg-black">
              {primaryCta.label} <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <LiquidGlass as="a" href="#how" onClick={scrollToId('how')} radius={999} className="px-7 py-4 text-base font-semibold text-[var(--ink)]">
              See how it works
            </LiquidGlass>
          </div>
          <p className="mt-8 font-mono text-xs tracking-[0.2em] text-[var(--ink-muted)]">PDF · OCR · SEMANTIC SEARCH · CITED ANSWERS</p>
        </section>

        {/* ── Product preview ── */}
        <section aria-label="Product preview" className="px-6 pb-28">
          <Preview />
        </section>

        {/* ── Features ── */}
        <section id="features" className="scroll-mt-28 px-6 pb-28">
          <div className="mx-auto max-w-6xl">
            <p className="text-center font-mono text-xs tracking-[0.2em] text-[var(--ink-muted)]">FEATURES</p>
            <h2 className="mt-3 text-center text-[clamp(2.2rem,5vw,3.8rem)] font-black tracking-[-0.03em]">Everything in one clear place.</h2>
            <p className="mx-auto mt-4 max-w-xl text-center text-lg text-[var(--ink-soft)]">Collect, find and understand your course material without digging through group chats.</p>
            <ul className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map(({ icon: Icon, title, body }) => (
                <li key={title}>
                  <LiquidGlass radius={30} className="h-full p-7 transition-transform duration-500 hover:-translate-y-1">
                    <span className="grid size-12 place-items-center rounded-2xl bg-white/60">
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <h3 className="mt-6 text-xl font-bold">{title}</h3>
                    <p className="mt-2 leading-relaxed text-[var(--ink-soft)]">{body}</p>
                  </LiquidGlass>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ── How it works ── */}
        <section id="how" className="scroll-mt-28 px-6 pb-28">
          <div className="mx-auto max-w-6xl">
            <p className="text-center font-mono text-xs tracking-[0.2em] text-[var(--ink-muted)]">HOW IT WORKS</p>
            <h2 className="mt-3 text-center text-[clamp(2.2rem,5vw,3.8rem)] font-black tracking-[-0.03em]">From PDF to answer in three steps.</h2>
            <ol className="mt-14 grid gap-5 md:grid-cols-3">
              {STEPS.map(({ icon: Icon, title, body }, i) => (
                <li key={title}>
                  <LiquidGlass radius={30} className="h-full p-7">
                    <div className="flex items-center justify-between">
                      <span className="grid size-12 place-items-center rounded-2xl bg-white/60">
                        <Icon className="size-5" aria-hidden="true" />
                      </span>
                      <span className="font-mono text-sm text-[var(--ink-muted)]">0{i + 1}</span>
                    </div>
                    <h3 className="mt-6 text-xl font-bold">{title}</h3>
                    <p className="mt-2 leading-relaxed text-[var(--ink-soft)]">{body}</p>
                  </LiquidGlass>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ── FAQ ── */}
        <section id="faq" className="scroll-mt-28 px-6 pb-28">
          <div className="mx-auto max-w-3xl">
            <p className="text-center font-mono text-xs tracking-[0.2em] text-[var(--ink-muted)]">FAQ</p>
            <h2 className="mt-3 text-center text-[clamp(2.2rem,5vw,3.8rem)] font-black tracking-[-0.03em]">Questions, clearly answered.</h2>
            <div className="mt-12 space-y-3">
              {FAQS.map((item, i) => (
                <FaqItem key={item.q} item={item} index={i} open={openFaq === i} onToggle={() => setOpenFaq(openFaq === i ? null : i)} />
              ))}
            </div>
          </div>
        </section>

        {/* ── Call to action ── */}
        <section className="px-6 pb-16">
          <LiquidGlass radius={44} className="mx-auto max-w-5xl px-6 py-20 text-center">
            <span className="mx-auto grid size-14 place-items-center rounded-full text-white" style={{ background: 'linear-gradient(135deg, var(--c1), var(--c2))' }}>
              <GraduationCap className="size-7" aria-hidden="true" />
            </span>
            <h2 className="mt-6 text-[clamp(2.4rem,6vw,4.5rem)] font-black tracking-[-0.03em]">Make room to learn.</h2>
            <p className="mt-4 text-lg text-[var(--ink-soft)]">Bring your notes together and start asking better questions.</p>
            <Link to={primaryCta.to} className="mt-8 inline-flex items-center gap-2 rounded-full bg-[var(--ink)] px-7 py-4 text-base font-semibold text-white hover:bg-black">
              {primaryCta.label} <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </LiquidGlass>
        </section>
      </main>

      <footer className="px-6 pb-28">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 text-sm text-[var(--ink-muted)]">
          <span className="flex items-center gap-2 font-bold text-[var(--ink)]">
            <GraduationCap className="size-4" aria-hidden="true" /> StudySphere
          </span>
          <nav aria-label="Footer" className="flex gap-5">
            <a href="#features" onClick={scrollToId('features')} className="hover:text-[var(--ink)]">Features</a>
            <a href="#faq" onClick={scrollToId('faq')} className="hover:text-[var(--ink)]">FAQ</a>
            <Link to="/login" className="hover:text-[var(--ink)]">Log in</Link>
            <Link to="/register" className="hover:text-[var(--ink)]">Sign up</Link>
          </nav>
          <span>© {new Date().getFullYear()} StudySphere</span>
        </div>
      </footer>

      {/* ── Palette switcher ── */}
      <div className="fixed bottom-5 left-1/2 z-40 -translate-x-1/2">
        <PaletteSwitcher />
      </div>
    </div>
  );
};

export default Landing;

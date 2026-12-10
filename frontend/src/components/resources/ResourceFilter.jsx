import React, { useState } from 'react';
import { Filter, RotateCcw, Search, BookOpen, GraduationCap, Building2, Layers } from 'lucide-react';

const ResourceFilter = ({ onFilterChange, onReset, activeFilters }) => {
  const [subject, setSubject] = useState(activeFilters.subject || '');
  const [semester, setSemester] = useState(activeFilters.semester || '');
  const [university, setUniversity] = useState(activeFilters.university || '');
  const [college, setCollege] = useState(activeFilters.college || '');
  const [branch, setBranch] = useState(activeFilters.branch || '');

  const handleApply = (e) => {
    e?.preventDefault();
    onFilterChange({
      subject: subject.trim() || undefined,
      semester: semester ? parseInt(semester, 10) : undefined,
      university: university.trim() || undefined,
      college: college.trim() || undefined,
      branch: branch.trim() || undefined,
    });
  };

  const handleReset = () => {
    setSubject('');
    setSemester('');
    setUniversity('');
    setCollege('');
    setBranch('');
    onReset();
  };

  const hasActiveFilters = Boolean(
    activeFilters.subject ||
    activeFilters.semester ||
    activeFilters.university ||
    activeFilters.college ||
    activeFilters.branch
  );

  return (
    <div className="p-5 md:p-6 rounded-2xl bg-white/50 border border-[var(--border-color)] shadow-xl space-y-4">
      <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-3">
        <div className="flex items-center space-x-2 text-[var(--text-primary)] font-bold text-sm">
          <Filter className="w-4 h-4 text-[var(--color-accent)]" />
          <span>Filter Resources</span>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={handleReset}
            className="flex items-center space-x-1.5 text-xs text-[var(--color-accent)] hover:text-[var(--color-accent)] font-semibold transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Filters</span>
          </button>
        )}
      </div>

      <form onSubmit={handleApply} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Subject Filter */}
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
            Subject
          </label>
          <div className="relative">
            <BookOpen className="w-4 h-4 absolute left-3 top-3 text-[var(--text-muted)]" />
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Physics"
              className="w-full pl-9 pr-3 py-2 bg-white/60 border border-[var(--border-color)] rounded-xl text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)] text-xs transition"
            />
          </div>
        </div>

        {/* Semester Filter */}
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
            Semester
          </label>
          <select
            value={semester}
            onChange={(e) => setSemester(e.target.value)}
            className="w-full px-3 py-2 bg-white/60 border border-[var(--border-color)] rounded-xl text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)] text-xs transition"
          >
            <option value="">All Semesters</option>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((sem) => (
              <option key={sem} value={sem}>
                Semester {sem}
              </option>
            ))}
          </select>
        </div>

        {/* University Filter */}
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
            University
          </label>
          <div className="relative">
            <GraduationCap className="w-4 h-4 absolute left-3 top-3 text-[var(--text-muted)]" />
            <input
              type="text"
              value={university}
              onChange={(e) => setUniversity(e.target.value)}
              placeholder="e.g. Stanford"
              className="w-full pl-9 pr-3 py-2 bg-white/60 border border-[var(--border-color)] rounded-xl text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)] text-xs transition"
            />
          </div>
        </div>

        {/* College Filter */}
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
            College
          </label>
          <div className="relative">
            <Building2 className="w-4 h-4 absolute left-3 top-3 text-[var(--text-muted)]" />
            <input
              type="text"
              value={college}
              onChange={(e) => setCollege(e.target.value)}
              placeholder="e.g. Engineering"
              className="w-full pl-9 pr-3 py-2 bg-white/60 border border-[var(--border-color)] rounded-xl text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)] text-xs transition"
            />
          </div>
        </div>

        {/* Branch Filter */}
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
            Branch
          </label>
          <div className="relative">
            <Layers className="w-4 h-4 absolute left-3 top-3 text-[var(--text-muted)]" />
            <input
              type="text"
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              placeholder="e.g. CS"
              className="w-full pl-9 pr-3 py-2 bg-white/60 border border-[var(--border-color)] rounded-xl text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)] text-xs transition"
            />
          </div>
        </div>
      </form>

      <div className="pt-2 flex justify-end">
        <button
          type="button"
          onClick={handleApply}
          className="inline-flex items-center space-x-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[var(--color-accent)] to-[var(--color-accent-hover)] hover:from-[var(--color-accent)] hover:to-[var(--color-accent-hover)] text-white font-semibold text-xs shadow-md shadow-[var(--color-accent)]/20 transition transform active:scale-95"
        >
          <Search className="w-3.5 h-3.5" />
          <span>Apply Filters</span>
        </button>
      </div>
    </div>
  );
};

export default ResourceFilter;

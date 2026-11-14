import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { authService } from '../services/api';
import { User, Mail, GraduationCap, Building2, BookOpen, Save, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';

const Profile = () => {
  const { user, refreshUser } = useAuth();

  const [name, setName] = useState(user?.name || '');
  const [university, setUniversity] = useState(user?.university || '');
  const [college, setCollege] = useState(user?.college || '');
  const [branch, setBranch] = useState(user?.branch || '');
  const [semester, setSemester] = useState(user?.semester || '');

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  const handleUpdate = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage({ type: '', text: '' });

    try {
      const response = await authService.updateProfile({
        name,
        university,
        college,
        branch,
        semester: semester ? parseInt(semester, 10) : null,
      });

      if (response.success) {
        await refreshUser();
        setMessage({ type: 'success', text: 'Academic profile updated successfully!' });
      } else {
        setMessage({ type: 'error', text: response.message || 'Failed to update profile' });
      }
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.detail || 'Error updating profile' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Page Header */}
      <div>
        <h1 className="text-3xl md:text-4xl font-extrabold text-[var(--text-primary)] tracking-tight">Student Profile</h1>
        <p className="text-[var(--text-secondary)] text-sm mt-1.5 font-medium">
          Manage your academic credentials and university affiliation
        </p>
      </div>

      {message.text && (
        <div
          className={`p-4 rounded-xl border flex items-center space-x-3 text-sm font-bold shadow-sm ${
            message.type === 'success'
              ? 'bg-[var(--color-success)]/10 border-[var(--color-success)]/20 text-[var(--color-success)]'
              : 'bg-[var(--color-danger)]/10 border-[var(--color-danger)]/20 text-[var(--color-danger)]'
          }`}
        >
          {message.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      {/* Account Info Header Card */}
      <Card elevation="sm" className="flex flex-col sm:flex-row sm:items-center space-y-4 sm:space-y-0 sm:space-x-5 !p-6">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-[var(--color-secondary)] to-[var(--color-secondary)]/70 flex items-center justify-center text-white text-2xl font-bold shadow-md shrink-0">
          {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
        </div>
        <div className="flex-1">
          <h2 className="text-xl font-extrabold text-[var(--text-primary)]">{user?.name || 'Student Name'}</h2>
          <p className="text-[var(--text-secondary)] text-sm font-semibold">{user?.email}</p>
          <div className="mt-2.5 inline-flex items-center space-x-2 px-3 py-1 rounded-md bg-[var(--color-accent)]/10 text-[var(--color-accent)] text-xs font-bold border border-[var(--color-accent)]/20 shadow-sm">
            <GraduationCap className="w-3.5 h-3.5" />
            <span>Student Account #{user?.id}</span>
          </div>
        </div>
      </Card>

      {/* Academic Profile Form */}
      <form onSubmit={handleUpdate}>
        <Card elevation="md" className="space-y-6 !p-8">
          <h3 className="text-lg font-extrabold text-[var(--text-primary)] border-b border-[var(--border-color)] pb-4">
            Academic Credentials
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-xs font-extrabold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
                Full Name
              </label>
              <div className="relative">
                <User className="w-4.5 h-4.5 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full pl-11 pr-4 py-3 bg-[var(--color-surface)] border border-[var(--border-color)] rounded-xl text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)] focus:border-transparent text-sm font-semibold transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-extrabold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
                University
              </label>
              <div className="relative">
                <GraduationCap className="w-4.5 h-4.5 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="text"
                  value={university}
                  onChange={(e) => setUniversity(e.target.value)}
                  placeholder="e.g. Stanford University"
                  className="w-full pl-11 pr-4 py-3 bg-[var(--color-surface)] border border-[var(--border-color)] rounded-xl text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)] focus:border-transparent text-sm font-semibold transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-extrabold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
                College / Department
              </label>
              <div className="relative">
                <Building2 className="w-4.5 h-4.5 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="text"
                  value={college}
                  onChange={(e) => setCollege(e.target.value)}
                  placeholder="e.g. School of Engineering"
                  className="w-full pl-11 pr-4 py-3 bg-[var(--color-surface)] border border-[var(--border-color)] rounded-xl text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)] focus:border-transparent text-sm font-semibold transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-extrabold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
                Branch / Major
              </label>
              <div className="relative">
                <BookOpen className="w-4.5 h-4.5 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="text"
                  value={branch}
                  onChange={(e) => setBranch(e.target.value)}
                  placeholder="e.g. Computer Science"
                  className="w-full pl-11 pr-4 py-3 bg-[var(--color-surface)] border border-[var(--border-color)] rounded-xl text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)] focus:border-transparent text-sm font-semibold transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-extrabold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
                Current Semester
              </label>
              <input
                type="number"
                min="1"
                max="12"
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                placeholder="e.g. 5"
                className="w-full px-4 py-3 bg-[var(--color-surface)] border border-[var(--border-color)] rounded-xl text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)] focus:border-transparent text-sm font-semibold transition"
              />
            </div>
          </div>

          <div className="pt-4 flex justify-end">
            <Button
              type="submit"
              disabled={loading}
              className="shadow-md"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  <span>Saving Profile...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4 mr-2" />
                  <span>Save Changes</span>
                </>
              )}
            </Button>
          </div>
        </Card>
      </form>
    </div>
  );
};

export default Profile;

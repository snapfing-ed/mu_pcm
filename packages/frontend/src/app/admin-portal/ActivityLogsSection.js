'use client';
import { useState, useEffect, useCallback, useMemo } from 'react';

const API = process.env.NEXT_PUBLIC_API_URL || '';

const METHOD_BADGE = {
  POST:   { bg: '#DCFCE7', color: '#15803D', label: 'CREATE' },
  PUT:    { bg: '#DBEAFE', color: '#1D4ED8', label: 'UPDATE' },
  PATCH:  { bg: '#FEF3C7', color: '#B45309', label: 'MODIFY' },
  DELETE: { bg: '#FEE2E2', color: '#B91C1C', label: 'DELETE' },
};

export default function ActivityLogsSection({ token }) {
  const [logs, setLogs]       = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');
  const [search, setSearch]   = useState('');
  const [roleFilter, setRoleFilter]       = useState('all');
  const [sectionFilter, setSectionFilter] = useState('all');

  const fetchLogs = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API}/api/logs?limit=300`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => []);
      if (!res.ok) throw new Error(data.error || 'Failed to load activity logs');
      setLogs(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { fetchLogs(); }, [fetchLogs]);

  const roles = useMemo(() => ['all', ...Array.from(new Set(logs.map((l) => l.actorRole).filter(Boolean)))], [logs]);
  const sections = useMemo(() => ['all', ...Array.from(new Set(logs.map((l) => l.section).filter(Boolean)))], [logs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((l) => {
      if (roleFilter !== 'all' && l.actorRole !== roleFilter) return false;
      if (sectionFilter !== 'all' && l.section !== sectionFilter) return false;
      if (!q) return true;
      return (
        (l.actorEmail || '').toLowerCase().includes(q) ||
        (l.actorName || '').toLowerCase().includes(q) ||
        (l.action || '').toLowerCase().includes(q) ||
        (l.path || '').toLowerCase().includes(q)
      );
    });
  }, [logs, search, roleFilter, sectionFilter]);

  const exportCsv = () => {
    const header = ['Timestamp', 'Actor Email', 'Actor Name', 'Role', 'Method', 'Section', 'Action', 'Path', 'Status', 'IP'];
    const rows = filtered.map((l) => [
      l.createdAt || '',
      l.actorEmail || '',
      l.actorName || '',
      l.actorRole || '',
      l.method || '',
      l.section || '',
      `"${String(l.action || '').replace(/"/g, '""')}"`,
      l.path || '',
      l.statusCode || '',
      l.ip || '',
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mu-pcm-activity-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h2 style={{ fontFamily: "'Playfair Display',serif", color: '#0F2A4A', fontSize: 20, fontWeight: 700 }}>
            System Activity Logs
          </h2>
          <p className="text-xs mt-0.5" style={{ color: '#64748B' }}>
            Audit trail of admin actions across content, users, students, and communications ({filtered.length} entries)
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={fetchLogs}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold border bg-white hover:bg-slate-50 transition-colors"
            style={{ borderColor: '#E2E8F7', color: '#0F2A4A' }}
          >
            Refresh
          </button>
          <button
            onClick={exportCsv}
            disabled={filtered.length === 0}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white transition-opacity disabled:opacity-40"
            style={{ background: '#2E6DE7' }}
          >
            Export CSV
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by admin email, action, or endpoint..."
          className="px-3.5 py-2 rounded-xl text-xs border bg-white outline-none"
          style={{ borderColor: '#E2E8F7', color: '#0F172A' }}
        />
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl text-xs border bg-white outline-none"
          style={{ borderColor: '#E2E8F7', color: '#0F172A' }}
        >
          {roles.map((r) => (
            <option key={r} value={r}>{r === 'all' ? 'All Roles' : r}</option>
          ))}
        </select>
        <select
          value={sectionFilter}
          onChange={(e) => setSectionFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl text-xs border bg-white outline-none"
          style={{ borderColor: '#E2E8F7', color: '#0F172A' }}
        >
          {sections.map((s) => (
            <option key={s} value={s}>{s === 'all' ? 'All Sections' : s}</option>
          ))}
        </select>
      </div>

      {error && (
        <div className="p-3 rounded-xl text-xs mb-4" style={{ background: '#FEF2F2', color: '#DC2626', border: '1px solid #FECACA' }}>
          {error}
        </div>
      )}

      {loading ? (
        <div className="p-10 text-center text-sm" style={{ color: '#64748B' }}>Loading audit logs…</div>
      ) : filtered.length === 0 ? (
        <div className="p-10 text-center rounded-2xl border bg-white text-sm" style={{ borderColor: '#E2E8F7', color: '#64748B' }}>
          No activity logs recorded yet. Admin actions (creating/updating content, inviting users, approving students, sending replies) will appear here automatically.
        </div>
      ) : (
        <div className="rounded-2xl border bg-white overflow-hidden" style={{ borderColor: '#E2E8F7' }}>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F7', color: '#64748B' }}>
                  <th className="py-3 px-4 font-semibold">Time</th>
                  <th className="py-3 px-4 font-semibold">Admin</th>
                  <th className="py-3 px-4 font-semibold">Role</th>
                  <th className="py-3 px-4 font-semibold">Type</th>
                  <th className="py-3 px-4 font-semibold">Activity</th>
                  <th className="py-3 px-4 font-semibold">Section</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((log) => {
                  const badge = METHOD_BADGE[log.method] || { bg: '#F1F5F9', color: '#475569', label: log.method };
                  return (
                    <tr key={log.id} className="hover:bg-slate-50/70" style={{ borderBottom: '1px solid #F1F5F9' }}>
                      <td className="py-3 px-4 whitespace-nowrap" style={{ color: '#64748B' }}>
                        {log.createdAt ? new Date(log.createdAt).toLocaleString('en-GB', {
                          day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
                        }) : '—'}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold" style={{ color: '#0F2A4A' }}>{log.actorName || log.actorEmail || log.actorUid}</div>
                        {log.actorName && <div style={{ color: '#64748B', fontSize: 11 }}>{log.actorEmail}</div>}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded-md font-medium" style={{ background: '#EEF2FF', color: '#3730A3' }}>
                          {log.actorRole}
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded-md font-bold" style={{ background: badge.bg, color: badge.color, fontSize: 10 }}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-3 px-4" style={{ color: '#1E293B' }}>
                        <div>{log.action}</div>
                        <div style={{ color: '#64748B', fontSize: 10 }}>{log.path}</div>
                      </td>
                      <td className="py-3 px-4 capitalize whitespace-nowrap" style={{ color: '#64748B' }}>
                        {log.section}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

'use client';
import { createContext, useContext, useState, useCallback, useEffect } from 'react';

export const PALETTE = {
  primary: '#2E6DE7',
  navy:    '#0F2A4A',
  purple:  '#7C3AED',
  surface: '#F5F7FF',
  border:  '#E2E8F7',
};

export const UIIcon = ({ d, size = 18, className = '', style = {} }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
    style={style}
  >
    <path d={d} />
  </svg>
);

const UI_PATHS = {
  close:   'M18 6L6 18 M6 6l12 12',
  check:   'M20 6L9 17l-5-5',
  alert:   'M12 9v4 M12 17h.01 M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z',
  info:    'M12 16v-4 M12 8h.01 M22 12A10 10 0 112 12a10 10 0 0120 0z',
  search:  'M21 21l-4.35-4.35M17 11A6 6 0 115 11a6 6 0 0112 0z',
  plus:    'M12 5v14 M5 12h14',
  edit:    'M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7 M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z',
  trash:   'M3 6h18 M8 6V4h8v2 M19 6l-1 14H6L5 6',
  inbox:   'M22 12h-6l-2 3h-4l-2-3H2 M5.45 5.11L2 12v6a2 2 0 002 2h16a2 2 0 002-2v-6l-3.45-6.89A2 2 0 0016.76 4H7.24a2 2 0 00-1.79 1.11z',
};

// ── Feedback Context (Toast + Styled Confirmation Modal) ───────────────────
const AdminFeedbackContext = createContext({
  toast: () => {},
  confirm: async () => true,
});

export function useAdminFeedback() {
  return useContext(AdminFeedbackContext);
}

export function AdminFeedbackProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [dialog, setDialog] = useState(null);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback((message, type = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message: String(message), type }]);
    setTimeout(() => dismissToast(id), 4200);
  }, [dismissToast]);

  const confirm = useCallback((opts) => {
    const config = typeof opts === 'string'
      ? { title: 'Confirm Action', message: opts, confirmLabel: 'Confirm', tone: 'danger' }
      : {
          title: opts.title || 'Confirm Action',
          message: opts.message || 'Are you sure you want to continue?',
          confirmLabel: opts.confirmLabel || 'Confirm',
          cancelLabel: opts.cancelLabel || 'Cancel',
          tone: opts.tone || 'danger',
        };
    return new Promise((resolve) => {
      setDialog({ ...config, resolve });
    });
  }, []);

  const closeDialog = (result) => {
    if (dialog?.resolve) dialog.resolve(result);
    setDialog(null);
  };

  useEffect(() => {
    if (!dialog) return;
    const onKey = (e) => {
      if (e.key === 'Escape') closeDialog(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <AdminFeedbackContext.Provider value={{ toast, confirm }}>
      {children}

      {/* Toast Stack */}
      <div className="fixed bottom-4 right-4 z-[70] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none">
        {toasts.map((t) => {
          const isErr = t.type === 'error';
          const isInfo = t.type === 'info';
          return (
            <div
              key={t.id}
              role="status"
              className="pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-xl shadow-lg border bg-white text-sm transition-all"
              style={{
                borderColor: isErr ? '#FECACA' : isInfo ? '#BFDBFE' : '#BBF7D0',
                boxShadow: '0 10px 25px -5px rgba(15, 42, 74, 0.15)',
              }}
            >
              <div
                className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5"
                style={{
                  background: isErr ? '#FEE2E2' : isInfo ? '#DBEAFE' : '#DCFCE7',
                  color: isErr ? '#DC2626' : isInfo ? '#2563EB' : '#16A34A',
                }}
              >
                <UIIcon d={isErr ? UI_PATHS.alert : isInfo ? UI_PATHS.info : UI_PATHS.check} size={13} />
              </div>
              <p className="flex-1 text-xs sm:text-sm font-medium leading-snug" style={{ color: '#0F172A' }}>
                {t.message}
              </p>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => dismissToast(t.id)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400"
              >
                <UIIcon d={UI_PATHS.close} size={13} />
              </button>
            </div>
          );
        })}
      </div>

      {/* Confirmation Dialog */}
      {dialog && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center p-4"
          style={{ background: 'rgba(15, 42, 74, 0.62)', backdropFilter: 'blur(4px)' }}
          onClick={() => closeDialog(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-dialog-title"
            className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border"
            style={{ borderColor: PALETTE.border }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6">
              <div className="flex items-start gap-3.5">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                  style={{
                    background: dialog.tone === 'danger' ? '#FEE2E2' : '#DBEAFE',
                    color: dialog.tone === 'danger' ? '#DC2626' : PALETTE.primary,
                  }}
                >
                  <UIIcon d={dialog.tone === 'danger' ? UI_PATHS.alert : UI_PATHS.info} size={20} />
                </div>
                <div className="flex-1 min-w-0">
                  <h3
                    id="confirm-dialog-title"
                    style={{ fontFamily: "'Playfair Display', serif", color: PALETTE.navy, fontSize: 18, fontWeight: 700 }}
                  >
                    {dialog.title}
                  </h3>
                  <p className="text-sm mt-1.5 leading-relaxed" style={{ color: '#475569' }}>
                    {dialog.message}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2.5 mt-6 pt-4 border-t" style={{ borderColor: '#F1F5F9' }}>
                <button
                  type="button"
                  onClick={() => closeDialog(false)}
                  className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border bg-white hover:bg-slate-50 transition-colors"
                  style={{ borderColor: PALETTE.border, color: '#475569' }}
                >
                  {dialog.cancelLabel}
                </button>
                <button
                  type="button"
                  autoFocus
                  onClick={() => closeDialog(true)}
                  className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white shadow-sm hover:opacity-95 transition-opacity"
                  style={{ background: dialog.tone === 'danger' ? '#DC2626' : PALETTE.primary }}
                >
                  {dialog.confirmLabel}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminFeedbackContext.Provider>
  );
}

// ── Standardized Status & Role Pill ────────────────────────────────────────
const BADGE_STYLES = {
  Published:             { bg: '#DCFCE7', text: '#15803D', dot: '#22C55E' },
  Active:                { bg: '#DCFCE7', text: '#15803D', dot: '#22C55E' },
  Approved:              { bg: '#DCFCE7', text: '#15803D', dot: '#22C55E' },
  Prayed:                { bg: '#DCFCE7', text: '#15803D', dot: '#22C55E' },
  Replied:               { bg: '#DBEAFE', text: '#1D4ED8', dot: '#3B82F6' },
  Upcoming:              { bg: '#DBEAFE', text: '#1D4ED8', dot: '#3B82F6' },
  'Pending Invite':      { bg: '#FEF3C7', text: '#B45309', dot: '#F59E0B' },
  Pending:               { bg: '#FEF3C7', text: '#B45309', dot: '#F59E0B' },
  Draft:                 { bg: '#FEF3C7', text: '#B45309', dot: '#F59E0B' },
  Unread:                { bg: '#FFEDD5', text: '#C2410C', dot: '#F97316' },
  New:                   { bg: '#FFEDD5', text: '#C2410C', dot: '#F97316' },
  Featured:              { bg: '#F3E8FF', text: '#7E22CE', dot: '#A855F7' },
  Inactive:              { bg: '#FEE2E2', text: '#B91C1C', dot: '#EF4444' },
  Frozen:                { bg: '#FEE2E2', text: '#B91C1C', dot: '#EF4444' },
  Archived:              { bg: '#F1F5F9', text: '#475569', dot: '#94A3B8' },
  Past:                  { bg: '#F1F5F9', text: '#475569', dot: '#94A3B8' },
  Read:                  { bg: '#F1F5F9', text: '#475569', dot: '#94A3B8' },
  super_admin:           { bg: '#ECFDF5', text: '#047857', dot: '#10B981' },
  admin:                 { bg: '#F3E8FF', text: '#6D28D9', dot: '#8B5CF6' },
  editor:                { bg: '#EFF6FF', text: '#1D4ED8', dot: '#3B82F6' },
  secretary:             { bg: '#FEF3C7', text: '#B45309', dot: '#F59E0B' },
  prayer_band_leader:    { bg: '#FCE7F3', text: '#BE185D', dot: '#EC4899' },
  publicity_secretary:   { bg: '#E0F2FE', text: '#0369A1', dot: '#0EA5E9' },
  programming_committee: { bg: '#EEF2FF', text: '#4338CA', dot: '#6366F1' },
};

export function StatusBadge({ text }) {
  if (!text) return null;
  const style = BADGE_STYLES[text] || { bg: '#F1F5F9', text: '#475569', dot: '#94A3B8' };
  const label = String(text).replace(/_/g, ' ');
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize whitespace-nowrap"
      style={{ background: style.bg, color: style.text }}
    >
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: style.dot }} />
      {label}
    </span>
  );
}

// ── Unified Section Header ─────────────────────────────────────────────────
export function SectionHeader({ title, sub, onAdd, addLabel = 'Add New', search, onSearch, rightSlot }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 pb-4 border-b" style={{ borderColor: PALETTE.border }}>
      <div>
        <h2 style={{ fontFamily: "'Playfair Display', serif", color: PALETTE.navy, fontSize: 22, fontWeight: 700 }}>
          {title}
        </h2>
        {sub && <p className="text-xs sm:text-sm mt-0.5" style={{ color: '#64748B' }}>{sub}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
        {onSearch !== undefined && (
          <div className="relative flex-1 sm:flex-initial">
            <UIIcon d={UI_PATHS.search} size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => onSearch(e.target.value)}
              placeholder="Search records…"
              aria-label={`Search ${title}`}
              className="pl-9 pr-3.5 py-2 text-sm rounded-xl border bg-white outline-none focus:ring-2 focus:ring-blue-200 w-full sm:w-52 transition-all"
              style={{ borderColor: PALETTE.border, color: PALETTE.navy }}
            />
          </div>
        )}
        {rightSlot}
        {onAdd && (
          <button
            type="button"
            onClick={onAdd}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold text-white shadow-sm hover:opacity-95 active:scale-[0.99] transition-all"
            style={{ background: PALETTE.primary }}
          >
            <UIIcon d={UI_PATHS.plus} size={15} className="text-white" />
            {addLabel}
          </button>
        )}
      </div>
    </div>
  );
}

// ── Responsive DataTable (Desktop Grid + Mobile Summary Cards) ─────────────
export function DataTable({ cols, rows, onEdit, onDelete, extra, emptyMessage = 'No records found.' }) {
  const isBadgeCol = (key) => key === 'status' || key === 'active' || key === 'role';

  if (rows.length === 0) {
    return (
      <div className="rounded-2xl border bg-white py-14 px-6 text-center" style={{ borderColor: PALETTE.border }}>
        <div className="w-12 h-12 rounded-2xl mx-auto mb-3 flex items-center justify-center" style={{ background: PALETTE.surface, color: PALETTE.primary }}>
          <UIIcon d={UI_PATHS.inbox} size={22} />
        </div>
        <p className="text-sm font-semibold" style={{ color: PALETTE.navy }}>{emptyMessage}</p>
        <p className="text-xs mt-1" style={{ color: '#64748B' }}>Records will appear here once added or matched by your search.</p>
      </div>
    );
  }

  return (
    <>
      {/* Desktop Table */}
      <div className="hidden md:block overflow-x-auto rounded-2xl border bg-white shadow-sm" style={{ borderColor: PALETTE.border }}>
        <table className="w-full text-sm border-collapse" style={{ fontFamily: "'Noto Sans', sans-serif" }}>
          <thead>
            <tr style={{ background: '#F8FAFC', borderBottom: `1px solid ${PALETTE.border}` }}>
              {cols.map((c) => (
                <th
                  key={c.key}
                  className="text-left px-4 py-3.5 text-[11px] font-bold uppercase tracking-wider whitespace-nowrap"
                  style={{ color: '#475569' }}
                >
                  {c.label}
                </th>
              ))}
              <th className="text-right px-4 py-3.5 text-[11px] font-bold uppercase tracking-wider" style={{ color: '#475569' }}>
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.id}
                className="border-t hover:bg-blue-50/40 transition-colors"
                style={{ borderColor: '#F1F5F9' }}
              >
                {cols.map((c) => (
                  <td key={c.key} className="px-4 py-3.5" style={{ color: '#1E293B' }}>
                    {isBadgeCol(c.key)
                      ? <StatusBadge text={row[c.key]} />
                      : c.clip
                      ? <span className="block max-w-xs truncate" title={String(row[c.key] || '')}>{row[c.key]}</span>
                      : (row[c.key] || '—')}
                  </td>
                ))}
                <td className="px-4 py-3.5">
                  <div className="flex items-center justify-end gap-1.5">
                    {extra && extra(row)}
                    {onEdit && (
                      <button
                        type="button"
                        aria-label="Edit record"
                        title="Edit"
                        onClick={() => onEdit(row)}
                        className="p-2 rounded-lg border border-transparent hover:border-blue-200 hover:bg-blue-50 text-blue-600 transition-colors"
                      >
                        <UIIcon d={UI_PATHS.edit} size={14} />
                      </button>
                    )}
                    {onDelete && (
                      <button
                        type="button"
                        aria-label="Delete record"
                        title="Delete"
                        onClick={() => onDelete(row.id, row)}
                        className="p-2 rounded-lg border border-transparent hover:border-red-200 hover:bg-red-50 text-red-500 transition-colors"
                      >
                        <UIIcon d={UI_PATHS.trash} size={14} />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Card List */}
      <div className="grid grid-cols-1 gap-3 md:hidden">
        {rows.map((row) => {
          const primaryCol = cols[0];
          const badgeCols = cols.filter((c) => isBadgeCol(c.key));
          const detailCols = cols.slice(1).filter((c) => !isBadgeCol(c.key));
          return (
            <div key={row.id} className="rounded-2xl border bg-white p-4 shadow-sm" style={{ borderColor: PALETTE.border }}>
              <div className="flex items-start justify-between gap-2 mb-2.5">
                <div className="font-semibold text-sm leading-snug" style={{ color: PALETTE.navy }}>
                  {primaryCol ? (row[primaryCol.key] || '—') : row.id}
                </div>
                <div className="flex flex-wrap gap-1 justify-end">
                  {badgeCols.map((bc) => <StatusBadge key={bc.key} text={row[bc.key]} />)}
                </div>
              </div>
              {detailCols.length > 0 && (
                <div className="space-y-1.5 text-xs mb-3 pt-2 border-t" style={{ borderColor: '#F1F5F9' }}>
                  {detailCols.map((dc) => (
                    <div key={dc.key} className="flex items-start justify-between gap-3">
                      <span className="font-medium flex-shrink-0" style={{ color: '#64748B' }}>{dc.label}:</span>
                      <span className="text-right line-clamp-2" style={{ color: '#1E293B' }}>{row[dc.key] || '—'}</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex items-center justify-end gap-2 pt-2.5 border-t" style={{ borderColor: '#F1F5F9' }}>
                {extra && extra(row)}
                {onEdit && (
                  <button
                    type="button"
                    onClick={() => onEdit(row)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-50 text-blue-700"
                  >
                    <UIIcon d={UI_PATHS.edit} size={13} /> Edit
                  </button>
                )}
                {onDelete && (
                  <button
                    type="button"
                    onClick={() => onDelete(row.id, row)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-50 text-red-600"
                  >
                    <UIIcon d={UI_PATHS.trash} size={13} /> Delete
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

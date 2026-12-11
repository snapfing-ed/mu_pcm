"use strict";
const { db } = require('../firebase');

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const IGNORED_PREFIXES = ['/api/logs', '/api/health', '/api/sessionLogin', '/api/sessionLogout'];

function buildSummary(method, cleanPath, body = {}) {
  const parts = cleanPath.replace(/^\/api\//, '').split('/').filter(Boolean);
  const resource = parts[0] || 'system';
  const sub = parts[2] || parts[1] || '';

  if (resource === 'users') {
    if (sub === 'invite') return `Invited admin ${body.email || ''} (${body.role || ''})`.trim();
    if (sub === 'role') return `Changed user role to ${body.role || 'unknown'}`;
    if (sub === 'status') return `${body.active ? 'Activated' : 'Deactivated'} admin account`;
    if (sub === 'reset-password') return 'Sent password reset email to admin';
    if (method === 'DELETE') return 'Deleted admin user account';
  }
  if (resource === 'students') {
    if (sub === 'approve') return 'Approved student registration';
    if (sub === 'freeze') return `${body.disabled ? 'Froze' : 'Unfroze'} student account`;
    if (method === 'DELETE') return 'Rejected / deleted student record';
  }
  if (sub === 'reply') return `Sent email reply (${resource})`;
  if (sub === 'notify') return 'Notified scheduled presenter';

  const verb =
    method === 'POST' ? 'Created' :
    method === 'PUT' || method === 'PATCH' ? 'Updated' :
    method === 'DELETE' ? 'Deleted' : method;

  const label = body.title || body.name || body.subject || body.termLabel || body.email || '';
  return label ? `${verb} ${resource}: ${String(label).slice(0, 80)}` : `${verb} ${resource}`;
}

function auditLog(req, res, next) {
  if (!MUTATING_METHODS.has(req.method)) return next();

  const cleanPath = (req.originalUrl || req.url || '').split('?')[0];
  if (IGNORED_PREFIXES.some((p) => cleanPath.startsWith(p))) return next();

  res.on('finish', () => {
    if (!req.user || res.statusCode >= 500) return;

    const parts = cleanPath.replace(/^\/api\//, '').split('/').filter(Boolean);
    const section = parts[0] || 'general';
    const targetId = parts[1] && !['invite', 'requests', 'all', 'me'].includes(parts[1]) ? parts[1] : null;
    const ip = String(req.headers['x-forwarded-for'] || req.ip || '').split(',')[0].trim();

    db.collection('activity_logs').add({
      actorUid:   req.user.uid,
      actorEmail: req.user.email || '',
      actorName:  req.user.displayName || '',
      actorRole:  req.user.role || 'unknown',
      method:     req.method,
      path:       cleanPath,
      section,
      targetId,
      action:     buildSummary(req.method, cleanPath, req.body || {}),
      statusCode: res.statusCode,
      ip,
      createdAt:  new Date().toISOString(),
    }).catch((err) => {
      console.warn('[auditLog] failed to write log:', err.message);
    });
  });

  next();
}

module.exports = { auditLog };

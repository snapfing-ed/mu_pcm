"use strict";
const express = require('express');
const router = express.Router();
const { db } = require('../firebase');
const { requireSuperAdmin } = require('../middleware/auth');

const COL = 'activity_logs';

// GET /api/logs — Super Admin only
router.get('/', requireSuperAdmin, async (req, res) => {
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 200, 1), 500);
    const snap = await db.collection(COL).orderBy('createdAt', 'desc').limit(limit).get();
    const logs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    res.json(logs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

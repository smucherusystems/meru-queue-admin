const db = require('../models/db');

// Helper: log status change to queue_status_history
async function logStatusChange(queueEntryId, oldStatus, newStatus, reason, adminId) {
  // queue_status_history.changed_by_staff_id references staff table, not admin_users.
  // We pass NULL for admin actions since admins are not in the staff table.
  await db.query(
    `INSERT INTO queue_status_history (queue_entry_id, old_status, new_status, reason, changed_by_staff_id)
     VALUES (?, ?, ?, ?, NULL)`,
    [queueEntryId, oldStatus, newStatus, reason || null]
  );
}

// GET /admin/dashboard
async function getDashboard(req, res) {
  try {
    const [[currentServing]] = await db.query(
      `SELECT qe.*, d.name AS department_name
       FROM queue_entries qe
       JOIN departments d ON qe.department_id = d.id
       WHERE qe.status = 'serving'
       ORDER BY qe.service_started_at DESC LIMIT 1`
    );

    const [[nextWaiting]] = await db.query(
      `SELECT qe.*, d.name AS department_name
       FROM queue_entries qe
       JOIN departments d ON qe.department_id = d.id
       WHERE qe.status = 'waiting'
       ORDER BY qe.priority_level DESC, qe.generated_at ASC LIMIT 1`
    );

    const [[{ total_waiting }]] = await db.query(
      `SELECT COUNT(*) AS total_waiting FROM queue_entries WHERE status = 'waiting'`
    );

    const [[{ urgent_count }]] = await db.query(
      `SELECT COUNT(*) AS urgent_count FROM queue_entries
       WHERE status = 'waiting' AND priority_level = 'urgent'`
    );

    const [[{ held_count }]] = await db.query(
      `SELECT COUNT(*) AS held_count FROM queue_entries WHERE status = 'held'`
    );

    res.json({
      success: true,
      data: {
        currentServing: currentServing || null,
        nextWaiting: nextWaiting || null,
        totalWaiting: total_waiting,
        urgentCount: urgent_count,
        heldCount: held_count
      }
    });
  } catch (err) {
    console.error('Dashboard error:', err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
}

// GET /queue/current
async function getCurrent(req, res) {
  try {
    const [rows] = await db.query(
      `SELECT qe.*, d.name AS department_name
       FROM queue_entries qe
       JOIN departments d ON qe.department_id = d.id
       WHERE qe.status = 'serving'
       ORDER BY qe.service_started_at DESC`
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error.' });
  }
}

// GET /queue/waiting
async function getWaiting(req, res) {
  try {
    const [rows] = await db.query(
      `SELECT qe.*, d.name AS department_name
       FROM queue_entries qe
       JOIN departments d ON qe.department_id = d.id
       WHERE qe.status IN ('waiting', 'held')
       ORDER BY
         FIELD(qe.priority_level, 'urgent', 'high', 'normal'),
         qe.generated_at ASC`
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error.' });
  }
}

// GET /queue/priority
async function getPriority(req, res) {
  try {
    const [rows] = await db.query(
      `SELECT qe.*, d.name AS department_name
       FROM queue_entries qe
       JOIN departments d ON qe.department_id = d.id
       WHERE qe.status = 'waiting' AND qe.priority_level IN ('high', 'urgent')
       ORDER BY FIELD(qe.priority_level, 'urgent', 'high'), qe.generated_at ASC`
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error.' });
  }
}

// GET /queue/monitor  - all active entries for the monitor table
async function getMonitor(req, res) {
  try {
    const [rows] = await db.query(
      `SELECT qe.*, d.name AS department_name
       FROM queue_entries qe
       JOIN departments d ON qe.department_id = d.id
       WHERE qe.status NOT IN ('completed', 'cancelled')
       ORDER BY
         FIELD(qe.status, 'serving', 'waiting', 'held', 'skipped'),
         FIELD(qe.priority_level, 'urgent', 'high', 'normal'),
         qe.generated_at ASC`
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error.' });
  }
}

// POST /queue/call-next
async function callNext(req, res) {
  try {
    // Get next waiting entry: urgent first, then high, then normal, then by time
    const [[next]] = await db.query(
      `SELECT * FROM queue_entries
       WHERE status = 'waiting'
       ORDER BY FIELD(priority_level, 'urgent', 'high', 'normal'), generated_at ASC
       LIMIT 1`
    );

    if (!next) {
      return res.status(404).json({ success: false, message: 'No waiting queue entries.' });
    }

    await db.query(
      `UPDATE queue_entries SET status = 'serving', service_started_at = NOW() WHERE id = ?`,
      [next.id]
    );

    await logStatusChange(next.id, next.status, 'serving', 'Called by admin', req.session.adminId);

    const [[updated]] = await db.query(
      `SELECT qe.*, d.name AS department_name FROM queue_entries qe
       JOIN departments d ON qe.department_id = d.id WHERE qe.id = ?`,
      [next.id]
    );

    res.json({ success: true, message: `Now serving ${next.queue_number}`, data: updated });
  } catch (err) {
    console.error('Call next error:', err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
}

// POST /queue/call-priority
async function callPriority(req, res) {
  try {
    const [[next]] = await db.query(
      `SELECT * FROM queue_entries
       WHERE status = 'waiting' AND priority_level = 'urgent'
       ORDER BY generated_at ASC LIMIT 1`
    );

    if (!next) {
      // Fall back to 'high' if no urgent
      const [[high]] = await db.query(
        `SELECT * FROM queue_entries
         WHERE status = 'waiting' AND priority_level = 'high'
         ORDER BY generated_at ASC LIMIT 1`
      );
      if (!high) {
        return res.status(404).json({ success: false, message: 'No priority queue entries.' });
      }

      await db.query(
        `UPDATE queue_entries SET status = 'serving', service_started_at = NOW() WHERE id = ?`,
        [high.id]
      );
      await logStatusChange(high.id, high.status, 'serving', 'Priority call by admin', req.session.adminId);

      const [[updated]] = await db.query(
        `SELECT qe.*, d.name AS department_name FROM queue_entries qe
         JOIN departments d ON qe.department_id = d.id WHERE qe.id = ?`,
        [high.id]
      );
      return res.json({ success: true, message: `Now serving priority: ${high.queue_number}`, data: updated });
    }

    await db.query(
      `UPDATE queue_entries SET status = 'serving', service_started_at = NOW() WHERE id = ?`,
      [next.id]
    );
    await logStatusChange(next.id, next.status, 'serving', 'Urgent priority call by admin', req.session.adminId);

    const [[updated]] = await db.query(
      `SELECT qe.*, d.name AS department_name FROM queue_entries qe
       JOIN departments d ON qe.department_id = d.id WHERE qe.id = ?`,
      [next.id]
    );

    res.json({ success: true, message: `Now serving URGENT: ${next.queue_number}`, data: updated });
  } catch (err) {
    console.error('Call priority error:', err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
}

// POST /queue/hold  { queueId, reason }
async function holdQueue(req, res) {
  const { queueId, reason } = req.body;
  if (!queueId) return res.status(400).json({ success: false, message: 'queueId is required.' });

  try {
    const [[entry]] = await db.query('SELECT * FROM queue_entries WHERE id = ?', [queueId]);
    if (!entry) return res.status(404).json({ success: false, message: 'Queue entry not found.' });
    if (!['waiting', 'serving'].includes(entry.status)) {
      return res.status(400).json({ success: false, message: `Cannot hold a queue with status: ${entry.status}` });
    }

    await db.query(
      `UPDATE queue_entries SET status = 'held', held_at = NOW(), held_reason = ? WHERE id = ?`,
      [reason || 'Held by admin', queueId]
    );
    await logStatusChange(queueId, entry.status, 'held', reason || 'Held by admin', req.session.adminId);

    res.json({ success: true, message: `Queue ${entry.queue_number} is now on hold.` });
  } catch (err) {
    console.error('Hold error:', err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
}

// POST /queue/skip  { queueId }
async function skipQueue(req, res) {
  const { queueId } = req.body;
  if (!queueId) return res.status(400).json({ success: false, message: 'queueId is required.' });

  try {
    const [[entry]] = await db.query('SELECT * FROM queue_entries WHERE id = ?', [queueId]);
    if (!entry) return res.status(404).json({ success: false, message: 'Queue entry not found.' });
    if (!['waiting', 'serving'].includes(entry.status)) {
      return res.status(400).json({ success: false, message: `Cannot skip a queue with status: ${entry.status}` });
    }

    await db.query(`UPDATE queue_entries SET status = 'skipped' WHERE id = ?`, [queueId]);
    await logStatusChange(queueId, entry.status, 'skipped', 'Skipped by admin', req.session.adminId);

    res.json({ success: true, message: `Queue ${entry.queue_number} has been skipped.` });
  } catch (err) {
    console.error('Skip error:', err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
}

// POST /queue/resume  { queueId }
async function resumeQueue(req, res) {
  const { queueId } = req.body;
  if (!queueId) return res.status(400).json({ success: false, message: 'queueId is required.' });

  try {
    const [[entry]] = await db.query('SELECT * FROM queue_entries WHERE id = ?', [queueId]);
    if (!entry) return res.status(404).json({ success: false, message: 'Queue entry not found.' });
    if (entry.status !== 'held') {
      return res.status(400).json({ success: false, message: 'Only held queues can be resumed.' });
    }

    await db.query(
      `UPDATE queue_entries SET status = 'waiting', resumed_at = NOW(), held_reason = NULL WHERE id = ?`,
      [queueId]
    );
    await logStatusChange(queueId, 'held', 'waiting', 'Resumed by admin', req.session.adminId);

    res.json({ success: true, message: `Queue ${entry.queue_number} has been resumed.` });
  } catch (err) {
    console.error('Resume error:', err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
}

// POST /queue/complete  { queueId }
async function completeQueue(req, res) {
  const { queueId } = req.body;
  if (!queueId) return res.status(400).json({ success: false, message: 'queueId is required.' });

  try {
    const [[entry]] = await db.query('SELECT * FROM queue_entries WHERE id = ?', [queueId]);
    if (!entry) return res.status(404).json({ success: false, message: 'Queue entry not found.' });
    if (entry.status !== 'serving') {
      return res.status(400).json({ success: false, message: 'Only serving queues can be completed.' });
    }

    // Calculate service duration
    const startedAt = entry.service_started_at ? new Date(entry.service_started_at) : new Date();
    const durationSeconds = Math.floor((Date.now() - startedAt.getTime()) / 1000);

    await db.query(
      `UPDATE queue_entries
       SET status = 'completed', completed_at = NOW(), service_duration_seconds = ?
       WHERE id = ?`,
      [durationSeconds, queueId]
    );
    await logStatusChange(queueId, 'serving', 'completed', 'Service completed by admin', req.session.adminId);

    res.json({ success: true, message: `Queue ${entry.queue_number} service completed.` });
  } catch (err) {
    console.error('Complete error:', err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
}

module.exports = {
  getDashboard,
  getCurrent,
  getWaiting,
  getPriority,
  getMonitor,
  callNext,
  callPriority,
  holdQueue,
  skipQueue,
  resumeQueue,
  completeQueue
};

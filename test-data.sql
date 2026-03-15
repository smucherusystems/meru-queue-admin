-- ============================================================
-- MERU UNIVERSITY QUEUE SYSTEM - TEST DATA
-- Run this in MySQL Shell:  source test-data.sql
-- or:  mysql -u root -p meru_queue_system < test-data.sql
-- ============================================================

USE meru_queue_system;

-- ============================================================
-- CLEAR EXISTING TEST DATA (safe order respecting FK)
-- ============================================================
SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE queue_status_history;
TRUNCATE TABLE queue_entries;
SET FOREIGN_KEY_CHECKS = 1;

-- ============================================================
-- QUEUE ENTRIES - mix of all statuses and priorities
-- ============================================================
-- Format: queue_number, department_id, status, priority_level,
--         special_category, special_notes, window_number, generated_at, service_started_at

INSERT INTO queue_entries
  (queue_number, department_id, status, priority_level, special_category, special_notes, window_number, generated_at, service_started_at, held_at, held_reason)
VALUES

-- ── CURRENTLY SERVING ──────────────────────────────────────
('FIN-001', 1, 'serving',   'normal',  NULL,                    NULL,                          1, NOW() - INTERVAL 40 MINUTE, NOW() - INTERVAL 5 MINUTE,  NULL, NULL),
('ADM-001', 2, 'serving',   'high',    'Registration Deadline', 'Deadline is today',           1, NOW() - INTERVAL 35 MINUTE, NOW() - INTERVAL 3 MINUTE,  NULL, NULL),

-- ── URGENT (waiting) ───────────────────────────────────────
('FIN-002', 1, 'waiting',   'urgent',  'Financial Aid Emergency','Student fee clearance urgent',NULL, NOW() - INTERVAL 30 MINUTE, NULL, NULL, NULL),
('ADM-002', 2, 'waiting',   'urgent',  'Registration Deadline', 'Last day to register',        NULL, NOW() - INTERVAL 28 MINUTE, NULL, NULL, NULL),
('ICT-001', 3, 'waiting',   'urgent',  NULL,                    'System locked out - exam day', NULL, NOW() - INTERVAL 25 MINUTE, NULL, NULL, NULL),

-- ── HIGH PRIORITY (waiting) ────────────────────────────────
('FIN-003', 1, 'waiting',   'high',    'Special Accommodation', 'Wheelchair user',             NULL, NOW() - INTERVAL 22 MINUTE, NULL, NULL, NULL),
('ADM-003', 2, 'waiting',   'high',    'Disability Services',   'Visually impaired student',   NULL, NOW() - INTERVAL 20 MINUTE, NULL, NULL, NULL),
('ICT-002', 3, 'waiting',   'high',    NULL,                    'Staff account locked',        NULL, NOW() - INTERVAL 18 MINUTE, NULL, NULL, NULL),

-- ── NORMAL (waiting) ───────────────────────────────────────
('FIN-004', 1, 'waiting',   'normal',  NULL, NULL, NULL, NOW() - INTERVAL 15 MINUTE, NULL, NULL, NULL),
('FIN-005', 1, 'waiting',   'normal',  NULL, NULL, NULL, NOW() - INTERVAL 14 MINUTE, NULL, NULL, NULL),
('FIN-006', 1, 'waiting',   'normal',  NULL, NULL, NULL, NOW() - INTERVAL 13 MINUTE, NULL, NULL, NULL),
('ADM-004', 2, 'waiting',   'normal',  NULL, NULL, NULL, NOW() - INTERVAL 12 MINUTE, NULL, NULL, NULL),
('ADM-005', 2, 'waiting',   'normal',  NULL, NULL, NULL, NOW() - INTERVAL 11 MINUTE, NULL, NULL, NULL),
('ICT-003', 3, 'waiting',   'normal',  NULL, NULL, NULL, NOW() - INTERVAL 10 MINUTE, NULL, NULL, NULL),
('ICT-004', 3, 'waiting',   'normal',  NULL, NULL, NULL, NOW() - INTERVAL  9 MINUTE, NULL, NULL, NULL),

-- ── HELD ───────────────────────────────────────────────────
('FIN-007', 1, 'held',      'normal',  NULL, NULL, NULL, NOW() - INTERVAL 20 MINUTE, NULL, NOW() - INTERVAL 8 MINUTE, 'Missing fee receipt'),
('ADM-006', 2, 'held',      'high',    'Registration Deadline', 'Awaiting HOD approval', NULL, NOW() - INTERVAL 19 MINUTE, NULL, NOW() - INTERVAL 6 MINUTE, 'Needs department approval'),

-- ── SKIPPED ────────────────────────────────────────────────
('FIN-008', 1, 'skipped',   'normal',  NULL, NULL, NULL, NOW() - INTERVAL 50 MINUTE, NULL, NULL, NULL),
('ADM-007', 2, 'skipped',   'normal',  NULL, NULL, NULL, NOW() - INTERVAL 45 MINUTE, NULL, NULL, NULL),

-- ── COMPLETED ──────────────────────────────────────────────
('FIN-009', 1, 'completed', 'normal',  NULL, NULL, 1, NOW() - INTERVAL 60 MINUTE, NOW() - INTERVAL 55 MINUTE, NULL, NULL),
('FIN-010', 1, 'completed', 'high',    NULL, NULL, 2, NOW() - INTERVAL 58 MINUTE, NOW() - INTERVAL 52 MINUTE, NULL, NULL),
('ADM-008', 2, 'completed', 'urgent',  'Registration Deadline', NULL, 1, NOW() - INTERVAL 70 MINUTE, NOW() - INTERVAL 65 MINUTE, NULL, NULL),
('ICT-005', 3, 'completed', 'normal',  NULL, NULL, 1, NOW() - INTERVAL 80 MINUTE, NOW() - INTERVAL 75 MINUTE, NULL, NULL);

-- Set completed_at and service_duration for completed entries
UPDATE queue_entries SET
  completed_at = service_started_at + INTERVAL 5 MINUTE,
  service_duration_seconds = 300
WHERE status = 'completed';

-- ============================================================
-- QUEUE STATUS HISTORY - audit trail for active entries
-- ============================================================
INSERT INTO queue_status_history (queue_entry_id, old_status, new_status, reason, changed_at)
SELECT id, 'waiting', 'serving', 'Called by admin', service_started_at
FROM queue_entries WHERE status = 'serving';

INSERT INTO queue_status_history (queue_entry_id, old_status, new_status, reason, changed_at)
SELECT id, 'waiting', 'held', held_reason, held_at
FROM queue_entries WHERE status = 'held';

INSERT INTO queue_status_history (queue_entry_id, old_status, new_status, reason, changed_at)
SELECT id, 'waiting', 'skipped', 'Skipped by admin', generated_at + INTERVAL 10 MINUTE
FROM queue_entries WHERE status = 'skipped';

INSERT INTO queue_status_history (queue_entry_id, old_status, new_status, reason, changed_at)
SELECT id, 'waiting', 'serving', 'Called by admin', service_started_at
FROM queue_entries WHERE status = 'completed';

INSERT INTO queue_status_history (queue_entry_id, old_status, new_status, reason, changed_at)
SELECT id, 'serving', 'completed', 'Service completed', completed_at
FROM queue_entries WHERE status = 'completed';

-- ============================================================
-- VERIFY
-- ============================================================
SELECT
  status,
  priority_level,
  COUNT(*) AS count
FROM queue_entries
GROUP BY status, priority_level
ORDER BY status, priority_level;

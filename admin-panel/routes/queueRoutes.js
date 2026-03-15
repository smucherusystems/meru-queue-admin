const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const {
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
} = require('../controllers/queueController');

// All queue routes require authentication
router.use(requireAuth);

router.get('/dashboard', getDashboard);
router.get('/current', getCurrent);
router.get('/waiting', getWaiting);
router.get('/priority', getPriority);
router.get('/monitor', getMonitor);

router.post('/call-next', callNext);
router.post('/call-priority', callPriority);
router.post('/hold', holdQueue);
router.post('/skip', skipQueue);
router.post('/resume', resumeQueue);
router.post('/complete', completeQueue);

module.exports = router;

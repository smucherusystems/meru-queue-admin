/* ============================================================
   MERU UNIVERSITY QUEUE SYSTEM - ADMIN PANEL JS
   ============================================================ */

// ---- State ----
let currentServingId = null;
let currentServingNumber = null;
let autoRefreshTimer = null;

// ---- Init ----
document.addEventListener('DOMContentLoaded', () => {
  initNavbar();
  initSidebar();
  loadAdminInfo();
  showPage('dashboard');
  startAutoRefresh();

  document.getElementById('logout-btn').addEventListener('click', logout);
});

// ---- Navbar clock ----
function initNavbar() {
  updateClock();
  setInterval(updateClock, 1000);
}
function updateClock() {
  const el = document.getElementById('nav-datetime');
  if (el) el.textContent = new Date().toLocaleString('en-KE', {
    weekday: 'short', year: 'numeric', month: 'short',
    day: 'numeric', hour: '2-digit', minute: '2-digit'
  });
}

// ---- Sidebar navigation ----
function initSidebar() {
  document.querySelectorAll('.sidebar-item').forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      showPage(item.dataset.page);
    });
  });
}

function showPage(pageId) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.sidebar-item').forEach(i => i.classList.remove('active'));

  const page = document.getElementById(`page-${pageId}`);
  const navItem = document.querySelector(`.sidebar-item[data-page="${pageId}"]`);
  if (page) page.classList.add('active');
  if (navItem) navItem.classList.add('active');

  // Load data for the page
  if (pageId === 'dashboard')     loadDashboard();
  if (pageId === 'queue-control') loadQueueControl();
  if (pageId === 'priority-queue') loadPriority();
  if (pageId === 'queue-monitor') loadMonitor();
}

// ---- Auto refresh every 15s ----
function startAutoRefresh() {
  autoRefreshTimer = setInterval(() => {
    const activePage = document.querySelector('.page.active');
    if (!activePage) return;
    const id = activePage.id.replace('page-', '');
    if (id === 'dashboard')      loadDashboard();
    if (id === 'queue-control')  loadQueueControl();
    if (id === 'priority-queue') loadPriority();
    if (id === 'queue-monitor')  loadMonitor();
  }, 15000);
}

// ---- Load admin info ----
async function loadAdminInfo() {
  try {
    const data = await api('/admin/me');
    if (data.success) {
      document.getElementById('admin-name').textContent = data.admin.name || data.admin.username;
    }
  } catch {}
}

// ---- Logout ----
async function logout() {
  await api('/admin/logout', 'POST');
  window.location.href = '/';
}

// ============================================================
// PAGE LOADERS
// ============================================================

async function loadDashboard() {
  try {
    const data = await api('/queue/dashboard');
    if (!data.success) return;
    const d = data.data;

    const servingEl = document.getElementById('stat-serving');
    const servingDept = document.getElementById('stat-serving-dept');
    if (d.currentServing) {
      servingEl.textContent = d.currentServing.queue_number;
      servingDept.textContent = d.currentServing.department_name;
      currentServingId = d.currentServing.id;
      currentServingNumber = d.currentServing.queue_number;
    } else {
      servingEl.textContent = '—';
      servingDept.textContent = 'None serving';
      currentServingId = null;
      currentServingNumber = null;
    }

    const nextEl = document.getElementById('stat-next');
    const nextDept = document.getElementById('stat-next-dept');
    if (d.nextWaiting) {
      nextEl.textContent = d.nextWaiting.queue_number;
      nextDept.textContent = d.nextWaiting.department_name;
    } else {
      nextEl.textContent = '—';
      nextDept.textContent = 'Queue empty';
    }

    document.getElementById('stat-waiting').textContent = d.totalWaiting;
    document.getElementById('stat-urgent').textContent  = d.urgentCount;
    document.getElementById('stat-held').textContent    = d.heldCount;

    const urgentBanner = document.getElementById('urgent-alert');
    if (d.urgentCount > 0) urgentBanner.classList.remove('hidden');
    else urgentBanner.classList.add('hidden');
  } catch (err) {
    console.error('Dashboard load error:', err);
  }
}

async function loadQueueControl() {
  // Load current serving
  try {
    const data = await api('/queue/current');
    const card = document.getElementById('current-serving-card');
    if (data.success && data.data.length > 0) {
      const entry = data.data[0];
      currentServingId = entry.id;
      currentServingNumber = entry.queue_number;
      document.getElementById('cs-number').textContent = entry.queue_number;
      document.getElementById('cs-meta').textContent =
        `${entry.department_name} · ${capitalize(entry.priority_level)} Priority · Window ${entry.window_number || '—'}`;
      card.classList.remove('hidden');
    } else {
      card.classList.add('hidden');
      currentServingId = null;
    }
  } catch {}

  // Load waiting preview (top 8)
  try {
    const data = await api('/queue/waiting');
    const list = document.getElementById('waiting-preview-list');
    if (!data.success || data.data.length === 0) {
      list.innerHTML = '<p style="color:var(--gray);font-size:.875rem;">No entries waiting.</p>';
      return;
    }
    list.innerHTML = data.data.slice(0, 8).map(e => `
      <div class="waiting-item ${e.priority_level}">
        <span class="wi-number">${e.queue_number}</span>
        <span class="wi-dept">${e.department_name} · ${e.status === 'held' ? '⏸ Held' : 'Waiting'}</span>
        <span class="wi-badge badge-${e.priority_level}">${e.priority_level.toUpperCase()}</span>
      </div>
    `).join('');
  } catch {}
}

async function loadPriority() {
  try {
    const data = await api('/queue/priority');
    const list = document.getElementById('priority-list');
    const empty = document.getElementById('priority-empty');

    if (!data.success || data.data.length === 0) {
      list.innerHTML = '';
      empty.classList.remove('hidden');
      return;
    }
    empty.classList.add('hidden');
    list.innerHTML = data.data.map(e => `
      <div class="priority-card ${e.priority_level}">
        <div class="pc-number">${e.queue_number}</div>
        <div class="pc-info">
          <div style="font-weight:700">${e.department_name}</div>
          <div class="pc-dept">${e.special_notes || e.special_category || ''}</div>
          <span class="pc-badge badge-${e.priority_level}">${e.priority_level.toUpperCase()}</span>
        </div>
        <div class="pc-time">${formatTime(e.generated_at)}</div>
        <button class="btn btn-danger btn-sm" onclick="callSpecific(${e.id}, '${e.queue_number}')">
          Call Now
        </button>
      </div>
    `).join('');
  } catch (err) {
    console.error('Priority load error:', err);
  }
}

async function loadMonitor() {
  try {
    const data = await api('/queue/monitor');
    const tbody = document.getElementById('monitor-tbody');
    if (!data.success || data.data.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" class="table-empty">No active queue entries.</td></tr>';
      return;
    }
    tbody.innerHTML = data.data.map(e => `
      <tr class="${e.priority_level === 'urgent' ? 'row-urgent' : ''}">
        <td><strong>${e.queue_number}</strong></td>
        <td>${e.department_name}</td>
        <td><span class="priority-badge priority-${e.priority_level}">${e.priority_level}</span></td>
        <td><span class="status-badge status-${e.status}">${e.status}</span></td>
        <td>${formatTime(e.generated_at)}</td>
        <td>${e.window_number || '—'}</td>
        <td>
          <div class="action-btns">
            ${e.status === 'waiting' ? `<button class="btn btn-primary btn-sm" onclick="callSpecific(${e.id}, '${e.queue_number}')">Call</button>` : ''}
            ${['waiting','serving'].includes(e.status) ? `<button class="btn btn-outline btn-sm" onclick="openHold(${e.id}, '${e.queue_number}')">Hold</button>` : ''}
            ${['waiting','serving'].includes(e.status) ? `<button class="btn btn-outline btn-sm" onclick="openSkip(${e.id}, '${e.queue_number}')">Skip</button>` : ''}
            ${e.status === 'held' ? `<button class="btn btn-outline btn-sm" onclick="openResume(${e.id}, '${e.queue_number}')">Resume</button>` : ''}
            ${e.status === 'serving' ? `<button class="btn btn-sm" style="background:var(--success);color:#fff" onclick="openComplete(${e.id}, '${e.queue_number}')">Complete</button>` : ''}
          </div>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    console.error('Monitor load error:', err);
  }
}

// ============================================================
// QUEUE ACTIONS
// ============================================================

async function queueAction(action) {
  try {
    const data = await api(`/queue/${action}`, 'POST');
    showToast(data.message, data.success ? 'success' : 'error');
    if (data.success) {
      loadQueueControl();
      loadDashboard();
    }
  } catch {
    showToast('Request failed. Check connection.', 'error');
  }
}

// Call a specific entry by ID (from priority panel or monitor)
async function callSpecific(id, number) {
  // We use call-next but first we need to mark this specific one as serving
  // Since the API picks the top priority, we'll use hold+call pattern.
  // Simpler: directly update via a dedicated approach — we POST to call-next
  // which already picks urgent first. If the user wants a specific one,
  // we show a confirm and use the hold action on others isn't ideal.
  // Best approach: call-next already prioritizes urgent. For explicit call,
  // we'll POST to /queue/call-next and trust priority ordering.
  // For the monitor "Call" button we do a direct serve via a confirm.
  openModal(
    `Call Queue ${number}`,
    `<p>Are you sure you want to call <strong>${number}</strong> to service now?</p>`,
    async () => {
      const data = await api('/queue/call-next', 'POST', { specificId: id });
      showToast(data.message, data.success ? 'success' : 'error');
      if (data.success) { loadQueueControl(); loadDashboard(); loadMonitor(); loadPriority(); }
    }
  );
}

function promptHold() {
  if (!currentServingId) {
    showToast('No queue is currently being served.', 'error'); return;
  }
  openHold(currentServingId, currentServingNumber);
}

function openHold(id, number) {
  openModal(
    `Hold Queue ${number}`,
    `<label>Reason for hold (optional)</label>
     <input type="text" id="hold-reason" placeholder="e.g. Missing documents" />`,
    async () => {
      const reason = document.getElementById('hold-reason').value;
      const data = await api('/queue/hold', 'POST', { queueId: id, reason });
      showToast(data.message, data.success ? 'success' : 'error');
      if (data.success) { loadQueueControl(); loadDashboard(); loadMonitor(); }
    }
  );
}

function promptSkip() {
  if (!currentServingId) {
    showToast('No queue is currently being served.', 'error'); return;
  }
  openSkip(currentServingId, currentServingNumber);
}

function openSkip(id, number) {
  openModal(
    `Skip Queue ${number}`,
    `<p>Are you sure you want to skip <strong>${number}</strong>?</p>`,
    async () => {
      const data = await api('/queue/skip', 'POST', { queueId: id });
      showToast(data.message, data.success ? 'success' : 'error');
      if (data.success) { loadQueueControl(); loadDashboard(); loadMonitor(); }
    }
  );
}

function promptResume() {
  // Show a list of held queues to pick from
  api('/queue/waiting').then(data => {
    const held = (data.data || []).filter(e => e.status === 'held');
    if (held.length === 0) { showToast('No held queues to resume.', 'error'); return; }
    const options = held.map(e => `<option value="${e.id}">${e.queue_number} – ${e.department_name}</option>`).join('');
    openModal(
      'Resume Held Queue',
      `<label>Select held queue to resume</label>
       <select id="resume-select">${options}</select>`,
      async () => {
        const queueId = document.getElementById('resume-select').value;
        const data = await api('/queue/resume', 'POST', { queueId });
        showToast(data.message, data.success ? 'success' : 'error');
        if (data.success) { loadQueueControl(); loadDashboard(); loadMonitor(); }
      }
    );
  });
}

function openResume(id, number) {
  openModal(
    `Resume Queue ${number}`,
    `<p>Resume <strong>${number}</strong> back to waiting?</p>`,
    async () => {
      const data = await api('/queue/resume', 'POST', { queueId: id });
      showToast(data.message, data.success ? 'success' : 'error');
      if (data.success) { loadQueueControl(); loadDashboard(); loadMonitor(); }
    }
  );
}

function promptComplete() {
  if (!currentServingId) {
    showToast('No queue is currently being served.', 'error'); return;
  }
  openComplete(currentServingId, currentServingNumber);
}

function openComplete(id, number) {
  openModal(
    `Complete Service – ${number}`,
    `<p>Mark service for <strong>${number}</strong> as completed?</p>`,
    async () => {
      const data = await api('/queue/complete', 'POST', { queueId: id });
      showToast(data.message, data.success ? 'success' : 'error');
      if (data.success) { loadQueueControl(); loadDashboard(); loadMonitor(); }
    }
  );
}

// ============================================================
// MODAL HELPERS
// ============================================================
let modalCallback = null;

function openModal(title, bodyHtml, onConfirm) {
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-body').innerHTML = bodyHtml;
  modalCallback = onConfirm;
  document.getElementById('modal-overlay').classList.remove('hidden');
  document.getElementById('modal-confirm-btn').onclick = async () => {
    closeModal();
    if (modalCallback) await modalCallback();
  };
}

function closeModal() {
  document.getElementById('modal-overlay').classList.add('hidden');
  modalCallback = null;
}

// Close modal on overlay click
document.getElementById('modal-overlay').addEventListener('click', (e) => {
  if (e.target === e.currentTarget) closeModal();
});

// ============================================================
// UTILITIES
// ============================================================

async function api(path, method = 'GET', body = null) {
  const opts = {
    method,
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin'
  };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(path, opts);
  if (res.status === 401) { window.location.href = '/'; return {}; }
  return res.json();
}

let toastTimer = null;
function showToast(message, type = 'success') {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.className = `toast ${type}`;
  toast.classList.remove('hidden');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.add('hidden'), 3500);
}

function formatTime(ts) {
  if (!ts) return '—';
  return new Date(ts).toLocaleString('en-KE', {
    month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
}

function capitalize(str) {
  return str ? str.charAt(0).toUpperCase() + str.slice(1) : '';
}

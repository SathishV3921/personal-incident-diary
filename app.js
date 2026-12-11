/* ═══════════════════════════════════════════════════════════
   Personal Incident Diary — app.js
   No dependencies. All data lives in localStorage['pid_entries'].
   ═══════════════════════════════════════════════════════════ */

'use strict';

// ── Constants ─────────────────────────────────────────────
const STORAGE_KEY = 'pid_entries';

// ── State ─────────────────────────────────────────────────
let entries = [];           // master array (newest-first after sort)
let pendingAction = null;   // { type: 'delete'|'clearAll', id? }

// ── Persistence ───────────────────────────────────────────
function loadEntries() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    entries = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(entries)) entries = [];
  } catch {
    entries = [];
  }
}

function saveEntries() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch (e) {
    alert('⚠️ Could not save entry — your browser storage may be full or restricted.');
  }
}

// ── ID generator ──────────────────────────────────────────
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// ── DOM refs ──────────────────────────────────────────────
const form            = document.getElementById('entryForm');
const editIdInput     = document.getElementById('editId');
const dateInput       = document.getElementById('incidentDate');
const timeInput       = document.getElementById('incidentTime');
const titleInput      = document.getElementById('incidentTitle');
const categoryInput   = document.getElementById('incidentCategory');
const locationInput   = document.getElementById('incidentLocation');
const notesInput      = document.getElementById('incidentNotes');
const charCount       = document.getElementById('charCount');
const formModeLabel   = document.getElementById('formMode');
const submitBtn       = document.getElementById('submitBtn');
const cancelEditBtn   = document.getElementById('cancelEditBtn');
const searchInput     = document.getElementById('searchInput');
const filterCategory  = document.getElementById('filterCategory');
const dateFrom        = document.getElementById('dateFrom');
const dateTo          = document.getElementById('dateTo');
const timeline        = document.getElementById('timeline');
const emptyState      = document.getElementById('emptyState');
const summaryBar      = document.getElementById('summaryBar');
const modalOverlay    = document.getElementById('modalOverlay');
const modalTitle      = document.getElementById('modalTitle');
const modalBody       = document.getElementById('modalBody');
const modalConfirmBtn = document.getElementById('modalConfirmBtn');

// ── Validation ────────────────────────────────────────────
function setError(fieldId, errId, msg) {
  const field = document.getElementById(fieldId);
  const err   = document.getElementById(errId);
  if (msg) {
    err.textContent = msg;
    field.setAttribute('aria-invalid', 'true');
    field.setAttribute('aria-describedby', errId);
  } else {
    err.textContent = '';
    field.removeAttribute('aria-invalid');
    field.removeAttribute('aria-describedby');
  }
}

function clearErrors() {
  setError('incidentDate',     'errDate',     '');
  setError('incidentTime',     'errTime',     '');
  setError('incidentTitle',    'errTitle',    '');
  setError('incidentCategory', 'errCategory', '');
  setError('incidentNotes',    'errNotes',    '');
}

function validate() {
  let valid = true;
  if (!dateInput.value) {
    setError('incidentDate', 'errDate', 'Date is required.');
    valid = false;
  } else {
    setError('incidentDate', 'errDate', '');
  }
  if (!timeInput.value) {
    setError('incidentTime', 'errTime', 'Time is required.');
    valid = false;
  } else {
    setError('incidentTime', 'errTime', '');
  }
  if (!titleInput.value.trim()) {
    setError('incidentTitle', 'errTitle', 'Title is required.');
    valid = false;
  } else if (titleInput.value.trim().length > 120) {
    setError('incidentTitle', 'errTitle', 'Title must be 120 characters or fewer.');
    valid = false;
  } else {
    setError('incidentTitle', 'errTitle', '');
  }
  if (!categoryInput.value) {
    setError('incidentCategory', 'errCategory', 'Please select a category.');
    valid = false;
  } else {
    setError('incidentCategory', 'errCategory', '');
  }
  if (!notesInput.value.trim()) {
    setError('incidentNotes', 'errNotes', 'Personal notes are required.');
    valid = false;
  } else {
    setError('incidentNotes', 'errNotes', '');
  }
  return valid;
}

// ── Form submit (create / update) ─────────────────────────
form.addEventListener('submit', function (e) {
  e.preventDefault();
  clearErrors();
  if (!validate()) return;

  const id = editIdInput.value;

  const entry = {
    id:        id || generateId(),
    date:      dateInput.value,
    time:      timeInput.value,
    title:     titleInput.value.trim(),
    category:  categoryInput.value,
    location:  locationInput.value.trim(),
    notes:     notesInput.value.trim(),
    createdAt: id
      ? (entries.find(e => e.id === id) || {}).createdAt || new Date().toISOString()
      : new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  if (id) {
    const idx = entries.findIndex(e => e.id === id);
    if (idx !== -1) entries[idx] = entry;
  } else {
    entries.unshift(entry);
  }

  saveEntries();
  resetForm();
  renderAll();
});

// ── Reset form to "new entry" state ───────────────────────
function resetForm() {
  form.reset();
  editIdInput.value = '';
  charCount.textContent = '0 / 4000';
  formModeLabel.textContent = 'New Entry';
  submitBtn.textContent = 'Save Entry';
  cancelEditBtn.style.display = 'none';
  clearErrors();
}

// ── Populate form for editing ──────────────────────────────
function editEntry(id) {
  const entry = entries.find(e => e.id === id);
  if (!entry) return;

  editIdInput.value      = entry.id;
  dateInput.value        = entry.date;
  timeInput.value        = entry.time;
  titleInput.value       = entry.title;
  categoryInput.value    = entry.category;
  locationInput.value    = entry.location || '';
  notesInput.value       = entry.notes;
  charCount.textContent  = `${entry.notes.length} / 4000`;
  formModeLabel.textContent = 'Edit Entry';
  submitBtn.textContent  = 'Update Entry';
  cancelEditBtn.style.display = 'inline-flex';
  clearErrors();

  // Scroll to form smoothly
  form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  titleInput.focus();
}

// ── Cancel edit ───────────────────────────────────────────
function cancelEdit() {        // called from HTML
  resetForm();
}

// ── Delete ────────────────────────────────────────────────
function confirmDelete(id) {
  const entry = entries.find(e => e.id === id);
  if (!entry) return;
  pendingAction = { type: 'delete', id };
  modalTitle.textContent = 'Delete Entry?';
  modalBody.textContent  =
    `"${entry.title}" (${formatDate(entry.date)}) will be permanently removed. This cannot be undone.`;
  modalConfirmBtn.className = 'btn btn--danger';
  modalConfirmBtn.textContent = 'Delete';
  openModal();
}

function confirmClearAll() {   // called from HTML
  if (entries.length === 0) {
    alert('There are no entries to clear.');
    return;
  }
  pendingAction = { type: 'clearAll' };
  modalTitle.textContent = 'Clear All Data?';
  modalBody.textContent  =
    `This will permanently delete all ${entries.length} entr${entries.length === 1 ? 'y' : 'ies'} from your diary. This cannot be undone.`;
  modalConfirmBtn.className = 'btn btn--danger';
  modalConfirmBtn.textContent = 'Clear All';
  openModal();
}

modalConfirmBtn.addEventListener('click', function () {
  if (!pendingAction) return;
  if (pendingAction.type === 'delete') {
    entries = entries.filter(e => e.id !== pendingAction.id);
    // If we were editing this entry, cancel edit
    if (editIdInput.value === pendingAction.id) resetForm();
  } else if (pendingAction.type === 'clearAll') {
    entries = [];
    resetForm();
  }
  saveEntries();
  renderAll();
  closeModal();
});

// ── Modal helpers ─────────────────────────────────────────
function openModal() {
  modalOverlay.hidden = false;
  modalConfirmBtn.focus();
}

function closeModal() {        // called from HTML
  modalOverlay.hidden = true;
  pendingAction = null;
}

// Close modal on overlay click
modalOverlay.addEventListener('click', function (e) {
  if (e.target === modalOverlay) closeModal();
});

// Close modal on Escape
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape' && !modalOverlay.hidden) closeModal();
});

// ── Filtering / search logic ───────────────────────────────
function getFilteredEntries() {
  const q    = searchInput.value.trim().toLowerCase();
  const cat  = filterCategory.value;
  const from = dateFrom.value;
  const to   = dateTo.value;

  return entries
    .filter(entry => {
      if (cat && entry.category !== cat) return false;
      if (from && entry.date < from)     return false;
      if (to   && entry.date > to)       return false;
      if (q) {
        const haystack = (entry.title + ' ' + entry.notes + ' ' +
                          entry.location + ' ' + entry.category).toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      // Newest first: compare date+time as a string (ISO-compatible)
      const da = a.date + 'T' + a.time;
      const db = b.date + 'T' + b.time;
      return db.localeCompare(da);
    });
}

// ── Summary bar ───────────────────────────────────────────
function renderSummary(filtered) {
  const total    = entries.length;
  const showing  = filtered.length;
  const cats     = {};
  filtered.forEach(e => { cats[e.category] = (cats[e.category] || 0) + 1; });

  const catParts = Object.entries(cats)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([c, n]) => `${c}: <strong>${n}</strong>`)
    .join(' &nbsp;·&nbsp; ');

  summaryBar.innerHTML =
    `<span class="stat">Showing <strong>${showing}</strong> of <strong>${total}</strong> entr${total === 1 ? 'y' : 'ies'}</span>` +
    (catParts ? `<span class="stat" aria-hidden="true">·</span><span class="stat">${catParts}</span>` : '');
}

// ── Timeline rendering ────────────────────────────────────
function renderAll() {
  const filtered = getFilteredEntries();
  renderSummary(filtered);

  timeline.innerHTML = '';

  if (filtered.length === 0) {
    emptyState.hidden = false;
    return;
  }
  emptyState.hidden = true;

  filtered.forEach(entry => {
    timeline.appendChild(buildEntryNode(entry));
  });
}

function buildEntryNode(entry) {
  const article = document.createElement('article');
  article.className = 'timeline-entry';
  article.dataset.id = entry.id;

  // ── Left date column ──
  const dateCol = document.createElement('div');
  dateCol.className = 'entry-date-col';
  dateCol.innerHTML =
    `<div class="entry-date-dot" aria-hidden="true"></div>
     <div class="entry-date-label">${formatDateShort(entry.date)}</div>
     <div class="entry-date-line" aria-hidden="true"></div>`;

  // ── Right content column ──
  const content = document.createElement('div');
  content.className = 'entry-content';

  // Header: title + actions
  const header = document.createElement('div');
  header.className = 'entry-header';

  const titleGroup = document.createElement('div');
  titleGroup.className = 'entry-title-group';

  const titleEl = document.createElement('div');
  titleEl.className = 'entry-title';
  titleEl.textContent = entry.title;

  const meta = document.createElement('div');
  meta.className = 'entry-meta';
  meta.innerHTML =
    `<span class="category-badge">${escHtml(entry.category)}</span>
     <span class="entry-time">🕐 ${formatTime(entry.time)}</span>` +
    (entry.location ? `<span class="entry-location">${escHtml(entry.location)}</span>` : '');

  titleGroup.appendChild(titleEl);
  titleGroup.appendChild(meta);

  const actions = document.createElement('div');
  actions.className = 'entry-actions';
  actions.innerHTML =
    `<button class="btn btn--ghost btn--icon btn--sm" data-action="edit"
             aria-label="Edit: ${escAttr(entry.title)}">✏️ Edit</button>
     <button class="btn btn--ghost btn--icon btn--sm" data-action="delete"
             aria-label="Delete: ${escAttr(entry.title)}">🗑</button>`;

  header.appendChild(titleGroup);
  header.appendChild(actions);

  // Notes (collapsible if long)
  const COLLAPSE_THRESHOLD = 300;
  const isLong = entry.notes.length > COLLAPSE_THRESHOLD;

  const notesEl = document.createElement('div');
  notesEl.className = 'entry-notes' + (isLong ? ' collapsed' : '');
  notesEl.textContent = entry.notes;

  content.appendChild(header);
  content.appendChild(notesEl);

  if (isLong) {
    const expandBtn = document.createElement('button');
    expandBtn.className = 'expand-btn';
    expandBtn.textContent = 'Show more';
    expandBtn.setAttribute('aria-expanded', 'false');
    expandBtn.addEventListener('click', function () {
      const collapsed = notesEl.classList.toggle('collapsed');
      expandBtn.textContent = collapsed ? 'Show more' : 'Show less';
      expandBtn.setAttribute('aria-expanded', String(!collapsed));
    });
    content.appendChild(expandBtn);
  }

  // Entry ID (tiny, for reference)
  const idEl = document.createElement('div');
  idEl.className = 'entry-id';
  idEl.textContent = `ID: ${entry.id}  ·  Recorded: ${formatDateTime(entry.createdAt)}` +
    (entry.updatedAt !== entry.createdAt ? `  ·  Edited: ${formatDateTime(entry.updatedAt)}` : '');
  content.appendChild(idEl);

  // Wire up actions
  actions.addEventListener('click', function (e) {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    if (btn.dataset.action === 'edit')   editEntry(entry.id);
    if (btn.dataset.action === 'delete') confirmDelete(entry.id);
  });

  article.appendChild(dateCol);
  article.appendChild(content);
  return article;
}

// ── Export JSON ───────────────────────────────────────────
function exportJSON() {          // called from HTML
  const filtered = getFilteredEntries();
  if (filtered.length === 0) {
    alert('No entries to export. Check your filters.');
    return;
  }
  const payload = JSON.stringify(filtered, null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = `incident-diary-${isoDateToday()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ── Print ─────────────────────────────────────────────────
function printEntries() {        // called from HTML
  // Expand all collapsed notes before printing, restore after
  const collapsedNotes = timeline.querySelectorAll('.entry-notes.collapsed');
  collapsedNotes.forEach(n => n.classList.remove('collapsed'));
  window.print();
  // Restore collapse state after print dialog closes
  setTimeout(() => {
    collapsedNotes.forEach(n => n.classList.add('collapsed'));
  }, 500);
}

// ── Clear filters ─────────────────────────────────────────
function clearDateRange() {      // called from HTML
  dateFrom.value = '';
  dateTo.value   = '';
  renderAll();
}

function clearFilters() {        // called from HTML
  searchInput.value     = '';
  filterCategory.value  = '';
  dateFrom.value        = '';
  dateTo.value          = '';
  renderAll();
}

// ── Dismiss privacy notice ────────────────────────────────
function dismissNotice() {       // called from HTML
  const notice = document.getElementById('privacyNotice');
  notice.style.display = 'none';
  try { localStorage.setItem('pid_notice_dismissed', '1'); } catch {}
}

function maybeHideNotice() {
  try {
    if (localStorage.getItem('pid_notice_dismissed') === '1') {
      const n = document.getElementById('privacyNotice');
      if (n) n.style.display = 'none';
    }
  } catch {}
}

// ── Formatting helpers ────────────────────────────────────
function formatDate(isoDate) {
  // isoDate: "YYYY-MM-DD"
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-');
  return new Date(+y, +m - 1, +d).toLocaleDateString(undefined, {
    day: 'numeric', month: 'short', year: 'numeric'
  });
}

function formatDateShort(isoDate) {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-');
  const dt = new Date(+y, +m - 1, +d);
  const day  = dt.toLocaleDateString(undefined, { day: 'numeric' });
  const mon  = dt.toLocaleDateString(undefined, { month: 'short' });
  const year = dt.toLocaleDateString(undefined, { year: 'numeric' });
  return `${day}\n${mon}\n${year}`;
}

function formatTime(t) {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12  = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, '0')} ${ampm}`;
}

function formatDateTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleString(undefined, {
    day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
}

function isoDateToday() {
  return new Date().toISOString().slice(0, 10);
}

// ── Security helpers ──────────────────────────────────────
function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escAttr(str) {
  return String(str).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// ── Live listeners ─────────────────────────────────────────
searchInput.addEventListener('input',   renderAll);
filterCategory.addEventListener('change', renderAll);
dateFrom.addEventListener('change',     renderAll);
dateTo.addEventListener('change',       renderAll);

notesInput.addEventListener('input', function () {
  charCount.textContent = `${notesInput.value.length} / 4000`;
});

// ── Pre-fill date/time to now ─────────────────────────────
function prefillDateTime() {
  if (!editIdInput.value) {
    const now = new Date();
    if (!dateInput.value) {
      dateInput.value = now.toISOString().slice(0, 10);
    }
    if (!timeInput.value) {
      timeInput.value = now.toTimeString().slice(0, 5);
    }
  }
}

// ── Init ──────────────────────────────────────────────────
(function init() {
  loadEntries();
  maybeHideNotice();
  prefillDateTime();
  renderAll();
})();

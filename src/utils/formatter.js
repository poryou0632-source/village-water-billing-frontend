// src/utils/formatter.js
// Pure formatting/presentation helpers used across UI modules.

export function escapeHtml(value) {
  const str = value === null || value === undefined ? '' : String(value);
  return str.replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[ch]));
}

export function formatDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatStatusBadge(status) {
  const normalized = String(status || '').trim().toLowerCase();
  const map = {
    active: { cls: 'badge-active', label: 'Active' },
    inactive: { cls: 'badge-inactive', label: 'Inactive' },
    suspended: { cls: 'badge-suspended', label: 'Suspended' }
  };
  const entry = map[normalized] || { cls: 'badge-inactive', label: status || 'Unknown' };
  return `<span class="badge ${entry.cls}">${escapeHtml(entry.label)}</span>`;
}

export function truncate(text, max = 40) {
  const str = String(text || '');
  return str.length > max ? `${str.slice(0, max - 1)}…` : str;
}

export function initialsFrom(name) {
  return String(name || '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

// ======================================
// Month Formatter
// ======================================

const THAI_MONTHS = [
  "มกราคม",
  "กุมภาพันธ์",
  "มีนาคม",
  "เมษายน",
  "พฤษภาคม",
  "มิถุนายน",
  "กรกฎาคม",
  "สิงหาคม",
  "กันยายน",
  "ตุลาคม",
  "พฤศจิกายน",
  "ธันวาคม"
];

export function formatBillingMonth(month) {
  if (!month) return "";

  const date = new Date(month);

  if (Number.isNaN(date.getTime())) return "";

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit"
  }).formatToParts(date);

  const year = Number(parts.find(p => p.type === "year")?.value);
  const monthNumber = Number(parts.find(p => p.type === "month")?.value);

  if (!year || monthNumber < 1 || monthNumber > 12) return "";

  return `${THAI_MONTHS[monthNumber - 1]} ${year + 543}`;
}
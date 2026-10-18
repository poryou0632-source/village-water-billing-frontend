// src/js/ui/toast.js
// Lightweight toast notification system. No dependencies.

const CONTAINER_ID = 'toastContainer';
const DEFAULT_DURATION = 4000;

const ICONS = { success: '✓', error: '✕', warning: '!', info: 'i' };

function getContainer() {
  return document.getElementById(CONTAINER_ID);
}

function show(message, type = 'info', duration = DEFAULT_DURATION) {
  const container = getContainer();
  if (!container) return;

  const toastEl = document.createElement('div');
  toastEl.className = `toast ${type}`;
  toastEl.setAttribute('role', 'status');
  toastEl.innerHTML = `
    <span aria-hidden="true">${ICONS[type] || ICONS.info}</span>
    <span class="msg"></span>
    <button class="close" aria-label="Dismiss notification">✕</button>
  `;
  toastEl.querySelector('.msg').textContent = message;

  const remove = () => {
    toastEl.style.opacity = '0';
    toastEl.style.transform = 'translateX(20px)';
    setTimeout(() => toastEl.remove(), 160);
  };

  toastEl.querySelector('.close').addEventListener('click', remove);
  container.appendChild(toastEl);

  if (duration > 0) setTimeout(remove, duration);
  return remove;
}

export const toast = {
  success: (msg, duration) => show(msg, 'success', duration),
  error: (msg, duration) => show(msg, 'error', duration ?? 6000),
  warning: (msg, duration) => show(msg, 'warning', duration),
  info: (msg, duration) => show(msg, 'info', duration)
};

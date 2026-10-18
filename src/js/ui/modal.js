// src/js/ui/modal.js
// Generic modal manager. Modules pass in HTML content + footer buttons;
// this module handles mounting, focus, backdrop clicks, and Esc-to-close.

const ROOT_ID = 'modalRoot';
let activeCleanup = null;

function getRoot() {
  return document.getElementById(ROOT_ID);
}

export function openModal({ title, bodyHtml, buttons = [], size = 'md', onMount, onClose }) {
  closeModal();

  const root = getRoot();
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';

  const footerHtml = buttons
    .map(
      (btn, i) =>
        `<button class="btn ${btn.className || 'btn-outline'}" data-btn-index="${i}">${btn.label}</button>`
    )
    .join('');

  backdrop.innerHTML = `
    <div class="modal-box ${size === 'sm' ? 'sm' : ''}" role="dialog" aria-modal="true" aria-label="${title}">
      <div class="modal-header">
        <h3>${title}</h3>
        <button class="icon-btn" data-close aria-label="Close dialog">✕</button>
      </div>
      <div class="modal-body">${bodyHtml}</div>
      ${buttons.length ? `<div class="modal-footer">${footerHtml}</div>` : ''}
    </div>
  `;

  root.appendChild(backdrop);
  document.body.style.overflow = 'hidden';

  const handleKeydown = (e) => {
    if (e.key === 'Escape') closeModal();
  };
  document.addEventListener('keydown', handleKeydown);

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closeModal();
  });
  backdrop.querySelector('[data-close]').addEventListener('click', () => closeModal());

  buttons.forEach((btn, i) => {
    const el = backdrop.querySelector(`[data-btn-index="${i}"]`);
    el.addEventListener('click', async () => {
      await btn.onClick?.();
      if (btn.closeOnClick !== false) closeModal();
    });
  });

  activeCleanup = () => {
    document.removeEventListener('keydown', handleKeydown);
    document.body.style.overflow = '';
    onClose?.();
  };

  const bodyEl = backdrop.querySelector('.modal-body');
  onMount?.(bodyEl);

  const focusable = backdrop.querySelector('input, select, textarea, button');
  focusable?.focus();

  return backdrop;
}

export function closeModal() {
  const root = getRoot();
  if (root) root.innerHTML = '';
  if (activeCleanup) {
    activeCleanup();
    activeCleanup = null;
  }
}

/** Convenience helper for a Yes/No confirmation dialog. */
export function confirmDialog({ title = 'Are you sure?', message, confirmLabel = 'Confirm', danger = true, onConfirm }) {
  return openModal({
    title,
    size: 'sm',
    bodyHtml: `<p style="color:var(--ink-soft); font-size:0.9rem; line-height:1.5;">${message}</p>`,
    buttons: [
      { label: 'Cancel', className: 'btn-outline', onClick: () => {} },
      { label: confirmLabel, className: danger ? 'btn-danger' : 'btn-primary', onClick: onConfirm }
    ]
  });
}

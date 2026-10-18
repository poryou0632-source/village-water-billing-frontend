// src/modules/customer/customerTable.js
// Renders the customers data table with client-side pagination.

import { formatStatusBadge, escapeHtml } from '../../utils/formatter.js';

const PAGE_SIZE = 8;
let currentPage = 1;

export function resetCustomerTablePage() {
  currentPage = 1;
}

/**
 * @param {HTMLElement} container
 * @param {{ customers: Array, loading: boolean, error: string|null }} state
 * @param {{ onView: Function, onEdit: Function, onDelete: Function }} handlers
 */
export function renderCustomerTable(container, state, handlers) {
  const { customers, loading, error } = state;

  if (loading) {
    container.innerHTML = `
      <div class="card table-wrap">
        <div class="loading-row"><div class="spinner"></div></div>
      </div>
    `;
    return;
  }

  if (error) {
    container.innerHTML = `
      <div class="card table-wrap">
        <div class="empty-row" style="padding:40px; text-align:center;">
          <p style="color:var(--danger); font-weight:600; margin-bottom:6px;">Couldn't load customers</p>
          <p style="color:var(--muted); font-size:0.85rem;">${escapeHtml(error)}</p>
        </div>
      </div>
    `;
    return;
  }

  const totalPages = Math.max(1, Math.ceil(customers.length / PAGE_SIZE));
  if (currentPage > totalPages) currentPage = totalPages;
  const start = (currentPage - 1) * PAGE_SIZE;
  const pageItems = customers.slice(start, start + PAGE_SIZE);

  const rows = pageItems.length
    ? pageItems
        .map(
          (c) => `
      <tr data-id="${c.CustomerID}">
        <td class="code">${escapeHtml(c.CustomerCode)}</td>
        <td>${escapeHtml(c.CustomerName)}</td>
        <td>${escapeHtml(c.HouseNo)}</td>
        <td class="meter">${escapeHtml(c.MeterNo)}</td>
        <td>${escapeHtml(c.Phone)}</td>
        <td>${formatStatusBadge(c.Status)}</td>
        <td class="actions">
          <button class="icon-btn view" data-action="view" title="View customer">👁</button>
          <button class="icon-btn" data-action="edit" title="Edit customer">✎</button>
          <button class="icon-btn danger" data-action="delete" title="Delete customer">🗑</button>
        </td>
      </tr>`
        )
        .join('')
    : `<tr class="empty-row"><td colspan="7">No customers match your search.</td></tr>`;

  container.innerHTML = `
    <div class="card table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>Code</th>
            <th>Name</th>
            <th>House No</th>
            <th>Meter No</th>
            <th>Phone</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
    <div class="pagination">
      <span>Page ${currentPage} of ${totalPages} · ${customers.length} customer${customers.length === 1 ? '' : 's'}</span>
      <button class="btn btn-sm btn-outline" id="prevPageBtn" ${currentPage <= 1 ? 'disabled' : ''}>Prev</button>
      <button class="btn btn-sm btn-outline" id="nextPageBtn" ${currentPage >= totalPages ? 'disabled' : ''}>Next</button>
    </div>
  `;

  container.querySelectorAll('tbody tr[data-id]').forEach((row) => {
    const id = row.dataset.id;
    const customer = customers.find((c) => String(c.CustomerID) === String(id));
    row.querySelector('[data-action="view"]').addEventListener('click', () => handlers.onView(customer));
    row.querySelector('[data-action="edit"]').addEventListener('click', () => handlers.onEdit(customer));
    row.querySelector('[data-action="delete"]').addEventListener('click', () => handlers.onDelete(customer));
  });

  container.querySelector('#prevPageBtn')?.addEventListener('click', () => {
    if (currentPage > 1) {
      currentPage -= 1;
      renderCustomerTable(container, state, handlers);
    }
  });
  container.querySelector('#nextPageBtn')?.addEventListener('click', () => {
    if (currentPage < totalPages) {
      currentPage += 1;
      renderCustomerTable(container, state, handlers);
    }
  });
}

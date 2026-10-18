// src/modules/customer/customerView.js
// Read-only "View Customer" modal. Fetches a fresh record from the API
// so the details reflect the latest data, then falls back to the row's
// cached data if the single-record endpoint is unavailable.

import { openModal } from '../../js/ui/modal.js';
import { toast } from '../../js/ui/toast.js';
import { getCustomer } from '../../js/services/customerService.js';
import { escapeHtml, formatStatusBadge, formatDate } from '../../utils/formatter.js';

function detailRow(label, value, full = false) {
  return `
    <div class="detail-item ${full ? 'full' : ''}">
      <div class="k">${label}</div>
      <div class="v">${value}</div>
    </div>
  `;
}

function renderDetails(customer) {
  return `
    <div class="detail-list">
      ${detailRow('Customer Code', escapeHtml(customer.CustomerCode))}
      ${detailRow('Status', formatStatusBadge(customer.Status))}
      ${detailRow('Customer Name', escapeHtml(customer.CustomerName), true)}
      ${detailRow('House No', escapeHtml(customer.HouseNo))}
      ${detailRow('Meter No', escapeHtml(customer.MeterNo))}
      ${detailRow('Phone', escapeHtml(customer.Phone), true)}
      ${detailRow('Registered', formatDate(customer.CreatedAt))}
      ${detailRow('Last Updated', formatDate(customer.UpdatedAt))}
    </div>
  `;
}

/**
 * Open the View Customer modal.
 * @param {object} customer - the row data already available client-side
 */
export function openViewCustomerModal(customer) {
  openModal({
    title: 'Customer Details',
    bodyHtml: `<div id="customerViewBody">${renderDetails(customer)}</div>`,
    buttons: [{ label: 'Close', className: 'btn-outline', onClick: () => {} }],
    onMount: async (bodyEl) => {
      // Refresh with the latest data from the server, if available.
      try {
        const fresh = await getCustomer(customer.CustomerID);
        if (fresh) {
          bodyEl.innerHTML = renderDetails(fresh);
        }
      } catch (err) {
        // Non-fatal: the row data already shown is a reasonable fallback.
        toast.warning('Showing cached details — could not refresh from server.');
      }
    }
  });
}

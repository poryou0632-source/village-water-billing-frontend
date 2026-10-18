// src/modules/customer/customerDelete.js
// Confirmation dialog + delete action for a customer.

import { confirmDialog } from '../../js/ui/modal.js';
import { toast } from '../../js/ui/toast.js';
import { removeCustomer } from '../../js/services/customerService.js';
import { escapeHtml } from '../../utils/formatter.js';

/**
 * Open a confirmation dialog and delete the customer if confirmed.
 * @param {object} customer
 * @param {Function} onSuccess - called after a successful delete
 */
export function openDeleteCustomerDialog(customer, onSuccess) {
  confirmDialog({
    title: 'Delete Customer',
    message: `Are you sure you want to delete <strong>${escapeHtml(customer.CustomerName)}</strong> (${escapeHtml(customer.CustomerCode)})? This action cannot be undone.`,
    confirmLabel: 'Delete',
    danger: true,
    onConfirm: async () => {
      try {
        await removeCustomer(customer.CustomerID);
        toast.success(`Customer "${customer.CustomerName}" was deleted.`);
        onSuccess?.();
      } catch (err) {
        toast.error(err.message || 'Failed to delete customer.');
      }
    }
  });
}

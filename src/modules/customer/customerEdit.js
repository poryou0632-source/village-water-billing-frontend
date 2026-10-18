// src/modules/customer/customerEdit.js
// "Edit Customer" modal: pre-fills the shared form and submits via customerService.editCustomer.

import { openModal, closeModal } from '../../js/ui/modal.js';
import { toast } from '../../js/ui/toast.js';
import { editCustomer } from '../../js/services/customerService.js';
import { customerFormFields, readCustomerForm, showFieldErrors } from './customerAdd.js';

/**
 * Open the Edit Customer modal, pre-filled with the given customer's data.
 * @param {object} customer
 * @param {Function} onSuccess - called after a successful update
 */
export function openEditCustomerModal(customer, onSuccess) {
  openModal({
    title: `Edit Customer — ${customer.CustomerCode}`,
    bodyHtml: customerFormFields(customer),
    buttons: [
      { label: 'Cancel', className: 'btn-outline', onClick: () => {} },
      {
        label: 'Save Changes',
        className: 'btn-primary',
        closeOnClick: false,
        onClick: async () => {
          const formEl = document.getElementById('customerForm');
          const payload = readCustomerForm(formEl);
          try {
            await editCustomer(customer.CustomerID, payload);
            toast.success(`Customer "${payload.CustomerName}" was updated.`);
            closeModal();
            onSuccess?.();
          } catch (err) {
            if (err.fieldErrors) {
              showFieldErrors(formEl, err.fieldErrors);
            } else {
              toast.error(err.message || 'Failed to update customer.');
            }
          }
        }
      }
    ]
  });
}

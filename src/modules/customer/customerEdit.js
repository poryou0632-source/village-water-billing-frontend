
// src/modules/customer/customerEdit.js
// Edit Customer modal: pre-fills the shared form and submits via customerService.

import { openModal, closeModal } from '../../js/ui/modal.js';
import { toast } from '../../js/ui/toast.js';
import { editCustomer } from '../../js/services/customerService.js';
import {
  customerFormFields,
  readCustomerForm,
  showFieldErrors
} from './customerAdd.js';

/**
 * Open the Edit Customer modal, pre-filled with the given customer's data.
 *
 * CustomerID is the internal identifier.
 * CustomerCode is displayed for reference only.
 *
 * @param {object} customer
 * @param {Function} onSuccess - called after a successful update
 */
export function openEditCustomerModal(customer, onSuccess) {
  if (!customer?.CustomerID) {
    toast.error('ไม่พบรหัสลูกบ้านที่ต้องการแก้ไข');
    return;
  }

  const customerId = customer.CustomerID;
  const currentCustomerCode = customer.CustomerCode || '';

  openModal({
    title: `แก้ไขข้อมูลลูกบ้าน — ${currentCustomerCode}`,
    bodyHtml: customerFormFields(customer),

    buttons: [
      {
        label: 'ยกเลิก',
        className: 'btn-outline',
        onClick: () => {}
      },
      {
        label: 'บันทึกการแก้ไข',
        className: 'btn-primary',
        closeOnClick: false,

        onClick: async () => {
          const formEl = document.getElementById('customerForm');

          if (!formEl) return;

          // Read only editable customer fields.
          // CustomerCode preview is excluded from the payload.
          const payload = readCustomerForm(formEl);

          try {
            await editCustomer(customerId, payload);

            toast.success(
              `แก้ไขข้อมูลลูกบ้าน "${payload.CustomerName}" เรียบร้อยแล้ว`
            );

            closeModal();
            onSuccess?.();

          } catch (err) {
            if (err.fieldErrors) {
              showFieldErrors(formEl, err.fieldErrors);
            } else {
              toast.error(
                err.message || 'ไม่สามารถแก้ไขข้อมูลลูกบ้านได้'
              );
            }
          }
        }
      }
    ]
  });
}

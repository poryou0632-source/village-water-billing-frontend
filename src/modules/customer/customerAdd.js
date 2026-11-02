// src/modules/customer/customerAdd.js
// "Add Customer" modal: renders the form and submits via customerService.addCustomer.

import { openModal, closeModal } from '../../js/ui/modal.js';
import { toast } from '../../js/ui/toast.js';
import { addCustomer } from '../../js/services/customerService.js';
import { escapeHtml } from '../../utils/formatter.js';

/**
 * Shared form markup used by both Add and Edit modals.
 * @param {object} values - initial field values
 */
export function customerFormFields(values = {}) {
  const v = {
    CustomerCode: '',
    CustomerName: '',
    HouseNo: '',
    MeterNo: '',
    Phone: '',
    Status: 'Active',
    ...values
  };
  return `
    <form id="customerForm" novalidate>
      <div class="form-grid">
        <div class="form-field">
          <label for="f_CustomerCode">Customer Code</label>
          <input type="text" id="f_CustomerCode" name="CustomerCode" value="${escapeHtml(v.CustomerCode)}" placeholder="e.g. CUS-0001" />
          <div class="field-error" data-error-for="CustomerCode"></div>
        </div>
        <div class="form-field">
          <label for="f_Status">Status</label>
          <select id="f_Status" name="Status">
            <option value="Active" ${v.Status === 'Active' ? 'selected' : ''}>Active</option>
            <option value="Inactive" ${v.Status === 'Inactive' ? 'selected' : ''}>Inactive</option>
            <option value="Suspended" ${v.Status === 'Suspended' ? 'selected' : ''}>Suspended</option>
          </select>
          <div class="field-error" data-error-for="Status"></div>
        </div>
        <div class="form-field full">
          <label for="f_CustomerName">Customer Name</label>
          <input type="text" id="f_CustomerName" name="CustomerName" value="${escapeHtml(v.CustomerName)}" placeholder="Full name" />
          <div class="field-error" data-error-for="CustomerName"></div>
        </div>
        <div class="form-field">
          <label for="f_HouseNo">House No (Optional)</label>
          <input type="text" id="f_HouseNo" name="HouseNo" value="${escapeHtml(v.HouseNo)}" placeholder="e.g. 24B" />
          <div class="field-error" data-error-for="HouseNo"></div>
        </div>
        <div class="form-field">
          <label for="f_MeterNo">Meter No (Optional)</label>
          <input type="text" id="f_MeterNo" name="MeterNo" value="${escapeHtml(v.MeterNo)}" placeholder="e.g. MTR-1024" />
          <div class="field-error" data-error-for="MeterNo"></div>
        </div>
        <div class="form-field full">
          <label for="f_Phone">Phone (Optional)</label>
          <input type="tel" id="f_Phone" name="Phone" value="${escapeHtml(v.Phone)}" placeholder="e.g. 0712345678" />
          <div class="field-error" data-error-for="Phone"></div>
        </div>
      </div>
    </form>
  `;
}

/** Read the form values into a plain object. */
/** Read and normalize customer form values. */
export function readCustomerForm(formEl) {
  const data = new FormData(formEl);
  const values = Object.fromEntries(data.entries());

  // Trim ข้อมูลทุกช่อง
  Object.keys(values).forEach((key) => {
    values[key] = String(values[key] ?? '').trim();
  });

  // ช่องที่ไม่บังคับ: ถ้าว่างให้ส่ง NULL
  const optionalFields = [
    'HouseNo',
    'MeterNo',
    'Phone'
  ];

  optionalFields.forEach((field) => {
    if (!values[field]) {
      values[field] = null;
    }
  });

  return values;
}

/** Display field-level validation errors returned by the service layer. */
export function showFieldErrors(formEl, fieldErrors = {}) {
  formEl.querySelectorAll('.field-error').forEach((el) => (el.textContent = ''));
  formEl.querySelectorAll('input.invalid, select.invalid').forEach((el) => el.classList.remove('invalid'));
  Object.entries(fieldErrors).forEach(([field, message]) => {
    const errorEl = formEl.querySelector(`[data-error-for="${field}"]`);
    const inputEl = formEl.querySelector(`[name="${field}"]`);
    if (errorEl) errorEl.textContent = message;
    if (inputEl) inputEl.classList.add('invalid');
  });
}

/**
 * Open the Add Customer modal.
 * @param {Function} onSuccess - called after a customer is successfully created
 */
export function openAddCustomerModal(onSuccess) {
  openModal({
    title: 'Add New Customer',
    bodyHtml: customerFormFields(),
    buttons: [
      { label: 'Cancel', className: 'btn-outline', onClick: () => {} },
      {
        label: 'Save Customer',
        className: 'btn-primary',
        closeOnClick: false,
        onClick: async () => {
          const formEl = document.getElementById('customerForm');
          const payload = readCustomerForm(formEl);
          try {
            await addCustomer(payload);
            toast.success(`Customer "${payload.CustomerName}" was added successfully.`);
            closeModal();
            onSuccess?.();
          } catch (err) {
            if (err.fieldErrors) {
              showFieldErrors(formEl, err.fieldErrors);
            } else {
              toast.error(err.message || 'Failed to add customer.');
            }
          }
        }
      }
    ]
  });
}

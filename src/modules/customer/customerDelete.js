
// src/modules/customer/customerDelete.js
// Confirmation dialog + soft delete action for a customer.

import { confirmDialog } from '../../js/ui/modal.js';
import { toast } from '../../js/ui/toast.js';
import { removeCustomer } from '../../js/services/customerService.js';
import { escapeHtml } from '../../utils/formatter.js';

/**
 * Open a confirmation dialog and soft-delete the customer if confirmed.
 *
 * CustomerID is the internal identifier used by the system.
 * CustomerCode is displayed for reference only.
 *
 * @param {object} customer
 * @param {Function} onSuccess - called after a successful delete
 */
export function openDeleteCustomerDialog(customer, onSuccess) {
  if (!customer?.CustomerID) {
    toast.error('ไม่พบข้อมูลลูกบ้านที่ต้องการลบ');
    return;
  }

  const customerName = escapeHtml(customer.CustomerName || '-');
  const customerCode = escapeHtml(customer.CustomerCode || '-');

  confirmDialog({
    title: 'ยืนยันการลบลูกบ้าน',

    message: `
      <div class="customer-delete-content">
        <div class="customer-delete-icon">
          <i class="fa-solid fa-trash-can" aria-hidden="true"></i>
        </div>

        <div class="customer-delete-heading">
          คุณต้องการลบข้อมูลลูกบ้านนี้ใช่หรือไม่?
        </div>

        <div class="customer-delete-info">
          <div class="customer-delete-info-row">
            <span>ชื่อ-นามสกุล</span>
            <strong>${customerName}</strong>
          </div>

          <div class="customer-delete-info-row">
            <span>รหัสลูกบ้าน</span>
            <strong>${customerCode}</strong>
          </div>
        </div>

        <div class="customer-delete-warning">
          <i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>
          <span>
            ระบบจะเปลี่ยนสถานะลูกบ้านเป็นไม่ได้ใช้งาน
            และจัดเรียงรหัสลูกบ้านใหม่ตามลำดับ CustomerID
            โปรดตรวจสอบข้อมูลให้ถูกต้องก่อนยืนยัน
          </span>
        </div>
      </div>

      <style>
        .customer-delete-content {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 15px;
          padding: 5px 0;
          text-align: center;
          color: #344963;
        }

        .customer-delete-icon {
          width: 58px;
          height: 58px;
          display: grid;
          place-items: center;
          border-radius: 18px;
          background: #fff0f0;
          color: #df5d64;
          font-size: 23px;
        }

        .customer-delete-heading {
          font-size: .93rem;
          font-weight: 750;
          color: #263d5e;
        }

        .customer-delete-info {
          width: 100%;
          padding: 13px 15px;
          border: 1px solid #edf1f6;
          border-radius: 11px;
          background: #f9fbfe;
          text-align: left;
        }

        .customer-delete-info-row {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 15px;
          padding: 6px 0;
          font-size: .8rem;
        }

        .customer-delete-info-row + .customer-delete-info-row {
          border-top: 1px solid #edf1f6;
        }

        .customer-delete-info-row span {
          flex-shrink: 0;
          color: #8796aa;
        }

        .customer-delete-info-row strong {
          overflow-wrap: anywhere;
          color: #344963;
          text-align: right;
        }

        .customer-delete-warning {
          display: flex;
          align-items: flex-start;
          gap: 9px;
          width: 100%;
          padding: 12px;
          border-radius: 10px;
          background: #fff8ed;
          color: #a87532;
          text-align: left;
          font-size: .76rem;
          line-height: 1.6;
        }

        .customer-delete-warning i {
          margin-top: 3px;
          flex-shrink: 0;
        }
      </style>
    `,

    confirmLabel: 'ยืนยันการลบ',
    danger: true,

    onConfirm: async () => {
      try {
        // Use CustomerID as the internal identifier.
        // Backend handles status change and CustomerCode resequencing.
        await removeCustomer(customer.CustomerID);

        toast.success(
          `เปลี่ยนสถานะลูกบ้าน "${customer.CustomerName || customer.CustomerCode}" เป็นไม่ได้ใช้งานเรียบร้อยแล้ว`
        );

        onSuccess?.();

      } catch (err) {
        toast.error(
          err.message || 'ไม่สามารถลบข้อมูลลูกบ้านได้'
        );
      }
    }
  });
}

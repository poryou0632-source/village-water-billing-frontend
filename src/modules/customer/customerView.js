
// src/modules/customer/customerView.js
// Read-only View Customer modal.

import { openModal } from '../../js/ui/modal.js';
import { toast } from '../../js/ui/toast.js';
import { getCustomer } from '../../js/services/customerService.js';

import {
  escapeHtml,
  formatStatusBadge,
  formatDate
} from '../../utils/formatter.js';

// ============================================================
// HELPERS
// ============================================================

/**
 * Validate CustomerID.
 * CustomerID is the internal customer identifier.
 */
function hasCustomerId(id) {
  return (
    id !== undefined &&
    id !== null &&
    String(id).trim() !== ''
  );
}

/**
 * Render one customer detail item.
 */
function detailRow(label, value, full = false, icon = '') {
  const displayValue =
    value !== null &&
    value !== undefined &&
    value !== ''
      ? value
      : '<span class="detail-empty">ไม่มีข้อมูล</span>';

  return `
    <div class="customer-detail-item ${full ? 'full' : ''}">
      <div class="customer-detail-label">
        ${icon ? `<i class="${icon}" aria-hidden="true"></i>` : ''}
        <span>${label}</span>
      </div>

      <div class="customer-detail-value">
        ${displayValue}
      </div>
    </div>
  `;
}

// ============================================================
// RENDER CUSTOMER DETAILS
// ============================================================

/**
 * Render customer detail sections.
 */
function renderDetails(customer = {}) {
  return `
    <div class="customer-view">

      <div class="customer-view-profile">
        <div class="customer-view-avatar">
          <i class="fa-solid fa-user" aria-hidden="true"></i>
        </div>

        <div class="customer-view-profile-info">
          <div class="customer-view-name">
            ${escapeHtml(customer.CustomerName || 'ไม่ระบุชื่อ')}
          </div>

          <div class="customer-view-code">
            รหัสลูกบ้าน: ${escapeHtml(customer.CustomerCode || '-')}
          </div>
        </div>

        <div class="customer-view-status">
          ${formatStatusBadge(customer.Status)}
        </div>
      </div>

      <div class="customer-view-section">
        <div class="customer-view-section-title">
          <i class="fa-solid fa-id-card" aria-hidden="true"></i>
          ข้อมูลประจำตัว
        </div>

        <div class="customer-detail-grid">
          ${detailRow(
            'รหัสลูกบ้าน',
            escapeHtml(customer.CustomerCode),
            false,
            'fa-solid fa-hashtag'
          )}

          ${detailRow(
            'สถานะ',
            formatStatusBadge(customer.Status),
            false,
            'fa-solid fa-circle-check'
          )}

          ${detailRow(
            'ชื่อ-นามสกุล',
            escapeHtml(customer.CustomerName),
            true,
            'fa-solid fa-user'
          )}
        </div>
      </div>

      <div class="customer-view-section">
        <div class="customer-view-section-title">
          <i class="fa-solid fa-house" aria-hidden="true"></i>
          ข้อมูลที่อยู่อาศัย
        </div>

        <div class="customer-detail-grid">
          ${detailRow(
            'บ้านเลขที่',
            escapeHtml(customer.HouseNo),
            true,
            'fa-solid fa-house'
          )}
        </div>
      </div>

      <div class="customer-view-section">
        <div class="customer-view-section-title">
          <i class="fa-solid fa-address-book" aria-hidden="true"></i>
          ข้อมูลติดต่อ
        </div>

        <div class="customer-detail-grid">
          ${detailRow(
            'เบอร์โทรศัพท์',
            escapeHtml(customer.Phone),
            true,
            'fa-solid fa-phone'
          )}
        </div>
      </div>

      <div class="customer-view-section">
        <div class="customer-view-section-title">
          <i class="fa-solid fa-clock-rotate-left" aria-hidden="true"></i>
          ประวัติข้อมูล
        </div>

        <div class="customer-detail-grid">
          ${detailRow(
            'วันที่ลงทะเบียน',
            escapeHtml(formatDate(customer.CreatedAt)),
            false,
            'fa-regular fa-calendar-plus'
          )}

          ${detailRow(
            'แก้ไขข้อมูลล่าสุด',
            escapeHtml(formatDate(customer.UpdatedAt)),
            false,
            'fa-regular fa-clock'
          )}
        </div>
      </div>

    </div>

    <style>
      .customer-view {
        display: flex;
        flex-direction: column;
        gap: 21px;
        color: #263d5e;
      }

      .customer-view-profile {
        display: flex;
        align-items: center;
        gap: 13px;
        padding: 17px;
        border: 1px solid #e2ecfa;
        border-radius: 13px;
        background: #f4f8ff;
      }

      .customer-view-avatar {
        width: 48px;
        height: 48px;
        display: grid;
        place-items: center;
        flex-shrink: 0;
        border-radius: 14px;
        background: #dfebff;
        color: #347ee0;
        font-size: 20px;
      }

      .customer-view-profile-info {
        min-width: 0;
        flex: 1;
      }

      .customer-view-name {
        overflow-wrap: anywhere;
        color: #203958;
        font-size: .96rem;
        font-weight: 750;
      }

      .customer-view-code {
        margin-top: 5px;
        color: #7f91aa;
        font-size: .77rem;
      }

      .customer-view-status {
        flex-shrink: 0;
      }

      .customer-view-section {
        display: flex;
        flex-direction: column;
        gap: 13px;
      }

      .customer-view-section-title {
        display: flex;
        align-items: center;
        gap: 9px;
        padding-bottom: 10px;
        border-bottom: 1px solid #edf1f6;
        color: #263e60;
        font-size: .86rem;
        font-weight: 750;
      }

      .customer-view-section-title i {
        color: #3984e6;
      }

      .customer-detail-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 12px;
      }

      .customer-detail-item {
        min-width: 0;
        padding: 12px 13px;
        border: 1px solid #edf1f6;
        border-radius: 10px;
        background: #fff;
      }

      .customer-detail-item.full {
        grid-column: 1 / -1;
      }

      .customer-detail-label {
        display: flex;
        align-items: center;
        gap: 7px;
        margin-bottom: 8px;
        color: #8a99ad;
        font-size: .74rem;
      }

      .customer-detail-label i {
        color: #7b9dc9;
      }

      .customer-detail-value {
        overflow-wrap: anywhere;
        color: #304966;
        font-size: .84rem;
        font-weight: 650;
      }

      .customer-detail-value .badge {
        vertical-align: middle;
      }

      .detail-empty {
        color: #aab4c1;
        font-size: .8rem;
        font-weight: 400;
      }

      @media (max-width: 520px) {
        .customer-view-profile {
          flex-wrap: wrap;
        }

        .customer-view-status {
          width: 100%;
          padding-left: 61px;
        }

        .customer-detail-grid {
          grid-template-columns: 1fr;
        }

        .customer-detail-item.full {
          grid-column: auto;
        }
      }
    </style>
  `;
}

// ============================================================
// OPEN VIEW CUSTOMER MODAL
// ============================================================

/**
 * Open the View Customer modal.
 *
 * @param {object} customer - Customer row data
 * CustomerID is used for retrieving the latest information.
 */
export function openViewCustomerModal(customer) {
  if (!hasCustomerId(customer?.CustomerID)) {
    toast.error('ไม่พบข้อมูลลูกบ้าน');
    return;
  }

  const customerId = customer.CustomerID;

  openModal({
    title: 'รายละเอียดลูกบ้าน',

    bodyHtml: `
      <div id="customerViewBody">
        ${renderDetails(customer)}
      </div>
    `,

    buttons: [
      {
        label: 'ปิด',
        className: 'btn-outline',
        onClick: () => {}
      }
    ],

    onMount: async (bodyEl) => {
      try {
        // Retrieve the latest customer data using CustomerID.
        const fresh = await getCustomer(customerId);

        if (!fresh) {
          throw new Error('ไม่พบข้อมูลลูกบ้าน');
        }

        // Verify that the returned record belongs to this customer.
        if (
          String(fresh.CustomerID) !== String(customerId)
        ) {
          throw new Error('ข้อมูลลูกบ้านไม่ตรงกับรหัสที่ร้องขอ');
        }

        bodyEl.innerHTML = renderDetails(fresh);

      } catch (err) {
        // Keep the original customer details if refresh fails.
        toast.warning(
          'ไม่สามารถโหลดข้อมูลล่าสุดได้ กำลังแสดงข้อมูลที่มีอยู่'
        );
      }
    }
  });
}

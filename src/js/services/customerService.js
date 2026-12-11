
import {
  fetchCustomers,
  fetchCustomerById,
  createCustomer as apiCreateCustomer,
  updateCustomer as apiUpdateCustomer,
  deleteCustomer as apiDeleteCustomer
} from '../../api/customerApi.js';

import { customerStore } from '../state/store.js';
import { validateCustomer } from '../../utils/validator.js';

// ============================================================
// BASIC HELPERS
// ============================================================

function toText(value) {
  return String(value ?? '').trim();
}

function normalizeOptional(value) {
  const text = toText(value);
  return text === '' ? null : text;
}

function hasCustomerId(id) {
  return (
    id !== undefined &&
    id !== null &&
    String(id).trim() !== ''
  );
}

// ============================================================
// CUSTOMER CODE PREVIEW
// ============================================================

/**
 * Frontend preview only.
 * Backend remains responsible for generating CustomerCode.
 */
export function getNextCustomerCode(status = 'Active') {
  const prefix = status === 'Inactive' ? 'H' : 'S';

  const customers = customerStore.getState().customers || [];

  const groupCustomers = customers.filter(
    (customer) => customer?.Status === status
  );

  const nextNumber = groupCustomers.length + 1;

  return `${prefix}${String(nextNumber).padStart(3, '0')}`;
}

// ============================================================
// CUSTOMER NORMALIZATION
// ============================================================

function normalizeCustomer(raw) {
  if (!raw || typeof raw !== 'object') return null;

  return {
    CustomerID:
      raw.CustomerID ??
      raw.customer_id ??
      raw.id ??
      null,

    CustomerCode: toText(
      raw.CustomerCode ?? raw.customer_code
    ),

    CustomerName: toText(
      raw.CustomerName ?? raw.customer_name
    ),

    HouseNo: toText(
      raw.HouseNo ?? raw.house_no
    ),

    Phone: toText(
      raw.Phone ?? raw.phone
    ),

    Status:
      toText(raw.Status ?? raw.status) || 'Active',

    MeterID:
      raw.MeterID ??
      raw.meter_id ??
      null,

    InstallationDate:
      raw.InstallationDate ??
      raw.installation_date ??
      null,

    MeterStatus: toText(
      raw.MeterStatus ?? raw.meter_status
    ),

    CreatedAt:
      raw.CreatedAt ??
      raw.created_at ??
      null,

    UpdatedAt:
      raw.UpdatedAt ??
      raw.updated_at ??
      null
  };
}

// ============================================================
// CUSTOMER PAYLOAD NORMALIZATION
// ============================================================

function normalizeCustomerPayload(payload = {}) {
  return {
    CustomerName: toText(payload.CustomerName),
    HouseNo: normalizeOptional(payload.HouseNo),
    Phone: normalizeOptional(payload.Phone),
    Status: toText(payload.Status) || 'Active'
  };
}

// ============================================================
// FILTERING
// ============================================================

function applyFilters(
  customers = [],
  searchTerm = '',
  statusFilter = 'all'
) {
  const term = toText(searchTerm).toLowerCase();
  const selectedStatus =
    toText(statusFilter).toLowerCase() || 'all';

  return customers.filter((customer) => {
    if (!customer) return false;

    const status = toText(customer.Status).toLowerCase();

    const matchesStatus =
      selectedStatus === 'all' ||
      status === selectedStatus;

    if (!matchesStatus) return false;
    if (!term) return true;

    const searchableFields = [
      customer.CustomerCode,
      customer.CustomerName,
      customer.HouseNo,
      customer.Phone
    ];

    return searchableFields.some((value) =>
      toText(value).toLowerCase().includes(term)
    );
  });
}

// ============================================================
// STORE MANAGEMENT
// ============================================================

function recomputeFiltered() {
  const {
    customers = [],
    searchTerm = '',
    statusFilter = 'all'
  } = customerStore.getState();

  const filteredCustomers = applyFilters(
    customers,
    searchTerm,
    statusFilter
  );

  customerStore.setState({ filteredCustomers });

  return filteredCustomers;
}

// ============================================================
// VALIDATION
// ============================================================

function validatePayload(payload) {
  const { valid, errors } = validateCustomer(payload);

  if (!valid) {
    const error = new Error(
      'กรุณาตรวจสอบข้อมูลที่กรอกอีกครั้ง'
    );

    error.fieldErrors = errors;
    throw error;
  }
}

// ============================================================
// API RESPONSE HELPERS
// ============================================================

function extractRecord(response) {
  return response?.data?.data ?? response?.data ?? response;
}

function extractList(response) {
  if (Array.isArray(response)) return response;

  if (Array.isArray(response?.data?.data)) {
    return response.data.data;
  }

  if (Array.isArray(response?.data)) {
    return response.data;
  }

  return [];
}

function extractCustomerId(record) {
  return (
    record?.CustomerID ??
    record?.customer_id ??
    record?.id ??
    null
  );
}

// ============================================================
// LOAD CUSTOMERS
// ============================================================

export async function loadCustomers() {
  customerStore.setState({
    loading: true,
    error: null
  });

  try {
    const response = await fetchCustomers();

    const customers = extractList(response)
      .map(normalizeCustomer)
      .filter(Boolean);

    customerStore.setState({
      customers,
      loading: false,
      error: null,
      lastFetchedAt: new Date().toISOString()
    });

    recomputeFiltered();

    return customers;

  } catch (err) {
    customerStore.setState({
      loading: false,
      error: err.message || 'ไม่สามารถโหลดข้อมูลลูกบ้านได้'
    });

    throw err;
  }
}

// ============================================================
// REFRESH AFTER MUTATION
// ============================================================

/**
 * Refresh customer list after a successful mutation.
 *
 * A refresh failure must not be interpreted as a failed
 * create/update/delete operation.
 */
async function refreshAfterMutation() {
  try {
    return await loadCustomers();

  } catch (err) {
    // Preserve the existing customer list.
    // loadCustomers already records the refresh error.
    return null;
  }
}

// ============================================================
// GET CUSTOMER
// ============================================================

export async function getCustomer(id) {
  if (!hasCustomerId(id)) {
    throw new Error('ไม่พบรหัสลูกบ้าน');
  }

  const response = await fetchCustomerById(id);
  const record = extractRecord(response);

  if (!record || typeof record !== 'object') {
    throw new Error('ไม่พบข้อมูลลูกบ้าน');
  }

  return normalizeCustomer(record);
}

// ============================================================
// CREATE CUSTOMER
// ============================================================

export async function addCustomer(payload) {
  const normalizedPayload =
    normalizeCustomerPayload(payload);

  validatePayload(normalizedPayload);

  // If this API call succeeds, the create operation succeeded.
  const response = await apiCreateCustomer(
    normalizedPayload
  );

  const createdRecord = normalizeCustomer(
    extractRecord(response)
  );

  // Refresh is independent of the create operation.
  const customers = await refreshAfterMutation();

  if (createdRecord?.CustomerID !== null &&
      createdRecord?.CustomerID !== undefined &&
      customers) {
    const refreshedRecord = customers.find(
      (customer) =>
        String(customer.CustomerID) ===
        String(createdRecord.CustomerID)
    );

    if (refreshedRecord) return refreshedRecord;
  }

  return createdRecord;
}

// ============================================================
// UPDATE CUSTOMER
// ============================================================

export async function editCustomer(id, payload) {
  if (!hasCustomerId(id)) {
    throw new Error(
      'ไม่พบรหัสลูกบ้านที่ต้องการแก้ไข'
    );
  }

  const normalizedPayload =
    normalizeCustomerPayload(payload);

  validatePayload(normalizedPayload);

  const response = await apiUpdateCustomer(
    id,
    normalizedPayload
  );

  const updatedRecord = normalizeCustomer(
    extractRecord(response)
  );

  // Refresh because CustomerCode may be reassigned
  // for multiple customers after a status change.
  const customers = await refreshAfterMutation();

  if (customers) {
    const refreshedRecord = customers.find(
      (customer) =>
        String(customer.CustomerID) === String(id)
    );

    if (refreshedRecord) return refreshedRecord;
  }

  return updatedRecord;
}

// ============================================================
// DELETE CUSTOMER
// ============================================================

export async function removeCustomer(id) {
  if (!hasCustomerId(id)) {
    throw new Error(
      'ไม่พบรหัสลูกบ้านที่ต้องการลบ'
    );
  }

  // If this API call succeeds, the delete operation succeeded.
  await apiDeleteCustomer(id);

  // Refresh is independent of the delete operation.
  await refreshAfterMutation();

  return true;
}

// ============================================================
// SEARCH
// ============================================================

export function setSearchTerm(term) {
  customerStore.setState({
    searchTerm: toText(term)
  });

  return recomputeFiltered();
}

// ============================================================
// STATUS FILTER
// ============================================================

export function setStatusFilter(status) {
  customerStore.setState({
    statusFilter: toText(status) || 'all'
  });

  return recomputeFiltered();
}

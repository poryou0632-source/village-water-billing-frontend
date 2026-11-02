// src/utils/validator.js
// Small, dependency-free validation helpers shared across modules.

export function isRequired(value) {
  return value !== undefined && value !== null && String(value).trim().length > 0;
}

export function minLength(value, len) {
  return String(value || '').trim().length >= len;
}

export function maxLength(value, len) {
  return String(value || '').trim().length <= len;
}

export function isPhone(value) {
  return /^[+]?[0-9\s-]{7,15}$/.test(String(value || '').trim());
}

export function isAlphanumericCode(value) {
  return /^[A-Za-z0-9-_/]{2,30}$/.test(String(value || '').trim());
}

/**
 * Validate a customer form payload.
 * Required: CustomerCode, CustomerName, Status
 * Optional: HouseNo, MeterNo, Phone
 *
 * @returns {{ valid: boolean, errors: Record<string,string> }}
 */
export function validateCustomer(data = {}) {
  const errors = {};

  // Customer Code
  if (!isRequired(data.CustomerCode)) {
    errors.CustomerCode = 'Customer code is required.';
  } else if (!isAlphanumericCode(data.CustomerCode)) {
    errors.CustomerCode = 'Use letters, numbers, - or / only (2-30 chars).';
  }

  // Customer Name
  if (!isRequired(data.CustomerName)) {
    errors.CustomerName = 'Customer name is required.';
  } else if (!minLength(data.CustomerName, 2)) {
    errors.CustomerName = 'Name must be at least 2 characters.';
  } else if (!maxLength(data.CustomerName, 100)) {
    errors.CustomerName = 'Name must be under 100 characters.';
  }

  // House No: Optional
  if (
    isRequired(data.HouseNo) &&
    !maxLength(data.HouseNo, 30)
  ) {
    errors.HouseNo = 'House number must be under 30 characters.';
  }

  // Meter No: Optional
  if (
    isRequired(data.MeterNo) &&
    !maxLength(data.MeterNo, 30)
  ) {
    errors.MeterNo = 'Meter number must be under 30 characters.';
  }

  // Phone: Optional, but validate format when provided
  if (isRequired(data.Phone) && !isPhone(data.Phone)) {
    errors.Phone = 'Enter a valid phone number.';
  }

  // Status
  if (!isRequired(data.Status)) {
    errors.Status = 'Status is required.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors
  };
}

/**
 * Validate Meter Reading
 * @returns {{
 *   valid:boolean,
 *   usage:number,
 *   warnings:Array
 * }}
 */
export function validateMeterReading({

  previousReading,

  currentReading,

  aiConfidence = null,

  requiresRetake = false

}) {

  const warnings = [];

  const previous = Number(previousReading);

  const current = Number(currentReading);

  const usage = current - previous;

  // ==========================
  // Empty
  // ==========================

  if (isNaN(current)) {

    return {

      valid: false,

      usage: 0,

      warnings: [

        {

          type: "error",

          code: "EMPTY",

          message: "กรุณากรอกเลขมิเตอร์"

        }

      ]

    };

  }

  // ==========================
  // Lower than previous
  // ==========================

  if (current < previous) {

    warnings.push({

      type: "warning",

      code: "LOWER",

      message: "เลขมิเตอร์น้อยกว่าครั้งก่อน"

    });

  }

  // ==========================
  // Zero Usage
  // ==========================

  if (usage === 0) {

    warnings.push({

      type: "info",

      code: "ZERO",

      message: "เดือนนี้ไม่มีการใช้น้ำ"

    });

  }

  // ==========================
  // High Usage
  // ==========================

  if (usage > 200) {

    warnings.push({

      type: "warning",

      code: "HIGH_USAGE",

      message: "ใช้น้ำสูงผิดปกติ"

    });

  }

  // ==========================
  // AI Confidence
  // ==========================

  if (

    aiConfidence !== null &&

    aiConfidence < 0.80

  ) {

    warnings.push({

      type: "warning",

      code: "LOW_CONFIDENCE",

      message: "AI มีความมั่นใจต่ำ"

    });

  }

  // ==========================
  // Retake
  // ==========================

  if (requiresRetake) {

    warnings.push({

      type: "warning",

      code: "RETAKE",

      message: "AI แนะนำให้ถ่ายภาพใหม่"

    });

  }

  return {

    valid: true,

    usage,

    warnings

  };

}
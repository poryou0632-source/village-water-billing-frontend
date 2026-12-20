// src/api/meterApi.js
// REST API for Meter Reading & Meter Workspace

import { http } from "./config.js";

const METER_RESOURCE = "/meter-readings";
const WORKSPACE_RESOURCE = "/meter-workspace";
const METER_CHANGE_REQUEST_RESOURCE = "/meter-change-requests";

// ======================================
// Meter Change Requests
// ======================================

export function createMeterChangeRequest(payload) {
    return http.post(METER_CHANGE_REQUEST_RESOURCE, payload);
}

export function fetchMeterChangeRequests(status = "Pending") {
    return http.get(
        `${METER_CHANGE_REQUEST_RESOURCE}?status=${encodeURIComponent(status)}`
    );
}

export function reviewMeterChangeRequest(id, payload) {
    return http.patch(
        `${METER_CHANGE_REQUEST_RESOURCE}/${id}/review`,
        payload
    );
}

// ======================================
// Meter Workspace
// ======================================

export function fetchMeterWorkspace(month = null) {
    if (month) {
        return http.get(
            `${WORKSPACE_RESOURCE}?month=${month}`
        );
    }

    return http.get(WORKSPACE_RESOURCE);
}

// ======================================
// Meter Reading CRUD
// ======================================

export function fetchMeterReadings() {
    return http.get(METER_RESOURCE);
}

export function fetchMeterReadingById(id) {
    return http.get(`${METER_RESOURCE}/${id}`);
}

export async function fetchMeterReadingHistory(meterId) {
    if (!meterId) {
        throw new Error("ไม่พบ MeterID");
    }

    return http.get(
        `${METER_RESOURCE}/history/${encodeURIComponent(meterId)}`
    );
}

export function createMeterReading(payload) {
    return http.post(METER_RESOURCE, payload);
}

export function updateMeterReading(id, payload) {
    return http.put(`${METER_RESOURCE}/${id}`, payload);
}

export function deleteMeterReading(id) {
    return http.delete(`${METER_RESOURCE}/${id}`);
}

// ======================================
// AI Meter Reading
// ======================================

export function uploadMeterImage(file, readingId) {
    const formData = new FormData();

    formData.append("image", file);

    if (readingId !== undefined && readingId !== null) {
        formData.append("ReadingID", String(readingId));
    }

    return http.upload("/ai/read-meter", formData);
}

/**
 * ตรวจสอบจำนวนครั้งที่เหลือสำหรับ OCR
 */
export function fetchMeterOCRQuota(readingId) {
    return http.get(
        `/ai/read-meter/${encodeURIComponent(readingId)}/quota`
    );
}

// ======================================
// Generate New Month
// ======================================

export function generateMeterMonth(payload) {
    return http.post(
        `${WORKSPACE_RESOURCE}/generate`,
        payload
    );
}

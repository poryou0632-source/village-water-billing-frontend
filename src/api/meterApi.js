// src/api/meterApi.js
// Smart Village - Meter API

import { http } from "./config.js";


// =========================================================
// API Resources
// =========================================================

const METER_RESOURCE =
    "/meter-readings";

const WORKSPACE_RESOURCE =
    "/meter-workspace";


// =========================================================
// Meter Workspace
// =========================================================

export function fetchMeterWorkspace(
    month = null
) {

    if (month) {

        return http.get(
            `${WORKSPACE_RESOURCE}?month=${month}`
        );

    }

    return http.get(
        WORKSPACE_RESOURCE
    );

}


// =========================================================
// Meter Readings
// =========================================================

export function fetchMeterReadings() {

    return http.get(
        METER_RESOURCE
    );

}


export function fetchMeterReadingById(
    id
) {

    return http.get(
        `${METER_RESOURCE}/${id}`
    );

}


// =========================================================
// Create Draft Meter Reading
// =========================================================
//
// ใช้สร้าง ReadingID ก่อนเริ่ม OCR
//
// กรณี:
// - ยังไม่มี ReadingID
// - Meter Reader กดถ่ายรูป
// - ยังไม่มี CurrentReading
//
// ตัวอย่าง:
//
// {
//     MeterID: 2,
//     ReadingMonth: "2026-10"
// }
//
// Backend จะสร้าง:
//
// ReadingID
// MeterID
// ReadingMonth
// PreviousReading
// CurrentReading = null
// UsageUnit = null
// Status = Pending
//
// =========================================================

export function createMeterReadingDraft(
    payload
) {

    console.log(
        "📋 Create Meter Reading Draft"
    );

    console.log(
        "Payload:",
        payload
    );


    return http.post(
        `${METER_RESOURCE}/draft`,
        payload
    );

}


// =========================================================
// Create Meter Reading
// =========================================================
//
// ใช้สำหรับบันทึก Meter Reading จริง
// เมื่อมี CurrentReading แล้ว
//
// =========================================================

export function createMeterReading(
    payload
) {

    return http.post(
        METER_RESOURCE,
        payload
    );

}


// =========================================================
// Update Meter Reading
// =========================================================

export function updateMeterReading(
    id,
    payload
) {

    return http.put(
        `${METER_RESOURCE}/${id}`,
        payload
    );

}


// =========================================================
// Delete Meter Reading
// =========================================================

export function deleteMeterReading(
    id
) {

    return http.delete(
        `${METER_RESOURCE}/${id}`
    );

}


// =========================================================
// AI / OCR
// =========================================================

export function uploadMeterImage(
    file,
    readingId
) {

    const formData =
        new FormData();


    // -------------------------------------------------------
    // รูปภาพมิเตอร์
    // -------------------------------------------------------

    formData.append(
        "image",
        file
    );


    // -------------------------------------------------------
    // ReadingID
    // -------------------------------------------------------

    formData.append(
        "readingId",
        readingId
    );


    console.log(
        "📤 Upload Meter Image"
    );

    console.log(
        "ReadingID:",
        readingId
    );

    console.log(
        "File:",
        file?.name
    );


    return http.upload(
        "/ai/read-meter",
        formData
    );

}


// =========================================================
// Generate / Open New Month
// =========================================================
//
// ใช้สำหรับเปิดเดือนใหม่ในระบบ
//
// หมายเหตุ:
// ระบบไม่ควรสร้าง Reading 108 รายการ
// ล่วงหน้าด้วยข้อมูลปลอม
//
// =========================================================

export function generateMeterMonth(
    payload
) {

    return http.post(
        `${WORKSPACE_RESOURCE}/generate`,
        payload
    );

}
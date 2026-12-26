
// src/modules/meter/workspace/workspaceToolbar.js

import { escapeHtml, formatBillingMonth } from "../../../utils/formatter.js";
import { getReadingKey } from "./workspaceGrid.js";

const FIRST_LIVE_MONTH = "2026-10";

const STATUS_LABELS = {
    Pending: "⏳ รอดำเนินการ",
    Verified: "✓ ยืนยันแล้ว",
    Confirmed: "✓ ยืนยันแล้ว",
    Rejected: "✕ ไม่ผ่านการตรวจสอบ",
    Historical: "ประวัติย้อนหลัง",
    "No History": "⚪ ไม่มีประวัติ"
};

const STATUS_ORDER = [
    "Pending",
    "Verified",
    "Confirmed",
    "Rejected",
    "Historical",
    "No History"
];

export function renderWorkspaceToolbar(state) {
    const months = state.months?.length
        ? state.months
        : [FIRST_LIVE_MONTH];

    const selectedMonth = state.monthFilter || FIRST_LIVE_MONTH;

    const monthOptions = months.map(month => `
        <option value="${escapeHtml(month)}"
            ${month === selectedMonth ? "selected" : ""}>
            ${escapeHtml(formatBillingMonth(month))}
        </option>
    `).join("");

    const customers = new Map();

    (state.readings ?? []).forEach(reading => {
        const name = String(reading.CustomerName ?? "").trim();
        if (!name) return;

        const key = `${name}|${reading.CustomerCode ?? ""}`;

        if (!customers.has(key)) {
            customers.set(key, reading);
        }
    });

    const customerOptions = [...customers.values()].map(reading => `
        <option value="${escapeHtml(getReadingKey(reading))}">
            ${escapeHtml(reading.CustomerName)}
        </option>
    `).join("");

    const availableStatuses = new Set(
        (state.readings ?? [])
            .map(reading => reading.Status)
            .filter(Boolean)
    );

    const selectedStatus = state.statusFilter || "all";

    if (selectedStatus !== "all") {
        availableStatuses.add(selectedStatus);
    }

    const statusOptions = STATUS_ORDER
        .filter(status => availableStatuses.has(status))
        .map(status => `
            <option value="${escapeHtml(status)}"
                ${selectedStatus === status ? "selected" : ""}>
                ${STATUS_LABELS[status]}
            </option>
        `).join("");

    return `
        <div class="card workspace-toolbar">

            <div class="workspace-toolbar-search">

                <div class="toolbar-control search-control">
                    <label for="meterSearch">ค้นหาลูกบ้าน</label>

                    <div class="meter-search-field">
                        <span aria-hidden="true">🔍</span>

                        <input
                            id="meterSearch"
                            class="search-input"
                            type="search"
                            value="${escapeHtml(state.searchTerm ?? "")}"
                            placeholder="ค้นหาชื่อ รหัสลูกบ้าน บ้านเลขที่ หรือเลขมิเตอร์"
                            autocomplete="off"
                            aria-label="ค้นหาลูกบ้าน"
                        >
                    </div>
                </div>

                <div class="toolbar-control customer-control">
                    <label for="meterCustomerSelect">เลือกลูกบ้าน</label>

                    <select
                        id="meterCustomerSelect"
                        class="meter-customer-select"
                        aria-label="เลือกลูกบ้านจากรายชื่อ"
                    >
                        <option value="">ลูกบ้านทั้งหมด</option>
                        ${customerOptions}
                    </select>
                </div>

            </div>

            <div class="workspace-toolbar-filters">

                <div class="toolbar-control">
                    <label for="monthFilter">เดือนที่บันทึกมิเตอร์</label>

                    <select id="monthFilter" aria-label="เลือกเดือน">
                        ${monthOptions}
                    </select>
                </div>

                <div class="toolbar-control">
                    <label for="statusFilter">สถานะการบันทึก</label>

                    <select id="statusFilter" aria-label="เลือกสถานะ">
                        <option value="all"
                            ${selectedStatus === "all" ? "selected" : ""}>
                            ทุกสถานะ
                        </option>
                        ${statusOptions}
                    </select>
                </div>

                <label class="checkbox-inline" for="pendingOnly">
                    <input
                        type="checkbox"
                        id="pendingOnly"
                        ${state.pendingOnly ? "checked" : ""}
                    >
                    <span>แสดงเฉพาะรายการรอดำเนินการ</span>
                </label>

            </div>

        </div>
    `;
}

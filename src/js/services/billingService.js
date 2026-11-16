
import {
    fetchBillingWorkspace,
    generateBills as apiGenerateBills
} from "../../api/billingApi.js";

import {
    billingStore
} from "../state/store.js";

// ======================================
// Configuration
// ======================================

const PRICE_PER_UNIT = 6;

// ======================================
// Helpers
// ======================================

function toNumber(value, fallback = 0) {
    if (value === null || value === undefined || value === "") {
        return fallback;
    }

    const number = Number(value);

    return Number.isFinite(number) ? number : fallback;
}

// รองรับทั้ง Axios response และ JSON response โดยตรง
function unwrapResponse(response) {
    let body = response;

    if (
        response &&
        response.data &&
        typeof response.data === "object" &&
        !Array.isArray(response.data)
    ) {
        body = response.data;
    }

    if (body?.success === false) {
        throw new Error(
            body.message || "ไม่สามารถโหลดข้อมูลใบแจ้งหนี้ได้"
        );
    }

    return body;
}

// ======================================
// Normalize Bill
// ======================================

function normalizeBill(raw) {
    if (!raw) return null;

    const usage = toNumber(raw.UsageUnit);

    // ใช้ยอดเงินจริงจากฐานข้อมูลเป็นหลัก
    const amount =
        raw.Amount !== null && raw.Amount !== undefined
            ? toNumber(raw.Amount)
            : raw.TotalAmount !== null &&
              raw.TotalAmount !== undefined
                ? toNumber(raw.TotalAmount)
                : usage * PRICE_PER_UNIT;

    // ค่าน้ำหน่วยละ 6 บาท
    const waterCharge =
        raw.WaterCharge !== null &&
        raw.WaterCharge !== undefined
            ? toNumber(raw.WaterCharge)
            : usage * PRICE_PER_UNIT;

    return {
        BillID: raw.BillID ?? null,

        CustomerID: raw.CustomerID ?? null,
        CustomerCode: raw.CustomerCode ?? "",
        CustomerName: raw.CustomerName ?? "",
        HouseNo: raw.HouseNo ?? "-",
        Phone: raw.Phone ?? null,

        ReadingID: raw.ReadingID ?? null,

        BillMonth: raw.BillMonth ?? raw.BillingMonth ?? null,
        BillingMonth: raw.BillingMonth ?? raw.BillMonth ?? null,

        UsageUnit: usage,

        WaterCharge: waterCharge,

        // Amount เป็นยอดรวมจากฐานข้อมูล
        Amount: amount,
        TotalAmount: amount,

        IssueDate: raw.IssueDate ?? null,
        DueDate: raw.DueDate ?? null,

        Status: raw.Status ?? raw.BillStatus ?? "Unpaid",

        PaymentID: raw.PaymentID ?? null,
        PaymentMethod: raw.PaymentMethod ?? null,
        PaymentDate: raw.PaymentDate ?? null,
        PaymentStatus: raw.PaymentStatus ?? null,

        CreatedAt: raw.CreatedAt ?? null,
        UpdatedAt: raw.UpdatedAt ?? null
    };
}

// ======================================
// Filter
// ======================================

function applyFilters(
    bills,
    searchTerm = "",
    statusFilter = "all"
) {
    const keyword = String(searchTerm)
        .trim()
        .toLowerCase();

    return bills.filter((bill) => {
        const matchSearch =
            !keyword ||
            String(bill.CustomerCode)
                .toLowerCase()
                .includes(keyword) ||
            String(bill.CustomerName)
                .toLowerCase()
                .includes(keyword) ||
            String(bill.HouseNo)
                .toLowerCase()
                .includes(keyword);

        const matchStatus =
            statusFilter === "all" ||
            bill.Status === statusFilter;

        return matchSearch && matchStatus;
    });
}

function recomputeFiltered() {
    const state = billingStore.getState();

    billingStore.setState({
        filteredBills: applyFilters(
            state.bills ?? [],
            state.searchTerm ?? "",
            state.statusFilter ?? "all"
        )
    });
}

// ======================================
// Load Billing Workspace
// ======================================

export async function loadBills(month = null) {
    billingStore.setState({
        loading: true,
        error: null
    });

    try {
        const response = await fetchBillingWorkspace(month);
        const body = unwrapResponse(response);

        if (!Array.isArray(body.data)) {
            throw new Error(
                "รูปแบบข้อมูลจาก Billing API ไม่ถูกต้อง"
            );
        }

        const bills = body.data
            .map(normalizeBill)
            .filter(Boolean);

        billingStore.setState({
            bills,
            filteredBills: bills,

            months: Array.isArray(body.months)
                ? body.months
                : [],

            monthFilter:
                body.currentMonth ?? month ?? "",

            summary: body.summary ?? null,

            loading: false,
            lastFetchedAt: new Date().toISOString()
        });

        recomputeFiltered();

        return bills;
    } catch (err) {
        billingStore.setState({
            loading: false,
            error: err.message ||
                "โหลดข้อมูลใบแจ้งหนี้ไม่สำเร็จ"
        });

        throw err;
    }
}

// ======================================
// Search
// ======================================

export function setSearchTerm(term) {
    const state = billingStore.getState();

    const searchTerm = String(term ?? "");

    billingStore.setState({
        searchTerm,
        filteredBills: applyFilters(
            state.bills ?? [],
            searchTerm,
            state.statusFilter ?? "all"
        )
    });
}

// ======================================
// Status Filter
// ======================================

export function setStatusFilter(status) {
    const state = billingStore.getState();

    billingStore.setState({
        statusFilter: status,
        filteredBills: applyFilters(
            state.bills ?? [],
            state.searchTerm ?? "",
            status
        )
    });
}

// ======================================
// Generate Bills
// ======================================

export async function generateBilling(month) {
    if (!month) {
        throw new Error(
            "กรุณาเลือกเดือนที่ต้องการสร้างบิล"
        );
    }

    const response = await apiGenerateBills(month);
    const body = unwrapResponse(response);

    // โหลดข้อมูลของเดือนที่สร้างเสร็จกลับมาใหม่
    await loadBills(month);

    return body;
}

// ======================================
// Get Billing Summary
// ======================================

export function getBillingSummary() {
    const state = billingStore.getState();
    const bills = state.filteredBills ?? [];

    return {
        totalBills: bills.length,

        totalAmount: bills.reduce(
            (sum, bill) => sum + toNumber(bill.Amount),
            0
        ),

        paidBills: bills.filter(
            bill => bill.Status === "Paid"
        ).length,

        unpaidBills: bills.filter(
            bill => bill.Status === "Unpaid"
        ).length,

        pendingVerification: bills.filter(
            bill => bill.Status === "PendingVerification"
        ).length,

        overdueBills: bills.filter(
            bill => bill.Status === "Overdue"
        ).length
    };
}

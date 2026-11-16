
import { http } from "../../api/config.js";

export async function loadCollectionBills(month = "") {
    const query = month
        ? `?month=${encodeURIComponent(month)}`
        : "";

    const response = await http.get(`/billing${query}`);

    if (!response?.success || !Array.isArray(response.data)) {
        throw new Error("ไม่สามารถโหลดรายการบิลได้");
    }

    // เลือกเฉพาะบิลที่ยังไม่ชำระหรือรอตรวจสอบ
    return response.data
        .filter((bill) =>
            ["Unpaid", "PendingVerification", "Overdue"]
                .includes(bill.Status)
        )
        .map((bill) => ({
            BillID: bill.BillID,
            CustomerID: bill.CustomerID,
            CustomerCode: bill.CustomerCode,
            CustomerName: bill.CustomerName,
            HouseNo: bill.HouseNo,
            Phone: bill.Phone,
            BillingMonth: bill.BillingMonth,
            UsageUnit: bill.UsageUnit,
            Amount: Number(bill.Amount ?? 0),
            Status: bill.Status,
            PaymentID: bill.PaymentID,
            PaymentStatus: bill.PaymentStatus
        }));
}

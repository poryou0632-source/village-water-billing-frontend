
import { validateMeterReading } from "../../../utils/validator.js";
import { toast } from "../../../js/ui/toast.js";
import {
    addMeterReading,
    editMeterReading
} from "../../../js/services/meterService.js";
import { createMeterChangeRequest } from "../../../api/meterApi.js";
import { openModal, closeModal } from "../../../js/ui/modal.js";
import { escapeHtml } from "../../../utils/formatter.js";

const CHANGE_REASONS = [
    { value: "damaged", label: "มิเตอร์ชำรุดหรือเสีย" },
    { value: "age", label: "เปลี่ยนตามอายุการใช้งาน" },
    { value: "broken", label: "มิเตอร์แตกหรือรั่ว" },
    { value: "relocate", label: "ย้ายตำแหน่งติดตั้ง" },
    { value: "inaccurate", label: "มิเตอร์อ่านค่าคลาดเคลื่อน" },
    { value: "missing", label: "มิเตอร์สูญหายหรือถูกขโมย" },
    { value: "other", label: "อื่น ๆ" }
];

const OLD_READING_STATUSES = [
    { value: "Readable", label: "อ่านเลขมิเตอร์เก่าได้" },
    { value: "Unreadable", label: "อ่านเลขมิเตอร์เก่าไม่ได้" },
    { value: "Missing", label: "มิเตอร์เก่าสูญหาย" }
];

export function bindReadingEvents() {
    document.removeEventListener("click", handleClick);
    document.removeEventListener("input", handleInputChange);
    document.removeEventListener("change", handleRequestFormChange);

    document.addEventListener("click", handleClick);
    document.addEventListener("input", handleInputChange);
    document.addEventListener("change", handleRequestFormChange);
}

function handleClick(event) {
    const target = event.target;

    if (!(target instanceof Element)) return;

    const requestButton = target.closest(".meter-change-request");

    if (requestButton) {
        openMeterChangeRequest(requestButton.dataset.id);
        return;
    }

    const saveButton = target.closest(".save-reading");

    if (saveButton) {
        handleSave(saveButton);
        return;
    }

    const editButton = target.closest(".edit-reading");

    if (editButton) {
        handleEdit(editButton);
    }
}

// ======================================
// Meter Change Request Form
// ======================================

function getLocalDateValue() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function openMeterChangeRequest(readingId) {
    const currentInput = document.querySelector(
        `.current-reading[data-id="${readingId}"]`
    );

    // มิเตอร์ใหม่เริ่มต้นที่ 0 โดยไม่ดึงเลขปัจจุบันของมิเตอร์เก่ามาใช้
    openModal({
        title: "คำร้องขอเปลี่ยนมิเตอร์",

        bodyHtml: `
            <div class="meter-request-form">

                <p class="meter-request-help">
                    กรุณาระบุข้อมูลการเปลี่ยนมิเตอร์
                    คำร้องจะถูกส่งให้เจ้าหน้าที่ตรวจสอบก่อนปรับข้อมูล
                </p>

                <label class="form-field">
                    <span>สาเหตุการเปลี่ยนมิเตอร์ <b>*</b></span>

                    <select id="requestChangeReason" required>
                        <option value="">-- เลือกสาเหตุ --</option>

                        ${CHANGE_REASONS.map(item => `
                            <option value="${item.value}">
                                ${item.label}
                            </option>
                        `).join("")}
                    </select>
                </label>

                <label class="form-field">
                    <span>วันที่เปลี่ยนมิเตอร์ <b>*</b></span>

                    <input
                        id="requestChangeDate"
                        type="date"
                        value="${getLocalDateValue()}"
                        required
                    >
                </label>

                <div class="meter-request-section">
                    <h4>ข้อมูลมิเตอร์เก่า</h4>

                    <label class="form-field">
                        <span>สถานะการอ่านเลขมิเตอร์เก่า <b>*</b></span>

                        <select id="requestOldReadingStatus" required>
                            <option value="">-- เลือกสถานะ --</option>

                            ${OLD_READING_STATUSES.map(item => `
                                <option value="${item.value}">
                                    ${item.label}
                                </option>
                            `).join("")}
                        </select>
                    </label>

                    <div id="oldReadingFields" hidden>
                        <label class="form-field">
                            <span>เลขมาตรวัดสุดท้ายของมิเตอร์เก่า <b>*</b></span>

                            <input
                                id="requestOldFinalReading"
                                type="number"
                                min="0"
                                step="1"
                                placeholder="กรอกเลขก่อนถอดมิเตอร์"
                            >
                        </label>
                    </div>

                    <div id="oldReadingUnavailableFields" hidden>
                        <label class="form-field">
                            <span>เหตุผลที่ไม่สามารถระบุเลขมิเตอร์เก่า <b>*</b></span>

                            <textarea
                                id="requestOldReadingNote"
                                rows="3"
                                placeholder="เช่น หน้าปัดแตก อ่านตัวเลขไม่ได้ หรือมิเตอร์สูญหาย"
                            ></textarea>
                        </label>
                    </div>
                </div>

                <div class="meter-request-section">
                    <h4>ข้อมูลมิเตอร์ใหม่</h4>

                    <label class="form-field">
                        <span>เลขเริ่มต้นของมิเตอร์ใหม่ <b>*</b></span>

                        <input
                            id="requestNewStartReading"
                            type="number"
                            min="0"
                            step="1"
                            value="0"
                            required
                        >

                        <small>
                            กรอกเลขที่แสดงบนมิเตอร์ใหม่ ณ วันที่ติดตั้ง
                        </small>
                    </label>
                </div>

                <label class="form-field">
                    <span>รายละเอียดเพิ่มเติม</span>

                    <textarea
                        id="requestMeterReason"
                        rows="3"
                        placeholder="ระบุรายละเอียดเพิ่มเติม (ถ้ามี)"
                    ></textarea>
                </label>

                <label class="form-field">
                    <span>ชื่อผู้ยื่นคำร้อง <b>*</b></span>

                    <input
                        id="requestMeterRequester"
                        type="text"
                        maxlength="120"
                        required
                    >
                </label>

                <p class="meter-request-help">
                    หมายเลขรายการมิเตอร์: ${escapeHtml(String(readingId))}
                </p>

            </div>
        `,

        buttons: [
            {
                label: "ยกเลิก",
                className: "btn-outline"
            },
            {
                label: "ส่งคำร้อง",
                className: "btn-primary",
                closeOnClick: false,

                onClick: async () => {
                    await submitMeterChangeRequest(readingId);
                }
            }
        ]
    });

    // เริ่มต้นแสดงช่องข้อมูลตามสถานะที่เลือก
    updateOldReadingFields();
}

async function submitMeterChangeRequest(readingId) {
    const reasonType =
        document.getElementById("requestChangeReason")?.value;

    const changeDate =
        document.getElementById("requestChangeDate")?.value;

    const oldReadingStatus =
        document.getElementById("requestOldReadingStatus")?.value;

    const oldFinalValue =
        document.getElementById("requestOldFinalReading")?.value.trim();

    const oldReadingNote =
        document.getElementById("requestOldReadingNote")?.value.trim();

    const newStartValue =
        document.getElementById("requestNewStartReading")?.value.trim();

    const detail =
        document.getElementById("requestMeterReason")?.value.trim();

    const requester =
        document.getElementById("requestMeterRequester")?.value.trim();

    const reasonOption = CHANGE_REASONS.find(
        item => item.value === reasonType
    );

    if (!reasonType || !reasonOption) {
        toast.warning("กรุณาเลือกสาเหตุการเปลี่ยนมิเตอร์");
        return;
    }

    if (!changeDate) {
        toast.warning("กรุณาระบุวันที่เปลี่ยนมิเตอร์");
        return;
    }

    if (!oldReadingStatus) {
        toast.warning("กรุณาระบุสถานะการอ่านเลขมิเตอร์เก่า");
        return;
    }

    let oldFinalReading = null;

    if (oldReadingStatus === "Readable") {
        if (
            oldFinalValue === "" ||
            !Number.isFinite(Number(oldFinalValue)) ||
            Number(oldFinalValue) < 0
        ) {
            toast.warning("กรุณากรอกเลขสุดท้ายของมิเตอร์เก่าให้ถูกต้อง");
            return;
        }

        oldFinalReading = Number(oldFinalValue);
    } else if (!oldReadingNote) {
        toast.warning("กรุณาระบุเหตุผลที่ไม่สามารถอ่านเลขมิเตอร์เก่าได้");
        return;
    }

    if (
        newStartValue === "" ||
        !Number.isFinite(Number(newStartValue)) ||
        Number(newStartValue) < 0
    ) {
        toast.warning("กรุณากรอกเลขเริ่มต้นของมิเตอร์ใหม่ให้ถูกต้อง");
        return;
    }

    if (!requester) {
        toast.warning("กรุณากรอกชื่อผู้ยื่นคำร้อง");
        return;
    }

    const newStartReading = Number(newStartValue);

    // รักษาฟิลด์เดิม RequestedReading เพื่อให้ API เดิมยังได้รับค่า
    const payload = {
        ReadingID: Number(readingId),

        Subject: `คำร้องเปลี่ยนมิเตอร์: ${reasonOption.label}`,
        Reason: detail || reasonOption.label,
        RequesterName: requester,

        ChangeReason: reasonType,
        ChangeDate: changeDate,

        OldReadingStatus: oldReadingStatus,
        OldMeterFinalReading: oldFinalReading,
        OldReadingNote: oldReadingNote || null,

        NewMeterStartReading: newStartReading,

        // Compatibility กับ Backend เดิม
        RequestedReading: newStartReading
    };

    try {
        await createMeterChangeRequest(payload);

        toast.success(
            "ส่งคำร้องเปลี่ยนมิเตอร์ให้เจ้าหน้าที่ตรวจสอบแล้ว"
        );

        closeModal();

    } catch (error) {
        toast.error(
            error.message || "ส่งคำร้องไม่สำเร็จ"
        );
    }
}

function handleRequestFormChange(event) {
    const target = event.target;

    if (!(target instanceof Element)) return;

    if (target.id === "requestOldReadingStatus") {
        updateOldReadingFields();
    }
}

function updateOldReadingFields() {
    const status = document.getElementById(
        "requestOldReadingStatus"
    )?.value;

    const readableFields = document.getElementById(
        "oldReadingFields"
    );

    const unavailableFields = document.getElementById(
        "oldReadingUnavailableFields"
    );

    if (readableFields) {
        readableFields.hidden = status !== "Readable";
    }

    if (unavailableFields) {
        unavailableFields.hidden =
            status !== "Unreadable" &&
            status !== "Missing";
    }
}

// ======================================
// Meter Reading Input
// ======================================

function handleInputChange(event) {
    const target = event.target;

    if (!(target instanceof Element)) return;

    const input = target.closest(".current-reading");

    if (!input) return;

    const usageElement = document.getElementById(
        `usage-${input.dataset.id}`
    );

    const previous =
        input.dataset.previous === ""
            ? null
            : Number(input.dataset.previous);

    const current =
        input.value === ""
            ? null
            : Number(input.value);

    if (!usageElement) return;

    if (current === null || previous === null) {
        usageElement.textContent = "-";
        return;
    }

    const result = validateMeterReading({
        previousReading: previous,
        currentReading: current
    });

    usageElement.textContent = result.usage;

    if (result.warnings.length > 0) {
        usageElement.innerHTML = `
            <div>
                <div>${result.usage}</div>
                <small
                    style="
                        color:#dc2626;
                        display:block;
                        margin-top:4px;
                        font-size:11px;
                        font-weight:600;
                    "
                >
                    ⚠ ${escapeHtml(result.warnings[0].message)}
                </small>
            </div>
        `;
    }
}


async function handleSave(button) {
    const id = button.dataset.id;

    const input = document.querySelector(
        `.current-reading[data-id="${id}"]`
    );

    if (!input) {
        toast.error("ไม่พบช่องกรอกเลขมิเตอร์");
        return;
    }

    if (input.value.trim() === "") {
        toast.warning("กรุณากรอกเลขมิเตอร์");
        input.focus();
        return;
    }

    const current = Number(input.value);

    if (
        !Number.isFinite(current) ||
        current < 0 ||
        current > 9999
    ) {
        toast.warning("กรุณากรอกเลขมิเตอร์ระหว่าง 0-9,999");
        input.focus();
        return;
    }

    const previous =
        input.dataset.previous === ""
            ? null
            : Number(input.dataset.previous);

    // ตรวจสอบความถูกต้องของเลขมิเตอร์
    const result = validateMeterReading({
        previousReading: previous,
        currentReading: current
    });

    if (!result.valid) {
        toast.error(
            result.warnings[0]?.message || "เลขมิเตอร์ไม่ถูกต้อง"
        );
        input.focus();
        return;
    }

    const meterID = Number(input.dataset.meterId);
    const readingMonth = input.dataset.month;

    if (
        !Number.isInteger(meterID) ||
        meterID <= 0
    ) {
        toast.error("ไม่พบ MeterID ที่ถูกต้อง");
        return;
    }

    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(readingMonth || "")) {
        toast.error("ไม่พบเดือนที่ต้องการบันทึก");
        return;
    }

    const aiButton = document.querySelector(
        `.ai-reading-btn[data-id="${id}"]`
    );

    const uploadInput = document.querySelector(
        `.meter-image-upload-input[data-id="${id}"]`
    );

    const readingID = Number(id);

    const isExistingReading =
        id !== "" &&
        Number.isInteger(readingID) &&
        readingID > 0;

    const originalButtonText = button.innerHTML;

    try {
        // ปิดการใช้งานระหว่างบันทึก
        button.disabled = true;
        input.disabled = true;

        if (aiButton) {
            aiButton.disabled = true;
        }

        if (uploadInput) {
            uploadInput.disabled = true;
        }

        button.textContent = "กำลังบันทึก...";

        if (isExistingReading) {
            // รายการเดิม: อัปเดตด้วย ReadingID
            await editMeterReading(readingID, {
                CurrentReading: current
            });
        } else {
            // รายการใหม่: สร้างข้อมูลประจำเดือน
            await addMeterReading({
                MeterID: meterID,
                ReadingMonth: readingMonth,
                CurrentReading: current,
                Status: "Confirmed"
            });
        }

        toast.success("บันทึกข้อมูลสำเร็จ");

        // โหลดข้อมูลใหม่เพื่อรับสถานะล่าสุด
        // และให้ปุ่มกลับไปเป็นสถานะตามข้อมูลจากระบบ
        if (isExistingReading) {
            const { loadMeterReadings } = await import(
                "../../../js/services/meterService.js"
            );

            await loadMeterReadings(readingMonth);
        }

    } catch (error) {
        // หากบันทึกไม่สำเร็จ ให้กลับมาแก้ไขได้
        input.disabled = false;
        button.disabled = false;
        button.innerHTML = originalButtonText;

        if (aiButton) {
            aiButton.disabled = false;
        }

        if (uploadInput) {
            uploadInput.disabled = false;
        }

        toast.error(
            error.message || "บันทึกข้อมูลไม่สำเร็จ"
        );
    }
}


// ======================================
// Edit Meter Reading
// ======================================

function handleEdit(button) {
    const id = button.dataset.id;

    const input = document.querySelector(
        `.current-reading[data-id="${id}"]`
    );

    if (!input) {
        toast.error("ไม่พบช่องกรอกเลขมิเตอร์");
        return;
    }

    // เปิดช่องกรอกเลขมิเตอร์
    input.disabled = false;

    // เปิดปุ่มถ่ายภาพ
    const aiButton = document.querySelector(
        `.ai-reading-btn[data-id="${id}"]`
    );

    if (aiButton) {
        aiButton.disabled = false;
    }

    // เปิดช่องอัปโหลดภาพ
    const uploadInput = document.querySelector(
        `.meter-image-upload-input[data-id="${id}"]`
    );

    if (uploadInput) {
        uploadInput.disabled = false;
    }

    input.focus();
    input.select();

    // เปลี่ยนปุ่มแก้ไขเป็นปุ่มบันทึก
    button.classList.remove(
        "edit-reading",
        "btn-warning"
    );

    button.classList.add(
        "save-reading",
        "btn-primary"
    );

    button.innerHTML = "💾 บันทึก";
}


// ======================================
// Prepare Manual Reading
// ======================================

export function prepareManualReading(readingId, value) {
    const input = document.querySelector(
        `.current-reading[data-id="${readingId}"]`
    );

    if (!input) {
        toast.error("ไม่พบช่องกรอกเลขมิเตอร์");
        return false;
    }

    const textValue = String(value ?? "").trim();
    const current = Number(textValue);

    if (
        textValue === "" ||
        !Number.isFinite(current) ||
        current < 0
    ) {
        toast.warning("กรุณากรอกเลขมิเตอร์ให้ถูกต้อง");
        return false;
    }

    const saveButton = document.querySelector(
        `.save-reading[data-id="${readingId}"]`
    );

    const editButton = document.querySelector(
        `.edit-reading[data-id="${readingId}"]`
    );

    if (!saveButton && !editButton) {
        toast.error("ไม่พบปุ่มบันทึกเลขมิเตอร์");
        return false;
    }

    input.disabled = false;
    input.value = String(current);

    input.dispatchEvent(
        new Event("input", { bubbles: true })
    );

    if (editButton) {
        editButton.classList.remove(
            "edit-reading",
            "btn-warning"
        );

        editButton.classList.add(
            "save-reading",
            "btn-primary"
        );

        editButton.innerHTML = "💾 บันทึก";
    }

    input.focus();

    toast.success(
        "นำเลขมิเตอร์ไปใส่ในช่องแล้ว กรุณากดบันทึก"
    );

    return true;
}

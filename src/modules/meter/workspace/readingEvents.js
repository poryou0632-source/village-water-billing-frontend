
// src/modules/meter/workspace/readingEvents.js

import { validateMeterReading } from "../../../utils/validator.js";
import { toast } from "../../../js/ui/toast.js";
import { editMeterReading } from "../../../js/services/meterService.js";
import { createMeterChangeRequest } from "../../../api/meterApi.js";
import { openModal, closeModal } from "../../../js/ui/modal.js";

export function bindReadingEvents() {
    document.removeEventListener("click", handleClick);
    document.removeEventListener("input", handleInputChange);

    document.addEventListener("click", handleClick);
    document.addEventListener("input", handleInputChange);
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

function openMeterChangeRequest(readingId) {
    const currentInput = document.querySelector(
        `.current-reading[data-id="${readingId}"]`
    );

    const currentValue = currentInput?.value ?? "";

    openModal({
        title: "คำร้องขอเปลี่ยน/แก้ไขมิเตอร์",

        bodyHtml: `
            <div class="meter-request-form">
                <p class="meter-request-help">
                    คำร้องจะถูกส่งให้เจ้าหน้าที่ตรวจสอบก่อนปรับเลขมิเตอร์
                </p>

                <label class="form-field">
                    <span>เลขมิเตอร์ที่ต้องการให้ใช้</span>
                    <input
                        id="requestMeterValue"
                        type="number"
                        min="0"
                        step="1"
                        value="${currentValue}"
                        placeholder="เช่น 0"
                    >
                </label>

                <label class="form-field">
                    <span>หัวข้อคำร้อง</span>
                    <input
                        id="requestMeterSubject"
                        type="text"
                        maxlength="200"
                        value="ขอเปลี่ยน/แก้ไขเลขมิเตอร์"
                        required
                    >
                </label>

                <label class="form-field">
                    <span>เหตุผล</span>
                    <textarea
                        id="requestMeterReason"
                        rows="3"
                        required
                        placeholder="อธิบายสาเหตุ เช่น เปลี่ยนมิเตอร์หรือมิเตอร์ชำรุด"
                    ></textarea>
                </label>

                <label class="form-field">
                    <span>ชื่อผู้ยื่นคำร้อง</span>
                    <input
                        id="requestMeterRequester"
                        type="text"
                        maxlength="120"
                        required
                    >
                </label>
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
                    const requested =
                        document.getElementById("requestMeterValue")?.value;

                    const subject =
                        document.getElementById("requestMeterSubject")?.value.trim();

                    const reason =
                        document.getElementById("requestMeterReason")?.value.trim();

                    const requester =
                        document.getElementById("requestMeterRequester")?.value.trim();

                    if (
                        requested === "" ||
                        requested == null ||
                        !Number.isFinite(Number(requested)) ||
                        Number(requested) < 0
                    ) {
                        toast.warning("กรุณาระบุเลขมิเตอร์ที่ต้องการ");
                        return;
                    }

                    if (!subject || !reason || !requester) {
                        toast.warning(
                            "กรุณากรอกหัวข้อ เหตุผล และชื่อผู้ยื่นคำร้อง"
                        );
                        return;
                    }

                    try {
                        await createMeterChangeRequest({
                            ReadingID: Number(readingId),
                            RequestedReading: Number(requested),
                            Subject: subject,
                            Reason: reason,
                            RequesterName: requester
                        });

                        toast.success(
                            "ส่งคำร้องให้เจ้าหน้าที่ตรวจสอบแล้ว"
                        );

                        closeModal();

                    } catch (error) {
                        toast.error(
                            error.message || "ส่งคำร้องไม่สำเร็จ"
                        );
                    }
                }
            }
        ]
    });
}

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
                    ⚠ ${result.warnings[0].message}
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

    const previous =
        input.dataset.previous === ""
            ? null
            : Number(input.dataset.previous);

    if (previous === null || !Number.isFinite(previous)) {
        toast.warning(
            "ไม่สามารถบันทึกได้ เนื่องจากไม่มีข้อมูลเลขมิเตอร์ครั้งก่อน"
        );
        return;
    }

    const current = Number(input.value);

    if (!Number.isFinite(current) || current < 0) {
        toast.warning("กรุณากรอกเลขมิเตอร์ให้ถูกต้อง");
        input.focus();
        return;
    }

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

    const aiButton = document.querySelector(
        `.ai-reading-btn[data-id="${id}"]`
    );

    try {
        button.disabled = true;
        input.disabled = true;

        if (aiButton) {
            aiButton.disabled = true;
        }

        button.textContent = "กำลังบันทึก...";

        await editMeterReading(id, {
            CurrentReading: current
        });

        const usageElement = document.getElementById(
            `usage-${id}`
        );

        if (usageElement) {
            usageElement.textContent = result.usage;
        }

        toast.success("บันทึกข้อมูลสำเร็จ");

        button.disabled = false;

        button.classList.remove(
            "save-reading",
            "btn-primary"
        );

        button.classList.add(
            "edit-reading",
            "btn-warning"
        );

        button.innerHTML = "✏️ แก้ไข";

    } catch (error) {
        input.disabled = false;
        button.disabled = false;
        button.innerHTML = "💾 บันทึก";

        if (aiButton) {
            aiButton.disabled = false;
        }

        toast.error(
            error.message || "บันทึกข้อมูลไม่สำเร็จ"
        );
    }
}

function handleEdit(button) {
    const id = button.dataset.id;

    const input = document.querySelector(
        `.current-reading[data-id="${id}"]`
    );

    if (!input) {
        toast.error("ไม่พบช่องกรอกเลขมิเตอร์");
        return;
    }

    input.disabled = false;

    const aiButton = document.querySelector(
        `.ai-reading-btn[data-id="${id}"]`
    );

    if (aiButton) {
        aiButton.disabled = false;
    }

    input.focus();
    input.select();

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

    // ต้องมีปุ่มบันทึกหรือปุ่มแก้ไขอยู่จริง
    if (!saveButton && !editButton) {
        toast.error("ไม่พบปุ่มบันทึกเลขมิเตอร์");
        return false;
    }

    input.disabled = false;
    input.value = String(current);

    input.dispatchEvent(
        new Event("input", { bubbles: true })
    );

    // ถ้าปุ่มยังเป็นปุ่มแก้ไข ให้เปลี่ยนเป็นปุ่มบันทึก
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

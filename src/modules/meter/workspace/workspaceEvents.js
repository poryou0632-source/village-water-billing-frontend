// src/modules/meter/workspace/workspaceEvents.js

// ============================================================

// IMPORTS

// ============================================================

import {

    uploadMeterImage,

    createMeterReadingDraft,

    updateMeterReading

} from "../../../api/meterApi.js";

import {

    openModal,

    closeModal

} from "../../../js/ui/modal.js";

import { toast } from "../../../js/ui/toast.js";

// ============================================================

// GLOBAL STATE

// ============================================================

let activeCameraStream = null;

// ============================================================

// AI METER READING EVENTS

// ============================================================

export function bindAIReadingEvents() {

    document

        .querySelectorAll(".ai-reading-btn")

        .forEach(button => {

            button.addEventListener(

                "click",

                () => {

                    const readingId =

                        button.dataset.id || "";

                    const meterId =

                        button.dataset.meterId || "";

                    const readingMonth =

                        button.dataset.month ||

                        "2026-10";

                    console.log(

                        "================================"

                    );

                    console.log(

                        "📌 AI METER BUTTON CLICK"

                    );

                    console.log(

                        "ReadingID:",

                        readingId

                    );

                    console.log(

                        "MeterID:",

                        meterId

                    );

                    console.log(

                        "ReadingMonth:",

                        readingMonth

                    );

                    console.log(

                        "================================"

                    );

                    // =================================================

                    // Validate MeterID

                    // =================================================

                    if (

                        !meterId ||

                        meterId === "undefined" ||

                        meterId === "null"

                    ) {

                        toast.error(

                            "ไม่พบ MeterID ของมิเตอร์นี้"

                        );

                        console.error(

                            "❌ MeterID ไม่ถูกต้อง:",

                            meterId

                        );

                        return;

                    }

                    // =================================================

                    // ยังไม่มี ReadingID

                    //

                    // ตุลาคม 2569:

                    // ยังไม่มี meter_readings

                    // จนกว่าจะเริ่มจดจริง

                    // =================================================

                    if (

                        !readingId ||

                        readingId === "undefined" ||

                        readingId === "null"

                    ) {

                        console.log(

                            "🟡 ยังไม่มี ReadingID"

                        );

                        console.log(

                            "➡️ MeterID:",

                            meterId

                        );

                        console.log(

                            "➡️ ReadingMonth:",

                            readingMonth

                        );

                        openCameraDialog(

                            null,

                            meterId,

                            readingMonth

                        );

                        return;

                    }

                    // =================================================

                    // มี ReadingID อยู่แล้ว

                    // =================================================

                    console.log(

                        "🟢 มี ReadingID แล้ว:",

                        readingId

                    );

                    openCameraDialog(

                        readingId,

                        meterId,

                        readingMonth

                    );

                }

            );

        });
    
// ============================================================
// DEVICE IMAGE UPLOAD - EVENT DELEGATION
// รองรับการ์ดที่ถูก render ใหม่โดยไม่ต้อง bind ซ้ำ
// ============================================================

    if (!document.documentElement.dataset.meterUploadDelegated) {

        document.addEventListener("change", async (event) => {

            const input = event.target;

            if (
                !input ||
                !input.matches(".meter-image-upload-input")
            ) {
                return;
            }

            const file = input.files?.[0];

            if (!file) return;

            const readingId = input.dataset.id || "";
            const meterId = input.dataset.meterId || "";
            const readingMonth =
                input.dataset.month || "2026-10";

            // Reset input เพื่อให้เลือกไฟล์เดิมซ้ำได้
            input.value = "";

            if (!file.type?.startsWith("image/")) {
                toast.error("กรุณาเลือกไฟล์รูปภาพเท่านั้น");
                return;
            }

            if (!meterId || !readingMonth) {
                toast.error("ไม่พบข้อมูลมิเตอร์หรือเดือน");
                return;
            }

            // จำกัดขนาดรูปไม่เกิน 15 MB
            if (file.size > 15 * 1024 * 1024) {
                toast.error("รูปภาพมีขนาดใหญ่เกิน 15 MB");
                return;
            }

            window.__activeMeterReadingId = readingId || null;
            window.__activeMeterId = meterId;
            window.__activeMeterReadingMonth = readingMonth;

            console.log("================================");
            console.log("🖼️ DEVICE IMAGE UPLOAD");
            console.log("File:", file.name);
            console.log("Size:", file.size);
            console.log("ReadingID:", readingId);
            console.log("MeterID:", meterId);
            console.log("ReadingMonth:", readingMonth);
            console.log("================================");

            try {
                openFreehandCropDialog(
                    file,
                    readingId,
                    meterId,
                    readingMonth
                );
            } catch (error) {
                console.error("UPLOAD IMAGE ERROR:", error);
                toast.error("ไม่สามารถเปิดภาพเพื่อครอปได้");
            }

        });

        document.documentElement.dataset.meterUploadDelegated = "1";
    }
}

// ============================================================

// CAMERA DIALOG

// ============================================================

function openCameraDialog(

    readingId,

    meterId,

    readingMonth

) {

    console.log(

        "================================"

    );

    console.log(

        "📷 OPEN CAMERA DIALOG"

    );

    console.log(

        "ReadingID:",

        readingId

    );

    console.log(

        "MeterID:",

        meterId

    );

    console.log(

        "ReadingMonth:",

        readingMonth

    );

    console.log(

        "================================"

    );

    // =========================================================

    // Save current meter information

    // =========================================================

    window.__activeMeterReadingId =

        readingId || null;

    window.__activeMeterId =

        meterId;

    window.__activeMeterReadingMonth =

        readingMonth;

    // =========================================================

    // Camera Modal

    // =========================================================

    openModal({

        title:

            "📷 ถ่ายรูปมิเตอร์",

        size:

            "lg",

        bodyHtml: `

            <div class="meter-camera">

                <div

                    class="meter-camera-frame"

                    id="meterCameraFrame"

                >

                    <video

                        id="meterCameraVideo"

                        autoplay

                        playsinline

                        muted

                    ></video>

                    <div

                        class="meter-guide-frame"

                        id="meterGuideFrame"

                    >

                        <div

                            class="guide-corner top-left"

                        ></div>

                        <div

                            class="guide-corner top-right"

                        ></div>

                        <div

                            class="guide-corner bottom-left"

                        ></div>

                        <div

                            class="guide-corner bottom-right"

                        ></div>

                        <div

                            class="meter-guide-text"

                        >

                            วางเลขมิเตอร์ให้อยู่ในกรอบ

                        </div>

                    </div>

                    <div

                        id="meterCameraStatus"

                        class="meter-camera-status"

                    >

                        กำลังเปิดกล้อง...

                    </div>

                </div>

                <div

                    style="

                        text-align:center;

                        margin-top:12px;

                        color:#64748b;

                        font-size:14px;

                    "

                >

                    จัดเลขมิเตอร์ให้อยู่ในกรอบ

                    แล้วกดปุ่มถ่ายภาพ

                </div>

                <div

                    style="

                        display:flex;

                        justify-content:center;

                        gap:10px;

                        margin-top:16px;

                    "

                >

                    <button

                        type="button"

                        id="captureMeterBtn"

                        class="btn btn-primary"

                    >

                        📷 ถ่ายภาพ

                    </button>

                </div>

                <canvas

                    id="meterCaptureCanvas"

                    style="display:none;"

                ></canvas>

            </div>

        `,

        buttons: [

            {

                label:

                    "ยกเลิก",

                className:

                    "btn-outline",

                onClick() {

                    stopCamera();

                }

            }

        ]

    });

    startCamera();

}


function bindManualCropSelection() {
    // ขั้นตอนใหม่: ถ่ายภาพเต็มก่อน แล้วจึงวาดเส้นครอปในหน้าถัดไป
    const status = document.querySelector("#meterCameraStatus");
    if (status) status.textContent = "จัดมิเตอร์ให้อยู่ในภาพ แล้วกดถ่ายภาพก่อน";
}


// ============================================================

// START CAMERA

// ============================================================

async function startCamera() {

    const video =

        document.querySelector(

            "#meterCameraVideo"

        );

    const status =

        document.querySelector(

            "#meterCameraStatus"

        );

    if (!video) {

        console.error(

            "❌ ไม่พบ video element"

        );

        return;

    }

    try {

        if (

            !navigator.mediaDevices ||

            !navigator.mediaDevices.getUserMedia

        ) {

            throw new Error(

                "เบราว์เซอร์ไม่รองรับการเปิดกล้อง"

            );

        }

        activeCameraStream =

            await navigator.mediaDevices.getUserMedia({

                video: {

                    facingMode: {

                        ideal: "environment"

                    },

                    width: {

                        ideal: 1280

                    },

                    height: {

                        ideal: 720

                    }

                },

                audio: false

            });

        video.srcObject =

            activeCameraStream;

        await video.play();

        if (status) {

            status.textContent =

                "พร้อมถ่ายภาพ";

            status.style.background =

                "rgba(22,163,74,0.85)";

        }

        bindManualCropSelection();
        bindCaptureButton();

    }

    catch (error) {

        console.error(

            "❌ Camera error:",

            error

        );

        if (status) {

            status.textContent =

                "ไม่สามารถเปิดกล้องได้";

            status.style.background =

                "rgba(220,38,38,0.9)";

        }

        toast.error(

            "ไม่สามารถเปิดกล้องได้ กรุณาอนุญาตการใช้กล้อง"

        );

    }

}

// ============================================================

// CAPTURE BUTTON

// ============================================================

function bindCaptureButton() {

    const button =

        document.querySelector(

            "#captureMeterBtn"

        );

    if (!button) {

        console.error(

            "❌ ไม่พบปุ่ม captureMeterBtn"

        );

        return;

    }

    button.addEventListener(

        "click",

        captureMeterImage

    );

}

// ============================================================

// CAPTURE IMAGE

// ============================================================

async function captureMeterImage() {
    const originalReadingId = window.__activeMeterReadingId;
    const meterId = window.__activeMeterId;
    const readingMonth = window.__activeMeterReadingMonth;
    const video = document.querySelector("#meterCameraVideo");
    const canvas = document.querySelector("#meterCaptureCanvas");
    const guide = document.querySelector("#meterGuideFrame");

    if (!meterId || !readingMonth) {
        toast.error("ไม่พบข้อมูลมิเตอร์หรือเดือน");
        return;
    }
    if (!video?.videoWidth || !video?.videoHeight || !canvas || !guide) {
        toast.error("กล้องยังไม่พร้อม กรุณารอสักครู่แล้วลองใหม่");
        return;
    }

    // ครอปจากตำแหน่งกรอบสีเขียวที่เห็นบนหน้าจอ ไปยังพิกัดภาพจริงจากกล้อง
    const videoRect = video.getBoundingClientRect();
    const guideRect = guide.getBoundingClientRect();
    if (!videoRect.width || !videoRect.height) {
        toast.error("ไม่สามารถคำนวณกรอบกล้องได้");
        return;
    }

    const objectFit = window.getComputedStyle(video).objectFit || "cover";
    const scale = objectFit === "contain"
        ? Math.min(videoRect.width / video.videoWidth, videoRect.height / video.videoHeight)
        : Math.max(videoRect.width / video.videoWidth, videoRect.height / video.videoHeight);

    const renderedWidth = video.videoWidth * scale;
    const renderedHeight = video.videoHeight * scale;
    const offsetX = (videoRect.width - renderedWidth) / 2;
    const offsetY = (videoRect.height - renderedHeight) / 2;

    // ตำแหน่งกรอบเมื่อเทียบกับพื้นที่ video ที่แสดงบนหน้าจอ
    const displayLeft = Math.max(0, guideRect.left - videoRect.left);
    const displayTop = Math.max(0, guideRect.top - videoRect.top);
    const displayRight = Math.min(videoRect.width, guideRect.right - videoRect.left);
    const displayBottom = Math.min(videoRect.height, guideRect.bottom - videoRect.top);

    let sx = (displayLeft - offsetX) / scale;
    let sy = (displayTop - offsetY) / scale;
    let sw = (displayRight - displayLeft) / scale;
    let sh = (displayBottom - displayTop) / scale;

    // ตัดพิกัดให้อยู่ภายในภาพต้นฉบับ
    sx = Math.max(0, Math.floor(sx));
    sy = Math.max(0, Math.floor(sy));
    sw = Math.min(video.videoWidth - sx, Math.ceil(sw));
    sh = Math.min(video.videoHeight - sy, Math.ceil(sh));

    if (sw < 20 || sh < 20) {
        toast.error("กรอบกล้องเล็กเกินไป กรุณาปรับกรอบแล้วถ่ายใหม่");
        return;
    }

    canvas.width = Math.round(sw);
    canvas.height = Math.round(sh);
    const ctx = canvas.getContext("2d");
    if (!ctx) {
        toast.error("ไม่สามารถสร้างภาพจากกล้องได้");
        return;
    }

    // บันทึกเฉพาะพื้นที่ในกรอบกล้อง ไม่บันทึกภาพรอบนอก
    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(async blob => {
        if (!blob) {
            toast.error("ไม่สามารถสร้างรูปภาพได้");
            return;
        }

        const file = new File([blob], `meter-${Date.now()}.jpg`, {
            type: "image/jpeg"
        });

        stopCamera();
        closeModal();
        openFreehandCropDialog(file, originalReadingId, meterId, readingMonth);
    }, "image/jpeg", 0.95);
}

// ============================================================
// RECTANGLE CROP AFTER CAPTURE
// ============================================================

function openFreehandCropDialog(originalFile, originalReadingId, meterId, readingMonth) {
    const objectUrl = URL.createObjectURL(originalFile);

    openModal({
        title: "✂️ ครอปกรอบตัวเลขมิเตอร์",
        size: "lg",
        bodyHtml: `
            <div style="padding:8px;">
                <p style="margin:0 0 10px;color:#475569;font-size:14px;line-height:1.6;">
                    ภาพนี้ถูกตัดให้เหลือเฉพาะพื้นที่ในกรอบกล้องแล้ว หากต้องการให้แน่นขึ้น
                    ให้ลากกรอบสี่เหลี่ยมครอบตัวเลขทั้ง 4 หลักอีกครั้ง
                </p>
                <div id="rectangleCropViewport"
                     style="position:relative;width:100%;max-height:62vh;overflow:hidden;background:#0f172a;border-radius:10px;touch-action:none;">
                    <img id="rectangleCropImage" src="${objectUrl}"
                         alt="ภาพมิเตอร์ที่ถ่ายแล้ว"
                         style="display:block;width:100%;height:auto;max-height:62vh;object-fit:contain;user-select:none;-webkit-user-drag:none;">
                    <canvas id="rectangleCropCanvas"
                            style="position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:crosshair;"></canvas>
                </div>
                <div id="rectangleCropStatus" style="margin-top:8px;font-size:13px;color:#64748b;">
                    ยังไม่ได้เลือกพื้นที่
                </div>
                <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:12px;">
                    <button type="button" id="rectangleCropUndoBtn" class="btn btn-outline" style="min-height:46px;padding:12px 20px;border-radius:10px;font-weight:700;">↩ ล้างกรอบที่เลือก</button>
                </div>
            </div>
        `,
        buttons: [
            {
                label: "ถ่ายใหม่",
                className: "btn-outline",
                onClick() {
                    URL.revokeObjectURL(objectUrl);
                    setTimeout(() => openCameraDialog(
                        originalReadingId, meterId, readingMonth
                    ), 100);
                }
            },
            {
                label: "ครอปและอ่าน OCR",
                className: "btn-primary",
                async onClick() {
                    const cropCanvas = document.querySelector("#rectangleCropCanvas");
                    const image = document.querySelector("#rectangleCropImage");
                    const start = cropCanvas?._cropStart;
                    const end = cropCanvas?._cropEnd;
                    if (!image?.naturalWidth || !start || !end ||
                        Math.abs(end.x - start.x) < 10 || Math.abs(end.y - start.y) < 10) {
                        toast.error("กรุณาลากสร้างกรอบครอบตัวเลขทั้ง 4 หลักก่อน");
                        return;
                    }

                    // พิกัดเส้นวาดอ้างอิงกับ canvas ที่วางทับภาพ
                    // ใช้อัตราส่วนจากขนาด canvas ที่แสดงจริงไปยังภาพต้นฉบับ
                    // เพื่อรองรับจอมือถือและภาพที่ถูกย่อบนหน้าจอ
                    const canvasRect = cropCanvas.getBoundingClientRect();
                    const scaleX = image.naturalWidth / canvasRect.width;
                    const scaleY = image.naturalHeight / canvasRect.height;
                    const x1 = Math.min(start.x, end.x) * scaleX;
                    const y1 = Math.min(start.y, end.y) * scaleY;
                    const x2 = Math.max(start.x, end.x) * scaleX;
                    const y2 = Math.max(start.y, end.y) * scaleY;

                    // เผื่อขอบรอบกรอบมากขึ้น เพราะผู้ใช้อาจลากชิดขอบตัวเลข
                    // เผื่อด้านซ้าย/ขวา 12% และด้านบน/ล่าง 18%
                    // มีค่าขั้นต่ำเพื่อไม่ให้ตัวเลขหลักแรก/หลักสุดท้ายถูกตัด
                    const paddingX = Math.max(14, Math.round((x2 - x1) * 0.12));
                    const paddingY = Math.max(14, Math.round((y2 - y1) * 0.18));
                    const minX = Math.max(0, Math.floor(x1 - paddingX));
                    const minY = Math.max(0, Math.floor(y1 - paddingY));
                    const maxX = Math.min(image.naturalWidth, Math.ceil(x2 + paddingX));
                    const maxY = Math.min(image.naturalHeight, Math.ceil(y2 + paddingY));
                    const cropWidth = maxX - minX;
                    const cropHeight = maxY - minY;

                    if (cropWidth < 20 || cropHeight < 20) {
                        toast.error("พื้นที่ครอปเล็กเกินไป กรุณาวาดใหม่");
                        return;
                    }

                    const output = document.createElement("canvas");

                    // ขยายภาพที่ส่ง OCR เพื่อช่วยให้ตัวเลขเล็กอ่านง่ายขึ้น
                    const upscale = Math.min(3, Math.max(1, 900 / cropWidth));
                    output.width = Math.round(cropWidth * upscale);
                    output.height = Math.round(cropHeight * upscale);
                    const outCtx = output.getContext("2d");

                    // คงภาพทั้งสี่เหลี่ยมภายในขอบเขตเส้นไว้ ไม่ทำ mask สีขาว
                    // เพื่อไม่ให้ส่วนของเลขที่อยู่ใกล้เส้นถูกลบออก
                    outCtx.imageSmoothingEnabled = true;
                    outCtx.imageSmoothingQuality = "high";
                    outCtx.drawImage(
                        image,
                        minX, minY, cropWidth, cropHeight,
                        0, 0, output.width, output.height
                    );

                    output.toBlob(async croppedBlob => {
                        if (!croppedBlob) {
                            toast.error("ไม่สามารถครอปภาพได้");
                            return;
                        }
                        const croppedFile = new File(
                            [croppedBlob],
                            `meter-cropped-${Date.now()}.jpg`,
                            { type: "image/jpeg" }
                        );
                        URL.revokeObjectURL(objectUrl);
                        closeModal();
                        await processCapturedMeterFile(
                            croppedFile, originalReadingId, meterId, readingMonth
                        );
                    }, "image/jpeg", 0.95);
                }
            }
        ]
    });

    const image = document.querySelector("#rectangleCropImage");
    const canvas = document.querySelector("#rectangleCropCanvas");
    const status = document.querySelector("#rectangleCropStatus");
    const undoButton = document.querySelector("#rectangleCropUndoBtn");

    if (!image || !canvas) return;

    const setupCanvas = () => {
        const rect = image.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const dpr = window.devicePixelRatio || 1;
        canvas.width = Math.round(rect.width * dpr);
        canvas.height = Math.round(rect.height * dpr);
        canvas.style.width = `${rect.width}px`;
        canvas.style.height = `${rect.height}px`;
        canvas._dpr = dpr;
        canvas._cropStart = null;
        canvas._cropEnd = null;
        canvas._drawing = false;
        const ctx = canvas.getContext("2d");
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.strokeStyle = "#22c55e";
        ctx.fillStyle = "rgba(34,197,94,0.15)";
        ctx.lineWidth = 3;
        if (status) status.textContent = "ลากจากมุมหนึ่งไปอีกมุมเพื่อครอบเลขทั้ง 4 หลัก";
    };

    const redraw = () => {
        const ctx = canvas.getContext("2d");
        const dpr = canvas._dpr || 1;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
        const start = canvas._cropStart;
        const end = canvas._cropEnd;
        if (!start || !end) return;
        const x = Math.min(start.x, end.x);
        const y = Math.min(start.y, end.y);
        const width = Math.abs(end.x - start.x);
        const height = Math.abs(end.y - start.y);
        ctx.fillStyle = "rgba(34,197,94,0.15)";
        ctx.strokeStyle = "#22c55e";
        ctx.lineWidth = 3;
        ctx.fillRect(x, y, width, height);
        ctx.strokeRect(x, y, width, height);
    };

    const getPoint = event => {
        const rect = canvas.getBoundingClientRect();
        return {
            x: Math.max(0, Math.min(event.clientX - rect.left, rect.width)),
            y: Math.max(0, Math.min(event.clientY - rect.top, rect.height))
        };
    };

    image.addEventListener("load", setupCanvas, { once: true });
    if (image.complete) setupCanvas();

    canvas.onpointerdown = event => {
        event.preventDefault();
        canvas.setPointerCapture(event.pointerId);
        canvas._drawing = true;
        canvas._cropStart = getPoint(event);
        canvas._cropEnd = canvas._cropStart;
        redraw();
    };
    canvas.onpointermove = event => {
        if (!canvas._drawing) return;
        event.preventDefault();
        canvas._cropEnd = getPoint(event);
        redraw();
    };
    const finishDrawing = () => {
        if (!canvas._drawing) return;
        canvas._drawing = false;
        redraw();
        const start = canvas._cropStart;
        const end = canvas._cropEnd;
        const valid = start && end &&
            Math.abs(end.x - start.x) >= 10 && Math.abs(end.y - start.y) >= 10;
        if (status) {
            status.textContent = valid
                ? "เลือกกรอบแล้ว — ตรวจว่าครอบเลขทั้ง 4 หลักครบ จากนั้นกด ‘ครอปและอ่าน OCR’"
                : "กรอบเล็กเกินไป กรุณาลากครอบตัวเลขใหม่";
        }
    };
    canvas.onpointerup = finishDrawing;
    canvas.onpointercancel = finishDrawing;

    undoButton?.addEventListener("click", () => {
        canvas._cropStart = null;
        canvas._cropEnd = null;
        canvas._drawing = false;
        redraw();
        if (status) status.textContent = "ล้างกรอบแล้ว ลากสร้างกรอบใหม่ได้";
    });
}


// ============================================================
// PROCESS CROPPED IMAGE THROUGH EXISTING READING WORKFLOW
// ============================================================

async function processCapturedMeterFile(file, originalReadingId, meterId, readingMonth) {
    console.log("📷 Cropped meter image ready:", file.name, file.size);

    let readingId = originalReadingId;
    if (!readingId || readingId === "undefined" || readingId === "null") {
        try {
            showLoadingDialog();
            const draftResponse = await createMeterReadingDraft({
                MeterID: Number(meterId),
                ReadingMonth: readingMonth
            });
            const draftData = draftResponse?.data ?? draftResponse;
            const createdReading = draftData?.data ?? draftData;
            readingId = createdReading?.ReadingID;
            if (!readingId) {
                throw new Error(draftData?.message || "Backend ไม่ได้ส่ง ReadingID กลับมา");
            }
            window.__activeMeterReadingId = readingId;
            closeModal();
            toast.success(`สร้างรายการจดมิเตอร์แล้ว (ReadingID: ${readingId})`);
        } catch (error) {
            closeModal();
            console.error("❌ CREATE DRAFT READING ERROR:", error);
            toast.error(error?.message || "ไม่สามารถสร้างรายการจดมิเตอร์ได้");
            return;
        }
    }

    if (!readingId) {
        toast.error("ไม่พบ ReadingID หลังจากสร้างรายการ");
        return;
    }

    showLoadingDialog();
    try {
        const response = await uploadMeterImage(file, readingId);
        closeModal();
        showResultDialog(readingId, response.data);
    } catch (error) {
        closeModal();
        console.error("❌ OCR ERROR:", error);
        toast.error(error?.message || "AI อ่านภาพไม่สำเร็จ");
    }
}

// ============================================================

// STOP CAMERA

// ============================================================

function stopCamera() {

    if (!activeCameraStream) {

        return;

    }

    activeCameraStream

        .getTracks()

        .forEach(track => {

            track.stop();

        });

    activeCameraStream =

        null;

    console.log(

        "📷 Camera stopped"

    );

}

// ============================================================

// LOADING

// ============================================================

function showLoadingDialog() {

    openModal({

        title:

            "AI กำลังอ่านเลขมิเตอร์",

        size:

            "sm",

        bodyHtml: `

            <div

                style="

                    text-align:center;

                    padding:20px;

                "

            >

                <div class="spinner"></div>

                <p

                    style="

                        margin-top:15px;

                    "

                >

                    AI กำลังดำเนินการ

                    <br>

                    กรุณารอสักครู่...

                </p>

            </div>

        `

    });

}



// ============================================================

// RESULT DIALOG

// ============================================================



function showResultDialog(
    readingId,
    result
) {
    if (!readingId) {
        toast.error("ไม่พบ ReadingID");
        return;
    }

    if (!result) {
        toast.error("ไม่พบผลลัพธ์จาก AI");
        return;
    }

    console.log("================================");
    console.log("🤖 SHOW OCR RESULT");
    console.log("ReadingID:", readingId);
    console.log("OCR Result:", result);
    console.log("================================");

    const status = String(result.status || "").toUpperCase();
    const isSuccess = status === "SUCCESS";
    const isIncomplete =
        status === "UNCERTAIN" &&
        String(result.uncertainReason || "").toUpperCase() === "OCR_INCOMPLETE";

    const confidence =
        result.confidence !== null && result.confidence !== undefined
            ? Math.round(Number(result.confidence) * 100)
            : 0;

    const minimumConfidence =
        result.minimumConfidence !== null && result.minimumConfidence !== undefined
            ? Math.round(Number(result.minimumConfidence) * 100)
            : 0;

    const isEstimated =
        result.status === "AI_ESTIMATED" ||
        result.requiresConfirmation === true;

    const estimatedDigits = Array.isArray(result.digits)
        ? result.digits.filter(
              item =>
                  item.estimated === true ||
                  item.source === "AI_ESTIMATED"
          )
        : [];

    const estimatedText =
        estimatedDigits.length > 0
            ? estimatedDigits
                  .map(
                      item =>
                          `หลักที่ ${item.position}: ${item.digit} ` +
                          `(AI ประเมินจาก "${item.rawText || "-"}")`
                  )
                  .join("<br>")
            : "";

    const manualValue =
        result.meterReading !== null && result.meterReading !== undefined
            ? String(result.meterReading)
            : "";

    // =========================================================
    // OCR INCOMPLETE
    // =========================================================
    if (isIncomplete) {
        openModal({
            title: "⚠️ อ่านเลขมิเตอร์ไม่ครบ",
            size: "sm",
            bodyHtml: `
                <div style="text-align:center;padding:12px;">
                    <div style="font-size:52px;margin-bottom:10px;">⚠️</div>

                    <div style="
                        font-size:20px;
                        font-weight:700;
                        color:#dc2626;
                        margin-bottom:10px;
                    ">
                        AI อ่านเลขมิเตอร์ไม่ครบ
                    </div>

                    <div style="
                        font-size:14px;
                        color:#64748b;
                        line-height:1.7;
                        margin-bottom:16px;
                    ">
                        ระบบไม่สามารถอ่านเลขมิเตอร์ครบทั้ง 4 หลักได้
                        <br>
                        กรุณาถ่ายภาพใหม่ให้เห็นตัวเลขทั้งหมดชัดเจน
                    </div>

                    <div style="
                        background:#f8fafc;
                        border:1px solid #e2e8f0;
                        border-radius:10px;
                        padding:12px;
                        text-align:left;
                        font-size:13px;
                        color:#475569;
                        line-height:1.7;
                    ">
                        <strong>📷 คำแนะนำในการถ่ายภาพ</strong>
                        <br>• วางเลขมิเตอร์ให้อยู่ตรงกลางกรอบ
                        <br>• ให้เห็นตัวเลขครบทั้ง 4 หลัก
                        <br>• ถือโทรศัพท์ให้นิ่ง
                        <br>• หลีกเลี่ยงภาพเบลอและแสงสะท้อน
                    </div>
                </div>
            `,
            buttons: [
                {
                    label: "✏️ กรอกเลขเอง",
                    className: "btn-outline",
                    onClick() {
                        showManualMeterEntryDialog(readingId);
                    }
                },
                {
                    label: "📷 ถ่ายใหม่",
                    className: "btn-primary",
                    onClick() {
                        setTimeout(() => {
                            openCameraDialog(
                                readingId,
                                window.__activeMeterId,
                                window.__activeMeterReadingMonth
                            );
                        }, 100);
                    }
                }
            ]
        });

        return;
    }

    // =========================================================
    // OTHER NON-SUCCESS RESULT
    // =========================================================
    if (!isSuccess) {
        openModal({
            title: "⚠️ AI อ่านเลขมิเตอร์ไม่สำเร็จ",
            size: "sm",
            bodyHtml: `
                <div style="text-align:center;padding:12px;">
                    <div style="font-size:48px;margin-bottom:10px;">⚠️</div>

                    <div style="
                        font-size:18px;
                        font-weight:700;
                        color:#dc2626;
                        margin-bottom:10px;
                    ">
                        ไม่สามารถอ่านเลขมิเตอร์ได้
                    </div>

                    <div style="
                        font-size:14px;
                        color:#64748b;
                        line-height:1.7;
                    ">
                        กรุณาถ่ายภาพใหม่ หรือกรอกเลขมิเตอร์ด้วยตนเอง
                    </div>
                </div>
            `,
            buttons: [
                {
                    label: "✏️ กรอกเลขเอง",
                    className: "btn-outline",
                    onClick() {
                        showManualMeterEntryDialog(readingId);
                    }
                },
                {
                    label: "📷 ถ่ายใหม่",
                    className: "btn-primary",
                    onClick() {
                        setTimeout(() => {
                            openCameraDialog(
                                readingId,
                                window.__activeMeterId,
                                window.__activeMeterReadingMonth
                            );
                        }, 100);
                    }
                }
            ]
        });

        return;
    }

    // =========================================================
    // SUCCESS RESULT
    // =========================================================
    const confidenceColor =
        isEstimated
            ? "#d97706"
            : confidence >= 95
                ? "#16a34a"
                : confidence >= 80
                    ? "#f59e0b"
                    : "#dc2626";

    openModal({
        title:
            isEstimated
                ? "⚠️ AI ประเมินเลขมิเตอร์"
                : "AI อ่านเลขมิเตอร์",

        bodyHtml: `
            <div style="text-align:center;padding:10px;">
                <div style="
                    font-size:15px;
                    color:#64748b;
                    margin-bottom:10px;
                ">
                    AI วิเคราะห์ภาพเสร็จแล้ว
                </div>

                <div style="
                    font-size:52px;
                    font-weight:700;
                    color:#2563eb;
                    margin-bottom:8px;
                    letter-spacing:3px;
                ">
                    ${result.blackDigits ?? "-"}
                </div>

                <div style="
                    font-size:15px;
                    color:${confidenceColor};
                    font-weight:600;
                    margin-bottom:8px;
                ">
                    ค่าเลขมิเตอร์ :
                    ${result.meterReading ?? "-"}
                    หน่วย
                </div>

                <div style="
                    font-size:14px;
                    color:#64748b;
                    margin-bottom:12px;
                ">
                    ความมั่นใจเฉลี่ย : ${confidence}%
                    <br>
                    ความมั่นใจต่ำสุด : ${minimumConfidence}%
                </div>

                ${
                    isEstimated
                        ? `
                            <div style="
                                background:#fff7ed;
                                border:1px solid #fdba74;
                                border-radius:10px;
                                padding:12px;
                                margin:12px 0;
                                text-align:left;
                                color:#9a3412;
                                font-size:14px;
                                line-height:1.6;
                            ">
                                <strong>⚠️ มีตัวเลขที่ AI ประเมิน</strong>
                                <br><br>
                                ${estimatedText}
                                <br><br>
                                กรุณาตรวจสอบตัวเลขก่อนยืนยัน
                            </div>
                        `
                        : ""
                }

                <div style="margin-top:16px;text-align:left;">
                    <label
                        for="aiMeterManualValue"
                        style="
                            display:block;
                            font-size:14px;
                            font-weight:600;
                            color:#334155;
                            margin-bottom:6px;
                        "
                    >
                        ค่ามิเตอร์ที่ต้องการบันทึก
                    </label>

                    <input
                        id="aiMeterManualValue"
                        type="number"
                        inputmode="numeric"
                        min="0"
                        step="1"
                        value="${manualValue}"
                        style="
                            width:100%;
                            box-sizing:border-box;
                            padding:12px;
                            border:1px solid #cbd5e1;
                            border-radius:8px;
                            font-size:20px;
                            text-align:center;
                        "
                    />
                </div>

                <div style="margin-top:14px;text-align:left;">
                    <label for="aiMeterRemark" style="display:block;font-size:14px;font-weight:600;color:#334155;margin-bottom:6px;">
                        หมายเหตุ (ถ้ามี)
                    </label>
                    <textarea id="aiMeterRemark" rows="3" maxlength="1000" placeholder="เช่น หน้าปัดมีรอยขีดข่วน / มีไอน้ำบังตัวเลข / ตัวเลขอ่านยาก"
                        style="width:100%;box-sizing:border-box;padding:11px;border:1px solid #cbd5e1;border-radius:8px;font:inherit;resize:vertical;"></textarea>
                </div>
                <div style="margin-top:10px;font-size:12px;color:#64748b;">
                    กด “ยืนยัน” เพื่อบันทึกค่ามิเตอร์และหมายเหตุลงระบบ
                </div>
            </div>
        `,

        buttons: [
            {
                label: "📷 ถ่ายใหม่",
                className: "btn-outline",
                onClick() {
                    setTimeout(() => {
                        openCameraDialog(
                            readingId,
                            window.__activeMeterId,
                            window.__activeMeterReadingMonth
                        );
                    }, 100);
                }
            },

            {
                label: "✓ ยืนยันค่าที่ตรวจสอบแล้ว",
                className: "btn-primary",
                async onClick() {
                    const input = document.querySelector(
                        "#aiMeterManualValue"
                    );

                    const value = input?.value?.trim();

                    if (!value || !/^\d+$/.test(value)) {
                        toast.error(
                            "กรุณาตรวจสอบและกรอกค่ามิเตอร์ให้ถูกต้อง"
                        );
                        return;
                    }

                    const remark = document.querySelector("#aiMeterRemark")?.value?.trim() || "";
                    await applyReading(
                        readingId,
                        Number(value),
                        result.attemptId,
                        remark
                    );
                }
            }
        ]
    });
}


// ============================================================
// MANUAL METER ENTRY
// ============================================================

function showManualMeterEntryDialog(readingId) {
    openModal({
        title: "✏️ กรอกเลขมิเตอร์",
        size: "sm",

        bodyHtml: `
            <div style="padding:10px;">
                <div style="
                    text-align:center;
                    font-size:14px;
                    color:#64748b;
                    line-height:1.6;
                    margin-bottom:14px;
                ">
                    กรุณากรอกเลขมิเตอร์ที่เห็นจากมิเตอร์จริง
                    <br>
                    ระบบจะบันทึกเป็นค่าที่ผู้ใช้ยืนยัน
                </div>

                <label
                    for="manualMeterValue"
                    style="
                        display:block;
                        font-size:14px;
                        font-weight:600;
                        color:#334155;
                        margin-bottom:6px;
                    "
                >
                    เลขมิเตอร์
                </label>

                <input
                    id="manualMeterValue"
                    type="number"
                    inputmode="numeric"
                    min="0"
                    step="1"
                    placeholder="เช่น 179"
                    style="
                        width:100%;
                        box-sizing:border-box;
                        padding:13px;
                        border:1px solid #cbd5e1;
                        border-radius:8px;
                        font-size:22px;
                        text-align:center;
                    "
                />
                <label for="manualMeterRemark" style="display:block;margin:14px 0 6px;font-size:14px;font-weight:600;color:#334155;">หมายเหตุ (ถ้ามี)</label>
                <textarea id="manualMeterRemark" rows="3" maxlength="1000" placeholder="เช่น หน้าปัดมีรอยขีดข่วน หรือมีไอน้ำบังตัวเลข"
                    style="width:100%;box-sizing:border-box;padding:11px;border:1px solid #cbd5e1;border-radius:8px;font:inherit;resize:vertical;"></textarea>
            </div>
        `,

        buttons: [
            {
                label: "ยกเลิก",
                className: "btn-outline",
                onClick() {}
            },

            {
                label: "✓ บันทึกเลขนี้",
                className: "btn-primary",
                async onClick() {
                    const input = document.querySelector(
                        "#manualMeterValue"
                    );

                    const value = input?.value?.trim();

                    if (!value || !/^\d+$/.test(value)) {
                        toast.error(
                            "กรุณากรอกเลขมิเตอร์ให้ถูกต้อง"
                        );
                        return;
                    }

                    const remark = document.querySelector("#manualMeterRemark")?.value?.trim() || "";
                    await applyReading(
                        readingId,
                        Number(value),
                        null,
                        remark
                    );
                }
            }
        ]
    });
}


// ============================================================
// APPLY READING
// ============================================================


async function applyReading(
    readingId,
    value,
    attemptId = null,
    remark = ""
) {



    console.log(

        "================================"

    );



    console.log(

        "📝 APPLY AI READING"

    );



    console.log(

        "ReadingID:",

        readingId

    );



    console.log(

        "Value:",

        value

    );



    console.log(

        "AttemptID:",

        attemptId

    );



    console.log(

        "================================"

    );





    // ==========================================================

    // Validate ReadingID

    // ==========================================================



    if (

        readingId === undefined ||

        readingId === null ||

        readingId === ""

    ) {



        toast.error(

            "ไม่พบ ReadingID"

        );



        return;

    }





    // ==========================================================

    // Validate Value

    // ==========================================================



    const numericValue =

        Number(value);





    if (

        !Number.isFinite(numericValue) ||

        numericValue < 0 ||

        !Number.isInteger(numericValue)

    ) {



        toast.error(

            "ค่ามิเตอร์ไม่ถูกต้อง"

        );



        return;

    }





    // ==========================================================

    // Validate AttemptID

    // ==========================================================



    if (

        attemptId !== null &&

        attemptId !== undefined &&

        (

            !Number.isInteger(

                Number(attemptId)

            ) ||

            Number(attemptId) <= 0

        )

    ) {



        console.warn(

            "⚠️ AttemptID ไม่ถูกต้อง:",

            attemptId

        );



        attemptId = null;

    }





    // ==========================================================

    // STEP 1

    // บันทึก CurrentReading + AttemptID ลง Backend / TiDB

    // ==========================================================



    try {



        console.log(

            "💾 กำลังบันทึก CurrentReading ลงระบบ..."

        );



        console.log(

            "💾 AttemptID ที่ยืนยัน:",

            attemptId

        );





        const updateResponse =

            await updateMeterReading(



                readingId,



                {



                    CurrentReading:

                        numericValue,



                    Status:

                        "Verified",



                    AttemptID:

                        attemptId !== null

                            ? Number(attemptId)

                            : null,

                    Remark: remark

                }



            );





        console.log(

            "================================"

        );



        console.log(

            "✅ METER READING UPDATED"

        );



        console.log(

            "Response:",

            updateResponse

        );



        console.log(

            "================================"

        );





        // ======================================================

        // STEP 2

        // อัปเดตค่าบนหน้าเว็บหลังจาก Backend สำเร็จเท่านั้น

        // ======================================================



        const input =

            document.querySelector(

                `.current-reading[data-id="${readingId}"]`

            );





        if (!input) {



            console.warn(

                "⚠️ ไม่พบ Current Reading Input ในหน้าเว็บ:",

                readingId

            );



        }



        else {



            input.value =

                numericValue;





            input.dispatchEvent(



                new Event(

                    "input",

                    {

                        bubbles: true

                    }

                )



            );



        }





        // ======================================================

        // STEP 3

        // แจ้งผู้ใช้

        // ======================================================



        toast.success(

            `บันทึกเลขมิเตอร์ ${numericValue} เรียบร้อยแล้ว`

        );





        // ======================================================

        // STEP 4

        // ปิด Result Modal

        // ======================================================



        closeModal();





        console.log(

            "🟢 บันทึกเลขมิเตอร์สำเร็จ"

        );





        console.log(

            "🟢 Attempt ที่เลือก:",

            attemptId

        );



    }





    catch (error) {



        console.error(

            "❌ UPDATE METER READING ERROR:",

            error

        );





        // สำคัญ:

        // ถ้า Backend บันทึกไม่สำเร็จ

        // ห้ามหลอกผู้ใช้ว่าแก้ไขสำเร็จ



        toast.error(

            error?.message ||

            "ไม่สามารถบันทึกเลขมิเตอร์ได้"

        );



    }



}
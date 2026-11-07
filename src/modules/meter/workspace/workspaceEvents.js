// src/modules/meter/workspace/workspaceEvents.js

import { uploadMeterImage } from "../../../api/meterApi.js";
import { openModal, closeModal } from "../../../js/ui/modal.js";
import { toast } from "../../../js/ui/toast.js";

const CROP_STAGE = { width: 800, height: 600 };
const CROP_FRAME = { x: 50, y: 215, width: 700, height: 170 };
let activeCameraStream = null;
let cameraRequestId = 0;

export function bindAIReadingEvents() {
    document.querySelectorAll(".ai-reading-btn").forEach(button => {
        button.onclick = () => {
            const readingId = normalizeReadingId(button.dataset.id);
            if (!readingId) {
                toast.warning("รายการนี้ยังไม่มี ReadingID กรุณาสร้างรายการจดมิเตอร์ของเดือนนี้ก่อน");
                return;
            }
            openCameraDialog(readingId);
        };
    });

    if (!document.documentElement.dataset.meterUploadDelegated) {
        document.addEventListener("change", handleDeviceImageUpload);
        document.documentElement.dataset.meterUploadDelegated = "1";
    }
}

function handleDeviceImageUpload(event) {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || !input.matches(".meter-image-upload-input")) return;

    const file = input.files?.[0];
    const readingId = normalizeReadingId(input.dataset.id);
    input.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
        toast.warning("กรุณาเลือกไฟล์รูปภาพ");
        return;
    }
    if (file.size > 10 * 1024 * 1024) {
        toast.warning("รูปภาพต้องมีขนาดไม่เกิน 10 MB");
        return;
    }
    if (!readingId) {
        toast.warning("รายการนี้ยังไม่มี ReadingID กรุณาสร้างรายการจดมิเตอร์ของเดือนนี้ก่อน");
        return;
    }

    openCropDialog(readingId, file);
}

function normalizeReadingId(value) {
    const readingId = String(value ?? "").trim();
    return /^\d+$/.test(readingId) && Number(readingId) > 0
        ? readingId
        : null;
}

function openCameraDialog(readingId) {
    openModal({
        title: "ถ่ายภาพมิเตอร์",
        bodyHtml: `
            <div class="meter-camera-dialog">
                <video class="meter-camera-video" data-camera-video autoplay playsinline muted></video>
                <p class="meter-camera-hint" data-camera-status>กำลังเปิดกล้อง…</p>
            </div>
        `,
        buttons: [
            { label: "ยกเลิก", className: "btn-outline" },
            {
                label: "ถ่ายภาพ",
                className: "btn-primary",
                closeOnClick: false,
                onClick: () => captureCameraImage(readingId)
            }
        ],
        onMount(body) {
            startCamera(
                body.querySelector("[data-camera-video]"),
                body.querySelector("[data-camera-status]")
            );
        },
        onClose: stopCamera
    });
}

async function startCamera(video, status) {
    const requestId = ++cameraRequestId;
    try {
        if (!navigator.mediaDevices?.getUserMedia) {
            throw new Error("อุปกรณ์หรือเบราว์เซอร์นี้ไม่รองรับการเปิดกล้อง");
        }

        const stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: "environment" } },
            audio: false
        });

        if (requestId !== cameraRequestId) {
            stream.getTracks().forEach(track => track.stop());
            return;
        }

        activeCameraStream = stream;
        video.srcObject = activeCameraStream;
        await video.play();
        if (status) status.textContent = "จัดหน้าปัดมิเตอร์ให้อยู่ในภาพ แล้วกดถ่ายภาพ";
    } catch (error) {
        if (requestId !== cameraRequestId) return;
        console.error("เปิดกล้องไม่สำเร็จ:", error);
        if (status) {
            status.textContent = error.name === "NotAllowedError"
                ? "กรุณาอนุญาตให้เว็บไซต์ใช้กล้อง แล้วลองอีกครั้ง"
                : error.message || "เปิดกล้องไม่สำเร็จ";
        }
        toast.error(error.message || "เปิดกล้องไม่สำเร็จ");
    }
}

function captureCameraImage(readingId) {
    const video = document.querySelector("[data-camera-video]");
    if (!video?.videoWidth || !video?.videoHeight) {
        toast.warning("กล้องยังไม่พร้อม กรุณารอสักครู่");
        return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) {
        toast.error("ไม่สามารถบันทึกภาพจากกล้องได้");
        return;
    }

    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(blob => {
        if (!blob) {
            toast.error("ถ่ายภาพไม่สำเร็จ กรุณาลองอีกครั้ง");
            return;
        }

        const file = new File([blob], `meter-photo-${Date.now()}.jpg`, { type: "image/jpeg" });
        closeModal();
        openCropDialog(readingId, file);
    }, "image/jpeg", 0.92);
}

function stopCamera() {
    cameraRequestId += 1;
    activeCameraStream?.getTracks().forEach(track => track.stop());
    activeCameraStream = null;
}

function openCropDialog(readingId, file) {
    const imageUrl = URL.createObjectURL(file);
    const view = {
        image: null,
        angle: 0,
        zoom: 1,
        offsetX: 0,
        offsetY: 0,
        pointers: new Map(),
        gesture: null,
        panPointerId: null,
        panPoint: null
    };

    openModal({
        title: "จัดภาพให้อยู่ในกรอบ",
        bodyHtml: `
            <div class="meter-crop-editor">
                <p class="meter-crop-hint">ลากนิ้วเดียวเพื่อเลื่อนภาพ ใช้สองนิ้วบีบหรือกางเพื่อซูมและหมุน หรือปรับด้วยแถบและปุ่มด้านล่าง</p>
                <canvas class="meter-crop-canvas" data-crop-canvas width="800" height="600" aria-label="ตัวอย่างภาพและกรอบครอป"></canvas>
                <div class="meter-crop-controls">
                    <label class="meter-crop-control">
                        <span>ซูม <output data-zoom-label>1.0×</output></span>
                        <input type="range" min="0.5" max="4" step="0.05" value="1" data-zoom aria-label="ซูมภาพ">
                    </label>
                    <label class="meter-crop-control">
                        <span>หมุน <output data-angle-label>0°</output></span>
                        <input type="range" min="0" max="360" step="1" value="0" data-angle aria-label="หมุนภาพ">
                    </label>
                    <div class="meter-crop-actions">
                        <button type="button" class="btn btn-outline" data-zoom-out>− ซูมออก</button>
                        <button type="button" class="btn btn-outline" data-zoom-in>＋ ซูมเข้า</button>
                        <button type="button" class="btn btn-outline" data-rotate-left>↶ หมุนซ้าย 90°</button>
                        <button type="button" class="btn btn-outline" data-rotate-right>หมุนขวา 90° ↷</button>
                        <button type="button" class="btn btn-outline" data-reset>จัดใหม่</button>
                    </div>
                </div>
            </div>
        `,
        buttons: [
            {
                label: "ถ่ายใหม่",
                className: "btn-outline",
                closeOnClick: false,
                onClick: () => openCameraDialog(readingId)
            },
            {
                label: "ครอปและอ่าน OCR",
                className: "btn-primary",
                closeOnClick: false,
                onClick: () => createCropAndRead(readingId, view)
            }
        ],
        onMount(body) {
            const canvas = body.querySelector("[data-crop-canvas]");
            const context = canvas.getContext("2d");
            const zoomInput = body.querySelector("[data-zoom]");
            const angleInput = body.querySelector("[data-angle]");
            const zoomLabel = body.querySelector("[data-zoom-label]");
            const angleLabel = body.querySelector("[data-angle-label]");
            const cropButton = body.closest(".modal-box")?.querySelector('[data-btn-index="1"]');
            if (cropButton) cropButton.disabled = true;

            const redraw = () => drawCropPreview(context, view);
            const setAngle = angle => {
                view.angle = ((angle % 360) + 360) % 360;
                angleInput.value = String(Math.round(view.angle));
                angleLabel.value = `${Math.round(view.angle)}°`;
                redraw();
            };
            const setZoom = zoom => {
                view.zoom = Math.max(0.5, Math.min(4, zoom));
                zoomInput.value = String(view.zoom);
                zoomLabel.value = `${view.zoom.toFixed(1)}×`;
                redraw();
            };

            zoomInput.addEventListener("input", () => {
                setZoom(Number(zoomInput.value));
            });
            angleInput.addEventListener("input", () => setAngle(Number(angleInput.value)));
            body.querySelector("[data-zoom-out]").addEventListener("click", () => setZoom(view.zoom - 0.25));
            body.querySelector("[data-zoom-in]").addEventListener("click", () => setZoom(view.zoom + 0.25));
            body.querySelector("[data-rotate-left]").addEventListener("click", () => setAngle(view.angle - 90));
            body.querySelector("[data-rotate-right]").addEventListener("click", () => setAngle(view.angle + 90));
            body.querySelector("[data-reset]").addEventListener("click", () => {
                view.zoom = 1;
                view.offsetX = 0;
                view.offsetY = 0;
                setZoom(1);
                setAngle(0);
            });

            const getPoint = event => {
                const rect = canvas.getBoundingClientRect();
                return {
                    x: (event.clientX - rect.left) * CROP_STAGE.width / rect.width,
                    y: (event.clientY - rect.top) * CROP_STAGE.height / rect.height
                };
            };
            const beginGesture = () => {
                if (view.pointers.size === 1) {
                    const [pointerId, point] = view.pointers.entries().next().value;
                    view.panPointerId = pointerId;
                    view.panPoint = point;
                    view.gesture = null;
                    return;
                }
                if (view.pointers.size !== 2) return;

                const [first, second] = [...view.pointers.values()];
                const dx = second.x - first.x;
                const dy = second.y - first.y;
                const midpoint = { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
                const radians = view.angle * Math.PI / 180;
                const scale = getBaseScale(view.image, view.angle) * view.zoom;
                const relativeX = midpoint.x - CROP_STAGE.width / 2 - view.offsetX;
                const relativeY = midpoint.y - CROP_STAGE.height / 2 - view.offsetY;

                view.gesture = {
                    distance: Math.max(1, Math.hypot(dx, dy)),
                    pointerAngle: Math.atan2(dy, dx),
                    startAngle: view.angle,
                    startZoom: view.zoom,
                    anchorX: (Math.cos(radians) * relativeX + Math.sin(radians) * relativeY) / scale,
                    anchorY: (-Math.sin(radians) * relativeX + Math.cos(radians) * relativeY) / scale
                };
                view.panPointerId = null;
                view.panPoint = null;
            };

            canvas.addEventListener("pointerdown", event => {
                if (!view.image) return;
                view.pointers.set(event.pointerId, getPoint(event));
                canvas.setPointerCapture(event.pointerId);
                beginGesture();
            });
            canvas.addEventListener("pointermove", event => {
                if (!view.pointers.has(event.pointerId)) return;
                const point = getPoint(event);
                view.pointers.set(event.pointerId, point);

                if (view.pointers.size >= 2 && view.gesture) {
                    const [first, second] = [...view.pointers.values()];
                    const dx = second.x - first.x;
                    const dy = second.y - first.y;
                    const midpoint = { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
                    const distance = Math.max(1, Math.hypot(dx, dy));
                    const pointerAngle = Math.atan2(dy, dx);
                    const angleDelta = Math.atan2(
                        Math.sin(pointerAngle - view.gesture.pointerAngle),
                        Math.cos(pointerAngle - view.gesture.pointerAngle)
                    );

                    view.zoom = Math.max(0.5, Math.min(4, view.gesture.startZoom * distance / view.gesture.distance));
                    view.angle = ((view.gesture.startAngle + angleDelta * 180 / Math.PI) % 360 + 360) % 360;
                    const scale = getBaseScale(view.image, view.angle) * view.zoom;
                    const radians = view.angle * Math.PI / 180;
                    const transformedX = scale * (
                        Math.cos(radians) * view.gesture.anchorX - Math.sin(radians) * view.gesture.anchorY
                    );
                    const transformedY = scale * (
                        Math.sin(radians) * view.gesture.anchorX + Math.cos(radians) * view.gesture.anchorY
                    );
                    view.offsetX = midpoint.x - CROP_STAGE.width / 2 - transformedX;
                    view.offsetY = midpoint.y - CROP_STAGE.height / 2 - transformedY;
                    zoomInput.value = String(view.zoom);
                    zoomLabel.value = `${view.zoom.toFixed(1)}×`;
                    angleInput.value = String(Math.round(view.angle));
                    angleLabel.value = `${Math.round(view.angle)}°`;
                } else if (view.panPointerId === event.pointerId && view.panPoint) {
                    view.offsetX += point.x - view.panPoint.x;
                    view.offsetY += point.y - view.panPoint.y;
                    view.panPoint = point;
                }
                redraw();
            });
            const endGesture = event => {
                view.pointers.delete(event.pointerId);
                view.gesture = null;
                view.panPointerId = null;
                view.panPoint = null;
                if (view.pointers.size === 1) beginGesture();
            };
            canvas.addEventListener("pointerup", endGesture);
            canvas.addEventListener("pointercancel", endGesture);

            view.image = new Image();
            view.image.onload = () => {
                view.zoom = 1;
                view.offsetX = 0;
                view.offsetY = 0;
                redraw();
                if (cropButton) cropButton.disabled = false;
            };
            view.image.onerror = () => toast.error("เปิดรูปภาพนี้ไม่ได้ กรุณาเลือกรูปอื่น");
            view.image.src = imageUrl;
        },
        onClose() {
            URL.revokeObjectURL(imageUrl);
        }
    });
}

function getBaseScale(image, angle) {
    const radians = angle * Math.PI / 180;
    const cos = Math.abs(Math.cos(radians));
    const sin = Math.abs(Math.sin(radians));
    const rotatedWidth = cos * image.naturalWidth + sin * image.naturalHeight;
    const rotatedHeight = sin * image.naturalWidth + cos * image.naturalHeight;
    return Math.max(
        CROP_FRAME.width / rotatedWidth,
        CROP_FRAME.height / rotatedHeight
    );
}

function drawCropPreview(context, view) {
    context.clearRect(0, 0, CROP_STAGE.width, CROP_STAGE.height);
    context.fillStyle = "#0f172a";
    context.fillRect(0, 0, CROP_STAGE.width, CROP_STAGE.height);

    if (view.image?.complete && view.image.naturalWidth) {
        const scale = getBaseScale(view.image, view.angle) * view.zoom;
        context.save();
        context.translate(
            CROP_STAGE.width / 2 + view.offsetX,
            CROP_STAGE.height / 2 + view.offsetY
        );
        context.rotate(view.angle * Math.PI / 180);
        context.scale(scale, scale);
        context.drawImage(view.image, -view.image.naturalWidth / 2, -view.image.naturalHeight / 2);
        context.restore();
    }

    context.save();
    context.fillStyle = "rgba(0, 0, 0, 0.58)";
    context.beginPath();
    context.rect(0, 0, CROP_STAGE.width, CROP_STAGE.height);
    context.rect(CROP_FRAME.x, CROP_FRAME.y, CROP_FRAME.width, CROP_FRAME.height);
    context.fill("evenodd");
    context.strokeStyle = "#22c55e";
    context.lineWidth = 4;
    context.strokeRect(CROP_FRAME.x, CROP_FRAME.y, CROP_FRAME.width, CROP_FRAME.height);
    context.fillStyle = "#22c55e";
    context.font = "600 18px sans-serif";
    context.textAlign = "center";
    context.fillText("กรอบภาพที่จะส่งอ่านเลข", CROP_STAGE.width / 2, CROP_FRAME.y - 12);
    context.restore();
}

async function createCropAndRead(readingId, view) {
    if (!view.image?.complete || !view.image.naturalWidth) {
        toast.warning("กำลังเตรียมรูปภาพ กรุณารอสักครู่");
        return;
    }

    const outputScale = 1200 / CROP_FRAME.width;
    const output = document.createElement("canvas");
    output.width = 1200;
    output.height = Math.round(CROP_FRAME.height * outputScale);
    const context = output.getContext("2d");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, output.width, output.height);

    const scale = getBaseScale(view.image, view.angle) * view.zoom * outputScale;
    const radians = view.angle * Math.PI / 180;
    const centerX = CROP_STAGE.width / 2 + view.offsetX - CROP_FRAME.x;
    const centerY = CROP_STAGE.height / 2 + view.offsetY - CROP_FRAME.y;
    context.setTransform(
        scale * Math.cos(radians),
        scale * Math.sin(radians),
        -scale * Math.sin(radians),
        scale * Math.cos(radians),
        centerX * outputScale,
        centerY * outputScale
    );
    context.drawImage(view.image, -view.image.naturalWidth / 2, -view.image.naturalHeight / 2);

    const blob = await new Promise(resolve => output.toBlob(resolve, "image/jpeg", 0.95));
    if (!blob) {
        toast.error("ครอปรูปภาพไม่สำเร็จ กรุณาลองอีกครั้ง");
        return;
    }
    const croppedFile = new File([blob], `meter-cropped-${Date.now()}.jpg`, { type: "image/jpeg" });
    processImage(readingId, croppedFile);
}

async function processImage(readingId, file) {
    const validReadingId = normalizeReadingId(readingId);
    if (!validReadingId) {
        closeModal();
        toast.error("ไม่พบ ReadingID ที่ถูกต้อง กรุณาสร้างรายการจดมิเตอร์ของเดือนนี้ก่อน");
        return;
    }

    showLoadingDialog();
    try {
        const response = await uploadMeterImage(file, validReadingId);
        closeModal();
        showResultDialog(readingId, response.data);
    } catch (err) {
        closeModal();
        console.error(err);
        toast.error(err.message || "AI อ่านภาพไม่สำเร็จ");
    }
}

function showLoadingDialog() {
    openModal({
        title: "AI กำลังอ่านเลขมิเตอร์",
        size: "sm",
        bodyHtml: `
            <div style="text-align:center;padding:20px">
                <div class="spinner"></div>
                <p style="margin-top:15px">กรุณารอสักครู่...</p>
            </div>
        `
    });
}

function showResultDialog(readingId, result) {
    const confidence = Math.round((result.confidence ?? 0) * 100);
    const confidenceColor = confidence >= 95 ? "#16a34a" : confidence >= 80 ? "#f59e0b" : "#dc2626";
    const qualityText = { Good: "ดี", Normal: "พอใช้", Blur: "ภาพไม่ชัด" };

    openModal({
        title: "AI อ่านเลขมิเตอร์",
        bodyHtml: `
            <div style="text-align:center;padding:10px">
                <div style="font-size:15px;color:#64748b;margin-bottom:10px">AI วิเคราะห์ภาพเสร็จแล้ว</div>
                <div style="font-size:54px;font-weight:700;color:#2563eb;margin-bottom:8px">${result.meterReading}</div>
                <div style="font-size:15px;color:${confidenceColor};font-weight:600;margin-bottom:8px">ความมั่นใจ ${confidence}%</div>
                <div style="font-size:14px;color:#64748b">คุณภาพรูป : ${qualityText[result.imageQuality] || "ไม่ระบุ"}</div>
                ${result.requiresRetake ? `<div style="margin-top:15px;color:#dc2626;font-weight:600">⚠ แนะนำให้ถ่ายใหม่</div>` : ""}
            </div>
        `,
        buttons: [
            {
                label: "ถ่ายใหม่",
                className: "btn-outline",
                closeOnClick: false,
                onClick: () => openCameraDialog(readingId)
            },
            {
                label: "ใช้ตัวเลขนี้",
                className: "btn-primary",
                onClick() { applyReading(readingId, result.meterReading); }
            }
        ]
    });
}

function applyReading(readingId, value) {
    const input = document.querySelector(`.current-reading[data-id="${readingId}"]`);
    if (!input) return;
    input.value = value;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    toast.success("นำค่าจาก AI มาใช้แล้ว");
}

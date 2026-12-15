/**
 * Face check (dev only): a local video file stands in for the camera, so the
 * engine can be checked on a real face without one (B1).
 *
 * - Live: getUserMedia returns the file's stream, so "Probátelos" runs the real
 *   widget on it (add ?debug=1 for the diagnostics).
 * - Analizar: steps through every frame and compares, per frame, the head pose
 *   from MediaPipe's matrix with the spike's three-landmark pose, and the ways
 *   of measuring the pupils' drop below the nose bridge (ADR-039).
 *   Results go to the page and to window.__faceCheck.
 */
import * as THREE from 'three';
import { CFG, IRIS, LM } from '../src/engine/constants';
import { toPixels, toV, median, type Points } from '../src/engine/helpers';
import { getFaceLandmarker } from '../src/engine/mediapipe';
import { landmarkPose, matrixPose, poseAngles, poseAxes } from '../src/engine/pose';

const fileInput = document.getElementById('file') as HTMLInputElement;
const analyzeBtn = document.getElementById('analyze') as HTMLButtonElement;
const clip = document.getElementById('clip') as HTMLVideoElement;
const out = document.getElementById('out')!;

// The widget asks for the camera only when the modal opens; by then a file is loaded
const devices = (navigator.mediaDevices ?? {}) as MediaDevices;
if (!navigator.mediaDevices) Object.defineProperty(navigator, 'mediaDevices', { value: devices });
devices.getUserMedia = async () => {
    if (!clip.src) throw new DOMException('No file chosen', 'NotFoundError');
    await clip.play();
    return (clip as HTMLVideoElement & { captureStream(): MediaStream }).captureStream();
};

fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    clip.src = URL.createObjectURL(file);
    await clip.play();
    analyzeBtn.disabled = false;
    out.textContent = `${file.name}: ${clip.videoWidth}×${clip.videoHeight}, ${clip.duration.toFixed(1)} s`;
});

analyzeBtn.addEventListener('click', () => { analyze().catch((e) => { out.textContent = String(e); }); });

export interface FrameStats {
    t: number;
    irisPx: number;
    matrix: { yaw: number; pitch: number };
    landmarks: { yaw: number; pitch: number };
    // landmark pose → matrix pose, as XYZ Euler angles (deg): x is the pitch offset
    diff: { x: number; y: number; z: number };
    // pupils below landmark 168, mm
    drop3dMatrix: number;
    drop3dLandmarks: number;
    drop2dMatrix: number;
    translation: number[];
}

async function analyze(): Promise<void> {
    analyzeBtn.disabled = true;
    clip.pause();
    const landmarker = await getFaceLandmarker();
    const step = 1 / 30;
    const frames: FrameStats[] = [];
    const qInv = new THREE.Quaternion();
    for (let t = 0; t < clip.duration; t += step) {
        clip.currentTime = t;
        await new Promise((r) => clip.addEventListener('seeked', r, { once: true }));
        const res = landmarker.detectForVideo(clip, performance.now());
        const lm = res.faceLandmarks?.[0];
        const mx = res.facialTransformationMatrixes?.[0];
        if (!lm || !mx) continue;
        const pts = toPixels(lm, clip);
        const qm = matrixPose(mx.data);
        const ql = landmarkPose(pts);
        const am = poseAngles(qm);
        const al = poseAngles(ql);
        const rel = qInv.copy(ql).invert().multiply(qm);
        const e = new THREE.Euler().setFromQuaternion(rel, 'XYZ');
        const irisPx = irisDiameterPx(pts);
        const pxPerMm = irisPx / CFG.irisDiameterMm;
        const nose = toV(pts, LM.noseBridge);
        const pupils = toV(pts, IRIS.leftCenter).add(toV(pts, IRIS.rightCenter)).multiplyScalar(0.5);
        const d = pupils.sub(nose);
        const downM = poseAxes(qm).down;
        const downL = poseAxes(ql).down;
        const down2d = new THREE.Vector3(downM.x, downM.y, 0).normalize();
        frames.push({
            t,
            irisPx,
            matrix: { yaw: am.yawDeg, pitch: am.pitchDeg },
            landmarks: { yaw: al.yawDeg, pitch: al.pitchDeg },
            diff: { x: deg(e.x), y: deg(e.y), z: deg(e.z) },
            drop3dMatrix: d.dot(downM) / pxPerMm,
            drop3dLandmarks: d.dot(downL) / pxPerMm,
            drop2dMatrix: new THREE.Vector3(d.x, d.y, 0).dot(down2d) / pxPerMm,
            translation: [mx.data[12], mx.data[13], mx.data[14]]
        });
    }
    (window as unknown as { __faceCheck: FrameStats[] }).__faceCheck = frames;
    out.textContent = summary(frames);
    analyzeBtn.disabled = false;
}

/**
 * Deterministic stills of the real engine on the clip, for before/after sheets:
 * the engine runs on the paused file itself, and each time is tracked a few
 * times over so the smoothing settles; every frame before it is tracked once, as
 * in playback. Calls the engine's private per-frame step, which is fine for a dev
 * page. Returns a contact sheet canvas (2 columns) appended to the page.
 */
async function renderStills(times: number[], frameId: string, crop = { x: 0.1, y: 0.25, w: 0.8, h: 0.4 }): Promise<HTMLCanvasElement> {
    const { TryOnEngine } = await import('../src/engine/engine');
    clip.pause();
    const box = document.createElement('div');
    box.style.cssText = 'width:480px';
    document.body.appendChild(box);
    const engine = new TryOnEngine({ modelsBaseUrl: new URL('/models-dev/', location.href).href });
    await engine.selectFrame(frameId).catch(() => {});
    await engine.start(clip, box);
    await engine.selectFrame(frameId);
    const e = engine as unknown as { session: unknown; renderPrediction(s: unknown): void };
    const step = async (t: number, repeats: number) => {
        clip.currentTime = t;
        await new Promise((r) => clip.addEventListener('seeked', r, { once: true }));
        for (let i = 0; i < repeats; i++) e.renderPrediction(e.session);
        if (repeats > 1) log.push(`${t.toFixed(2)} face=${engine.faceVisible} ${JSON.stringify(engine.getDebugInfo()?.pxPerMm?.toFixed(2))}`);
    };
    const log: string[] = [];
    (window as unknown as { __renderLog: string[] }).__renderLog = log;
    // Walk every frame up to each still: a jump makes MediaPipe lose the face, and the
    // engine then resets the iris ruler, as it does on a real camera
    let walked = 0;
    const walkTo = async (t: number) => {
        for (; walked < t; walked += 1 / 30) await step(walked, 1);
    };

    const canvas = engine.canvas!;
    const tileW = 500;
    const tileH = Math.round(tileW * (crop.h * canvas.height) / (crop.w * canvas.width));
    const sheet = document.createElement('canvas');
    sheet.width = tileW * 2;
    sheet.height = tileH * Math.ceil(times.length / 2);
    const g = sheet.getContext('2d')!;
    for (const [i, t] of times.entries()) {
        await walkTo(t);
        await step(t, 10);
        g.drawImage(canvas, crop.x * canvas.width, crop.y * canvas.height, crop.w * canvas.width, crop.h * canvas.height,
            (i % 2) * tileW, Math.floor(i / 2) * tileH, tileW, tileH);
        g.fillStyle = '#000a';
        g.fillRect((i % 2) * tileW, Math.floor(i / 2) * tileH, 150, 20);
        g.fillStyle = '#fff';
        g.fillText(`${frameId} · ${t.toFixed(1)} s`, (i % 2) * tileW + 4, Math.floor(i / 2) * tileH + 14);
    }
    engine.stop();
    box.remove();
    sheet.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483647;border:2px solid red';
    document.getElementById('sheet')?.remove();
    sheet.id = 'sheet';
    document.body.appendChild(sheet);
    return sheet;
}
(window as unknown as { __faceRender: typeof renderStills }).__faceRender = renderStills;

function summary(frames: FrameStats[]): string {
    const frontal = frames.filter((f) => Math.abs(f.matrix.yaw) < 10 && Math.abs(f.matrix.pitch) < 10);
    const med = (list: FrameStats[], pick: (f: FrameStats) => number) => median(list.map(pick), NaN).toFixed(1);
    const rows = [
        `frames with a face: ${frames.length}, frontal (|yaw|, |pitch| < 10° by the matrix): ${frontal.length}`,
        `median pitch offset landmarks→matrix: all ${med(frames, (f) => f.diff.x)}°, frontal ${med(frontal, (f) => f.diff.x)}°`,
        `median yaw / roll offset: ${med(frames, (f) => f.diff.y)}° / ${med(frames, (f) => f.diff.z)}°`,
        `pupil drop (mm) frontal: 3D matrix ${med(frontal, (f) => f.drop3dMatrix)}, 3D landmarks ${med(frontal, (f) => f.drop3dLandmarks)}, 2D matrix ${med(frontal, (f) => f.drop2dMatrix)}`,
        '',
        '    t  iris | yaw m  yaw l | pit m  pit l | dX    dY    dZ   | drop 3Dm 3Dl 2Dm',
        ...frames.filter((_, i) => i % 5 === 0).map((f) =>
            `${f.t.toFixed(2).padStart(5)} ${f.irisPx.toFixed(0).padStart(4)} | ${n(f.matrix.yaw)} ${n(f.landmarks.yaw)} | ${n(f.matrix.pitch)} ${n(f.landmarks.pitch)} | ` +
            `${n(f.diff.x)} ${n(f.diff.y)} ${n(f.diff.z)} | ${n(f.drop3dMatrix)} ${n(f.drop3dLandmarks)} ${n(f.drop2dMatrix)}`)
    ];
    return rows.join('\n');
}

function n(v: number): string {
    return v.toFixed(1).padStart(6);
}

function deg(rad: number): number {
    return rad * 180 / Math.PI;
}

function irisDiameterPx(pts: Points): number {
    const d = (a: number, b: number) => toV(pts, a).distanceTo(toV(pts, b));
    return (d(IRIS.leftRight, IRIS.leftLeft) + d(IRIS.leftTop, IRIS.leftBottom) +
            d(IRIS.rightRight, IRIS.rightLeft) + d(IRIS.rightTop, IRIS.rightBottom)) / 4;
}

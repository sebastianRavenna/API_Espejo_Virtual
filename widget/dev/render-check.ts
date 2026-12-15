/**
 * Render check (dev only): draws each frame of FRAMES with fixed poses over a
 * drawn face, with the same scene, lights, environment and materials as the
 * engine, and lays the results out as one contact sheet. No camera and no
 * MediaPipe, so two runs of the same code give the same image: it is the
 * before/after reference for engine changes (P-17 and later).
 *
 * Query: ?scale=<px per mm> (default 3), ?yaw=<degrees> (turned pose, default 35),
 * ?env=synthetic (skip the panorama), ?frames=<id,id> (subset).
 */
import * as THREE from 'three';
import { CFG } from '../src/engine/constants';
import { FRAMES, loadGlasses } from '../src/engine/frames';
import { loadPanorama, panoramaEnvironment } from '../src/engine/env';
import { createHeadOccluder } from '../src/engine/occluder';
import { createCamera, createVideoBackground, createLights, createRenderer, createScreenEnvironment } from '../src/engine/scene';

const W = 1280;
const H = 720;
const TILE_W = 640;
const TILE_H = 320;
const BRIDGE_PX = { x: W / 2, y: 330 };   // the drawn face's nose-bridge landmark
const PUPIL_DROP_MM = 4;                    // the drawn pupils sit this far below it

const params = new URLSearchParams(location.search);
const pxPerMm = Number(params.get('scale') ?? 3);
const yawDeg = Number(params.get('yaw') ?? 35);
const useSynthetic = params.get('env') === 'synthetic';
const only = params.get('frames')?.split(',');

const POSES = [
    { label: 'frente', yaw: 0 },
    { label: `girado ${yawDeg}°`, yaw: yawDeg }
];

const status = document.getElementById('status')!;

async function run(): Promise<void> {
    const face = drawFace();
    // The engine only reads videoWidth/videoHeight and uses the element as a texture image
    const fakeVideo = Object.assign(face, { videoWidth: W, videoHeight: H }) as unknown as HTMLVideoElement;

    const camera = createCamera(fakeVideo);
    const { bg, sprite } = createVideoBackground(fakeVideo, camera);
    bg.needsUpdate = true;
    const renderer = createRenderer(fakeVideo);
    renderer.setPixelRatio(1);                 // same pixels on every machine
    renderer.setSize(W, H, false);

    const scene = new THREE.Scene();
    scene.add(sprite);
    createLights().forEach((light) => scene.add(light));
    scene.environment = createScreenEnvironment(renderer, CFG.screenLight);
    if (!useSynthetic) {
        const modelsBase = new URL('/models-dev/', location.href).href;
        const texture = await loadPanorama(new URL(CFG.environment.file, modelsBase).href, CFG.environment.yawTurns);
        scene.environment = panoramaEnvironment(renderer, texture);
    }

    const frames = FRAMES.filter((f) => !only || only.includes(f.id));
    const sheet = document.createElement('canvas');
    sheet.width = TILE_W * POSES.length;
    sheet.height = TILE_H * frames.length + 28;
    const ctx = sheet.getContext('2d')!;
    ctx.fillStyle = '#111';
    ctx.fillRect(0, 0, sheet.width, sheet.height);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = '#ddd';
    ctx.fillText(`three r${THREE.REVISION} · ${pxPerMm} px/mm · entorno ${useSynthetic ? 'sintético' : 'Lebombo'}`, 8, 20);
    document.getElementById('sheet')!.appendChild(sheet);

    const pitch = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -CFG.pitchCorrectionDeg * Math.PI / 180);
    const look = { fade: CFG.templeFade, reflect: CFG.lensReflect, envIntensity: CFG.envIntensity };
    const modelsBase = new URL('/models-dev/', location.href).href;

    for (let row = 0; row < frames.length; row++) {
        const spec = frames[row];
        status.textContent = `rendering ${spec.id}…`;
        const glasses = await loadGlasses(spec, modelsBase, look);
        glasses.add(createHeadOccluder(CFG.headOccluder));
        scene.add(glasses);

        for (let col = 0; col < POSES.length; col++) {
            // Same frame as the engine: a frontal face gives the identity basis
            // (after its Z flip), then the pitch correction; the turn is around Y
            const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), POSES[col].yaw * Math.PI / 180);
            glasses.quaternion.copy(yaw).multiply(pitch);
            // Same height rule as the engine (ADR-039): lenses' centre just below the pupils
            const dropMm = PUPIL_DROP_MM + glasses.userData.lensCenterYMm + CFG.pupilAboveLensCenterMm;
            glasses.position.set(-BRIDGE_PX.x, -(BRIDGE_PX.y + dropMm * pxPerMm), CFG.bridgeGapMm * pxPerMm);
            glasses.scale.setScalar(pxPerMm);
            glasses.updateMatrixWorld(true);
            renderer.render(scene, camera);

            const x = col * TILE_W;
            const y = 28 + row * TILE_H;
            ctx.drawImage(renderer.domElement, (W - TILE_W) / 2, BRIDGE_PX.y - TILE_H / 2 + 10, TILE_W, TILE_H, x, y, TILE_W, TILE_H);
            ctx.fillStyle = '#000a';
            ctx.fillRect(x, y, 220, 22);
            ctx.fillStyle = '#fff';
            ctx.fillText(`${spec.name} · ${POSES[col].label}`, x + 6, y + 16);
        }
        scene.remove(glasses);
    }

    status.textContent = 'done';
    document.title = 'done';
    (window as unknown as { __renderCheck: string }).__renderCheck = 'done';
}

/** A plain drawn face with eyes where the lenses sit, to judge lens transparency and tint. */
function drawFace(): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d')!;

    const wall = g.createLinearGradient(0, 0, 0, H);
    wall.addColorStop(0, '#8a9bb0');
    wall.addColorStop(1, '#4b5566');
    g.fillStyle = wall;
    g.fillRect(0, 0, W, H);
    // Vertical stripes behind the head show how much the lenses let through
    for (let x = 0; x < W; x += 80) {
        g.fillStyle = (x / 80) % 2 ? '#ffffff22' : '#00000022';
        g.fillRect(x, 0, 40, H);
    }

    const mm = pxPerMm;
    const cx = BRIDGE_PX.x;
    const cy = BRIDGE_PX.y;
    g.fillStyle = '#d9a98c';
    g.beginPath();
    g.ellipse(cx, cy + 25 * mm, 72 * mm, 100 * mm, 0, 0, Math.PI * 2);
    g.fill();

    for (const side of [-1, 1]) {
        const ex = cx + side * 31 * mm;
        const ey = cy + PUPIL_DROP_MM * mm;
        g.fillStyle = '#f4f1ec';
        g.beginPath();
        g.ellipse(ex, ey, 14 * mm, 6.5 * mm, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#5a7d4a';
        g.beginPath();
        g.arc(ex, ey, 5.85 * mm, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#111';
        g.beginPath();
        g.arc(ex, ey, 2.2 * mm, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#4a3326';
        g.fillRect(ex - 15 * mm, cy - 12 * mm, 30 * mm, 3 * mm);
    }
    // Nose and mouth
    g.strokeStyle = '#b9876c';
    g.lineWidth = 2 * mm;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx - 5 * mm, cy + 40 * mm);
    g.lineTo(cx + 4 * mm, cy + 42 * mm);
    g.stroke();
    g.fillStyle = '#a5554a';
    g.fillRect(cx - 20 * mm, cy + 60 * mm, 40 * mm, 4 * mm);
    return c;
}

run().catch((err) => {
    console.error('[render-check]', err);
    status.textContent = `error: ${err}`;
    document.title = 'error';
});

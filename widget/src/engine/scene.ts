import * as THREE from 'three';
import { CFG } from './constants';

// Internal render width; the canvas is scaled with CSS to fit the modal
const CANVAS_WIDTH = 960;

/**
 * Camera focal length in video pixels, from the assumed field of view across the
 * image's long side (CFG.cameraFovDeg). Shared by the perspective camera and the
 * PD's distance estimate.
 */
export function focalLengthPx(videoWidth: number, videoHeight: number): number {
    return (Math.max(videoWidth, videoHeight) / 2) / Math.tan(CFG.cameraFovDeg * Math.PI / 360);
}

/**
 * Perspective camera over the video, in video pixels (B1). The scene keeps
 * MediaPipe's pixel coordinates (toV): the plane z = 0 fills the view exactly, one
 * unit per video pixel, and the camera sits one focal length in front of it, so
 * whatever lies behind that plane shrinks like it does through a real lens.
 * The engine puts the nose-bridge landmark on that plane, so the iris scale
 * (ADR-025) holds there and the temples get smaller towards the back.
 */
export function createCamera(video: HTMLVideoElement): THREE.PerspectiveCamera {
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const f = focalLengthPx(vw, vh);
    const fovY = 2 * Math.atan((vh / 2) / f) * 180 / Math.PI;
    const cam = new THREE.PerspectiveCamera(fovY, vw / vh, f * 0.05, f * 20);
    cam.position.set(-vw / 2, -vh / 2, f);
    cam.userData.focalPx = f;
    return cam;
}

/**
 * Move a point given in landmark space (x, y as seen in the video; z relative to
 * the plane z = 0) along its camera ray, so that it still lands on the same video
 * pixel once drawn in perspective.
 */
export function toCameraRay(p: THREE.Vector3, camera: THREE.PerspectiveCamera): THREE.Vector3 {
    const f: number = camera.userData.focalPx;
    const k = (f - p.z) / f;
    p.x = camera.position.x + (p.x - camera.position.x) * k;
    p.y = camera.position.y + (p.y - camera.position.y) * k;
    return p;
}

/** Create the video background sprite and its texture. */
export function createVideoBackground(video: HTMLVideoElement, camera: THREE.Camera): { bg: THREE.Texture; sprite: THREE.Sprite } {
    const vw = video.videoWidth;
    const vh = video.videoHeight;

    // VideoTexture, not a plain Texture: since r152 an sRGB texture is uploaded as
    // SRGB8_ALPHA8, and Chrome cannot copy a <video> into that format (the camera
    // shows black). VideoTexture uploads it as is and decodes sRGB in the shader.
    const bg = new THREE.VideoTexture(video);
    bg.colorSpace = THREE.SRGBColorSpace;  // camera frames are sRGB; without this the output conversion brightens them twice
    bg.minFilter = THREE.LinearFilter;

    // Double-sided basic material (as upstream): the sprite is mirrored with a negative
    // scale, so with the default front side it would face away and not be drawn
    const material = new THREE.MeshBasicMaterial({ map: bg, depthWrite: false, side: THREE.DoubleSide });
    material.toneMapped = false;  // keep the camera image as is; tone mapping is for the 3D model only
    const sprite = new THREE.Sprite(material as unknown as THREE.SpriteMaterial);
    sprite.center.set(0.5, 0.5);
    sprite.scale.set(-vw, vh, 1);
    sprite.position.copy(camera.position);
    sprite.position.z = 0;

    return { bg, sprite };
}

/**
 * Colour given as linear RGB. three 0.113 used hex colours as they were; since
 * r152 a hex colour is read as sRGB and converted to linear, which would darken
 * the tinted lights and the synthetic room, so these keep their 0.113 values.
 */
function linear(hex: number): THREE.Color {
    return new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace);
}

/** Create the scene lighting (key, fill, rim, accent, ambient). */
export function createLights(): THREE.Light[] {
    // Key light — main illumination from upper front
    const key = new THREE.DirectionalLight(0xffffff, 1.2);
    key.position.set(0, 120, 250);

    // Fill light — softer, from left side to reduce harsh shadows
    const fill = new THREE.DirectionalLight(linear(0xeef0ff), 0.5);
    fill.position.set(-100, 40, 120);

    // Rim light — back-lighting for edge highlights on frame
    const rim = new THREE.DirectionalLight(0xffffff, 0.4);
    rim.position.set(60, 80, -100);

    // Top accent — helps clearcoat reflections on brow line
    const topAccent = new THREE.DirectionalLight(0xffffff, 0.25);
    topAccent.position.set(0, 200, 50);

    // Ambient — hemisphere for natural outdoor feel
    const amb = new THREE.HemisphereLight(0xffffff, linear(0x444466), 0.5);

    return [key, fill, rim, topAccent, amb];
}

/**
 * Environment map for reflections on frames and lenses: a dim room with a bright
 * rectangle in front of the face, like the screen the person is looking at.
 * Without it the environment is black, metals look dull and lenses reflect nothing.
 * The face looks towards +Z in this scene (towards the camera).
 */
export function createScreenEnvironment(renderer: THREE.WebGLRenderer, screenLight: number): THREE.Texture {
    const env = new THREE.Scene();
    env.background = linear(0x26262c);            // dim room

    const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(1.6, 1.0),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1).multiplyScalar(screenLight), side: THREE.DoubleSide })
    );
    screen.position.set(0, 0.15, 2);              // in front of the face, slightly above eye level
    env.add(screen);

    const ceiling = new THREE.Mesh(
        new THREE.PlaneGeometry(4, 4),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1).multiplyScalar(0.5), side: THREE.DoubleSide })
    );
    ceiling.position.set(0, 2.5, 0);
    ceiling.rotation.x = Math.PI / 2;
    env.add(ceiling);

    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileCubemapShader();
    const texture = pmrem.fromScene(env, 0.04).texture;
    pmrem.dispose();
    return texture;
}

/** Create the WebGL renderer; CSS sizes the canvas, so the inline style is not set. */
export function createRenderer(video: HTMLVideoElement): THREE.WebGLRenderer {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    r.setSize(CANVAS_WIDTH, CANVAS_WIDTH * video.videoHeight / video.videoWidth, false);
    // Physically based light units are the only mode since r165 (0.113 needed
    // physicallyCorrectLights = true for the same intensities)
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = CFG.toneMappingExposure;
    r.outputColorSpace = THREE.SRGBColorSpace;
    return r;
}

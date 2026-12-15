/**
 * Head orientation for the glasses (B1).
 *
 * The scene is the video in pixels, mirrored like a selfie: world = (−u, −v, −z)
 * of MediaPipe's image coordinates (see toV). A frontal face gives the identity
 * rotation, so the glasses model (ADR-015: X to the temple, Y up, Z forward)
 * needs no extra flip.
 */
import * as THREE from 'three';
import { LM } from './constants';
import { eyeMid, toV, type Points } from './helpers';

const m4 = new THREE.Matrix4();
const pos = new THREE.Vector3();
const scl = new THREE.Vector3();

/**
 * Orientation from MediaPipe's facial transformation matrix (4×4, column-major):
 * the rotation of its canonical face model, fitted to all the landmarks, in camera
 * space (x right, y up, z towards the viewer). The scene mirrors x, so the
 * rotation is conjugated by diag(−1, 1, 1): pitch stays, yaw and roll flip.
 */
export function matrixPose(data: ArrayLike<number>, out = new THREE.Quaternion()): THREE.Quaternion {
    m4.fromArray(data as number[]);
    m4.decompose(pos, out, scl);
    return out.set(out.x, -out.y, -out.z, out.w).normalize();
}

/**
 * Orientation from three landmark pairs (the spike's method, kept as a fallback
 * for a frame without a matrix): the eye line and the forehead–chin line, which
 * leans back compared with the head (it needed a 7° correction on its own).
 */
export function landmarkPose(pts: Points, out = new THREE.Quaternion()): THREE.Quaternion {
    const lEye = eyeMid(pts, LM.leftEyeInner, LM.leftEyeOuter);
    const rEye = eyeMid(pts, LM.rightEyeInner, LM.rightEyeOuter);
    const xAxis = rEye.sub(lEye).normalize();
    const yRaw = toV(pts, LM.forehead).sub(toV(pts, LM.chin)).normalize();
    const zAxis = xAxis.clone().cross(yRaw).normalize();
    if (zAxis.z < 0) zAxis.negate();
    const yAxis = zAxis.clone().cross(xAxis).normalize();
    // The basis points X across the image and Y down the face; turning it half a
    // turn around Z gives the model's X to the temple and Y up
    out.setFromRotationMatrix(m4.makeBasis(xAxis.negate(), yAxis.negate(), zAxis));
    return out;
}

export interface PoseAxes {
    across: THREE.Vector3;   // along the eye line (−model X)
    down: THREE.Vector3;     // down the face (−model Y)
    forward: THREE.Vector3;  // out of the face (model Z)
}

/** The face's axes in the scene for a pose, as unit vectors. */
export function poseAxes(q: THREE.Quaternion): PoseAxes {
    return {
        across: new THREE.Vector3(-1, 0, 0).applyQuaternion(q),
        down: new THREE.Vector3(0, -1, 0).applyQuaternion(q),
        forward: new THREE.Vector3(0, 0, 1).applyQuaternion(q)
    };
}

/** Head turn (yaw) and nod (pitch) in degrees, 0 when the face looks along the camera axis. */
export function poseAngles(q: THREE.Quaternion): { yawDeg: number; pitchDeg: number } {
    const f = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
    return {
        yawDeg: Math.atan2(f.x, f.z) * 180 / Math.PI,
        pitchDeg: Math.atan2(f.y, Math.hypot(f.x, f.z)) * 180 / Math.PI
    };
}

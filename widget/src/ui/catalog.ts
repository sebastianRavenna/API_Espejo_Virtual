/**
 * What the UI shows about each frame beyond what the engine needs to draw it.
 * Until /v1/catalog exists (Fase 1) it lives here, next to the built-in
 * FRAMES of the engine; then it comes from `frames` (ADR-034, P-16).
 *   aiGenerated — the 3D model was generated with AI from photos: shows the
 *                 "Modelo 3D generado con IA a partir de fotos" legend (P-16)
 *   productUrl  — product page in the shop; "Ver producto" only shows with one
 */
import { FRAMES, type FrameSpec } from '../engine/frames';

export interface CatalogFrame {
    id: string;
    name: string;
    kind: FrameSpec['kind'];
    aiGenerated: boolean;
    productUrl: string | null;
}

// Dev placeholders: the spike has no shop behind it, so the product links
// point back to the dev page with the frame in the hash.
const EXTRA: Record<string, { aiGenerated?: boolean; productUrl?: string }> = {
    sun: { productUrl: '#producto-sun' },
    acetate: { productUrl: '#producto-acetate' },
    metal: {},
    'hy-acetate': { aiGenerated: true, productUrl: '#producto-hy-acetate' },
    'hy-metal': { aiGenerated: true },
    'hy-sun': { aiGenerated: true, productUrl: '#producto-hy-sun' }
};

export const CATALOG: CatalogFrame[] = FRAMES.map((f) => ({
    id: f.id,
    name: f.name,
    kind: f.kind,
    aiGenerated: !!EXTRA[f.id]?.aiGenerated,
    productUrl: EXTRA[f.id]?.productUrl ?? null
}));

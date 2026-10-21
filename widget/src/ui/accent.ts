/**
 * The shop's brand colour (ADR-031) turned into the CSS variables the widget
 * uses. Ported from the Claude Design file (design/Widget - Pantallas.dc.html):
 *   --acc         fill of the launcher and the main action
 *   --on          text on the accent: white or black, whichever contrasts more
 *   --line        selected frame, progress bars: the accent lightened until it
 *                 reaches 3:1 against the modal background
 *   --glow        soft halo around --line
 *   --acc-border  hairline when the fill gets lost against the modal (black)
 * plus the launcher's hover / pressed fills and its edge and focus ring, which
 * depend on the page behind it.
 */
type Rgb = [number, number, number];

export const DEFAULT_ACCENT = '#1a5fb4';

const MODAL_BG: Rgb = [18, 19, 23];
const WHITE: Rgb = [255, 255, 255];
const INK: Rgb = [17, 17, 17];

export function parseHex(value: string | undefined): Rgb | null {
    const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec((value ?? '').trim());
    if (!m) return null;
    let h = m[1];
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const n = parseInt(h, 16);
    return [n >> 16 & 255, n >> 8 & 255, n & 255];
}

function luminance(c: Rgb): number {
    const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
}

function contrast(a: Rgb, b: Rgb): number {
    const x = luminance(a), y = luminance(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const mix = (a: Rgb, b: Rgb, t: number): Rgb => a.map((v, i) => Math.round(v + (b[i] - v) * t)) as Rgb;
const hex = (c: Rgb) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');

/** CSS custom properties for the accent; `pageIsDark` is the surface behind the launcher. */
export function accentVars(color: string | undefined, pageIsDark: boolean): Record<string, string> {
    const acc = parseHex(color) ?? parseHex(DEFAULT_ACCENT) as Rgb;

    let line = acc, t = 0;
    while (contrast(line, MODAL_BG) < 3.2 && t < 1) { t += 0.05; line = mix(acc, WHITE, t); }

    const surface: Rgb = pageIsDark ? [22, 23, 26] : WHITE;
    const toward = luminance(acc) < 0.03 ? WHITE : [0, 0, 0] as Rgb;
    const edge = contrast(acc, surface) < 1.8
        ? (pageIsDark ? 'inset 0 0 0 1px rgba(255,255,255,.28)' : 'inset 0 0 0 1px rgba(0,0,0,.16)')
        : 'inset 0 0 0 0 transparent';

    return {
        '--acc': hex(acc),
        '--on': contrast(acc, WHITE) >= contrast(acc, INK) ? '#ffffff' : '#111111',
        '--line': hex(line),
        '--glow': `rgba(${line.join(',')},.28)`,
        '--acc-border': contrast(acc, MODAL_BG) < 1.6 ? 'rgba(255,255,255,.3)' : 'transparent',
        '--launch-hover': hex(mix(acc, toward, 0.14)),
        '--launch-press': hex(mix(acc, toward, 0.24)),
        '--launch-edge': edge,
        '--launch-lift': pageIsDark ? '0 0 0 0 transparent' : '0 1px 2px rgba(0,0,0,.12)',
        '--launch-ring': `0 0 0 3px ${hex(surface)}, 0 0 0 5px ${pageIsDark ? '#ffffff' : '#111111'}`
    };
}

/** Whether the page behind `el` is dark: the first opaque background up the tree. */
export function isOnDarkSurface(el: Element): boolean {
    for (let node: Element | null = el.parentElement; node; node = node.parentElement) {
        const m = /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s/]+([\d.]+))?/.exec(getComputedStyle(node).backgroundColor);
        if (m && (m[4] === undefined || parseFloat(m[4]) > 0.5)) return luminance([+m[1], +m[2], +m[3]]) < 0.2;
    }
    return false;
}

/**
 * Widget UI: a launcher button that opens the try-on in a modal (ADR-029).
 * Everything lives in a Shadow DOM so the shop's site and the widget cannot
 * break each other's styles. The camera is requested only when the camera
 * view is open and is switched off when it closes.
 *
 * The look follows the Claude Design file (design/Widget - Pantallas.dc.html,
 * ADR-030) and the product rules of docs/09-brief-widget.md, section 6.
 * The modal carries data-screen / data-pd / data-photo and the CSS shows the
 * pieces of each state; render*() methods fill the dynamic parts.
 */
import { TryOnEngine, type PdResult, type PdStatus, type DebugInfo } from '../engine/engine';
import { type TempleFade, type LensReflect } from '../engine/frames';
import { CFG } from '../engine/constants';
import { CATALOG, type CatalogFrame } from './catalog';
import { accentVars, isOnDarkSurface } from './accent';
import { ICONS } from './icons';
import css from './styles.css?inline';

const CARD_WIDTH_MM = 85.6;  // ISO/IEC 7810 ID-1 card (SUBE, debit, DNI)
const BRAND = 'Espejo Virtual';  // provisional until the trade name is chosen (P-03, ADR-032)
const NO_FACE_DELAY_MS = 1500;   // grace before the "no face" hint, so a blink of tracking does not flash it

// What to tell the person while the PD is being measured, by engine status
const PD_HINTS: Record<PdStatus, string> = {
    ok: 'Midiendo… quedate quieto mirando a la cámara.',
    noface: 'No vemos tu cara. Ponete frente a la cámara.',
    far: 'Acercate más a la cámara.',
    turned: 'Mirá derecho a la cámara, con la cara de frente.'
};

const LOADING_STEPS = ['Abriendo la cámara', 'Preparando el probador', 'Cargando el seguimiento de la cara'];

type ErrorKind = 'permission' | 'nocamera' | 'general';
const ERRORS: Record<ErrorKind, { icon: string; message: string; primary: 'retry' | 'view3d'; secondary?: 'view3d' }> = {
    permission: { icon: ICONS.cameraoff, message: 'Para probarte los anteojos necesitamos permiso para usar la cámara. Habilitalo en el navegador y tocá Reintentar.', primary: 'retry', secondary: 'view3d' },
    nocamera: { icon: ICONS.cameraoff, message: 'No encontramos una cámara en este dispositivo.', primary: 'view3d' },
    general: { icon: ICONS.alert, message: 'No pudimos iniciar el probador. Revisá tu conexión y tocá Reintentar.', primary: 'retry' }
};
const ERROR_BUTTON_LABEL = { retry: 'Reintentar', view3d: 'Ver en 3D' };

type Platform = 'desktop' | 'iphone' | 'android';
const PLATFORM_LABEL: Record<Platform, string> = { desktop: 'Computadora', iphone: 'iPhone (Safari)', android: 'Android (Chrome)' };
const PERMISSION_HELP: Record<Platform, string[]> = {
    desktop: ['Hacé clic en el ícono que está a la izquierda de la dirección del sitio.', 'En Cámara, elegí “Permitir”.', 'Volvé acá y tocá Reintentar.'],
    iphone: ['Tocá “aA” a la izquierda de la dirección del sitio.', 'Elegí “Configuración del sitio web” y, en Cámara, “Permitir”.', 'Volvé acá y tocá Reintentar.'],
    android: ['Tocá el ícono que está a la izquierda de la dirección del sitio.', 'Entrá en “Permisos” y activá Cámara.', 'Volvé acá y tocá Reintentar.']
};

type Filter = 'all' | CatalogFrame['kind'];
const FILTERS: [Filter, string][] = [['all', 'Todos'], ['sun', 'Sol'], ['reading', 'Receta']];

// Action bar: secondaries on the left, the main action (accent) on the right.
// Today two; Talle, Tinte, Compartir and Agregar al carrito join later (brief §5),
// with a "Más" menu past four secondaries on desktop and three on phones.
const SECONDARY_ACTIONS = [{ id: 'pd', label: 'Medir DP', icon: ICONS.pd }];
const PRIMARY_ACTION = { id: 'photo', label: 'Foto', icon: ICONS.photo };

type Screen = 'loading' | 'active' | 'view3d' | 'error';
type PdView =
    | { phase: 'live'; progress: number; status: PdStatus }
    | { phase: 'result'; result: PdResult }
    | { phase: 'failed'; message: string };

export interface WidgetOptions {
    modelsBaseUrl: string;
    label: string;
    color?: string;
    currentFrameId?: string;
    debug: boolean;
    pitchDeg?: number;
    templeFade?: TempleFade;
    envIntensity?: number;
    lensReflect?: LensReflect;
    fitMm?: number;
}

interface CardClick { x: number; y: number; cssToVideo: number; }

export class EspejoWidget {
    private readonly root: ShadowRoot;
    private readonly engine: TryOnEngine;
    private readonly opts: WidgetOptions;
    private readonly el: Record<string, HTMLElement>;
    private readonly video: HTMLVideoElement;
    private readonly cameraPossible: boolean;
    private readonly hasFilters: boolean;
    private stream: MediaStream | null = null;
    private openToken = 0;
    private pdToken = 0;

    private screen: Screen = 'loading';
    private errorKind: ErrorKind = 'general';
    private step = 0;
    private frameId: string;
    private filter: Filter = 'all';
    private pd: PdView | null = null;
    private photoUrl: string | null = null;
    private helpOpen = false;
    private helpPlatform: Platform = detectPlatform();
    private noFace = false;
    private noFaceSince = 0;
    private modelError = false;
    private tracking = false;

    private faceTimer = 0;
    private recorder: MediaRecorder | null = null;
    private debugTimer = 0;
    private frozen = false;
    private cardClicks: CardClick[] = [];

    constructor(host: HTMLElement, opts: WidgetOptions) {
        this.opts = opts;
        this.engine = new TryOnEngine({ modelsBaseUrl: opts.modelsBaseUrl, pitchDeg: opts.pitchDeg, templeFade: opts.templeFade, envIntensity: opts.envIntensity, lensReflect: opts.lensReflect, fitMm: opts.fitMm });
        // Diagnostics: reach the engine from the browser console
        if (opts.debug) (window as unknown as { __espejoEngine: TryOnEngine }).__espejoEngine = this.engine;

        // Without a secure context there is no camera at all: the modal opens
        // straight in "Ver en 3D" and only the console hears about it (brief §6)
        this.cameraPossible = window.isSecureContext && !!navigator.mediaDevices?.getUserMedia;
        if (!this.cameraPossible) console.warn('[Espejo Virtual] La cámara requiere una conexión segura (https). Se abre solo "Ver en 3D".');

        this.frameId = CATALOG.some((f) => f.id === opts.currentFrameId) ? opts.currentFrameId as string : CATALOG[0].id;
        this.hasFilters = new Set(CATALOG.map((f) => f.kind)).size > 1;

        this.root = host.attachShadow({ mode: 'open' });
        this.root.innerHTML = this.template();
        const vars = accentVars(opts.color, isOnDarkSurface(host));
        for (const [k, v] of Object.entries(vars)) host.style.setProperty(k, v);

        const q = (sel: string) => this.root.querySelector(sel) as HTMLElement;
        this.el = {
            launch: q('.ev-launch'), overlay: q('.ev-overlay'), modal: q('.ev-modal'), close: q('.ev-close'),
            tabs: q('.ev-tabs'), viewer: q('.ev-viewer'), stage: q('.ev-stage'), steps: q('.ev-steps'),
            loadBar: q('.ev-load-bar > div'), error: q('.ev-error'), hint: q('.ev-hint'), chip: q('.ev-chip'),
            photo: q('.ev-photo'), flash: q('.ev-flash'), filters: q('.ev-filters'), strip: q('.ev-strip'),
            actions: q('.ev-actions'), pdSide: q('.ev-pd-side'), pdSheet: q('.ev-pd-sheet'),
            debug: q('.ev-debug-info'), card: q('.ev-card'), freeze: q('[data-action="freeze"]'), recBtn: q('[data-action="record"]')
        };
        this.video = document.createElement('video');
        this.video.muted = true;
        this.video.playsInline = true;
        this.el.stage.appendChild(this.video);
        this.bind();
        this.render();
    }

    private template(): string {
        const debug = this.opts.debug;
        return `
<style>${css}</style>
<button class="ev-launch" type="button" aria-haspopup="dialog">${ICONS.glasses}<span>${escapeHtml(this.opts.label)}</span></button>
<div class="ev-overlay" hidden>
  <div class="ev-modal" role="dialog" aria-modal="true" aria-label="Probador virtual">
    <div class="ev-header">
      <div class="ev-title">${ICONS.glasses}<span>Probador virtual</span></div>
      <div class="ev-tabs" role="tablist">
        <button type="button" role="tab" data-tab="camera">Probátelos</button>
        <button type="button" role="tab" data-tab="view3d">Ver en 3D</button>
      </div>
      <button class="ev-close" type="button" aria-label="Cerrar">${ICONS.close}</button>
    </div>
    <div class="ev-viewer">
      <div class="ev-stage"></div>
      <div class="ev-view3d">
        <div class="ev-3d-slot">Vista en 3D: próximamente</div>
        <div class="ev-3d-shadow"></div>
      </div>
      <div class="ev-shade"></div>
      <div class="ev-guide"></div>
      <div class="ev-hint" role="status"></div>
      <div class="ev-chip"></div>
      <div class="ev-photo" role="status"></div>
      <div class="ev-flash"></div>
      <div class="ev-pd-side"></div>
      <div class="ev-loading">
        <div class="ev-neutral-box">
          <div class="ev-round-icon">${ICONS.camera}</div>
          <div class="ev-loading-text">
            <h2>Vas a verte como en un espejo</h2>
            <p>Para eso te vamos a pedir permiso para usar la cámara. Tu imagen se procesa solo en este dispositivo: no se sube ni se guarda.</p>
          </div>
          <div class="ev-steps"></div>
          <div class="ev-load-bar"><div></div></div>
        </div>
      </div>
      <div class="ev-error"></div>
    </div>
    <div class="ev-panel">
      <div class="ev-catalog">
        <div class="ev-filters" role="group" aria-label="Filtrar marcos"></div>
        <div class="ev-strip-wrap"><div class="ev-strip"></div></div>
      </div>
      <div class="ev-options" hidden></div>
      <div class="ev-actions"></div>
      <div class="ev-pd-sheet"></div>
    </div>
    ${debug ? `<div class="ev-debug-block">
      <pre class="ev-debug ev-debug-info">sin cara</pre>
      <div class="ev-debug-row">
        <button class="ev-btn" type="button" data-action="freeze">Congelar</button>
        <button class="ev-btn" type="button" data-action="record">Grabar</button>
      </div>
      <pre class="ev-debug ev-card" hidden></pre>
    </div>` : ''}
    <div class="ev-footer">
      <div class="ev-privacy">${ICONS.lock}<span class="ev-long">Tu imagen se procesa solo en este dispositivo: no se sube ni se guarda.</span><span class="ev-short">Tu imagen se procesa solo en este dispositivo.</span></div>
      <div class="ev-brand">Probador por <span>${BRAND}</span></div>
    </div>
  </div>
</div>`;
    }

    private bind(): void {
        this.el.launch.addEventListener('click', () => this.open());
        this.el.close.addEventListener('click', () => this.close());
        this.el.overlay.addEventListener('click', (e) => { if (e.target === this.el.overlay) this.close(); });
        this.root.addEventListener('keydown', (e) => { if ((e as KeyboardEvent).key === 'Escape') this.close(); });
        this.root.addEventListener('click', (e) => {
            const t = e.target as HTMLElement;
            const frame = t.closest('[data-frame]')?.getAttribute('data-frame');
            if (frame) return this.pickFrame(frame);
            const filter = t.closest('[data-filter]')?.getAttribute('data-filter') as Filter | undefined;
            if (filter) return this.pickFilter(filter);
            const tab = t.closest('[data-tab]')?.getAttribute('data-tab');
            if (tab === 'camera' && this.screen === 'view3d') return void this.startCamera();
            if (tab === 'view3d' && this.screen !== 'view3d') return this.showView3d();
            const platform = t.closest('[data-platform]')?.getAttribute('data-platform') as Platform | undefined;
            if (platform) { this.helpPlatform = platform; return this.renderError(); }
            switch (t.closest('[data-action]')?.getAttribute('data-action')) {
                case 'pd': return this.measurePd();
                case 'photo': return this.photo();
                case 'photo-close': return this.setPhoto(null);
                case 'pd-close': this.pdToken++; this.pd = null; return this.render();
                case 'retry': return void this.startCamera();
                case 'view3d': return this.showView3d();
                case 'help': this.helpOpen = !this.helpOpen; return this.renderError();
                case 'record': return this.toggleRecord();
                case 'freeze': return this.toggleFreeze();
            }
        });
        this.el.stage.addEventListener('click', (e) => this.cardClick(e));
    }

    // ── Open / close ─────────────────────────────────────────────────────────

    private open(): void {
        this.el.overlay.hidden = false;
        this.helpOpen = false;
        this.el.close.focus();
        if (this.cameraPossible) void this.startCamera();
        else this.showView3d();
    }

    private close(): void {
        if (this.el.overlay.hidden) return;
        this.stopCamera();
        this.setPhoto(null);
        this.el.overlay.hidden = true;
        this.el.launch.focus();
    }

    private async startCamera(): Promise<void> {
        const token = ++this.openToken;
        this.stopCamera(false);
        this.screen = 'loading';
        this.step = 0;
        this.pd = null;
        this.helpOpen = false;
        this.render();
        try {
            // 1280×720 doubles the iris size in pixels vs. the 640×480 default,
            // which halves the PD / scale error from one pixel of landmark noise
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: false,
                video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }
            });
            if (token !== this.openToken) { stream.getTracks().forEach((t) => t.stop()); return; }
            this.stream = stream;
            this.video.srcObject = stream;
            await this.video.play();
            if (!this.video.videoWidth) await new Promise((r) => this.video.addEventListener('loadedmetadata', r, { once: true }));
            if (token !== this.openToken) return;

            this.setStep(1);
            void this.loadFrame(this.frameId);
            const started = this.engine.start(this.video, this.el.stage);
            this.setStep(2);   // the scene is built synchronously; what is left is MediaPipe
            await started;
            if (token !== this.openToken) return;
            this.screen = 'active';
            this.tracking = true;
            this.watchFace();
            this.render();
            if (this.opts.debug) this.startDebug();
        } catch (err) {
            if (token !== this.openToken) return;
            this.showError(err);
        }
    }

    /** Camera off and engine stopped; the modal stays as it is unless `bump` is false. */
    private stopCamera(bump = true): void {
        if (bump) this.openToken++;
        this.pdToken++;
        if (this.recorder && this.recorder.state !== 'inactive') this.recorder.stop();
        this.engine.stop();
        this.stream?.getTracks().forEach((t) => t.stop());
        this.stream = null;
        this.video.srcObject = null;
        this.tracking = false;
        window.clearInterval(this.faceTimer);
        window.clearInterval(this.debugTimer);
        this.noFace = false;
        if (this.frozen) this.toggleFreeze();
    }

    private showView3d(): void {
        this.stopCamera();
        this.screen = 'view3d';
        this.pd = null;
        this.setPhoto(null);
        this.render();
    }

    private setStep(i: number): void {
        this.step = i;
        this.renderLoading();
    }

    private showError(err: unknown): void {
        console.error('[espejo] could not start', err);
        const name = (err as { name?: string })?.name;
        this.errorKind = name === 'NotAllowedError' || name === 'SecurityError' ? 'permission'
            : name === 'NotFoundError' || name === 'OverconstrainedError' ? 'nocamera'
            : 'general';
        this.stopCamera(false);
        this.screen = 'error';
        this.render();
    }

    // ── Frames ───────────────────────────────────────────────────────────────

    private pickFrame(id: string): void {
        if (id === this.frameId && !this.modelError) return;
        this.frameId = id;
        this.setPhoto(null);
        this.renderFrames();
        this.renderChip();
        void this.loadFrame(id);
    }

    private loadFrame(id: string): Promise<void> {
        this.modelError = false;
        this.renderHint();
        return this.engine.selectFrame(id).catch(() => {
            if (this.frameId !== id) return;
            this.modelError = true;
            this.renderFrames();
            this.renderHint();
        });
    }

    private pickFilter(f: Filter): void {
        this.filter = f;
        this.renderFilters();
        this.renderFrames();
    }

    // ── Face presence (the "no face" hint) ───────────────────────────────────

    private watchFace(): void {
        window.clearInterval(this.faceTimer);
        this.noFaceSince = 0;
        this.faceTimer = window.setInterval(() => {
            const visible = this.engine.faceVisible;
            const now = performance.now();
            if (visible) this.noFaceSince = 0;
            else if (!this.noFaceSince) this.noFaceSince = now;
            const noFace = !!this.noFaceSince && now - this.noFaceSince > NO_FACE_DELAY_MS;
            if (noFace !== this.noFace) { this.noFace = noFace; this.renderHint(); }
        }, 250);
    }

    // ── PD estimate ──────────────────────────────────────────────────────────

    private measurePd(): void {
        if (!this.tracking) return;
        const token = ++this.pdToken;
        this.setPhoto(null);
        this.pd = { phase: 'live', progress: 0, status: 'noface' };
        this.render();
        this.engine.measurePd((progress, status) => {
            if (token !== this.pdToken) return;
            this.pd = { phase: 'live', progress, status };
            this.renderPd();
        }).then((result) => {
            if (token !== this.pdToken) return;
            this.pd = { phase: 'result', result };
            this.render();
        }).catch((err: Error) => {
            if (token !== this.pdToken) return;
            const message = err.message === 'unstable'
                ? 'La medición salió inestable. Acercate un poco más, quedate quieto y probá de nuevo.'
                : err.message === 'timeout' ? 'No se pudo medir. Acercate a la cámara, mirala de frente y probá de nuevo.'
                : null;
            this.pd = message ? { phase: 'failed', message } : null;
            this.render();
        });
    }

    // ── Photo and recording ──────────────────────────────────────────────────

    private photo(): void {
        const canvas = this.engine.canvas;
        if (!canvas) return;
        const url = canvas.toDataURL('image/png');
        this.setPhoto(null);
        this.el.flash.classList.add('on');
        window.setTimeout(() => {
            this.el.flash.classList.remove('on');
            this.setPhoto(url);
        }, 120);
    }

    private setPhoto(url: string | null): void {
        this.photoUrl = url;
        this.renderPhoto();
    }

    private toggleRecord(): void {
        const btn = this.el.recBtn;
        if (this.recorder && this.recorder.state !== 'inactive') {
            this.recorder.stop();
            return;
        }
        const canvas = this.engine.canvas;
        if (!canvas) return;
        const chunks: Blob[] = [];
        const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
        const recorder = new MediaRecorder(canvas.captureStream(30), { mimeType });
        recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
        recorder.onstop = () => {
            btn.textContent = 'Grabar';
            const url = URL.createObjectURL(new Blob(chunks, { type: 'video/webm' }));
            download(url, `probador-${Date.now()}.webm`);
            URL.revokeObjectURL(url);
        };
        recorder.start();
        this.recorder = recorder;
        btn.textContent = 'Detener';
    }

    // ── Rendering ────────────────────────────────────────────────────────────

    private render(): void {
        const m = this.el.modal;
        m.dataset.screen = this.screen;
        m.dataset.pd = this.pd ? (this.pd.phase === 'live' ? 'live' : 'card') : 'none';
        m.toggleAttribute('data-tabs', this.cameraPossible);
        this.renderTabs();
        this.renderLoading();
        this.renderError();
        this.renderFilters();
        this.renderFrames();
        this.renderChip();
        this.renderHint();
        this.renderActions();
        this.renderPd();
        this.renderPhoto();
    }

    private renderTabs(): void {
        const active = this.screen === 'view3d' ? 'view3d' : 'camera';
        this.el.tabs.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) => {
            b.setAttribute('aria-selected', String(b.dataset.tab === active));
        });
    }

    private renderLoading(): void {
        this.el.steps.innerHTML = LOADING_STEPS.map((label, i) => {
            const state = i < this.step ? 'done' : i === this.step ? 'active' : 'pending';
            return `<div class="ev-step ${state}"><span class="ev-step-dot">${state === 'done' ? ICONS.check : ''}</span><span>${label}</span></div>`;
        }).join('');
        this.el.loadBar.style.width = `${Math.round(((this.step + 0.5) / LOADING_STEPS.length) * 100)}%`;
    }

    private renderError(): void {
        if (this.screen !== 'error') { this.el.error.innerHTML = ''; return; }
        const e = ERRORS[this.errorKind];
        const permission = this.errorKind === 'permission';
        const platforms: Platform[] = isPhone() ? ['iphone', 'android'] : ['desktop', 'iphone', 'android'];
        const plat = platforms.includes(this.helpPlatform) ? this.helpPlatform : platforms[0];
        const help = permission ? `
          <div class="ev-help">
            <button class="ev-help-toggle" type="button" data-action="help" aria-expanded="${this.helpOpen}">¿Cómo lo habilito?<span class="ev-chevron">${ICONS.chevron}</span></button>
            ${this.helpOpen ? `<div class="ev-help-box">
              <div class="ev-seg" role="tablist">${platforms.map((p) =>
                  `<button type="button" role="tab" data-platform="${p}" aria-selected="${p === plat}">${PLATFORM_LABEL[p]}</button>`).join('')}</div>
              <ol>${PERMISSION_HELP[plat].map((t, i) => `<li><span class="ev-num">${i + 1}</span><span>${t}</span></li>`).join('')}</ol>
            </div>` : ''}
          </div>` : '';
        this.el.error.innerHTML = `
          <div class="ev-neutral-box">
            ${permission && this.helpOpen ? '' : `<div class="ev-round-icon">${e.icon}</div>`}
            <p class="ev-error-text">${e.message}</p>
            <div class="ev-error-buttons">
              <button class="ev-btn ev-btn-primary" type="button" data-action="${e.primary}">${ERROR_BUTTON_LABEL[e.primary]}</button>
              ${e.secondary ? `<button class="ev-btn" type="button" data-action="${e.secondary}">${ERROR_BUTTON_LABEL[e.secondary]}</button>` : ''}
            </div>
            ${help}
          </div>`;
    }

    private renderFilters(): void {
        this.el.filters.hidden = !this.hasFilters;
        if (!this.hasFilters) return;
        this.el.filters.innerHTML = FILTERS.map(([id, label]) =>
            `<button type="button" class="ev-pill" data-filter="${id}" aria-pressed="${id === this.filter}"><span>${label}</span></button>`).join('');
    }

    private renderFrames(): void {
        const visible = CATALOG.filter((f) => this.filter === 'all' || f.kind === this.filter);
        this.el.strip.innerHTML = visible.map((f) => {
            const selected = f.id === this.frameId;
            return `<button type="button" class="ev-thumb" data-frame="${f.id}" aria-pressed="${selected}">
              <span class="ev-thumb-img">${ICONS.glasses}${selected && this.modelError ? `<span class="ev-thumb-error">${ICONS.alert}</span>` : ''}</span>
              <span class="ev-thumb-name">${escapeHtml(f.name)}</span>
            </button>`;
        }).join('');
        this.scrollSelectedIntoView();
    }

    // The chosen frame scrolls into view in the strip (it used to sit cut off at
    // the edge on phones). Only the strip scrolls: never the modal or the page.
    private scrollSelectedIntoView(): void {
        const strip = this.el.strip;
        const btn = strip.querySelector<HTMLElement>('[aria-pressed="true"]');
        if (!btn || !strip.clientWidth) return;
        const fade = 44;   // the right edge fades out under a gradient
        const left = btn.offsetLeft, right = left + btn.offsetWidth;
        let target = strip.scrollLeft;
        if (left < strip.scrollLeft + 8) target = left - 8;
        else if (right > strip.scrollLeft + strip.clientWidth - fade) target = right - strip.clientWidth + fade;
        if (target !== strip.scrollLeft) strip.scrollTo({ left: Math.max(0, target), behavior: 'smooth' });
    }

    private renderChip(): void {
        const f = CATALOG.find((x) => x.id === this.frameId) as CatalogFrame;
        const link = f.productUrl && f.id !== this.opts.currentFrameId
            ? `<a class="ev-link" href="${escapeHtml(f.productUrl)}">Ver producto${ICONS.external}</a>` : '';
        this.el.chip.innerHTML = `
          <div class="ev-chip-text">
            <span class="ev-chip-name"><span class="ev-dot"></span>${escapeHtml(f.name)}</span>
            ${f.aiGenerated ? '<span class="ev-chip-ai">Modelo 3D generado con IA a partir de fotos</span>' : ''}
          </div>
          ${link || '<span class="ev-chip-end"></span>'}`;
    }

    private renderHint(): void {
        const hint = this.el.hint;
        if (this.modelError) {
            hint.innerHTML = `<span class="ev-warn">${ICONS.alert}</span>No pudimos cargar este marco.`;
            hint.dataset.show = '';
        } else if (this.noFace && !this.pd) {
            hint.innerHTML = `${ICONS.info}Acercate y mirá a la cámara con buena luz`;
            hint.dataset.show = '';
        } else {
            delete hint.dataset.show;
        }
    }

    private renderActions(): void {
        const button = (a: { id: string; label: string; icon: string }, primary = false) =>
            `<button type="button" class="ev-btn ev-action${primary ? ' ev-btn-primary' : ''}" data-action="${a.id}"${a.id === 'pd' && !this.tracking ? ' disabled' : ''}>${a.icon}<span>${a.label}</span></button>`;
        this.el.actions.innerHTML = SECONDARY_ACTIONS.map((a) => button(a)).join('')
            + '<span class="ev-spacer"></span>' + button(PRIMARY_ACTION, true);
    }

    private renderPd(): void {
        const pd = this.pd;
        this.el.modal.dataset.pdGood = String(pd?.phase === 'live' && pd.status === 'ok');
        if (pd?.phase === 'live') {
            const pct = Math.round(pd.progress * 100);
            // Update in place while measuring, so the bar animates instead of being rebuilt
            for (const slot of [this.el.pdSide, this.el.pdSheet]) {
                if (!slot.querySelector('.ev-pd-live')) {
                    slot.innerHTML = `<div class="ev-pd-live">
                      <span class="ev-label">Medición de DP</span>
                      <p class="ev-pd-text"></p>
                      <div class="ev-bar"><div></div></div>
                      <div class="ev-pd-foot"><span class="ev-pd-pct"></span><button type="button" class="ev-text-btn" data-action="pd-close">Cancelar</button></div>
                    </div>`;
                }
                (slot.querySelector('.ev-pd-text') as HTMLElement).textContent = PD_HINTS[pd.status];
                (slot.querySelector('.ev-bar > div') as HTMLElement).style.width = `${pct}%`;
                (slot.querySelector('.ev-pd-pct') as HTMLElement).textContent = `${pct} %`;
            }
            return;
        }
        const html = !pd ? '' : pd.phase === 'result' ? measureCard({
            label: 'DP estimada',
            value: `${Math.round(pd.result.pdMm)} mm`,
            qualifier: 'de lejos',
            detail: 'Es la DP de lejos, la que usan los ópticos para anteojos de uso general.' + (this.opts.debug
                ? `<br><small>de lejos ${pd.result.pdMm.toFixed(1)} mm · de cerca (medida) ${pd.result.nearPdMm.toFixed(1)} mm · distancia ${(pd.result.distanceMm / 10).toFixed(0)} cm · dispersión ${pd.result.spreadMm.toFixed(1)} mm</small>` : '')
        }) : measureError(pd.message);
        this.el.pdSide.innerHTML = html;
        this.el.pdSheet.innerHTML = html;
    }

    private renderPhoto(): void {
        const url = this.photoUrl;
        this.el.modal.toggleAttribute('data-photo', !!url);
        this.el.photo.innerHTML = !url ? '' : `
          <img class="ev-photo-thumb" src="${url}" alt="Tu foto con el anteojo">
          <div class="ev-photo-body">
            <div class="ev-photo-head"><span>Tu foto</span><button type="button" class="ev-icon-btn" data-action="photo-close" aria-label="Cerrar">${ICONS.close}</button></div>
            <div class="ev-photo-buttons">
              <a class="ev-btn ev-btn-quiet" href="${url}" download="probador-${Date.now()}.png">${ICONS.download}<span>Descargar</span></a>
            </div>
          </div>`;
    }

    // ── Diagnostics (?debug=1) ───────────────────────────────────────────────

    private startDebug(): void {
        window.clearInterval(this.debugTimer);
        this.debugTimer = window.setInterval(() => {
            const d = this.engine.getDebugInfo();
            this.el.debug.textContent = d
                ? `cámara: ${d.videoSize}\niris: ${d.irisPx.toFixed(1)} px\n` +
                  `ancho de cara: ${d.faceWidthMm.toFixed(0)} mm (${d.faceWidthPx.toFixed(0)} px)\n` +
                  `alto superior: ${d.faceHeightMm.toFixed(0)} mm\nescala: ${d.pxPerMm.toFixed(2)} px/mm\n` +
                  `pupilas bajo el entrecejo: ${d.pupilDropMm.toFixed(1)} mm  lentes: ${this.opts.fitMm ?? CFG.pupilAboveLensCenterMm} mm bajo las pupilas\n` +
                  `giro (|z| ojos): ${d.eyeTilt.toFixed(2)}  muestras: ${d.samples}  inclinación: ${this.opts.pitchDeg ?? CFG.pitchCorrectionDeg}°`
                : 'sin cara';
            if (this.frozen) this.el.card.textContent = cardReport(this.cardClicks, d);
        }, 250);
    }

    private toggleFreeze(): void {
        if (!this.el.freeze) return;
        this.frozen = !this.frozen;
        this.engine.setFrozen(this.frozen);
        this.cardClicks = [];
        this.renderMarks();
        this.el.freeze.textContent = this.frozen ? 'Seguir' : 'Congelar';
        this.el.card.hidden = !this.frozen;
        this.el.stage.style.cursor = this.frozen ? 'crosshair' : '';
    }

    private cardClick(e: MouseEvent): void {
        const canvas = this.engine.canvas;
        if (!this.frozen || !canvas) return;
        const rect = canvas.getBoundingClientRect();
        // The canvas uses object-fit: cover, so the image may be scaled past the
        // box and cropped; the visible scale is the larger of the two ratios
        const cssPerVideoPx = Math.max(rect.width / this.video.videoWidth, rect.height / this.video.videoHeight);
        const box = this.el.viewer.getBoundingClientRect();
        const click = { x: e.clientX - box.left, y: e.clientY - box.top, cssToVideo: 1 / cssPerVideoPx };
        this.cardClicks = this.cardClicks.length >= 2 ? [click] : this.cardClicks.concat([click]);
        this.renderMarks();
    }

    private renderMarks(): void {
        this.el.viewer.querySelectorAll('.ev-mark').forEach((m) => m.remove());
        for (const c of this.cardClicks) {
            const m = document.createElement('div');
            m.className = 'ev-mark';
            m.style.left = `${c.x}px`;
            m.style.top = `${c.y}px`;
            this.el.viewer.appendChild(m);
        }
    }
}

// Reusable measurement card (design/Tarjeta de medicion.dc.html): today the PD,
// later other estimates such as "Talle", always with the same notice (ADR-010).
function measureCard(c: { label: string; value: string; qualifier: string; detail: string }): string {
    return `<div class="ev-measure" role="status">
      <div class="ev-measure-head">
        <div class="ev-measure-main">
          <span class="ev-label">${c.label}</span>
          <div class="ev-measure-value"><span>${c.value}</span><span class="ev-qualifier">${c.qualifier}</span></div>
        </div>
        <button type="button" class="ev-icon-btn" data-action="pd-close" aria-label="Cerrar resultado">${ICONS.close}</button>
      </div>
      <p class="ev-measure-detail">${c.detail}</p>
      <div class="ev-notice">${ICONS.info}<span>Es una estimación hecha con la cámara. No reemplaza la medición de tu óptico.</span></div>
      <button type="button" class="ev-btn" data-action="pd">Volver a medir</button>
    </div>`;
}

function measureError(message: string): string {
    return `<div class="ev-measure" role="status">
      <div class="ev-measure-head">
        <span class="ev-measure-warn">${ICONS.alert}</span>
        <p class="ev-measure-message">${message}</p>
        <button type="button" class="ev-icon-btn" data-action="pd-close" aria-label="Cerrar">${ICONS.close}</button>
      </div>
      <button type="button" class="ev-btn" data-action="pd">Probar de nuevo</button>
    </div>`;
}

function isPhone(): boolean {
    return detectPlatform() !== 'desktop';
}

function detectPlatform(): Platform {
    const ua = navigator.userAgent;
    if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'iphone';
    if (/Android/.test(ua)) return 'android';
    return 'desktop';
}

// Compares the card (known 85.6 mm) with the iris ruler on the frozen frame.
// The card must be flat on the forehead, at the same distance as the eyes.
function cardReport(clicks: CardClick[], info: DebugInfo | null): string {
    if (!info) return 'Sin cara en el cuadro congelado. Tocá "Seguir" y volvé a congelar.';
    if (clicks.length < 2) return `Hacé clic en el borde ${clicks.length ? 'derecho' : 'izquierdo'} de la tarjeta.`;
    const cssPx = Math.hypot(clicks[1].x - clicks[0].x, clicks[1].y - clicks[0].y);
    const cardScale = cssPx * clicks[1].cssToVideo / CARD_WIDTH_MM;
    const irisScale = info.irisPx / CFG.irisDiameterMm;
    const diff = (irisScale / cardScale - 1) * 100;
    return `tarjeta: ${(cardScale * CARD_WIDTH_MM).toFixed(0)} px → ${cardScale.toFixed(2)} px/mm\n` +
        `iris:    ${irisScale.toFixed(2)} px/mm (${diff >= 0 ? '+' : ''}${diff.toFixed(0)} % contra la tarjeta)\n` +
        `app:     ${info.pxPerMm.toFixed(2)} px/mm (escala del anteojo)\n` +
        `con la tarjeta → DP: ${(info.pupilPx / cardScale).toFixed(1)} mm · ancho de cara: ${(info.faceWidthPx / cardScale).toFixed(0)} mm\n` +
        `con el iris    → DP: ${(info.pupilPx / irisScale).toFixed(1)} mm · ancho de cara: ${(info.faceWidthPx / irisScale).toFixed(0)} mm`;
}

function download(href: string, filename: string): void {
    const a = document.createElement('a');
    a.href = href;
    a.download = filename;
    a.click();
}

function escapeHtml(s: string): string {
    return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
}

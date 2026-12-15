/** Line icons from the Claude Design file (design/Icono.dc.html), 24×24, stroke = currentColor. */
const svg = (body: string, extra = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"') =>
    `<svg viewBox="0 0 24 24" ${extra} aria-hidden="true" focusable="false">${body}</svg>`;

export const ICONS = {
    glasses: svg('<circle cx="6" cy="13" r="4"/><circle cx="18" cy="13" r="4"/><path d="M10 13h4M2 13l1-5M22 13l-1-5"/>', 'fill="none" stroke="currentColor" stroke-width="1.8"'),
    pd: svg('<circle cx="5.5" cy="12" r="2.5"/><circle cx="18.5" cy="12" r="2.5"/><path d="M9.5 12h5M9.5 12l1.5-1.5M9.5 12l1.5 1.5M14.5 12L13 10.5M14.5 12L13 13.5"/>'),
    photo: svg('<path d="M3.5 8.5h3.5l2-3h6l2 3h3.5v11h-17z"/><circle cx="12" cy="13.5" r="3.5"/>'),
    rotate: svg('<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v4.5h-4.5"/>'),
    alert: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5"/><circle cx="12" cy="16.6" r="0.9" fill="currentColor" stroke="none"/>'),
    info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5"/><circle cx="12" cy="7.6" r="0.9" fill="currentColor" stroke="none"/>'),
    camera: svg('<path d="M3.5 8.5h3.5l2-3h6l2 3h3.5v11h-17z"/><circle cx="12" cy="13.5" r="3.5"/>', 'fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"'),
    cameraoff: svg('<path d="M3.5 8.5h3.5l2-3h6l2 3h3.5v11h-17z"/><circle cx="12" cy="13.5" r="3.5"/><path d="M3 3l18 18"/>', 'fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"'),
    lock: svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', 'fill="none" stroke="currentColor" stroke-width="2"'),
    check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 'fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"'),
    close: svg('<path d="M6 6l12 12M18 6L6 18"/>', 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"'),
    external: svg('<path d="M8 16L17 7M9 7h8v8"/>', 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"'),
    download: svg('<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5"/><path d="M5 19.5h14"/>', 'fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"'),
    chevron: svg('<path d="M6.5 9.5L12 15l5.5-5.5"/>', 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"')
};

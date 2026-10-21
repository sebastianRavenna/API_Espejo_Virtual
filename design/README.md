# Diseño del widget (copia de Claude Design)

Copia del proyecto de Claude Design "Widget de probador de anteojos", bajada el 2026-10-21.
Claude Design (standalone) cierra el 2026-12-14: esta copia es la referencia versionada.

- Origen: https://claude.ai/design/p/828ff2c4-3943-491d-9233-6ceca1141ff9
- Archivo principal: `Widget - Pantallas.dc.html` (todas las pantallas, escritorio y celular, dos acentos).
- Importa: `support.js` (runtime de Claude Design), `Probador`, `Boton Probatelos`, `Icono`, `Tarjeta de medicion`; `Probador` importa además `Visor`.
- `Probador - Pantalla principal.dc.html` es del primer turno y ya no lo importa nadie; queda como historia.
- Se quitaron las etiquetas `data-omelette-injected` que agrega el editor al servir los archivos; el resto está igual al original.
- No incluye `uploads/09-brief-widget.md`, que es la copia del brief que se le subió a Claude Design (el vigente está en `docs/`).

Los `.dc.html` necesitan el runtime de Claude Design para renderizarse; abiertos sueltos en un navegador pueden no verse bien. Para implementar, leer el HTML y el CSS en línea de `Probador.dc.html` y `Visor.dc.html`.

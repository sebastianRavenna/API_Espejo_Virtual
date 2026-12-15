# Espejo Virtual — documento troncal

## 1. Qué es
Widget embebible (un `<script>`) para sitios de ópticas, sin importar la tecnología del sitio.
Permite al cliente final probarse anteojos de sol y de lectura con la cámara, ver cada marco en 3D sin cámara (visor 360) y obtener una DP estimada.
Todo el procesamiento de video corre en el navegador; el servidor solo sirve JSON y estáticos.
Se vende como SaaS: abono mensual por el espejo + cargo único por cada marco digitalizado en 3D.
Lo opera Sebastian (Raven-Net); al inicio la digitalización es un servicio manual.

## 2. Mapa de documentos
| Archivo | Contenido | Consultarlo cuando… |
|---|---|---|
| `docs/01-analisis.md` | Producto, usuarios, negocio, flujos, requisitos, competencia, riesgos | Se discute alcance, precio, flujos o posicionamiento |
| `docs/02-arquitectura.md` | Capas, stack y costos, realismo, DP, licenciamiento, esquema + RLS, endpoints, pipeline 3D | Se toca código, base, Worker, R2 o el pipeline |
| `docs/03-diseno-visual.md` | Pantallas del panel, UI del widget, estados y errores, estilo | Se construye o diseña UI |
| `docs/04-desarrollo.md` | Repo, setup HTTPS local, comandos, convenciones, testing, build de `widget.js`, Blender | Antes de escribir o correr código |
| `docs/05-roadmap.md` | Fases 0–5 con tareas y criterios de salida, backlog | Para decidir qué sigue o si una tarea está en alcance |
| `docs/06-mantenimiento.md` | Límites gratuitos, costos, alta/baja de ópticas, rotar clave, diagnóstico, respaldos | Operación y soporte a clientes |
| `docs/07-decisiones.md` | ADR + pendientes de decisión | **Siempre** que un pedido pueda contradecir algo ya decidido |
| `docs/08-bitacora.md` | Registro por sesión | Para retomar contexto de sesiones anteriores |
| `docs/09-brief-widget.md` | Brief de diseño del widget para Claude Design | Se diseña o se implementa la UI del widget |
| `docs/10-plan-produccion.md` | Revisión integral del 2026-12-14: hallazgos de código, competencia, plan de DP, banco 3D, plan por etapas | Se planifica la salida a producción, se toca la DP o el pipeline 3D, o se prioriza trabajo |
| `docs/source/` | Plan, prompt inicial e instrucciones originales (congelados) | Solo como referencia histórica; manda `docs/` |

## 3. Estado actual (2026-12-15)
- **Fase:** 0 — Spike técnico, en curso. Etapa 1 del plan de producción (motor): three.js 0.187 (PR #1) y la altura por lentes (ADR-039, PR #2) están en `main`. B1, pose y perspectiva (ADR-040), está commiteado en la rama `claude/b1-pose-perspective-bffc53` (sin subir ni unir a `main`).
- **Revisión integral (2026-12-14, sin código):** `docs/10-plan-produccion.md`. El spike funciona pero no hay producto: no existe la base de datos (verificado en Supabase), ni Worker, ni R2. Hay 10 bloqueantes de producción (MediaPipe desde un CDN ajeno, `widget.js` monolítico, sin manejo de fallas del dispositivo) y 7 de realismo (sin perspectiva, la nariz no ocluye, sin sombras). Los seis marcos actuales no se pueden mostrar a una óptica (CC-BY o fotos de marcas). **Posicionamiento decidido (ADR-036, reemplaza a ADR-014):** ser el mejor probador para la óptica chica y mediana de la región en cinco frentes (3D desde fotos en 24–48 h, DP validada, precio en pesos y plataformas locales, realismo, soporte). **Biblioteca compartida decidida (ADR-037):** el modelo 3D se separa del catálogo (`models` + `frames`); los anteojos de marca compartidos se digitalizan gratis dentro del cupo del plan; los privados y los diseños propios, pagos. Cupos y precios `TBD` hasta el piloto. Modifica ADR-002, ADR-008, ADR-012 y dos reglas de la sección 6.
- **Repo:** https://github.com/sebastianRavenna/API_Espejo_Virtual (rama `main`).
- **Hecho:** `widget/` es TypeScript + Vite, sin React (ADR-028). Genera un solo `widget.js` que inserta un botón "Probátelos" y abre el probador en un modal con Shadow DOM (ADR-029). Probado en la página de desarrollo y en una HTML pelada, y con cámara en PC y celular: funciona igual que antes (quedan ajustes finos). El motor conserva todo lo validado con cámara: escala por iris (ADR-025), DP de lejos (ADR-027), oclusores, patillas con 7° de inclinación, seis marcos (tres de Sketchfab y tres generados con Hunyuan3D-2mv).
- **Hunyuan3D (P-02):** en Colab dio formas muy buenas en acetato (el de sol, excelente en cámara) y aceptables en metal fino. Prototipo de post-proceso en `blender/prototype_postprocess.py`.
- **DP:** estable y coincide con una tarjeta en ~2 %; ~60,5 mm de lejos para Sebastian contra 63–64 de Auglio. No mostrarla a una óptica sin validarla con un óptico.
- **Ajustes finos:** las patillas se desvanecen hacia atrás (para no pasar sobre oreja y pelo) y hay un reflejo del entorno en marcos y lentes; confirmados con cámara. Ajustables con `?fade=` y `?light=`.
- **Lentes de vidrio (ADR-033):** en los marcos generados con IA y en el "Acetato" de Sketchfab, la lente es una superficie propia con Fresnel; el reflejo es marcado en sol y sutil en lectura (`?reflect=`). Reflejan el panorama "Lebombo" (CC0, P-18 cerrado) y las de IA son curvas (curva base 6), así el reflejo muestra el ventanal y se desplaza al girar. Verificado con cámara simulada; falta la prueba con cámara real.
- **UI del widget (ADR-035):** implementado el diseño de Claude Design (copia en `design/`, porque Claude Design cierra el 14/12) en `widget/src/ui/`: carga, probador, filtros Sol/Receta, leyenda de IA, "Ver producto", DP con tarjeta, foto con vista previa, errores con ayuda de permiso y "Ver en 3D" (lugar previsto, sin función). Sin https abre solo "Ver en 3D". El `<script>` acepta `data-color` y `data-frame`. Verificado en el navegador sin cámara; falta la prueba con cámara.
- **three.js 0.187.0 (ADR-038, cierra P-17):** antes 0.113.2. Mismo aspecto, comparado con capturas antes/después de los seis marcos (`widget/dev/render-check.html` + `widget/scripts/render-check.mjs`; diferencia media ≤ 1,4 niveles sobre 255). Ajustes: exposición 1,34 (la curva ACES cambió), cámara como `VideoTexture` (con `Texture` común se veía negra), fórmula de `transparency` reproducida en las lentes, transmisión de los GLB apagada, `HDRLoader`. Suma `@types/three` (solo desarrollo). Probado con cámara en el celular el 2026-12-15: se ve bien.
- **Altura por lentes (ADR-039, modifica ADR-025):** en esa prueba el "Sol", el "IA · Sol" y el "Acetato" quedaban bajos, porque cada modelo tiene el puente a otra altura respecto de sus lentes (de 2 a 15 mm). Ahora el motor mide el centro de las lentes de cada marco y las pupilas de cada persona, y pone el centro 2 mm por debajo de las pupilas (`?fit=` para ajustar). Verificado con `render-check` y cámara simulada; falta la prueba con cámara real.
- **Pose y perspectiva (B1, ADR-040):** la orientación sale de la matriz de pose de MediaPipe y la cámara es en perspectiva (65° sobre el lado largo, la misma focal que la DP). Al girar, las patillas se achican hacia atrás. Escala, DP, altura y desvanecido sin cambios. Los 7° de las patillas se mantienen: medidos con las fotos de Sebastian, son anatómicos. Probado con su video y sus fotos en `widget/dev/face-check.html` (cámara simulada con una cara real) y con `render-check`; falta la prueba con cámara real. Efecto nuevo a juzgar: de cerca, el arranque de la patilla se ve por el borde de las lentes transparentes.
- **Límites conocidos:** de perfil completo el anteojo desaparece (MediaPipe); la DP varía entre dispositivos (62 en celular, 58–59 en PC); `widget.js` pesa 697,5 KB (180,4 KB comprimido): la actualización no lo achicó, eso es A3 (cargador liviano).
- **Backlog:** 10 funciones a futuro con dificultad estimada (guía de talle, tinte, frame removal…) en `05-roadmap.md` (Sesión 4, revisado el 2026-10-21). No se prioriza hasta el piloto. El brief del widget prevé el crecimiento (sección 5) sin diseñarlo ahora.
- **Esperando a Sebastian:** prueba con cámara de la UI nueva en PC y celular (y de las lentes curvas con el panorama), ahora sobre three 0.187; DP medida por un óptico; números de `?debug=1` en el celular para la DP; abrir el issue de `LICENSE` en el repo original; medirse la DP en cualquier óptica (no hace falta oftalmólogo); OK para bajar retratos CC0 y probar la hipótesis del contorno del iris. Pendientes abiertos: 14 (P-17 cerrada por ADR-038; P-19, P-20 y P-21 por ADR-036 y ADR-037).

## 4. Próximos tres pasos
1. Sebastian prueba con cámara B1 y la altura por lentes (lista de la Sesión 9 en `08-bitacora.md`), decide si se une B1 a `main` y completa la prueba de la UI nueva en PC, Safari iOS e Instagram (Sesión 8). Se mide la DP con un pupilómetro en una óptica (etapa 0 de `10-plan-produccion.md`).
2. Motor de producción (etapa 1), siguiente: malla oclusora (B2, tapa también la patilla vista por el borde de la lente), sombras (B3), fallas del dispositivo, MediaPipe propio, cargador liviano y "Ver en 3D", comparando cada paso con `render-check` y `face-check`. Recién ahí, el video de 30 segundos, con marcos propios.
3. DP v2 y backend mínimo con el esquema corregido (etapas 2 y 3).

## 5. Protocolo de trabajo
**Al recibir un prompt:**
1. Leer este `CLAUDE.md` completo.
2. Leer los documentos de `docs/` que el mapa indique como relevantes.
3. Si el prompt contradice una decisión de `docs/07-decisiones.md`, señalarlo antes de hacer nada y preguntar si se está revirtiendo.

**Al terminar un trabajo:**
1. Actualizar "Estado actual" y "Próximos tres pasos" de este archivo.
2. Actualizar los documentos de `docs/` afectados.
3. Registrar toda decisión nueva en `docs/07-decisiones.md` (si Sebastian decide contra una objeción, anotarla).
4. Agregar la entrada de la sesión en `docs/08-bitacora.md`.
5. Cerrar con tres líneas: qué se hizo, qué documentos se tocaron, qué sigue.

**Reglas fijas:** español rioplatense; archivos, tablas, variables y código en inglés. No agregar tecnologías, servicios ni dependencias fuera de los documentos: proponerlas como pendiente. Lo no definido se pregunta (máx. 3 por turno) o queda `TBD`. Avisar el costo (plata o tiempo) antes de proponer un camino.

## 6. Decisiones innegociables
- El procesamiento de video (tracking, DP, render) ocurre solo en el navegador. Nunca se sube video ni imágenes de la cara.
- Los assets 3D (GLB, texturas) van a Cloudflare R2, nunca a Supabase Storage.
- Costo fijo mínimo: el único costo fijo aceptado es el proyecto Supabase. La generación 3D la paga la óptica por marco, salvo los anteojos de marca que se comparten en la biblioteca, gratis dentro del cupo de su plan (ADR-037).
- La óptica es dueña de su catálogo, sus métricas y sus fotos desde el esquema (multi-tenant con RLS). Los modelos 3D compartidos son del producto, con licencia de uso para cada óptica (ADR-037).
- Ningún modelo 3D se publica sin revisión humana.
- La DP se presenta siempre como estimación con aviso, nunca como medición clínica.

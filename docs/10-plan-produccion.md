# 10 — Revisión integral y plan de salida a producción

Revisión del 2026-12-14 (Sesión 7): todo el repo (docs y código), la competencia, la DP y las fuentes de modelos 3D. Es una foto de ese día: las decisiones que salgan de acá se registran en `07-decisiones.md` y las tareas pasan a `05-roadmap.md`. Nada de este documento está decidido hasta que Sebastian lo apruebe.

## 1. Resumen

- **El spike funciona; el producto todavía no existe.** Hay un motor que convence con cámara y una UI prolija. No hay backend, catálogo mostrable, pipeline productivo, nombre ni precios, y nada está desplegado.
- **Código:** ordenado y sin deuda grave. Hay 10 puntos que bloquean producción (el más serio: MediaPipe se baja de un CDN ajeno, y `widget.js` pesa 696 KB en cada ficha) y 7 de realismo que explican la distancia con Fittingbox (cámara sin perspectiva, la nariz no tapa el anteojo, no hay sombra).
- **Competencia:** apareció un rival local que no estaba en el análisis (Bisell, en Tiendanube). El 3D desde fotos ya es estándar; la referencia es USD 35 por marco y 24 h. Nadie publica una validación de su DP.
- **DP:** el método por iris tiene un piso de ~2 mm de error medio que el código no puede bajar. Hay cuatro errores propios corregibles. Para llegar a ~1 mm hace falta una tarjeta de referencia bien corregida. Lo primero es un pupilómetro: sin verdad de referencia no se puede mejorar nada.
- **Banco 3D:** no se compra ni se licencia; se construye digitalizando una vez y reutilizando. La apuesta es un generador paramétrico propio (la mitad ya está en el prototipo) más IA para acetato.
- **Hasta el piloto:** 8 a 10 semanas de trabajo, sin costo fijo nuevo.
- **Posicionamiento decidido (ADR-036, reemplaza a ADR-014):** ser el mejor probador para la óptica chica y mediana de la región, en los cinco frentes de 4.3. **Biblioteca compartida decidida (ADR-037):** los anteojos de marca se comparten y se digitalizan gratis dentro del cupo del plan; los privados y los diseños propios se pagan.

## 2. Dónde estamos de verdad

| Área | Estado | Qué falta para producción |
|---|---|---|
| Motor del probador | Funciona con cámara en PC y Android: escala por iris, oclusores, patillas, lentes con Fresnel, reflejos | Perspectiva real, pose anatómica, sombras, manejo de fallas del dispositivo (sección 3) |
| UI del widget | Diseño de Claude Design implementado; sin probar con cámara | Prueba con cámara, "Ver en 3D" (hoy es un cartel), accesibilidad del modal |
| DP | Estable, sin validar contra un óptico | Validación, corrección de sesgos, calibración opcional (sección 5) |
| Catálogo | Seis marcos fijos en el código; ninguno se puede mostrar a una óptica sin atribución o sin derechos | Banco propio y pipeline productivo (sección 6) |
| Backend | No existe (ni Supabase, ni Worker, ni R2) | Fase 1 completa |
| Pipeline 3D | Notebook de Colab + prototipo en Python, a mano | Script reproducible, texturas, compresión, miniaturas |
| Negocio | Sin nombre comercial, dominio, precios ni términos | P-03, precios, términos y privacidad |
| Pruebas | Manuales; cero tests automáticos | Tests de las cuentas, matriz de dispositivos, medición de errores en producción |

El spike cumplió su objetivo: demuestra que la técnica funciona. Lo que hay es un prototipo de calidad, no un producto: no hay nada desplegado y los últimos dos meses (desde el 2026-10-21) no tuvieron trabajo.

## 3. Revisión del código

Build verificado el 2026-12-14: `npm run build` compila sin errores (`widget.js` 696 KB, 179 KB comprimido). El código está ordenado, tipado en estricto y bien comentado; los problemas son de alcance (lo que un spike no necesita y un producto sí), no de prolijidad.

### 3.1 Bloquean la salida a producción

| # | Hallazgo | Dónde | Por qué importa | Arreglo |
|---|---|---|---|---|
| A1 | MediaPipe se baja en tiempo de ejecución de `unpkg.com` y `storage.googleapis.com`, versión 0.10.7 (2023), sin respaldo | `widget/src/engine/mediapipe.ts:8-11` | Si unpkg se cae o cambia algo, el probador deja de andar en **todas** las ópticas a la vez. Además, cada apertura le avisa a un tercero. | Servir JS, WASM y modelo desde nuestro CDN (R2/Pages), con versión fija y caché largo. Cierra el `TBD` de `04-desarrollo.md`. |
| A2 | `delegate: 'GPU'` sin plan B | `mediapipe.ts:26` | En Android viejos y algunos iOS el delegado GPU falla al crear el grafo: el usuario ve "No pudimos iniciar el probador". | Reintentar con `CPU` si falla la creación. |
| A3 | `widget.js` es un solo archivo de 696 KB que se carga en cada ficha de producto aunque nadie toque el botón | `widget/vite.config.ts:16-24` | Baja el PageSpeed de la tienda: es la primera objeción de quien administra el sitio. | Partirlo: un cargador de pocos KB (botón + estilos) y el motor en un segundo archivo que se baja al abrir el modal. |
| A4 | El catálogo está escrito en el código y `data-key` no se usa | `engine/frames.ts:29-65`, `ui/catalog.ts:21-28`, `main.ts:10` | Sin esto no hay producto multi-óptica. | Fase 1: `/v1/catalog`. |
| A5 | No se manejan los cambios del dispositivo: pestaña oculta, celular rotado, cámara desconectada, contexto WebGL perdido (ni un `addEventListener` para esos casos) | `engine/engine.ts`, `ui/widget.ts` | Al rotar el celular la escena queda con el tamaño del video inicial (`scene.ts:7-13`); con la pestaña oculta la cámara sigue prendida. | Pausar y soltar la cámara al ocultar; rearmar la escena al cambiar el tamaño del video; escuchar `ended` del track y `webglcontextlost`. |
| A6 | La DP depende de que haya un anteojo cargado | `engine.ts:381-474` | Si el GLB falla, la rama `else` llama `samplePd(null)`: la DP dice "No vemos tu cara" con la cara en pantalla. | Separar el seguimiento (cara, escala, DP) del dibujo del anteojo. |
| A7 | `product_url` va directo al `href` sin validar el esquema | `ui/widget.ts:549-550` | Cuando el catálogo venga de la API, una URL `javascript:` ejecutaría código en el sitio de la óptica. | Aceptar solo `http:` y `https:` (en el widget y en el Worker). |
| A8 | `renderer.dispose()` sin `forceContextLoss()` | `engine.ts:184` | Safari iOS limita los contextos WebGL vivos: abrir y cerrar el modal varias veces puede dejarlo sin contexto. | Forzar la pérdida del contexto al cerrar. |
| A9 | Sin probar en Safari iOS ni en los navegadores internos de Instagram y Facebook | — (ADR-024 lo deja pendiente) | El tráfico de una óptica argentina llega sobre todo desde Instagram; ahí la cámara tiene reglas propias. | Matriz de prueba: Safari iOS, Chrome Android, Instagram y Facebook en los dos, escritorio. Si en la app de Instagram no hay cámara: abrir "Ver en 3D" y ofrecer "Abrir en el navegador". |
| A10 | No hay forma de saber si falla en el sitio de un cliente | — | Hoy un error solo se ve en la consola del visitante. | Evento anónimo `error` con el motivo (sin datos personales) en `try_on_events`, o un contador en el Worker. |

### 3.2 Realismo: lo que separa a este motor de Fittingbox

| # | Hallazgo | Dónde | Efecto visible | Arreglo |
|---|---|---|---|---|
| B1 | Cámara ortográfica y orientación armada con tres landmarks (línea de ojos y frente–mentón), con 7° de corrección a ojo | `scene.ts:10`, `engine.ts:403-414`, `constants.ts:62` | A 35 cm la perspectiva es fuerte: las patillas deberían achicarse hacia atrás un ~25 % y no lo hacen; la inclinación depende de la forma de cada cara. | Activar la matriz de pose de MediaPipe (`outputFacialTransformationMatrixes`, hoy en `false` en `mediapipe.ts:30`) y pasar a cámara en perspectiva con la focal estimada. Elimina el ajuste de 7° y baja el temblor (la pose sale de 468 puntos, no de 3). **Hecho el 2026-12-15 (ADR-040):** pose de la matriz y cámara en perspectiva. Los 7° se mantienen: medida con las fotos de Sebastian, la matriz se inclina igual que la línea frente–mentón (la corrección es anatómica). El temblor baja poco (~15 % en el giro). |
| B2 | El oclusor de la cara es un abanico de 36 puntos del óvalo hacia un vértice hundido | `occluder.ts:30-49`, `engine.ts:455-468` | La nariz no tapa nada: al girar, el puente y las plaquetas se dibujan encima de la nariz. | Usar la malla completa de la cara (los 468 puntos con su triangulación) como oclusor de profundidad. |
| B3 | Sin sombra del marco sobre la cara y sin igualar la luz del video | `scene.ts:38-59` (luces fijas) | Es lo que más delata el "sticker": el anteojo flota y tiene siempre la misma luz, sea de día o de noche. | Sombra de contacto barata (proyección difuminada bajo el aro y el puente) y exposición del anteojo según el brillo medio de la cara. |
| B4 | three.js 0.113 (2020) | `package.json` (P-17) | Reflejos en cubos de 256 px, sin `KHR_materials_transmission`, sin `clearcoat` moderno ni `ior`; no descarta código sin usar. | Actualizar (una tarea, con capturas antes y después). Habilita vidrio y acetato creíbles. **Hecho el 2026-12-14: three 0.187.0, mismo aspecto (ADR-038).** |
| B5 | El anteojo se apoya siempre en el mismo punto (landmark 168 con corrimientos fijos) | `constants.ts:58-60` | Un marco de puente ancho debería caer más abajo en una nariz fina; hoy todos calzan igual. | "Calce físico": bajar el marco hasta que el puente toque la nariz, usando `bridge_mm` y el ancho de la nariz. Va después de B1. **Primer paso hecho el 2026-12-15 (ADR-039):** la altura ya sale del centro de las lentes y de las pupilas; el calce con la nariz queda como refinamiento después de B1. |
| B6 | Suavizado con interpolación de coeficiente variable | `engine.ts:429-446` | Aceptable; queda algo de temblor en reposo o de demora en movimiento. | Filtro One Euro (estándar para esto) sobre posición y rotación. |
| B7 | El valor de respaldo del alto de cara es 75 mm y el real ronda 110 | `constants.ts:55` | Si el modal abre con la cara girada (sin muestras de iris todavía), el anteojo sale ~45 % más grande hasta el primer cuadro de frente. | Corregir el valor a ~110 y no mostrar el anteojo hasta tener la primera calibración. |

### 3.3 Rendimiento

| # | Hallazgo | Dónde | Arreglo |
|---|---|---|---|
| C1 | `preserveDrawingBuffer: true` permanente, solo para poder sacar la foto | `scene.ts:95` | Capturar en la misma tarea que el dibujo y apagar la opción (mejora en celulares). |
| C2 | Lienzo fijo de 960 px por densidad de pantalla hasta 2 (1920 px en celular) | `scene.ts:4,96` | Bajar la resolución sola si los cuadros por segundo caen. |
| C3 | GLB sin comprimir (el "Acetato" pesa 5 MB) y panorama HDR de 1,48 MB | `public/models-dev/` (P-07) | Meshopt o Draco + texturas KTX2/WebP; panorama en un formato liviano. Presupuesto propuesto: ≤ 1 MB por marco. |
| C4 | No hay ninguna medición de rendimiento en un celular de gama media | `01-analisis.md` (rendimiento `TBD`) | Medir en un Android de gama media y fijar el objetivo (propuesta: ≥ 24 cuadros por segundo y primer marco en < 5 s con 4G). |

### 3.4 Uso y accesibilidad

| # | Hallazgo | Dónde | Arreglo |
|---|---|---|---|
| D1 | "Ver en 3D" es un cartel "próximamente" | `ui/widget.ts:165` | Implementarlo (RF-03 lo promete desde la Fase 0). Es además la salida cuando no hay cámara. |
| D2 | El modal no retiene el foco ni bloquea el scroll de la página; Escape solo funciona con el foco adentro | `ui/widget.ts:213-217` | Foco atrapado en el modal, `inert` en el resto, scroll bloqueado mientras está abierto. |
| D3 | Cámara ocupada por otra aplicación (`NotReadableError`) muestra "Revisá tu conexión" | `ui/widget.ts:333-335` | Mensaje propio: "Otra aplicación está usando la cámara". |
| D4 | Las miniaturas son un ícono genérico igual para todos | `ui/widget.ts:526` | Miniatura real por marco (la genera el pipeline; ya está prevista en `frames.thumbnail_url`). |
| D5 | Los textos están sueltos en el código | `ui/widget.ts:25-48` | Pasarlos a un diccionario antes de pensar en portugués. |

### 3.5 Pipeline 3D (`blender/prototype_postprocess.py`)

| # | Hallazgo | Dónde | Arreglo |
|---|---|---|---|
| E1 | La escala sale de `2 × calibre + puente + 12 mm` de terminales, un supuesto fijo | líneas 34 y 334-336 | El script ya tiene la máscara de cada lente alineada con la malla: **el ancho del hueco de la lente es el calibre**. Escalar con eso y verificar con el puente (distancia entre huecos); si no cierran, avisar. |
| E2 | El largo de patilla no se usa | `main()` | Escalar la profundidad con `temple_mm` (en el metálico, frente y patillas diferían ~8 %). |
| E3 | Las lentes se detectan con umbrales fijos de color | líneas 35-41, 90-95 | Falla con lentes degradé, espejadas o de color y con acetato translúcido. Hace falta segmentación más robusta o marcar la lente a mano en la revisión. |
| E4 | Sin textura ni color real: dos materiales en una tabla | líneas 28-33 | Biblioteca de materiales PBR (acetatos, carey, metales) + color tomado de la foto. |
| E5 | Sin reducción de malla, compresión ni miniatura; lee solo la primera primitiva del GLB | líneas 64, 285-314 | Pasarlo a Blender headless como estaba previsto: decimado, UV, exportación comprimida, render de miniatura. |
| E6 | La generación depende del Colab gratuito con dependencias sin fijar (cuatro fallas de entorno en la primera corrida) | `notebooks/`, bitácora | Fijar versiones exactas; evaluar una API paga por marco (sección 6). |

### 3.6 Legal y de negocio

| # | Hallazgo | Arreglo |
|---|---|---|
| F1 | **Ninguno de los seis marcos actuales sirve para el video de la Fase 0 tal como están.** Los tres de Sketchfab son CC-BY (exigen acreditar al autor en el video) y los tres de IA salen de fotos de Ray-Ban y Guess bajadas de una tienda, "solo para la prueba interna" (bitácora, 2026-10-18). | Grabar el video con marcos con derechos: fotos propias de marcos del piloto, o modelos propios (sección 6). |
| F2 | El repo original sigue sin archivo `LICENSE` y el issue no se abrió (ADR-023) | Abrirlo antes de vender. El riesgo es bajo (el código se reescribió), pero es gratis cerrarlo. |
| F3 | Licencia de Hunyuan3D: restricción territorial, leyenda de IA (P-16) e inconsistencia entre `LICENSE` y `setup.py` | Ver sección 6. |
| F4 | Sin términos de servicio ni política de privacidad | Redactarlos antes del piloto: el video no sale del dispositivo, la DP es una estimación, la óptica garantiza los derechos de sus fotos. |
| F5 | Sin nombre comercial ni dominio (P-03) | Bloquea el CDN, R2 con dominio propio y la marca del pie del modal. |

### 3.7 Base de datos

**No hay base de datos.** Verificado el 2026-12-14: el repo no tiene `supabase/`, migraciones, `worker/` ni `panel/`, y en la organización de Supabase hay tres proyectos, todos de otros productos; ninguno es de Espejo Virtual. Lo único que existe es el borrador de `02-arquitectura.md` (esquema de tres tablas y políticas RLS). Revisado como borrador:

| # | Hallazgo | Por qué importa | Propuesta |
|---|---|---|---|
| G1 (**resuelto por ADR-037**; borrador en `02-arquitectura.md`) | `frames` mezcla dos cosas: el marco en el catálogo de una óptica y el modelo 3D | Con esa forma, el mismo anteojo vendido por diez ópticas se digitaliza y se guarda diez veces. Fittingbox (195.000 marcos) y Auglio (100.000) viven de digitalizar una vez y reutilizar. | Separar `models` (el 3D: marca, modelo, color, medidas, GLB, miniatura, origen, `ai_generated`, estado de revisión) de `frames` (la óptica, el modelo que usa, su nombre, su `product_url`). **Contradice ADR-012 (tres tablas)**: hay que decidirlo antes de la primera migración, porque después es una migración de datos. Ver sección 6. |
| G2 | `try_on_events` no identifica la sesión | No se pueden contar pruebas ni usuarios únicos, que es la unidad con la que toda la competencia cobra y reporta (Fittingbox: 500 pruebas/mes; Auglio: 200 usuarios únicos). | Sumar un `session_id` aleatorio por apertura del modal (sin cookie, no identifica a nadie), el evento `error` (A10) y un índice `(tenant_id, created_at)`. |
| G3 | Faltan columnas de decisiones ya tomadas o pendientes | `ai_generated` (P-19), vencimiento del `trial` (ADR-018 lo deja `TBD`), alto de lente y ancho total (guía de talle), identificador del producto en la tienda (vínculo con WooCommerce). | Agregarlas en la primera migración; son baratas ahora y caras después. |
| G4 | Sin `check` sobre `status`, `kind`, `model_status` y `event` | Un valor mal escrito a mano deja a una óptica sin catálogo sin ningún error. | Ya estaba propuesto en `02-arquitectura.md`; aplicarlo. |
| G5 | RLS: el diseño es correcto; faltan detalles | `is_operator()` sin `search_path` fijo; las políticas consultan `tenants` por `owner_user_id` sin índice. | Fijar `search_path`, indexar `tenants.owner_user_id` y `frames.tenant_id`, y probar con los cuatro roles (dueño, otra óptica, operador, anónimo) como dice `04-desarrollo.md`. |
| G6 | Una sola `api_key` por óptica | Rotarla corta el servicio hasta que la óptica pegue el snippet nuevo (`06-mantenimiento.md`). | Aceptar el corte en el piloto; anotarlo. |
| G7 | Abiertos que bloquean la Fase 1 | P-04 (cómo escribe eventos el Worker), P-08 (cómo se identifica al operador), P-03 (dominio). | Las recomendaciones de `07-decisiones.md` siguen siendo válidas. |

Costo: crear el proyecto de Supabase empieza a correr los USD 10/mes (ADR-005).

## 4. Competencia (investigación del 2026-12-14)

Precios y funciones tomados de las páginas públicas de cada proveedor ese día; cambian seguido. Ningún producto se probó en un dispositivo real: peso, tiempos de carga y realismo comparados quedan sin verificar. Las cifras de precisión y conversión son declaraciones de cada proveedor, sin evidencia independiente.

### 4.1 Quién es quién

| Producto | Precio de entrada | Modelos 3D | DP | Lo mejor | Lo flojo |
|---|---|---|---|---|---|
| **Fittingbox** (Francia) | Shopify: USD 59/mes (10 productos, 500 pruebas), 99 (50 / 1.500), 199 (200 / 3.500). Sitio propio: a cotizar | Base de 195.000+ marcos de 1.200+ marcas. Estudio propio: hay que mandar el marco físico, ~3 semanas, **EUR 22 a 250 por marco**. También 3D con IA desde 2 fotos, desde EUR 9 | Módulo aparte, **con tarjeta**. Dice ±1 mm en 7 de 10 y ±2 mm en 96 % | Quitar el anteojo puesto (patentado), base de marcas, "garantía de talle" | Lo diferencial es módulo pago y a cotizar; 10 productos en el plan de entrada; digitalizar desde Argentina es lento y caro |
| **Auglio** (Eslovaquia) | Shopify: USD 49/mes (15 productos, 200 usuarios únicos), 119 (100 / 1.500, con DP), 369 (400 / 5.000, con estadísticas). WordPress: desde USD 119 | Tres niveles: "semi-3D" desde 2 fotos (ellos mismos lo describen como un 2D ubicado en el espacio), asistido por IA y 3D completo **desde USD 35 por marco** | Automática, sin tarjeta, desde el plan de USD 119. Cifras propias que no coinciden entre sí (±1,5 mm en 91 %; 2 mm en 7 de 10) | DP sin tarjeta dentro del espejo; precio por marco publicado | 3,8 con 20 reseñas en Shopify, 20 % de una estrella: el probador desaparece tras publicar productos, cambian los ejecutivos de cuenta, una disputa de cobro con una óptica brasileña. El plugin de WordPress tiene 60+ instalaciones |
| **GlassOn** | Shopify: gratis 2 meses (10 modelos), USD 49/mes (50), 199 (300) | 3D desde 2 fotos **en menos de 24 h** | Incluida desde USD 49 | Quitar el anteojo puesto y visor 360 incluidos | Sin base de marcas; 3 reseñas |
| **Bisell** (Tiendanube, Argentina) | Abono mensual sin publicar + modelado cotizado aparte | 3D desde 5 fotos de celular + medidas, **~10 días hábiles** | No tiene | Ya está en Tiendanube; usa medidas reales | Sin DP, 0 reseñas, entrega lenta |
| Jeeliz | Widget marcado como legado; ahora empujan 3D con IA | — | No | — | — |
| Perfect Corp, Banuba, DeepAR | USD 249/mes para arriba o SDK por usuario activo | Genéricos, sin catálogo óptico | Perfect Corp tiene DP sin tarjeta | — | Fuera del alcance de una óptica chica |

Fuentes: [Fittingbox en Shopify](https://apps.shopify.com/glasses-virtual-try-on-by-fittingbox), [estudio 3D de Fittingbox](https://fittingbox.com/en/digital-frames/3d-studio), [DP de Fittingbox](https://fittingbox.com/en/optical-fit/solutions/pd-measurement), [Auglio en Shopify](https://apps.shopify.com/magic-mirror-fashion-optics-jewelry), [semi-3D contra 3D completo](https://auglio.com/en/news/article/45-semi-3d-vs-full-3d-eyewear-models), [GlassOn](https://apps.shopify.com/glasson), [Bisell](https://www.tiendanube.com/tienda-aplicaciones-nube/bisell-probador-virtual).

Corrección a `01-analisis.md`: **Bisell no estaba en el análisis** y es el competidor local más directo. No apareció ningún producto relevante llamado "PDMeasure"; la herramienta que Sebastian usó en octubre es una web de DP por iris, no un competidor del espejo.

### 4.2 Qué es básico y qué diferencia en 2026

| Función | Fittingbox | Auglio | GlassOn | Bisell | Nosotros hoy |
|---|---|---|---|---|---|
| Prueba en vivo sin app, celular y PC | Sí | Sí | Sí | Sí | Sí |
| 3D desde fotos | Sí | Sí | Sí, <24 h | Sí, 10 días | Prototipo manual |
| Foto y compartir | Sí | — | — | Sí | Foto sí; compartir no |
| Carrito / ver producto | Sí | — | — | Sí | "Ver producto" sí |
| Plugin de tienda | 5 plataformas | 9+ | Shopify, PrestaShop | Tiendanube | Ninguno |
| Visor 360 | Módulo | Plan caro | Incluido | — | **Falta** (cartel) |
| Estadísticas | Sí | Plan caro | — | Sí | **Falta** |
| DP | Módulo, tarjeta | Desde USD 119 | Sí | No | Sí, sin validar |
| Talle real | "Garantía" | — | — | Medidas en mm | Escala en mm (por iris) |
| Quitar el anteojo puesto | Módulo | Extra | Incluido | No | No |
| Tinte / fotocromático | Módulo | Extra | Básico | No | No |
| Forma de cara | Módulo | Extra | No | No | No |
| DP monocular, de cerca, altura | No publicado | No | No | No | De cerca: ya se calcula y no se muestra |
| **Validación publicada de la DP** | **No** | **No** | **No** | — | No |

### 4.3 "La mejor del mercado": qué es alcanzable

**Decidido el 2026-12-14 (ADR-036, reemplaza a ADR-014 "competir por mercado local, no por tecnología").**

Ser los mejores en todo no es realista: Fittingbox tiene 195.000 marcos ya digitalizados y la remoción de anteojos patentada. Sí es alcanzable ser **los mejores para una óptica chica o mediana de Argentina**, en cinco frentes donde la competencia tiene huecos comprobables:

1. **3D completo, desde fotos de celular, en 24–48 h y a precio de "semi-3D".** La referencia a batir es USD 35 por marco (Auglio) y 24 h (GlassOn); el rival local tarda 10 días hábiles.
2. **La única DP con metodología y validación publicadas.** Nadie en el mercado lo hace (sección 5). Un estudio chico con un óptico local alcanza para ser los únicos.
3. **Precio en pesos, publicado, sin tope de 10 productos**, con Tiendanube, WooCommerce y Mercado Shops. Ni Fittingbox ni Auglio listan las plataformas locales.
4. **Realismo a la par**: perspectiva, sombras, materiales (sección 3.2). Es trabajo de semanas, no de años.
5. **Soporte que responde.** Las reseñas malas de Auglio son por soporte y cobros, no por tecnología.

Lo que queda fuera por ahora: quitar el anteojo puesto (patentes de Fittingbox, dificultad alta) y la base de marcas de marca (sección 6).

## 5. DP: cómo llevar el error al mínimo

### 5.1 Qué precisión hace falta y cuál existe

| Dato | Valor | Fuente |
|---|---|---|
| Error admisible en el centrado (ANSI Z80.1, vía fuente secundaria) | ~2,5 mm hasta ±2,75 dioptrías; ~1,7 mm a 4 D; ~1,1 mm a 6 D; ~0,8 mm a 8 D | [Eyecare Business](https://eyecarebusiness.com/issues/2012/december/understanding-prism-part-2-verifying-prescribed-and-unwonted-prism/) + regla de Prentice |
| Los métodos clínicos entre sí | Regla contra pupilómetro: sesgo +0,5 mm, acuerdo entre −0,9 y +2,0 mm | [Jung y Chu 2024](https://doi.org/10.2147/OPTO.S491431) |
| Mejores apps (iPhone con sensor de profundidad) | Error medio 0,5 mm; acuerdo ±2,3 mm | [Han et al. 2023](https://doi.org/10.7759/cureus.42744), [Jung y Chu 2024](https://doi.org/10.2147/OPTO.S491431) |
| Herramientas web (con o sin tarjeta) | **Ningún estudio independiente publicado** | — |
| Progresivos | Piden DP por ojo a ~±1 mm y altura de montaje | — |

Conclusión: la referencia clínica misma tiene ~±1 mm de incertidumbre. Una DP web sirve para monofocales de graduación baja y media; no para progresivos. Bajar de ~1 mm de error medio con una cámara común no tiene respaldo publicado.

### 5.2 Por qué el método actual tiene un piso

La app usa el iris como regla de 11,7 mm. El diámetro real varía entre personas: 11,77 ± 0,37 mm en hombres y 11,64 ± 0,47 en mujeres, con rango de 10,7 a 12,6 ([Rüfer 2005](https://pubmed.ncbi.nlm.nih.gov/15778595)). Ese ±4 % se traslada entero a la DP: **~2,5 mm de desvío, ~2 mm de error medio y ±5 mm en el 95 % de los casos, aunque el software fuera perfecto.** Ninguna mejora de código baja de ahí sin una referencia propia de cada persona.

Encima de ese piso hay errores que sí son nuestros:

| Fuente | Dónde | Magnitud | Arreglo |
|---|---|---|---|
| El diámetro promedia el horizontal y el vertical | `engine.ts:496-500` | El vertical lo tapan los párpados: mirando hacia abajo (celular en la mano) se achica, el iris "mide menos" y la DP sube. Puede explicar parte de los 62 mm en celular contra 58–59 en PC. | Usar solo el horizontal, que es además el que miden los estudios. |
| Las distancias se toman en 3D con la profundidad de MediaPipe | `engine.ts:491-493`, `helpers.ts:40` | Para los puntos del iris esa profundidad es ruidosa y mete error en la regla misma. | Medir en 2D y corregir el giro con la matriz de pose (B1). |
| Iris de 20 px como mínimo | `constants.ts:84` | Con 20 px, un píxel de error son 5 %: 3 mm de DP. | Pedir 1920×1080 durante la medición, exigir ≥ 40 px y afinar el borde del iris sobre el recorte del ojo a resolución completa (ajuste por debajo del píxel). |
| El contorno de MediaPipe puede no ser el iris anatómico | — | Una prueba informal con 102 caras marcadas a mano encontró el diámetro 5,9 % grande ([nota](https://dev.to/oliver_k_c5e4f0bad933014/59-of-102-faces-came-out-round-calibrating-an-in-browser-mediapipe-classifier-against-a-research-59ni)). No es un estudio; si fuera cierto, la DP de Sebastian pasaría de 60,5 a 64,1 mm, justo lo que da Auglio. | Calibrar la constante con datos propios (5.3, paso 0). |
| Filtro de pose solo por giro lateral | `constants.ts:85` | 10° de giro sin corregir son ~1 mm. | Pose completa con la matriz; aceptar < 5°. |
| No se pide sacarse los anteojos | `ui/widget.ts:25-30` | La graduación deforma el tamaño aparente del iris y corre las pupilas. | Indicación antes de medir. |
| Se mira la pantalla, no la cámara | — | Corre ~1,3 mm la DP de cada ojo; la total casi no cambia. | Punto de mirada pegado a la cámara (importa para la DP por ojo). |

La corrección de convergencia que ya está implementada (`engine.ts:514-524`) es correcta: da +1,6 mm a 40 cm, igual que la fórmula de referencia. No hay que tocarla.

### 5.3 Los valores de Sebastian siguen sin resolverse

| Método | DP de lejos |
|---|---|
| Tarjeta en la frente, corregida por profundidad | ~59 mm |
| Nuestra app (iris) | 60,5 mm |
| Iris con el contorno corregido ×1,059 (hipótesis) | ~64 mm |
| Auglio | 63–64 mm |

Las pruebas caseras se contradicen entre sí. **Lo único que lo resuelve es un pupilómetro**, y es la misma tarea que está pendiente desde octubre. Es la medición más valiosa de todo el proyecto y cuesta una visita a una óptica.

### 5.4 Plan de DP

| Paso | Qué | Costo | Resultado esperado |
|---|---|---|---|
| **0. Verdad de referencia** | (a) DP de Sebastian con pupilómetro. (b) Prueba de la cara impresa: imprimir una cara a tamaño real, medir en el papel el iris y la distancia entre pupilas con una regla y pasarla por el widget con `?debug=1`. Separa el sesgo del modelo de la anatomía, sin depender de nadie. (c) En la óptica del piloto, 10–30 personas con pupilómetro y nuestros números crudos en dos dispositivos. | Una tarde; $0 | Saber si la constante correcta para nuestro contorno es 11,7 u otra (~12,4), y cuánto se dispersa. |
| **1. Iris bien medido** | Los arreglos de 5.2: horizontal, 2D + pose, alta resolución, borde fino, filtros de calidad (parpadeo, nitidez), sin anteojos, constante calibrada con el paso 0. | 3–5 días | Misma DP en todos los dispositivos (diferencia < 1 mm); error medio ~2 mm, que es el piso del método. |
| **2. Modo preciso con tarjeta** (opcional para el usuario) | Detectar la tarjeta sola (sin clics), corregir su plano respecto de los ojos con la profundidad de la malla, rechazarla si está inclinada, y usarla para medir **el iris de esa persona**. | 1–2 semanas | Error medio estimado 1–1,5 mm. Es el método de Fittingbox; Auglio no lo tiene. Ofrecer los dos: rápido sin tarjeta y preciso con tarjeta. |
| **3. Estudio de validación** | 40–50 personas en la óptica del piloto: pupilómetro dos veces por el mismo óptico, contra la app en Android, iPhone y notebook, con y sin tarjeta. Reportar sesgo, desvío, acuerdo al 95 %, error medio, % dentro de ±1 y ±2 mm. | 2–3 semanas de calendario; tiempo del óptico | Cifras propias publicables. Nadie en el mercado las tiene. |
| **4. Mostrar más con lo que ya hay** | DP de cerca (ya se calcula), DP por ojo (solo en modo preciso), y el resultado con su margen según el modo. | 1–2 días | Cubre el hueco "monocular / cerca" de toda la competencia. |

Metas (estimaciones a confirmar con el paso 3, no mediciones): iris solo, ~2–2,5 mm de error medio; con tarjeta corregida, ~1–1,5 mm; con tarjeta, varios cuadros y pose, ~0,8–1,2 mm.

Fuera de alcance web: los ~0,5 mm de las apps de iPhone salen del sensor de profundidad, que Safari no expone. Una app nativa sería una tecnología nueva fuera de los documentos; queda anotada, no propuesta.

Regulación: en Estados Unidos el pupilómetro es Clase I exento; en Argentina la Disposición 9688/2019 de ANMAT alcanza a las aplicaciones con finalidad médica ([texto](https://www.argentina.gob.ar/normativa/nacional/norma-332646/texto)). Si una "DP estimada informativa" entra ahí no está verificado: conviene consultarlo antes de publicar cifras de precisión. Mantener ADR-010 al pie de la letra es la protección de hoy.

## 6. Banco de marcos y lentes 3D

Precios y licencias verificados el 2026-12-14 en las páginas de cada proveedor; hay que releerlos antes de decidir. Nada de esto es asesoramiento legal.

### 6.1 No hay atajo: nadie vende ni regala una base

| Camino | Resultado |
|---|---|
| Licenciar la base de Fittingbox | No viable: sin precio público y sus términos prohíben usar los modelos para armar una base competidora ([términos](https://fittingbox.com/en/legal-information/digital-assets)). |
| Pedir CAD o GLB a fabricantes | No encontré ningún portal que entregue 3D a minoristas. Marchon y De Rigo digitalizan vía Fittingbox; Safilo, con otros proveedores. |
| Marcas y distribuidores argentinos | Sin información pública. Hay que preguntarles directo (6.6). |
| Comprar en TurboSquid o CGTrader | Sus licencias exigen que el modelo no se pueda extraer; un GLB servido al navegador se extrae. Además los modelos de marca son de uso editorial ([TurboSquid](https://blog.turbosquid.com/turbosquid-3d-model-license/), [CGTrader](https://www.cgtrader.com/pages/terms-and-conditions)). |
| Sketchfab | Sirven solo CC0 y CC-BY (con crédito visible). "Descargable gratis" no significa CC: la licencia Standard prohíbe este uso ([licencias](https://sketchfab.com/licenses)). Hay cientos de resultados, pero entre los pesados, los de juguete y los que llevan nombre de marca quedan **decenas utilizables, no cientos**. |
| Fotogrametría, escáner de luz estructurada, Gaussian Splatting | Fallan justo en lo que es un anteojo: fino, brillante y transparente. Descartados; el escáner (USD 700–2.300) queda pospuesto. |

Cómo lo hacen los que tienen 100.000 marcos: digitalizan una vez y reutilizan. Los términos de Fittingbox lo dicen sin vueltas: el modelo es de Fittingbox, el cliente recibe una licencia de uso, y lo que se digitaliza para un cliente pasa a la base y se vende a otros. **El banco se construye; no se compra.** Y se construye solo si el modelo 3D se puede reutilizar entre ópticas (G1 de la sección 3.7).

### 6.2 Dos bancos distintos

**A. Catálogo genérico propio (50–100 marcos).** Sirve para el video, para el `trial` antes de que lleguen los marcos de la óptica y para las ópticas que venden marcos sin marca.
- 15 a 20 formas base propias (rectangular, redondo, ojo de gato, aviador, cuadrado grande, al aire, etc.) por 4 a 6 materiales: 60 a 120 variantes.
- Hechas con el generador paramétrico de 6.3, sin fotos de productos de marca y sin nombres de modelos registrados.
- Complemento: una curaduría chica de Sketchfab CC0/CC-BY sin marcas, guardando captura de la licencia al bajarlos.
- Los seis marcos actuales no entran: tres exigen crédito y tres salen de fotos de Ray-Ban y Guess (F1).

**B. Gemelos digitales de lo que vende cada óptica**, que alimentan una biblioteca compartida. Es el activo que crece con cada cliente.

### 6.3 Pipeline recomendado, según el tipo de marco

| Tipo | Método | Costo de cómputo | Trabajo humano (estimado) | Riesgo |
|---|---|---|---|---|
| Acetato y pasta gruesa | IA multivista como referencia + post-proceso + material de biblioteca. Es lo que ya funciona (el "IA · Sol" quedó excelente). | $0 en Colab (frágil), o USD 0,03–0,90 por marco en una API por uso | 20–45 min | Lentes degradé o espejadas, logos |
| Metal fino y al aire | **Plantilla paramétrica**: el aro se genera barriendo un perfil sobre el contorno de la lente tomado de la foto de frente; puente, plaquetas, bisagras y patillas salen de plantillas ajustadas con las medidas y la foto lateral. | $0 | 15–40 min, después de construir el generador | Requiere desarrollo: 2–3 semanas |
| Casos difíciles o urgentes | Modelador freelance | Desde USD 35 por marco, ~3 días | Revisión | Calidad variable |

Por qué la plantilla paramétrica es la apuesta principal:
- La IA falla justo en metal fino. Fittingbox mismo no garantiza su nivel "desde fotos" en marcos finos, al aire ni con lentes degradé.
- **La mitad ya está hecha**: `prototype_postprocess.py` ya extrae el contorno de cada lente de la foto de frente, lo alinea y lo lleva a milímetros. Ese contorno es la entrada del generador.
- Es determinista, no depende de ninguna licencia de terceros, no lleva la leyenda de IA (P-16) y sale liviano.
- Las variantes de color cuestan casi nada: misma geometría, otro material. La competencia las cobra aparte (USD 9 por color en LessLens).
- Opción a explorar: los laboratorios ópticos tienen el contorno exacto de cada lente en su trazador, en formato OMA (estándar público de The Vision Council, con lectores de código abierto). Si la óptica puede exportarlo, el contorno deja de depender de la foto. **No está verificado que las ópticas lo guarden**: hay que preguntarlo en el piloto.

Materiales: una biblioteca propia de materiales (acetato negro, carey, cristal, metales dorado, plateado y negro mate; lente clara, G-15, marrón, degradé, espejada) con el color tomado de la foto. Para estampados como el carey, la propia foto de frente se proyecta como textura.

Motores de IA (amplía P-02):

| Opción | Licencia | Costo | Nota |
|---|---|---|---|
| Hunyuan3D 2.x en Colab (lo actual) | Comunitaria de Tencent: excluye UE, Reino Unido y Corea del Sur; pide rotular lo generado | $0 | Argentina está dentro del territorio. Entorno frágil (cuatro fallas en la primera corrida). |
| Hunyuan 3.x por API | Términos sin verificar | ~USD 0,50–0,90 por modelo | Sin costo fijo. |
| TRELLIS.2 (Microsoft) | MIT, sin restricción territorial | ~USD 0,03 por generación en un revendedor | No verifiqué si acepta varias vistas. Vale una prueba con los mismos tres marcos. |
| Meshy, Rodin | Uso comercial solo en planes pagos | USD 20–120/mes | Costo fijo: descartados por la regla del proyecto. |

### 6.4 Entrega web (cierra la recomendación de P-07)

- Presupuesto por marco: ≤ 1 MB, ≤ 40.000 triángulos, texturas de 1K (guía de Khronos 3D Commerce para un ítem entre varios).
- Compresión Meshopt antes que Draco (decodifica más rápido y su decodificador pesa mucho menos); texturas WebP o KTX2.
- Dependía de actualizar three.js (P-17): la 0.113 no leía esas extensiones. Resuelto por ADR-038 (three 0.187).

### 6.5 Costo y precio de referencia

Costo propio por marco: centavos de cómputo más 20–45 minutos de trabajo. El mercado cobra USD 35–39 por marco en 3D completo (Auglio, LessLens), USD 9 por color extra, y entre EUR 9 y 250 en Fittingbox según el nivel. Hay margen para cobrar bastante menos que eso en pesos y que el número cierre. El precio sigue `TBD` y lo define el piloto.

### 6.6 Qué pedir

**A cada óptica** (reemplaza el protocolo de `02-arquitectura.md`; cierra P-15 si se aprueba):
- Fotos: frente, lateral a 90°, tres cuartos, desde arriba y **la patilla por dentro** (ahí están impresas las medidas). Patillas abiertas, fondo blanco, luz pareja, 2.000 px o más.
- Medidas: calibre, alto de lente, puente, patilla y ancho total. Material, color y tipo de lente.
- El archivo del trazador (OMA) si lo tienen.
- Declaración de que son vendedores autorizados y tienen derecho a usar las fotos.

**A distribuidores y marcas argentinas** (Ranieri, Rusty, Vulk, Infinit, Mormaii, Reef, Union Pacific y similares): si tienen CAD o renders, y si les interesa digitalizar su colección una vez para todas las ópticas que les compran. Es el camino por el que Fittingbox llegó a 195.000 marcos, y abre otro tipo de cliente: el distribuidor.

### 6.7 Trampas a evitar

- Usar fotos de producto de un fabricante como insumo sin autorización (los tres marcos de IA actuales).
- Publicar un CC-BY sin crédito, o tomar por CC un modelo "gratis" con licencia Standard.
- Hunyuan3D con clientes o tráfico en la UE, el Reino Unido o Corea del Sur.
- Formas y nombres registrados en el catálogo genérico.
- Reutilizar entre ópticas un modelo sin que los términos lo permitan: ADR-037 exige que la óptica lo autorice y declare ser vendedora autorizada.

## 7. Plan por etapas

Tiempos en días de trabajo a tiempo completo; a media máquina, el doble. Costo fijo: los USD 10/mes de Supabase y el dominio (P-03); ninguna etapa agrega otro.

| Etapa | Qué | Duración | Salida |
|---|---|---|---|
| **0. Cerrar lo abierto** | Decisión P-03 (P-20 y P-21 resueltas: ADR-036 y ADR-037). Pupilómetro y prueba de la cara impresa (5.4, paso 0). Prueba con cámara de la UI nueva. Matriz de dispositivos con Safari iOS e Instagram (A9). Issue del `LICENSE`. | 1 semana, $0 | Se sabe cuánto erra la DP y en qué dispositivos anda. |
| **1. Motor de producción** | En este orden: three.js al día (P-17) → pose y perspectiva (B1) → malla oclusora (B2) → sombra y luz (B3) → fallas del dispositivo (A5, A8) → MediaPipe propio con respaldo (A1, A2) → cargador liviano (A3) → "Ver en 3D" (D1) → foco y scroll del modal (D2) → arreglos chicos (A6, A7, B7, C1). | 2–3 semanas | Video de 30 s con marcos propios. ≥ 24 cuadros por segundo en un Android de gama media. |
| **2. DP v2** | Pasos 1 y 4 de 5.4. El modo con tarjeta (paso 2) va después del piloto si los datos lo piden. | 1 semana | Misma DP en todos los dispositivos. |
| **3. Backend mínimo** | La Fase 1 del roadmap con el esquema corregido (3.7): Supabase, Worker con `/v1/catalog` y `/v1/events`, R2, `widget.js` versionado. | 1 semana | El widget lee el catálogo de una óptica real. |
| **4. Banco 3D v1** | Post-proceso productivo en Blender (E1–E5), generador paramétrico, biblioteca de materiales, compresión, miniaturas, catálogo genérico de 15–20 formas. | 3–4 semanas | Un marco nuevo en menos de 45 minutos de trabajo. |
| **5. Piloto** | Una óptica, 10–20 marcos suyos, formulario y panel mínimos. El estudio de validación de la DP (5.4, paso 3) se hace ahí. | 1 mes | La óptica dice cuánto pagaría; cifras propias de DP. |
| **6. Producto vendible** | Panel, términos y privacidad, plugin de Tiendanube y WooCommerce, cobro, DP con tarjeta, y del backlog: compartir, carrito, guía de talle y tinte de lentes. | 2–3 meses | Se vende sin trabajo artesanal por cliente. |

Las etapas 2, 3 y 4 no dependen entre sí y pueden intercalarse. Hasta el piloto son 8 a 10 semanas de trabajo.

Por qué el motor va antes que el backend: el backend es una semana de trabajo conocido; el realismo es lo que la óptica ve en el video y lo que decide si hay piloto.

## 8. Decisiones que necesito de Sebastian

1. ~~**P-20 — ¿Se revierte ADR-014?**~~ Resuelto: sí, ADR-036.
2. ~~**P-21 — ¿El modelo 3D se puede reutilizar entre ópticas?**~~ Resuelto: ADR-037 (esquema mixto con cupo por plan). Cambia el esquema (`models` separado de `frames`, contra ADR-012) y toca una regla innegociable: "la óptica es dueña de sus registros". Propuesta: la óptica es dueña de su catálogo, sus métricas y sus fotos; el modelo 3D es del producto, con licencia de uso para la óptica, como hace toda la industria. Sin esto no hay banco.
3. **¿Cuándo te podés medir la DP con un pupilómetro?** Destraba toda la sección 5. No hace falta oftalmólogo: cualquier óptica la mide en un minuto, y si Sebastian usa anteojos recetados puede figurar en la orden de trabajo de su óptica. Mientras tanto, la hipótesis del contorno de iris se puede probar con retratos CC0 de alta resolución (pide OK para bajarlos).

El resto de los pendientes nuevos (P-22 a P-24) está en `07-decisiones.md` y no bloquea la etapa 0.

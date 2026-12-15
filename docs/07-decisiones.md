# 07 — Registro de decisiones (ADR)

Cada entrada tiene fecha, decisión, contexto, alternativas descartadas y consecuencias. Las entradas del 2026-10-18 marcadas "(plan)" se tomaron en `docs/source/plan-espejo-virtual.md` y se registran acá como punto de partida.

Para revertir una decisión hay que hacerlo explícitamente: se agrega una entrada nueva que la reemplaza, y la vieja se marca "Reemplazada por ADR-XXX". Si Sebastian decide contra una objeción de Claude, la objeción queda anotada en la entrada.

---

### ADR-001 · Procesamiento de video solo en el navegador (plan)
- **Fecha:** 2026-10-18
- **Decisión:** el tracking, el oclusor, el render 3D y la DP corren en el navegador del cliente final. Nunca se sube video ni imágenes de la cara a un servidor.
- **Contexto:** privacidad del cliente final y costo: el servidor solo sirve JSON y estáticos, y eso entra en capas gratuitas.
- **Alternativas descartadas:** procesamiento en servidor (costo de cómputo, riesgo legal por datos biométricos).
- **Consecuencias:** el rendimiento depende del dispositivo del usuario; los términos de servicio pueden afirmar que no se suben imágenes; el backend es mínimo.

### ADR-002 · Dos líneas de ingreso; el costo de generación 3D lo paga la óptica (plan) — **Modificada por ADR-037** (los anteojos de marca compartidos se digitalizan gratis dentro del cupo del plan)
- **Fecha:** 2026-10-18
- **Decisión:** abono mensual (espejo, visor 360, DP, métricas, hosting) más un cargo único por marco digitalizado. El costo de generar el 3D se traslada dentro de ese cargo.
- **Contexto:** la digitalización tiene costo variable (API y tiempo); el abono cubre el costo fijo.
- **Alternativas descartadas:** abono único que incluya digitalización ilimitada (el costo crece con el catálogo y no con el ingreso).
- **Consecuencias:** la oferta muestra los dos conceptos separados. Los precios están `TBD`.

### ADR-003 · Alta con 3 a 5 marcos digitalizados sin cargo (plan)
- **Fecha:** 2026-10-18
- **Decisión:** el alta incluye 3 a 5 marcos gratis para que la óptica vea el espejo con sus anteojos antes de decidir.
- **Contexto:** la venta se cierra cuando la óptica se ve con su propio catálogo.
- **Alternativas descartadas:** demo solo con marcos genéricos.
- **Consecuencias:** el tenant en `trial` debe ver su catálogo en el widget (ver ADR-018).

### ADR-004 · Digitalización manual al inicio, con formulario (plan)
- **Fecha:** 2026-10-18
- **Decisión:** al inicio digitaliza Sebastian (servicio manual). La óptica entrega fotos y medidas por un formulario mínimo, nunca por WhatsApp. El esquema no distingue quién carga; solo cambian los permisos RLS.
- **Contexto:** validar calidad y demanda antes de automatizar.
- **Alternativas descartadas:** pipeline automatizado desde el día uno; recibir material por WhatsApp (se pierde, no tiene estructura ni trazabilidad).
- **Consecuencias:** una tarde por óptica del piloto. La Fase 4 (automatizar) solo se hace cuando la carga manual se vuelva un problema real de tiempo.

### ADR-005 · Supabase como proyecto nuevo dentro de la organización paga (plan)
- **Fecha:** 2026-10-18
- **Decisión:** base de datos y auth en un proyecto Supabase propio, dentro de la organización paga existente. Es el único costo fijo aceptado (USD 10/mes).
- **Contexto:** separar datos y cupos de otros proyectos de Raven-Net sin pagar otra organización.
- **Alternativas descartadas:** reutilizar un proyecto existente (mezcla datos y RLS); un backend propio (costo y mantenimiento).
- **Consecuencias:** el panel habla directo con Postgres bajo RLS; Auth viene incluido.

### ADR-006 · Assets 3D en Cloudflare R2, nunca en Supabase Storage (plan)
- **Fecha:** 2026-10-18
- **Decisión:** los GLB, las texturas, las miniaturas y las fotos fuente van a R2 con dominio propio. En Postgres solo se guarda la URL.
- **Contexto:** R2 no cobra egreso; los GLB se descargan en cada prueba.
- **Alternativas descartadas:** Supabase Storage (egreso cobrado).
- **Consecuencias:** las bajas de tenants requieren borrar los objetos de R2 a mano o por script (ver `06-mantenimiento.md`).

### ADR-007 · Endpoint público en Cloudflare Workers, cacheado (plan)
- **Fecha:** 2026-10-18
- **Decisión:** el widget no habla con Supabase. Un Worker valida clave, dominio y estado y devuelve el catálogo cacheado.
- **Contexto:** capa gratuita de 100k req/día; aislar la base del tráfico público.
- **Alternativas descartadas:** que el widget consulte Supabase directo con la clave `anon`.
- **Consecuencias:** cómo se escriben los eventos de métricas sigue abierto (P-04).

### ADR-008 · Multi-tenant con RLS; la óptica es dueña de sus registros (plan) — **Precisada por ADR-037** (la óptica es dueña de su catálogo, métricas y fotos; los modelos 3D compartidos son del producto)
- **Fecha:** 2026-10-18
- **Decisión:** cada registro pertenece a un `tenant_id` y RLS se activa desde la primera migración. La óptica lee lo suyo. Al inicio solo el operador escribe en `frames`; en la Fase 4 se abre la escritura con un cambio de política, no de esquema.
- **Contexto:** evitar migraciones de seguridad posteriores.
- **Alternativas descartadas:** single-tenant o RLS "después".
- **Consecuencias:** hace falta definir cómo se identifica al operador (P-08).

### ADR-009 · Ningún modelo 3D se publica sin revisión humana (plan)
- **Fecha:** 2026-10-18
- **Decisión:** un `frame` solo pasa a `ready` cuando un humano lo revisó en el espejo. Lo mismo vale en la Fase 4 con la cola de revisión.
- **Contexto:** la calidad de la IA varía (metálicos finos, transparentes) y un modelo malo daña la venta de la óptica.
- **Alternativas descartadas:** publicación automática.
- **Consecuencias:** el tiempo de revisión es un costo del operador y entra en el precio por marco.

### ADR-010 · La DP se presenta como estimación (plan)
- **Fecha:** 2026-10-18
- **Decisión:** "DP estimada", siempre con aviso. Nunca se presenta como medición clínica.
- **Contexto:** la precisión típica con iris de 11,7 mm es de 1–2 mm.
- **Alternativas descartadas:** venderla como medición.
- **Consecuencias:** los textos del widget y los términos de servicio lo dicen explícitamente.

### ADR-011 · Licenciamiento por clave + dominios + estado (plan)
- **Fecha:** 2026-10-18
- **Decisión:** clave por tenant, whitelist de dominios y estado de suscripción. Si el tenant no está habilitado, el catálogo vuelve vacío. No hace falta más protección.
- **Contexto:** sin marcos, el widget no sirve; el valor está en los modelos y el servicio.
- **Alternativas descartadas:** ofuscación o DRM del widget.
- **Consecuencias:** la clave es pública en el HTML (ver la nota de seguridad en `02-arquitectura.md`).

### ADR-012 · Esquema mínimo de 3 tablas para el piloto (plan) — **Modificada por ADR-037** (suma `models`: cuatro tablas)
- **Fecha:** 2026-10-18
- **Decisión:** solo `tenants`, `frames` y `try_on_events`. Pagos, cupos y roles se agregan cuando exista la primera factura.
- **Contexto:** no diseñar facturación antes de saber cuánto paga una óptica.
- **Alternativas descartadas:** esquema completo de SaaS desde el inicio.
- **Consecuencias:** el panel completo (Fase 3) espera a que las tablas estén cerradas.

### ADR-013 · Cobro por transferencia y activación manual; MercadoPago con más de cinco clientes (plan)
- **Fecha:** 2026-10-18
- **Decisión:** al principio se cobra por transferencia y se activa a mano. Las suscripciones de MercadoPago llegan con más de cinco clientes.
- **Contexto:** no vale la pena automatizar el cobro de pocos clientes.
- **Alternativas descartadas:** pasarela automática desde el día uno.
- **Consecuencias:** `tenants.status` se cambia a mano.

### ADR-014 · Competir por mercado local, no por tecnología (plan) — **Reemplazada por ADR-036**
- **Fecha:** 2026-10-18
- **Decisión:** posicionamiento local (español, WordPress/WooCommerce, MercadoPago, servicio de digitalización), no superioridad técnica.
- **Contexto:** Fittingbox y Jeeliz tienen años de ventaja tecnológica; Jeeliz tiene un plan gratuito en Shopify.
- **Alternativas descartadas:** competir en realismo o en catálogo.
- **Consecuencias:** **la investigación del 2026-10-18 muestra que "español" y "WooCommerce" ya los cubren Fittingbox y Auglio.** La decisión sigue en pie, pero los argumentos se revisan en P-09.

### ADR-015 · Realismo: escala en mm, origen en el puente, lentes planos, oclusor (plan)
- **Fecha:** 2026-10-18
- **Decisión:** modelos escalados en mm con calibre-puente-patilla, origen en el puente (X sien, Y arriba, Z adelante), lentes reemplazados por dos superficies planas de vidrio, oclusor facial que solo escribe profundidad.
- **Contexto:** es la diferencia entre "sticker" y "natural".
- **Alternativas descartadas:** usar la geometría de lentes de la IA; escalar a ojo.
- **Consecuencias:** las tres medidas son obligatorias en el formulario; el script de Blender las necesita.

### ADR-016 · El spike parte de `alperenuzun/basic-virtual-tryon-glasses`; build con Vite (plan)
- **Fecha:** 2026-10-18
- **Decisión:** se parte de ese repo (TypeScript, MediaPipe, Three.js, con oclusor). Vite lo empaqueta como un solo `widget.js` con Shadow DOM.
- **Contexto:** ahorra semanas de base técnica.
- **Alternativas descartadas:** empezar de cero.
- **Consecuencias:** hay que revisar la licencia del repo al clonarlo (resuelto en ADR-023). Dónde vive el código es P-06.
- **Nota (2026-10-18):** el repo original no es TypeScript: es JavaScript con React 16 y react-scripts 3.4. El plan lo describía mal. La migración queda como P-13.

### ADR-017 · Orden de trabajo y diseño (plan; la parte del widget, reemplazada por ADR-030)
- **Fecha:** 2026-10-18
- **Decisión:** spike → flujos y esquema → piloto → producto vendible → pipeline automatizado. La UI del panel se diseña con Claude Design recién con las tablas cerradas (Fase 3). La UI del widget se hace en código sobre el canvas 3D, no en mockups.
- **Contexto:** no diseñar sobre supuestos.
- **Alternativas descartadas:** diseñar el panel primero.
- **Consecuencias:** el panel de la Fase 2 es mínimo y funcional.

### ADR-018 · Los tenants en `trial` también reciben catálogo
- **Fecha:** 2026-10-18 (esta sesión; aprobada por Sebastian)
- **Decisión:** la vista o función pública expone marcos `ready` de tenants con `status in ('trial','active')`. Solo `suspended` devuelve vacío.
- **Contexto:** el plan decía "tenants activos", lo que contradecía el período de prueba con 3 a 5 marcos gratis (ADR-003) y el piloto sin pago (Fase 2).
- **Alternativas descartadas:** solo `active` (rompe el trial); un estado `pilot` aparte (innecesario).
- **Consecuencias:** falta definir cuánto dura el `trial` y quién lo pasa a `suspended` al vencer (`TBD`, hoy a mano).

### ADR-019 · Esta carpeta es la raíz del repo; los documentos originales van a `docs/source/`
- **Fecha:** 2026-10-18 (esta sesión)
- **Decisión:** `C:\Archivos\Trabajos\API Espejo Virtual` es la raíz del repo; Sebastian lo inicializa y lo sube a GitHub. El plan, el prompt inicial y las instrucciones se mueven a `docs/source/` como referencia congelada; la fuente de verdad viva es `docs/`.
- **Contexto:** separar el material de origen de la documentación que se mantiene.
- **Alternativas descartadas:** dejarlos en la raíz (se confunden con los documentos vivos).
- **Consecuencias:** si el plan y `docs/` divergen, manda `docs/`.

### ADR-020 · El código del spike vive en `widget/` dentro de este repo (resuelve P-06)
- **Fecha:** 2026-10-18 (esta sesión; decidida por Sebastian)
- **Decisión:** el código de `alperenuzun/basic-virtual-tryon-glasses` se copia en `widget/` de este repo, manteniendo su licencia y el crédito al autor original. Ese código evoluciona hasta ser el `widget.js` del producto.
- **Contexto:** el spike no es descartable; es la base del widget.
- **Alternativas descartadas:** un repo separado o un fork (dos repos que mantener; después hay que mudar el código).
- **Consecuencias:** hay que verificar la licencia del repo original antes de copiarlo. Los cambios que publique el original no llegan solos; se traen a mano si interesan.

### ADR-021 · Estáticos en Cloudflare Pages (resuelve P-01)
- **Fecha:** 2026-10-18 (esta sesión; decidida por Sebastian)
- **Decisión:** `widget.js` y el panel se publican en Cloudflare Pages, plan gratuito.
- **Contexto:** Sebastian tiene Vercel Pro, que también serviría (permite uso comercial). Se eligió Pages por costo cero verificado y porque el Worker y R2 ya están en Cloudflare: un solo proveedor para dominio, DNS, estáticos, endpoint y assets. Además, el producto no depende de mantener Vercel Pro por otros motivos.
- **Verificado el 2026-10-18** ([docs de Cloudflare](https://developers.cloudflare.com/pages/functions/pricing/)): "On both free and paid plans, requests to static assets are free and unlimited". Límites del plan gratuito: 500 builds por mes, 25 MiB por archivo, 20.000 archivos por sitio.
- **Alternativas descartadas:** Vercel Pro (costo extra cero hoy, pero ata el producto a una suscripción ajena al proyecto).
- **Consecuencias:** las Pages Functions, si se usaran, consumen el cupo de Workers. Para el endpoint se usa el Worker (ADR-007).

### ADR-022 · `frames.kind` usa `sun | reading` (resuelve P-05)
- **Fecha:** 2026-10-18 (esta sesión; decidida por Sebastian)
- **Decisión:** los valores de `frames.kind` son `sun` y `reading`. En pantalla se muestran "Sol" y "Lectura".
- **Contexto:** el resto de los valores del esquema (`status`, `model_status`, `event`) ya están en inglés. No lo exige la regla del proyecto, que solo cubre nombres; es una cuestión de coherencia.
- **Alternativas descartadas:** `sol | lectura`, como estaba en el plan.
- **Consecuencias:** la primera migración usa `check (kind in ('sun','reading'))`.

### ADR-023 · Se copia el spike con la licencia MIT declarada en el README
- **Fecha:** 2026-10-18 (sesión Fase 0 día 1; decidida por Sebastian)
- **Decisión:** se copió `alperenuzun/basic-virtual-tryon-glasses` (commit `a1413d5`) en `widget/`, sin historial git, tomando como permiso la declaración "License: MIT" de su README. El texto MIT con la atribución a Alperen Uzun y la aclaración quedan en `widget/LICENSE-UPSTREAM.md`; el crédito, en `widget/README.md`.
- **Contexto:** el repo **no trae archivo `LICENSE`** y GitHub lo reporta "sin licencia". El README sí dice MIT (badge y sección). Sin el archivo no hay titular ni año.
- **Excluido de la copia:** `public/js/gsap.min.js` (licencia propia de GreenSock, no MIT) y `public/js/jquery-3.4.1.min.js`, que se cargaban pero ningún archivo usaba; y `public/obj/*` (modelos sin licencia ni procedencia, que el código no cargaba).
- **Alternativas descartadas:** frenar hasta que el autor agregue el archivo (parar el spike por un riesgo bajo).
- **Consecuencias:** **tarea de Sebastian:** abrir un issue en el repo original pidiendo que agreguen el `LICENSE`. Si el autor contestara otra cosa, hay que revisar esta decisión antes de vender.

### ADR-024 · HTTPS local con el certificado autofirmado de react-scripts
- **Fecha:** 2026-10-18 (sesión Fase 0 día 1)
- **Decisión:** el dev server corre con `HTTPS=true` (en `widget/.env.development`), que hace que react-scripts genere solo un certificado autofirmado. Escucha en `0.0.0.0`, así que el celular entra por `https://<IP-LAN>:3000`. No se agregó ninguna dependencia.
- **Contexto:** sin HTTPS no hay cámara, y desde el celular `localhost` no aplica.
- **Alternativas descartadas:** `mkcert` (certificado confiable, sin aviso; pero es una herramienta nueva y en el celular hay que instalar su CA a mano); túnel tipo `cloudflared` o `ngrok` (servicio externo, el video sigue local pero la página pasa por un tercero).
- **Actualización (2026-10-19, ADR-028):** con Vite, el certificado ya no lo genera react-scripts. Lo crea `npm run cert` (openssl de Git para Windows) en `widget/.cert/`, para localhost y las IP de la LAN.
- **Consecuencias:** cada dispositivo muestra un aviso de "conexión no privada" que hay que aceptar una vez. Funciona en Chrome de escritorio; **falta verificar en Chrome Android y Safari iOS**. Si Safari iOS no da cámara con el certificado autofirmado, la siguiente opción es `mkcert` (pedir OK). Al pasar a Vite (P-13) hay que rehacer esto.

### ADR-025 · En el spike, la escala sale del iris y el puente se apoya en el landmark 168
- **Fecha:** 2026-10-18 (sesión Fase 0 día 1)
- **Decisión:** el modelo se dibuja en mm reales (ADR-015) y se convierte a píxeles con una regla: diámetro medio del iris (11,7 mm), medido con los landmarks 469–477, mediana de 15 frames. Si no hay landmarks de iris, se usa el ancho de cara (234–454) como 140 mm. El origen del modelo (puente) se ubica en el landmark 168, 2 mm hacia adelante y 2 mm hacia abajo (`CFG` en `constants.js`).
- **Contexto:** el repo original escalaba un modelo procedural relativo al ancho de la cara en píxeles, con un factor a ojo (1,22). Con eso un marco de 52-18-140 no se ve de su tamaño real, que es justamente lo que ADR-015 quiere evitar.
- **Alternativas descartadas:** seguir con el ancho de cara (varía más entre personas que el iris: ±7 % contra ±4 % aprox.).
- **Consecuencias:** la DP (próxima sesión) va a usar la misma regla; conviene que sea una sola función. Los offsets de 2 mm están puestos a ojo sobre una foto fija: hay que ajustarlos con la cámara real.
- **Ajuste tras la prueba con cámara real (2026-10-18):** con la mediana de 15 frames sobre px/mm, el anteojo tardaba en seguir el acercamiento y "respiraba" (se agrandaba y achicaba). Ahora el iris calibra el **ancho de cara de la persona en mm**, que no cambia con la distancia (mediana de 30 frames), y la escala de cada frame sale del ancho de cara en píxeles de ese frame (landmarks 234–454), sin demora. El puente se subió 3 mm (`bridgeDropMm` de 2 a −1) porque quedaba bajo.
- **Segundo ajuste (2026-10-18):** al girar la cabeza el ancho de mejilla a mejilla se acorta y el anteojo se achicaba. Ahora el iris calibra dos medidas de la persona: ancho de cara (234–454) y alto de la parte superior de la cara (10–2, frente a debajo de la nariz; no depende de la mandíbula). Se calibra solo con la cara de frente. En cada frame se toma la mayor de las dos escalas: girar acorta el ancho, cabecear acorta el alto, y ninguno de los dos alarga.
- **Modificada por ADR-039 (2026-12-15):** el landmark 168 sigue dando la profundidad y el lado, pero la altura sale del centro de las lentes y de las pupilas. `bridgeDropMm` ya no existe.

### ADR-026 · Los GLB de prueba no van al repo (resuelve P-14)
- **Fecha:** 2026-10-18 (sesión Fase 0 día 1; decidida por Sebastian)
- **Decisión:** `models-dev/` y `widget/public/models-dev/` están en el `.gitignore` de la raíz. `widget/README.md` lista cada GLB de prueba con su autor, su licencia y el enlace de descarga. El dev server los lee de `widget/public/models-dev/`.
- **Contexto:** son fixtures de desarrollo descargados de Sketchfab (CC-BY-4.0); pesan ~7 MB y quedarían para siempre en el historial de git.
- **Objeción de Claude (anotada):** Claude recomendaba commitear solo los 3 de referencia, porque así el spike es reproducible. Sin ellos en el repo, cada persona necesita una cuenta de Sketchfab, y una descarga distinta del mismo modelo puede romper las correcciones de su spec (unidades, rotación, puente), que dependen del archivo exacto.
- **Alternativas descartadas:** commitearlos; Git LFS (herramienta nueva); bucket de R2 de desarrollo (R2 todavía no existe).
- **Consecuencias:** después de clonar, el widget no muestra anteojo hasta que se bajen los GLB. Para detectar una descarga distinta, la consola muestra el tamaño en mm al cargar.

### ADR-027 · Cómo se estima la DP en el spike (resuelve el `TBD` de frames y condiciones)
- **Fecha:** 2026-10-18 (sesión Fase 0; propuesta de Claude, pendiente de validar con la DP medida por un óptico)
- **Decisión:** DP = distancia entre los centros de los iris (landmarks 468 y 473) dividida por el diámetro medio del iris en el mismo cuadro, × 11,7 mm. Como el iris es la regla, no depende de la distancia a la cámara. Solo cuentan los cuadros con la cara de frente (|z| de la línea de los ojos < 0,12, más estricto que la calibración de escala) y con el iris de al menos 12 px. Se juntan 45 cuadros válidos (~1,5 s) y se toma la mediana. Si en 10 s no se juntan, se avisa y se pide acercarse y mirar de frente. Valores en `CFG.pd`.
- **Contexto:** `02-arquitectura.md` dejaba en `TBD` cuántos frames, cuánto dura y qué hacer si la cara no está de frente o está lejos.
- **Texto en pantalla (ADR-010):** "DP estimada: N mm" más el aviso "Es una estimación hecha con la cámara (precisión de 1 a 2 mm). No reemplaza la medición de tu óptico."
- **Limitación conocida:** la persona mira la pantalla, que está cerca, así que los ojos convergen y la DP medida sale algo menor que la DP de lejos. DP de cerca vs. lejos es de la Fase 5.
- **Consecuencias:** hay que comparar contra la DP medida por un óptico (criterio de testing de `04-desarrollo.md`) antes de mostrarla a una óptica.
- **Alerta (2026-10-18, primera prueba):** para Sebastian, la app da 58 mm, PDMeasure 58,2 y Auglio 63–64. Además, el anteojo se vio proporcionado en una cara adulta y en la de un chico, cuando debería verse grande en el chico. La regla del iris puede no estar midiendo a la persona, y la "precisión de 1 a 2 mm" del plan no está validada. **No mostrar la DP a una óptica hasta validarla contra una medición profesional.** Diagnóstico en `08-bitacora.md`.
- **Validación parcial (2026-10-18):** con una tarjeta de 85,6 mm apoyada en la frente y corregida por perspectiva, la DP de Sebastian da 57,3–57,7 mm contra 58,8 del iris: la regla del iris coincide en ~2 %. Queda el **sesgo de convergencia**: se mide DP de cerca a ~35 cm (≈ 1,5–2 mm menos que la DP de lejos).
- **Corrección de convergencia (2026-10-18; aprobada por Sebastian):** la app muestra la **DP de lejos**, que es la que informan los ópticos, con la leyenda "(de lejos)". Cada ojo gira alrededor de un centro ~10 mm detrás de la pupila; mirando la cámara a distancia D, DP de cerca = DP de lejos − 2·r·sen θ, con sen θ = (DP/2)/√(D² + (DP/2)²). D sale de la escala del iris y de un ángulo de visión supuesto de 65° sobre el lado largo de la imagen (`CFG.pd.cameraFovDeg`; desde ADR-040, `CFG.cameraFovDeg`, el mismo valor que usa la cámara en perspectiva). Con los datos de Sebastian: 58,8 de cerca → 60,5 de lejos (D ≈ 36 cm); con un ángulo de 60° a 78° el resultado queda entre 60,3 y 60,9. Esto adelanta parte de "DP de cerca vs. lejos" (Fase 5): mostrar también la de cerca sigue en la Fase 5.
- **Ajuste por ruido (2026-10-18, segunda prueba):** en el hijo de Sebastian, sentado más lejos, la DP saltó entre 59 y 66 mm; en Sebastian, cerca, se mantuvo en 58. Con un iris de 12–14 px, un píxel de ruido mueve la DP 4–5 mm. Cambios: la cámara se pide a 1280×720 (antes 640×480 por defecto); el iris mínimo sube de 12 a 20 px; si la dispersión entre los percentiles 25 y 75 de los cuadros supera 2 mm, no se muestra resultado y se pide repetir más cerca; mientras mide, la pantalla dice si falta la cara, si está lejos o si está girada. Se sacó del aviso en pantalla "precisión de 1 a 2 mm" porque no está validada; el aviso de ADR-010 queda: "Es una estimación hecha con la cámara. No reemplaza la medición de tu óptico".

### ADR-028 · El widget pasa a TypeScript + Vite, sin React (resuelve P-13)
- **Fecha:** 2026-10-19 (decidida por Sebastian, opción a de P-13)
- **Decisión:** el spike se reescribió en TypeScript estricto y se empaqueta con Vite en modo librería, como un solo `widget.js` (IIFE). Se eliminaron React, react-scripts y todo el andamiaje de CRA. El motor quedó como una clase (`TryOnEngine`) con `start()` y `stop()`, y la interfaz en TypeScript sin framework. Se conserva three.js 0.113.2 (la del repo original) para que la migración no cambie el aspecto; actualizarlo es P-17. `package-lock.json` se commitea (decidido por Sebastian) para que el build sea reproducible.
- **Contexto:** el plan pedía TypeScript + Vite (ADR-016) y el repo original era JavaScript + React + CRA, con 1.849 paquetes de 2020.
- **Alternativas descartadas:** seguir con CRA y React (dependencias viejas, un bundle con React adentro); migrar más adelante (había que empaquetar ahora).
- **Consecuencias:** 16 paquetes en lugar de 1.849. `widget.js` pesa 656 KB (169 KB comprimido), casi todo three.js. El HTTPS local se rehízo (ADR-024): certificado autofirmado con `npm run cert` (openssl de Git) para el dev server y el preview de Vite.

### ADR-029 · Formato del widget: botón que abre un modal, en Shadow DOM
- **Fecha:** 2026-10-19 (decidida por Sebastian; estaba `TBD` para el momento de empaquetar)
- **Decisión:** el `<script>` inserta un botón "Probátelos" donde se pega (o en `data-target`) y el probador se abre en un modal encima de la página. La cámara se pide recién al abrir y se apaga al cerrar. Todo vive en un Shadow DOM, así que los estilos del sitio y del widget no se mezclan.
- **Contexto:** `03-diseno-visual.md` lo dejaba abierto: modal o incrustado en la página.
- **Alternativas descartadas:** incrustado en un recuadro de la página (ocupa espacio, depende del diseño de cada sitio, y hay que decidir cuándo pedir la cámara).
- **Consecuencias:** en celular el modal ocupa toda la pantalla. Para WooCommerce alcanza con pegar el script en la ficha de producto. La UI actual es funcional y mínima (ADR-017); el diseño visual se trabaja antes del video de la Fase 0.

### ADR-030 · La UI del widget también se diseña con Claude Design (reemplaza en parte a ADR-017)
- **Fecha:** 2026-10-19 (decidida por Sebastian)
- **Decisión:** el diseño visual del widget (botón, modal, controles, estados y mensajes) se hace en Claude Design y después se implementa en código, igual que el del panel. Lo que funciona hoy queda como base funcional.
- **Contexto:** ADR-017 decía que la UI del widget se hacía directamente en código, sobre el canvas, sin mockups. El widget es lo que va a ver la óptica en el video de la Fase 0 y lo que ve su cliente final.
- **Alternativas descartadas:** seguir diseñando el widget directo en código.
- **Consecuencias:** antes del video de la Fase 0 hay un paso de diseño en Claude Design. Los estilos están en un solo archivo (`widget/src/ui/styles.css`, en Shadow DOM), así que el rediseño no toca el motor. El diseño del panel sigue esperando a que las tablas estén cerradas (Fase 3), como dice ADR-017.

### ADR-031 · El widget toma el color de marca de cada óptica
- **Fecha:** 2026-10-20 (decidida por Sebastian)
- **Decisión:** el botón "Probátelos" y los acentos del modal (marco elegido, botones principales, progreso) usan el color de marca de la óptica. El resto del modal es neutro (fondo oscuro, texto claro) para que la cámara y el anteojo se lean bien con cualquier color.
- **Objeción de Claude (anotada):** recomendaba una paleta neutra común para el piloto, porque el color por óptica agrega una columna al esquema mínimo (ADR-012) y obliga a cuidar el contraste: un color claro (amarillo, celeste) sobre fondo claro o con texto blanco puede quedar ilegible.
- **Contexto:** `03-diseno-visual.md` lo dejaba en `TBD`. La óptica siente el widget como propio si lleva su color.
- **Alternativas descartadas:** paleta neutra igual para todas.
- **Consecuencias:** el esquema suma `tenants.brand_color text` (hex, por ejemplo `#1a5fb4`), que se carga desde el panel y viaja en la respuesta de `/v1/catalog`. Mientras no haya backend, el `<script>` acepta `data-color`. El widget calcula el color del texto sobre el acento (blanco o negro) según el contraste, y si el color no es válido o tiene poco contraste usa uno por defecto.

### ADR-032 · Marca del producto discreta dentro del modal
- **Fecha:** 2026-10-20 (decidida por Sebastian)
- **Decisión:** el modal muestra una línea chica con la marca del producto ("Probador por …"), abajo, con poco contraste. El botón que ve la página de la óptica no lleva nuestra marca.
- **Contexto:** `03-diseno-visual.md` lo dejaba en `TBD`; Jeeliz vende como ventaja no mostrar la marca.
- **Alternativas descartadas:** sin marca (queda como posible extra pago); marca en el botón (compite con la óptica).
- **Consecuencias:** el texto final depende del nombre comercial (P-03). Hasta entonces el diseño reserva el espacio.

### ADR-033 · Lentes de vidrio con Fresnel e intensidad del reflejo por tipo (amplía ADR-030)
- **Fecha:** 2026-10-20 (pedido de Sebastian). Ampliada el 2026-10-21: panorama "Lebombo" aprobado (cierra P-18) y lentes curvas (curva base 6, aprobado por Sebastian; enmienda las "superficies planas" de ADR-015).
- **Decisión:** las lentes son superficies propias con un material de vidrio, no parte del marco. El reflejo sigue la ley de Fresnel: casi nulo mirando de frente (~4 %) y fuerte hacia los bordes y en ángulos rasantes, así se desplaza sobre el vidrio al mover la cabeza. La intensidad depende del tipo de marco: marcada en `sun` (1,0) y sutil en `reading` (0,35), para que nunca tape los ojos. Ajustable con `?reflect=<sol>,<lectura>` (`CFG.lensReflect`).
- **Contexto:** Sebastian pidió reflejos como los de Fittingbox: un entorno reconocible sobre el vidrio, no una mancha de brillo. Hasta ahora casi ningún modelo tenía lentes separadas: a los generados con IA se les borraban y en otros venían fundidas con el marco.
- **Cómo se hace (three.js 0.113, sin forzar; portado a 0.187 por ADR-038, mismo resultado):** `MeshPhysicalMaterial` de 0.113 tiene `transparency` (el cuerpo es transparente y el alfa sube con la luz reflejada, ponderada por Fresnel de Schlick); un uniform escala el reflejo según el tipo. La cámara ortográfica ya usa la dirección de vista correcta en esos shaders. El post-proceso (`blender/prototype_postprocess.py --lens clear|tinted`) borra la lente de la IA y genera una superficie por lente a partir del contorno de la foto de frente, como primitiva con material `lens`. La superficie es un casquete esférico de **curva base 6** (radio = 530 / curva ≈ 88 mm; `--base-curve`, 0 = plana): el contorno queda apoyado en el aro y el centro se adelanta ~3–4 mm, como una lente real. Una lente plana refleja apenas unos grados del entorno y se ve como un tinte parejo; curva, refleja un ángulo amplio y muestra formas reconocibles (ventanal, sol) que se desplazan al girar la cabeza.
- **Entorno reflejado:** panorama 360° "Lebombo" de Poly Haven (Greg Zaal, CC0), HDR 1k de 1,48 MB, girado media vuelta para que el ventanal quede en el reflejo de frente (`CFG.environment`). Se sirve en desarrollo junto a los modelos (`models-dev/env/lebombo_1k.hdr`, fuera del repo como ADR-026) y en producción desde R2. Se baja una vez por página al abrir el modal; mientras carga, o si falla, se usa el entorno sintético de ADR-030 (`createScreenEnvironment`). Ilumina también los marcos; `?light=` pasa a ser la intensidad del entorno sobre el marco (`envMapIntensity`, por defecto 1).
- **Límites:** (1) el entorno de reflejos de 0.113 se arma en cubos de 256 px por cara, así que el detalle reflejado es moderado (con 0.187 sigue igual mientras el panorama sea de 1k; ver ADR-038); (2) los modelos de Sketchfab "Sol" y "Metal" traen la lente fundida con el marco, así que no tienen vidrio propio; el "Acetato" de Sketchfab sí (`lensMaterials: ['Frame.1']`); (3) el reflejo depende de la forma de la lente: los marcos de Sketchfab con vidrio propio conservan su geometría.
- **Alternativas descartadas:** dejar la lente de la IA (facetada y fundida con el marco, deforma el reflejo); usar transparencia común (los reflejos se apagan junto con el vidrio).
- **Consecuencias:** el script de Blender tiene que generar las lentes igual que el prototipo: superficie curva (curva base 6), material `lens`, tinte en espacio lineal (G-15 ≈ 0,03 / 0,04 / 0,02).

### ADR-034 · Link a la ficha del producto desde el probador
- **Fecha:** 2026-10-21 (decidida por Sebastian, a partir de la revisión del diseño en Claude Design)
- **Decisión:** el probador muestra un link a la ficha del producto del marco elegido en la tienda de la óptica. Si el marco elegido es el de la ficha donde está el widget, el link no se muestra (sería la misma página). El texto del link no menciona "marco", porque en anteojos de sol el producto es el anteojo completo. Texto: **"Ver producto"** (elegido por Sebastian el 2026-10-21 al aplicarlo en Claude Design; alternativas consideradas: "Ver detalles", "Ver precio y detalles").
- **Contexto:** el cliente se prueba otros marcos del catálogo y, si le gusta uno, no tenía cómo llegar a comprarlo. Es el paso previo al botón "Agregar al carrito" del backlog.
- **Alternativas descartadas:** "Ver este marco" (no aplica a sol); "Especificaciones" (promete datos técnicos que la ficha puede no tener); "Publicación" (jerga de MercadoLibre, no de una tienda propia).
- **Consecuencias:** el esquema suma `frames.product_url text` (opcional; sin URL no hay link). En el piloto se carga a mano; con WooCommerce puede salir del permalink del producto (vinculación producto ↔ `frame` del backlog). Viaja en la respuesta de `/v1/catalog`. El link se abre en la misma pestaña, porque el widget vive en el sitio de la óptica.

### ADR-035 · Implementación de la UI del widget a partir de Claude Design (amplía ADR-030)
- **Fecha:** 2026-10-21 (pedida por Sebastian; los cambios al motor, aprobados por él el mismo día)
- **Decisión:** la UI de `widget/src/ui/` se portó a mano desde "Widget - Pantallas" (copia versionada en `design/`, porque Claude Design cierra el 2026-12-14), en TypeScript sin framework y CSS con variables, sin dependencias nuevas. Aplica las reglas de `09-brief-widget.md` §6: sin https abre solo "Ver en 3D" y avisa en la consola; leyenda de IA (P-16); "Ver producto" (ADR-034); filtros por `kind` solo si hay de los dos tipos. Lo que no existe todavía ("Ver en 3D", Talle, Tinte, Compartir, carrito, fila de opciones) queda con su lugar en el layout y sin función. "Grabar" queda solo con `?debug=1`.
- **Cambios al motor (aprobados):** `TryOnEngine.faceVisible` (getter de solo lectura) para el aviso "Acercate y mirá a la cámara con buena luz", y `selectFrame()` rechaza la promesa si el GLB no carga, para el aviso "No pudimos cargar este marco". No cambian tracking ni render.
- **Contexto:** la UI anterior era provisoria (ADR-029); el diseño quedó aprobado en la Sesión 5.
- **Alternativas descartadas:** usar el HTML de Claude Design tal cual (depende de su runtime `support.js` y de estilos en línea); agregar un framework de UI (contradice ADR-028).
- **Consecuencias:** el `<script>` suma `data-frame` (marco de la ficha). Hasta `/v1/catalog`, la leyenda de IA y la URL de la ficha viven en `widget/src/ui/catalog.ts` (los links del spike son de prueba). La marca del pie dice "Probador por Espejo Virtual" en forma provisoria (P-03, ADR-032). `widget.js` pasa de 664 a 696 KB (180 KB comprimido).

### ADR-036 · Ser el mejor probador para la óptica chica y mediana de la región (reemplaza a ADR-014; resuelve P-20)
- **Fecha:** 2026-12-14 (decidida por Sebastian, a partir de la revisión integral de la Sesión 7)
- **Decisión:** el producto apunta a ser el mejor probador del mercado **para ópticas chicas y medianas de la región**, y compite en cinco frentes: (1) 3D completo desde fotos en 24–48 h; (2) la única DP con metodología y validación publicadas; (3) precio en pesos, publicado y sin tope chico de marcos, con plataformas locales (Tiendanube, WooCommerce, Mercado Shops) y MercadoPago; (4) realismo a la par de los líderes (perspectiva, oclusión, sombras, materiales); (5) soporte cercano.
- **Qué se conserva de ADR-014:** lo local (pesos, MercadoPago, digitalización propia, trato directo). Sigue siendo diferencial, pero ya no alcanza solo.
- **Qué cambia:** ADR-014 descartaba competir en realismo y en catálogo; ahora los dos son frentes. "Ser los mejores en todo" queda afuera: no se compite con la base de 195.000 marcos de marca de Fittingbox ni con la remoción de anteojos patentada.
- **Contexto:** pedido de Sebastian ("ser la mejor aplicación del mercado"). La investigación del 2026-12-14 (`10-plan-produccion.md` §4) mostró huecos comprobables en esos cinco frentes: nadie publica validación de su DP; el 3D desde fotos tarda 24 h (GlassOn) a 10 días hábiles (Bisell); todos cobran en USD; las reseñas negativas de Auglio son por soporte y cobros; y la distancia de realismo con Fittingbox es trabajo de semanas (§3.2).
- **Alternativas descartadas:** mantener ADR-014 (deja el producto a la par de Bisell, que ya ocupa Tiendanube); competir en todo con los líderes (no alcanzable con dos personas).
- **Costo (avisado):** el piloto se aleja. El roadmap original llegaba a la primera óptica en días (Fase 1 de 2–3 días); el plan de `10-plan-produccion.md` §7 suma 8 a 10 semanas de trabajo antes del piloto (motor, DP y banco 3D). Sin costo fijo nuevo.
- **Consecuencias:** el trabajo se ordena según las etapas de `10-plan-produccion.md` §7, que pasan a ser la propuesta de roadmap (las fases de `05-roadmap.md` se reescriben cuando se apruebe el detalle). P-09 (argumento comercial) sigue abierto, pero ahora se arma sobre estos cinco frentes. El frente (2) depende de una DP de referencia medida con pupilómetro y del estudio de validación con una óptica; P-24 (ANMAT) se consulta antes de publicar cifras.

### ADR-037 · Biblioteca de modelos compartidos: los de marca, gratis dentro de un cupo; los privados, pagos (resuelve P-21; modifica ADR-002, ADR-008 y ADR-012)
- **Fecha:** 2026-12-14 (propuesta de Sebastian; el cupo por plan, propuesta de Claude aceptada por Sebastian)
- **Decisión:** el modelo 3D se separa del catálogo de cada óptica, y cada modelo es compartido o privado:

  | Caso | Visibilidad | Precio de digitalización |
  |---|---|---|
  | Anteojo de marca que ya está en la biblioteca | Compartido | Gratis, al instante y sin tope |
  | Anteojo de marca nuevo, y la óptica acepta compartirlo | Compartido | Gratis dentro del **cupo mensual de su plan**; por encima del cupo, `TBD` (pago reducido o espera en cola) |
  | Anteojo de marca nuevo, y la óptica no acepta compartirlo | Privado | Pago por marco |
  | Diseño propio de la óptica (sin marca de terceros) | Siempre privado | Pago por marco |

- **Propiedad:** la óptica es dueña de su catálogo (`frames`), sus métricas y sus fotos. El modelo 3D compartido es del producto, y cada óptica que lo usa tiene una licencia de uso mientras esté activa. El modelo privado lo usa solo la óptica que lo pagó; qué se lleva al darse de baja sigue `TBD` (`06-mantenimiento.md`).
- **Qué cuenta como "de marca":** un anteojo de una marca de terceros que la óptica revende. Lo confirma el operador en la revisión (ADR-009). El mismo anteojo se identifica por marca + código de modelo + código de color + calibre, impresos en la patilla por dentro; los colores de un mismo modelo comparten geometría.
- **"Privado" en un anteojo de marca** solo significa "no reutilizamos tu archivo": si otra óptica manda el mismo anteojo, se digitaliza aparte y puede entrar a la biblioteca. Los términos lo dicen explícitamente para evitar reclamos.
- **Términos de servicio:** la óptica autoriza usar sus fotos para generar un modelo compartido, declara ser vendedora autorizada de cada marca que carga, y asume los derechos sobre esas fotos (como hace Fittingbox).
- **Contexto:** sin reutilización no hay banco de marcos (`10-plan-produccion.md` §6): nadie vende ni licencia una base, y toda la industria digitaliza una vez y reutiliza. Sebastian propuso el esquema mixto; Claude observó que, sin tope, el trabajo de cada marco (20–45 min) lo terminaba pagando el abono y una óptica con cientos de marcos de marca lo volvía inviable, y propuso el cupo por plan.
- **Qué modifica:**
  - **ADR-002 y la regla innegociable "la generación 3D se traslada a la óptica":** la digitalización de los de marca compartidos, dentro del cupo, la cubre el abono. Los privados y los diseños propios siguen pagándose por marco.
  - **ADR-008 y la regla innegociable "la óptica es dueña de sus registros":** se precisa qué es de la óptica (catálogo, métricas, fotos) y qué del producto (los modelos compartidos). RLS sigue desde la primera migración.
  - **ADR-012:** el esquema pasa de tres a cuatro tablas (`models` nueva). Borrador en `02-arquitectura.md`.
- **Alternativas descartadas:** (a) cada óptica con sus modelos y sin reutilizar (no hay banco); (b) todo compartido y gratis sin tope (el trabajo crece con el catálogo, no con el ingreso, que es justo lo que ADR-002 evitaba); pagar para no compartir sin distinguir los diseños propios (cobraría por proteger algo que la óptica ya es dueña).
- **Consecuencias:**
  - El tamaño del cupo por plan, el precio por marco privado y qué pasa por encima del cupo quedan `TBD` junto con los precios (los define el piloto, Fase 2).
  - Cada modelo lleva su `ai_generated` (cierra P-19, opción a) y su origen; la leyenda de IA (P-16) sigue al modelo, no a la óptica.
  - El valor del producto crece con cada óptica: la biblioteca es el activo. Abre a futuro un cliente nuevo, el distribuidor que digitaliza su colección una vez para todas las ópticas que le compran (`10-plan-produccion.md` §6.6).
  - Riesgo: sin cupo bien calibrado, el operador se satura. El piloto mide el tiempo real por marco.

### ADR-038 · three.js 0.187 en el widget, con el aspecto de 0.113 (resuelve P-17)
- **Fecha:** 2026-12-14. Aprobado por Sebastian, avisado el costo (2 a 4 días de trabajo, sin gastos). Primer paso de la etapa 1 de `10-plan-produccion.md` (hallazgo B4).
- **Decisión:** `three` pasa de 0.113.2 a **0.187.0** (la estable del día), con versión exacta. Se suma **`@types/three` 0.187.0** como dependencia de desarrollo: desde la r126 three no trae sus tipos; no entra en `widget.js`. El aspecto se conserva igual que con 0.113 (comparado con capturas); las mejoras de realismo que habilita van en sus propias tareas. Lo que cambió y cómo se portó:
  - **Color:** `encoding`/`outputEncoding` → `colorSpace`/`outputColorSpace`. Desde la r152 un color hex se lee como sRGB y se pasa a lineal; las luces teñidas y la sala sintética se dan en lineal (`linear()` en `scene.ts`) para conservar sus valores.
  - **Cámara:** el fondo pasa a `VideoTexture`. Con una `Texture` común en sRGB, Chrome no puede copiar el `<video>` al formato SRGB8 y la cámara se ve negra; `VideoTexture` la sube tal cual y decodifica en el shader.
  - **Luces:** `physicallyCorrectLights` ya no existe; las unidades físicas son el único modo desde la r165, equivalente a lo que se usaba.
  - **Tone mapping:** la curva ACES de three cambió en la r124 y oscurece los medios tonos (0,1 lineal: de 106 a 93 sobre 255). La exposición pasa de 1,1 a **1,34** (`CFG.toneMappingExposure`), que reproduce la curva vieja con menos de un nivel de diferencia.
  - **Lentes:** `transparency` de `MeshPhysicalMaterial` se quitó en la r125. Su fórmula (el alfa sube con la luz reflejada) se reproduce en el `onBeforeCompile` de `createLensMaterial`. ADR-033 sigue igual.
  - **GLB con `KHR_materials_transmission`** (`metal.glb`): 0.113 lo ignoraba y la 0.187 lo lee. Se apaga la transmisión en los materiales que vienen del GLB, así ningún modelo suma la segunda pasada de render.
  - **Panorama:** `RGBELoader` está deprecado desde la r180 → `HDRLoader`, que entrega medias precisiones (`Uint16Array`) en vez de bytes RGBE; el giro del panorama (`rollEquirect`) ahora mueve texeles de cualquier tipo.
  - **Rutas:** `three/examples/jsm/...` → `three/addons/...`. Los `#include` que usan los `onBeforeCompile` (`begin_vertex`, `lights_fragment_end`, `opaque_fragment`) existen en la r187. `PMREMGenerator` no cambió de uso.
- **Contexto:** B4: 0.113 (2020) no lee Meshopt ni KTX2 (P-07), ni `transmission`, `ior` o `clearcoat` modernos, y frenaba B1–B3.
- **Verificación:** `widget/dev/render-check.html` (nuevo, solo de desarrollo) dibuja los seis marcos con una pose fija, sin cámara ni MediaPipe, sobre una cara dibujada: de frente y girados 35°, con el panorama y con el entorno sintético, y un acercamiento a 6 px/mm. Dos corridas iguales dan la misma imagen. Antes contra después: diferencia media de 0,2 a 1,4 niveles sobre 255 por recuadro; la mayor, 3,1 en el "Sol" de Sketchfab girado y de cerca (reflejos apenas más suaves). "Metal" queda apenas más tintado. Las capturas están en `models-dev/captures-p17/` (fuera del repo). En el navegador, con cámara simulada: carga MediaPipe, el panorama y los seis marcos; cerrar y reabrir el modal anda; sin errores en la consola.
- **Alternativas descartadas:** (a) `transmission` para las lentes: dibuja la escena una segunda vez por cuadro (con mipmaps) para refractarla, lo que en un Android de gama media pesa contra el objetivo de 24 cuadros por segundo; además el alfa queda en 1 y el color pasa a filtrar la luz transmitida, así que habría que recalibrar los tintes (G-15). Puede evaluarse con un celular real junto con B3. (b) `ColorManagement.enabled = false`: es global y va contra el manejo de color actual. (c) Cambiar a tone mapping Neutral o AgX: cambia el aspecto; se evalúa aparte.
- **Consecuencias:**
  - `widget.js`: 695,61 KB (179,64 KB comprimido), contra 696,08 (180,33). **No se achicó** como esperaba P-17: lo que la r187 descarta lo compensa su código nuevo, y casi todo el peso es el renderer y sus shaders. Achicar la carga en la ficha es A3 (cargador liviano).
  - Paquetes instalados (sin los opcionales de esbuild por plataforma): de 13 a 20; los 7 nuevos son `@types/three` y lo que declara, solo para el chequeo de tipos.
  - Habilita: Meshopt y KTX2 (P-07), `scene.environmentRotation` (podría reemplazar `rollEquirect`), `ior`, `clearcoat` y `specular` desde el GLB. El detalle del reflejo depende del panorama: con el de 1k el cubo sigue siendo de 256 px; uno de 2k daría 512 px a cambio de más peso (decisión aparte).
  - `widget/tsconfig.json` también chequea `dev/`.

### ADR-039 · La altura del anteojo sale de las lentes y las pupilas, no del puente (modifica ADR-025)
- **Fecha:** 2026-12-15. Elegida por Sebastian entre dos opciones, avisado el costo (medio día, sin gastos).
- **Decisión:** el anteojo sigue tomando del landmark 168 la profundidad y el lado, pero su altura sale de las lentes. Al cargar cada marco se mide en su propia geometría el centro vertical de las lentes respecto del puente (`measureLensCenterY` en `frames.ts`). Se usa la franja entre el 20 % y el 70 % del medio ancho y los 30 mm de adelante: así entran los aros de arriba y de abajo, y quedan afuera plaquetas, bisagras y patillas. Funciona también con lentes fundidas con el marco. El motor mide en cada persona cuánto quedan las pupilas (iris 468 y 473) por debajo del landmark 168, como mediana de 30 cuadros de frente (respaldo: 6 mm). Después baja el puente lo justo para que el centro de las lentes quede **2 mm por debajo de las pupilas** (`CFG.pupilAboveLensCenterMm`, ajustable con `?fit=`), como calza un óptico un anteojo monofocal. `bridgeDropMm` desaparece.
- **Contexto:** en la prueba con cámara del 2026-12-15, Sebastian vio que el "Sol", el "IA · Sol" y el "Acetato" quedaban bajos y el "IA · Acetato" bien. Medido en los seis modelos, el centro de las lentes cae de 2 a 15 mm por debajo del puente: Metal −2,0; IA · Metal −7,3; IA · Acetato −8,7; Sol −11,7; IA · Sol −12,4; Acetato −15,0. El "Sol" tiene el puente en la barra de arriba, pero en la cara se apoya en las plaquetas, más abajo. Con todos los puentes en el mismo punto, solo calzaban los que tenían el centro cerca de las pupilas. En las fotos de Sebastian las pupilas quedan unos 5 a 7 mm por debajo del 168, y el valor de 2 mm se tomó del "IA · Acetato", que se veía bien, para que no se mueva.
- **Alternativas descartadas:** (a) un ajuste de altura a mano por marco en `FrameSpec`: una hora de trabajo, pero cada marco nuevo del banco habría que ajustarlo a ojo. (b) El "calce físico" de B5 (bajar el marco hasta que el puente toque la nariz): es lo correcto a largo plazo, pero necesita la pose de B1 y el ancho de la nariz. Queda como refinamiento después de B1.
- **Verificación:** con `render-check` y la misma regla (las pupilas de la cara dibujada, 4 mm bajo el puente), las pupilas quedan apenas arriba del centro de las lentes en los seis marcos. El "Acetato" sube unos 6 mm, el "Sol" y el "IA · Sol" unos 4 a 5 mm, el "Metal" baja unos 6 mm y el "IA · Acetato" casi no se mueve. Capturas en `models-dev/captures-adr039/` (fuera del repo). En el navegador, con cámara simulada, cargan los seis marcos y la consola muestra el centro de lentes de cada uno, sin errores. `npm run typecheck` y `npm run build` limpios. `widget.js`: 696,95 KB (180,07 KB comprimido). Falta la prueba con cámara real.
- **Consecuencias:**
  - El post-proceso del banco 3D no necesita fijar la altura del marco en la cara: alcanza con el origen en el puente (ADR-015).
  - `?debug=1` muestra "pupilas bajo el entrecejo" de la persona, para comparar entre dispositivos.
  - Riesgo: la mediana depende de la profundidad del 168 que da MediaPipe. Si la altura salta entre dispositivos, se pasa a medirla en 2D con la matriz de pose (B1). **Revisado en ADR-040:** medir en 2D resultó peor, porque se sesga con el cabeceo; se sigue midiendo en 3D, ahora sobre el eje de la matriz.

### ADR-040 · Pose de MediaPipe y cámara en perspectiva (B1)
- **Fecha:** 2026-12-15. Aprobado por Sebastian, avisado el costo (3 a 5 días de trabajo, sin gastos ni dependencias nuevas). Segundo paso de la etapa 1 de `10-plan-produccion.md` (hallazgo B1). Para probarlo con una cara, Sebastian eligió usar sus propias fotos y un video (opción b), que quedan en la máquina, fuera del repo.
- **Decisión:**
  - **Orientación:** sale de la matriz de pose de MediaPipe (`outputFacialTransformationMatrixes: true`), que ajusta su modelo canónico de cara a todos los puntos. Se usa solo la rotación; como el video se muestra espejado, se conjuga por el espejo (cuaternión `(x, −y, −z, w)`), así de frente da la identidad, igual que antes (`pose.ts`). Si un cuadro llega sin matriz, se usan los tres landmarks de antes como respaldo. La traslación de la matriz no se usa: supone la cámara de MediaPipe, y la distancia ya sale del iris.
  - **Cámara:** pasa de ortográfica a **en perspectiva**, con la focal que ya usaba la DP: 65° sobre el lado largo de la imagen. La constante pasa de `CFG.pd.cameraFovDeg` a `CFG.cameraFovDeg`, con el mismo valor. La escena sigue en píxeles del video: el plano `z = 0` llena la vista a un píxel por unidad, y la cámara está una focal por delante. El motor pone en ese plano la profundidad del landmark 168, así que **ahí la escala del iris (ADR-025) es exacta**, y lo que queda detrás se achica como en una lente real. Cada punto que se dibuja a otra profundidad (el puente, el óvalo del oclusor) se corre por su rayo de cámara para que caiga en su píxel (`toCameraRay` en `scene.ts`).
  - **Los 7° de las patillas (`CFG.pitchCorrectionDeg`, `?pitch=`) se mantienen.** El plan suponía que la matriz los volvía innecesarios, pero medida sobre las fotos y el video de Sebastian, la matriz se inclina igual que la línea frente–mentón (entre −0,2 y −0,8° de diferencia). La corrección no compensaba un error del método: es anatómica, porque las patillas van a la oreja con otro ángulo que el plano de la cara. Hay que reconfirmarla con cámara, porque la perspectiva cambia cómo se ven las patillas.
  - **Altura (ADR-039):** la regla no cambia. Las pupilas se siguen midiendo en 3D, ahora sobre el eje "abajo" de la matriz. Medir en 2D resultó peor: se sesga con el cabeceo (en una foto con la cara 5° hacia abajo dio −0,2 mm contra 1,1 mm en 3D). Con la matriz o con los landmarks, la medida coincide en 0,2 mm.
- **Lo que no cambia:** la escala por iris (en el video de Sebastian los dos motores dan la misma escala en cada cuadro: 3,28, 3,49, 3,74 y 3,01 px/mm), la DP (mismo código y misma focal), los oclusores (el óvalo solo se corre por sus rayos y el elipsoide sigue al anteojo) y el desvanecido de las patillas (está en coordenadas del modelo).
- **Mediciones (fotos y video de Sebastian, `dev/face-check.html`):**
  - En el giro, los landmarks exageraban el ángulo entre un 15 y un 25 %: a 42° según la matriz, daban 48°. Los signos coinciden siempre, así que la conversión del espejado es correcta.
  - El temblor baja poco: rugosidad de cuadro a cuadro de 0,52° contra 0,61° en el giro, y de 0,33° contra 0,35° en el cabeceo.
- **Verificación:**
  - `render-check`, antes contra después (capturas en `models-dev/captures-b1/`, fuera del repo). De frente casi no cambia: diferencia media de 0,2 a 2,4 niveles sobre 255 a 3 px/mm, y de 0,5 a 7,7 a 6 px/mm. Girado cambia a propósito (de 0,8 a 9,3 a 3 px/mm): la lente cercana crece, la lejana se achica y la patilla cercana se acorta hacia atrás.
  - Con el video de Sebastian y el motor real, cuadro por cuadro, comparado con el motor anterior: igual escala y altura, y girado el frente acompaña mejor la cara.
  - `npm run typecheck` y `npm run build` limpios. `widget.js`: 697,52 KB (180,35 KB comprimido).
- **Efecto nuevo, a confirmar con cámara:** de cerca (una selfie a ~22 cm), el tramo de la patilla detrás de la bisagra cae por dentro del borde exterior de las lentes transparentes. Ahí se ve el tramo que se desvanece, como un punteado. Geométricamente es correcto: de cerca, a través de la lente se ve la patilla. Pero el oclusor de óvalo no tapa esa zona como lo haría la cara. Lo resuelve B2 (malla completa); si molesta antes, se puede adelantar el desvanecido.
- **Alternativas descartadas:** (a) medir la altura de las pupilas en 2D (ADR-039, riesgos), por el sesgo con el cabeceo; (b) usar la traslación de la matriz para la distancia, porque supone el ángulo de visión de MediaPipe y cambiaría la escala de ADR-025; (c) quitar `?pitch=`, porque los 7° siguen haciendo falta.
- **Consecuencias:**
  - `dev/face-check.html` (solo de desarrollo) pasa un video local por el motor, como cámara simulada con una cara real. Tiene dos modos: analizar cuadro por cuadro y armar una hoja de cuadros fijos con el motor real. El archivo no sale del navegador.
  - `render-check` a veces sale con recuadros repetidos (un fallo de arranque del navegador sin interfaz). Hay que correr cada captura dos veces y quedarse con la que se repite.
  - Habilita B2 (la malla oclusora necesita la perspectiva) y el calce físico de B5. También el paso 1 del plan de DP (pose completa para filtrar cuadros), que sigue en la etapa 2.

---

## Pendientes de decisión

| ID | Tema | Opciones | Recomendación de Claude | Bloquea |
|---|---|---|---|---|
| ~~P-01~~ | ~~Hosting de estáticos~~ | **Resuelto → ADR-021 (Cloudflare Pages)** | | |
| P-02 | Generación 3D | Hunyuan3D en Colab/Kaggle / Tripo o Hunyuan por API | **Prueba del 2026-10-18:** Hunyuan3D-2mv en Colab gratuito sirve para acetato (forma muy buena) y es aceptable para metal fino (más grueso que el real, con artefactos; requiere revisión y quizá plantilla). Recomendación: seguir con Hunyuan3D-2mv en Colab para el piloto (costo cero, ~minutos por marco más la sesión), con fotos ortogonales (P-15) y el post-proceso de lentes. Probado en el espejo el 2026-10-19: el de sol, excelente; el de acetato, bien tras limpiar las lentes; el metálico fino, flojo. Falta evaluar textura (Paint). Confirmar la licencia (P-16 y la inconsistencia de `setup.py`). **Investigación del 2026-12-14 (`10-plan-produccion.md` §6.3):** para metal fino conviene una plantilla paramétrica propia en lugar de IA; alternativas de IA sin costo fijo: TRELLIS.2 (MIT, ~USD 0,03 por generación en un revendedor; falta probar si acepta varias vistas) y Hunyuan 3.x por API (~USD 0,50–0,90). Cualquiera de las dos es un servicio nuevo: pide OK. | Fase 2 |
| P-03 | Dominio del producto | — (el plan usa `cdn.tuproducto.com`) | Elegir nombre comercial y dominio antes de la Fase 1. Tiene costo anual de registro: es un costo fijo que el plan no menciona. | Fase 1 (dominio de R2 y CDN) |
| P-04 | Escritura de `try_on_events` y credencial del Worker | (a) `POST /v1/events` en el mismo Worker con service role como secreto; (b) función `security definer` llamada con `anon` | (a), agrupando eventos en el cliente (batch) para no gastar el cupo de 100k req/día. | Fase 1–2 (métricas del piloto) |
| ~~P-05~~ | ~~Valores de `frames.kind`~~ | **Resuelto → ADR-022 (`sun / reading`)** | | |
| ~~P-06~~ | ~~Dónde vive el código del spike~~ | **Resuelto → ADR-020 (`widget/` en este repo)** | | |
| P-07 | Compresión de GLB y texturas | Draco / meshopt · KTX2 / WebP | Decidir en el spike midiendo peso y tiempo de carga en el celular. **Recomendación del 2026-12-14:** Meshopt + WebP/KTX2, con tope de 1 MB y 40.000 triángulos por marco; depende de actualizar three.js (P-17); **desbloqueado por ADR-038 (2026-12-14)**. | Fase 0 |
| P-08 | Cómo identifica RLS al operador | claim `app_metadata.role` / UID fijo en una función / tabla de roles | Claim en `app_metadata`: no agrega tablas (respeta ADR-012). | Fase 1 |
| P-09 | Argumento comercial frente a la competencia | Ver `01-analisis.md` → Competencia | Apoyarse en pesos, MercadoPago, digitalización local y DP incluida; dejar de vender "español + WooCommerce" como diferencial. **Desde ADR-036 (2026-12-14):** armarlo sobre los cinco frentes de esa decisión. | Fase 2 (antes de ofrecer el piloto) |
| P-10 | Cómo sube el formulario las fotos a R2 | URL prefirmada emitida por el Worker / subida a través del Worker | URL prefirmada: el archivo no pasa por el Worker. Definir también si el formulario requiere login. | Fase 2 |
| P-11 | Dónde corre Blender headless en la Fase 4 | Máquina de Sebastian procesando una cola / servicio de cómputo pago | Sin decidir hasta la Fase 4. Un Cloudflare Worker no puede correr Blender. | Fase 4 |
| P-12 | Respaldos de base y R2 | Backups del plan Supabase / `pg_dump` periódico · copia local de GLB aprobados | Verificar qué incluye el plan de la organización antes de agregar nada. | Antes del primer cliente pago |
| ~~P-13~~ | ~~El spike no está en el stack documentado~~ | **Resuelto → ADR-028 (TypeScript + Vite, sin React)** | | |
| ~~P-14~~ | ~~Dónde viven los GLB de prueba~~ | **Resuelto → ADR-026 (fuera del repo, lista de descargas)** | | |
| P-15 | Protocolo de fotos para la generación 3D | Hunyuan3D-2mv usa vistas ortogonales `front`, `left` y `back`; el protocolo actual pide frente, perfil izquierdo, arriba y tres cuartos | Cambiar a frente, perfil izquierdo, perfil derecho y atrás (ortogonales, fondo blanco) y sumar las medidas de la patilla. Confirmar con la prueba antes de cambiar el formulario. **Propuesta ampliada el 2026-12-14 (`10-plan-produccion.md` §6.6):** frente, lateral a 90°, tres cuartos, arriba y la patilla por dentro; más alto de lente y ancho total. | Fase 2 (formulario de entrega) |
| P-16 | Rotular los modelos 3D como generados por IA | La licencia de Hunyuan3D (Política de Uso Aceptable, ítem 12) pide identificar el contenido generado por máquina cuando se publica | Si se usa Hunyuan3D en producción, mostrar una leyenda discreta en el widget o en el visor 360 ("modelo 3D generado con IA a partir de fotos") y mencionarlo en los términos. **Leyenda implementada en el widget el 2026-10-21 (ADR-035); falta mencionarlo en los términos.** Revisar también si pasa lo mismo con Tripo u otras APIs (P-02). | Antes de publicar el primer modelo generado con IA |
| ~~P-17~~ | ~~Actualizar three.js~~ | **Resuelto → ADR-038 (three 0.187.0, con el aspecto de 0.113)** | | |
| ~~P-19~~ | ~~De dónde sale la leyenda de IA en producción~~ | **Resuelto → ADR-037 (opción a: `models.ai_generated`)** | | |
| ~~P-20~~ | ~~Posicionamiento: ¿se revierte ADR-014?~~ | **Resuelto → ADR-036 (ser el mejor probador para la óptica chica y mediana de la región)** | | |
| ~~P-21~~ | ~~¿El modelo 3D se reutiliza entre ópticas?~~ | **Resuelto → ADR-037 (biblioteca compartida: los de marca, gratis dentro del cupo del plan; los privados y los diseños propios, pagos)** | | |
| P-22 | Tests automatizados del widget | Sin tests (hoy) / un framework de tests como dependencia de desarrollo | Agregar uno solo para las cuentas puras (convergencia, medianas, contraste del acento, escala). Es una dependencia nueva de desarrollo: pide OK. | Etapa 1 del plan |
| P-23 | Desde dónde se sirve MediaPipe | CDN de terceros (hoy: unpkg y Google) / nuestro CDN (R2 o Pages), versión fija | Nuestro CDN: hoy una caída de unpkg apaga el probador en todas las ópticas. Cierra el `TBD` de `04-desarrollo.md`. Sin costo (egreso gratis). | Antes del piloto |
| P-24 | Marco regulatorio de la DP | Consultar si una "DP estimada informativa" entra en la Disposición 9688/2019 de ANMAT | Consultarlo antes de publicar cifras de precisión propias. Mientras tanto, ADR-010 al pie de la letra. | Antes de publicar el estudio de validación |
| ~~P-18~~ | ~~Panorama de entorno para los reflejos~~ | **Resuelto → ADR-033 ("Lebombo", CC0, HDR 1k de 1,48 MB; se puede pasar a JPG de ~0,2 MB si el peso molesta en el celular)** | | |

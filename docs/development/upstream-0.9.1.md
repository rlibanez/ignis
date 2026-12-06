# Integración de upstream 0.9.1

Integración incorporada en `develop` mediante `ad13aff`, seguida de la actualización
de dependencias (`2cb8d01`) y Svelte 5 (`9eeb451`). Base del fork: `e900b64`;
upstream: `9c55e7f` (Ignis 0.9.1). Producto preparado como 1.1.0,
con Obsidian 1.15.1. El esquema de identidad continúa en 2.

## Decisiones de integración

- Se conserva la composición modular del servidor y su frontera de autenticación,
  CSRF, sesiones, propiedad, permisos y aislamiento entre cuentas. No se adopta el
  servidor monolítico de upstream ni su exposición de rutas sin autenticar.
- El guardado de Obsidian 1.15.1 utiliza `savePromise` y un getter `saving`.
  Tiene un adaptador específico; el adaptador de 1.14.4 permanece separado.
  Las versiones desconocidas siguen bloqueándose, sin guardado incondicional.
- Se conservan las versiones esperadas del contenido, la serialización de
  guardados, los borradores recuperables y el bloqueo de cierre de sesión cuando
  hay cambios sin confirmar. Un conflicto no sobrescribe ni reintenta a ciegas.
- La nueva protección de navegación de Obsidian no puede impedir volver a las
  rutas de acceso/gestor de Ignis cuando la sesión ya está bloqueada.
- El proxy incorpora streaming y su sobre JSON/base64, manteniendo los límites
  independientes de escritura de archivos. Los usuarios normales siguen limitados
  a HTTPS público en el puerto 443, con comprobación de DNS y redirecciones,
  10 MiB después de descomprimir y 15 segundos por salto. Sus ocho conexiones
  ocupan el cupo hasta terminar o abortar el cuerpo, sin heredar excepciones LAN
  del administrador ni su estado de inicio de sesión de Obsidian.
- Los adjuntos conservan la autorización de bóveda y el confinamiento por ruta
  real. Se comprueba también un enlace simbólico que apunta fuera de la bóveda.
- La extracción ASAR usa una dependencia incluida en la imagen. Se comprueba la
  versión del paquete extraído, en lugar de deducirla del nombre del archivo.
  El CLI opcional de headless sync sigue descargándose por separado al arrancar;
  comprobar la extracción offline no implica que ese CLI esté disponible offline.
- Los títulos de pestaña usan el nombre visible de la bóveda, sin su namespace de
  propietario. La cabecera de carga conserva el nombre configurable de la app.

## Verificación local

Resultado final: lint y build correctos; 228 archivos de pruebas, 2.961 pruebas
aprobadas y una omitida. El caso de disco lleno se ejecuta por separado en el
contenedor de fallos de almacenamiento.

Con los assets oficiales de Obsidian 1.15.1 fuera del repositorio:

```sh
npm run lint
npm test
npm run build
export IGNIS_E2E_OBSIDIAN_ASSETS=/ruta/privada/obsidian-1.15.1
node scripts/check-obsidian-runtime.mjs
node scripts/check-obsidian-runtime.mjs --mobile
node scripts/check-obsidian-runtime.mjs --terminal-ui
node scripts/check-obsidian-runtime.mjs --mobile --terminal-ui
node scripts/check-obsidian-runtime.mjs --vault-transfers
node scripts/check-obsidian-runtime.mjs --mobile --vault-transfers
node scripts/check-obsidian-runtime.mjs --mobile --tablet --management-parity
```

Las pruebas reales incluyen guardados seguidos con otro en vuelo, conflicto con
una escritura externa, conservación del borrador, aviso al cerrar sesión y
recuperación desde el bloqueo. También prueban edición compartida, retirada y
restauración de permisos en el mismo editor, revocación, descargas autorizadas,
proxy autenticado con/sin streaming y separación de excepciones privadas.

La importación/exportación se verifica en móvil y escritorio, desde el editor y
sin bóveda abierta: ZIP, carpetas, múltiples bóvedas, exclusiones, complementos,
reintentos tras pérdida de respuesta y cambio de propietario. La comparación de
las vistas de gestión en tableta cubre 54 estados sin diferencias entre hosts.
Las mediciones de exportación móvil esperan a que termine el nuevo muelle de
animación de Obsidian, que no aparece en `document.getAnimations()`.

La imagen local `ignis:upstream-091-smoke` se construye con Node 22.23.4.
`check-image.mjs` comprueba su arranque; `check-content-faults.mjs` verifica 16
casos de recuperación, incluido disco lleno en un tmpfs aislado. Se comprueba
además el entrypoint con el ASAR oficial en un contenedor sin red, limitando los
reintentos de la instalación opcional de headless sync.

En la verificación posterior de dependencias, la suite completa en Node 22.23.4
pasa con 2.961 pruebas y los flujos reales de escritorio y móvil pasan. Bajo carga
se observó una intermitencia en la prueba de cancelación del proxy y un timeout
al finalizar el cambio de propietario en escritorio; la suite en Node 22 y la
repetición aislada de escritorio pasan. Posteriormente, la prueba de cambio de
propietario se corrigió para esperar las escrituras confirmadas del editor y del
layout antes de iniciar la acción; pasó en escritorio y móvil. La intermitencia
del proxy merece seguimiento si reaparece en CI. No se han relajado las
protecciones de guardado para ocultar estos casos.

## Dependencias y límites

Se actualizaron `ws` a 8.23.1 y `cross-spawn` a 7.1.2 para retirar los avisos
altos/críticos detectados durante la integración. La auditoría de dependencias de
producción del workspace señaló inicialmente siete avisos moderados. La revisión
posterior actualiza Astro a 7.4.14 y Archiver a 8.0.0. Los tres productores de ZIP
usan su constructor `ZipArchive`; las herramientas y fixtures de importación se
adaptan al mismo contrato.

Archiver 8 todavía declara readdir-glob 3, que arrastra minimatch 10 vulnerable.
Un override limitado a Archiver selecciona readdir-glob 4.0.0: su fuente es
idéntica a la 3.0.0, cambia la dependencia a minimatch 11 y requiere Node >=20,
compatible con nuestra base 22.23.4. Retirar el override cuando Archiver declare
por sí mismo la dependencia corregida.

La migración posterior actualiza Svelte a 5.60.2 en raíz y en `packages/ui`, sin
copias anidadas de Svelte 4. La auditoría completa queda sin avisos conocidos.
Se comprueban ZIP con nombres Unicode, llaves y corchetes, carpetas vacías,
contenido pendiente y exclusión de enlaces simbólicos. Una suite verde no equivale
a una auditoría exhaustiva de todos los complementos comunitarios.

## Interfaz con Svelte 5

La compilación usa `generate: "client"`, sin SSR. Los componentes internos usan
el runtime de Svelte 5; los montajes imperativos de iconos, aviso de conexión y
editor anidado usan `mount`/`unmount`. La configuración de componentes conserva
la sintaxis legacy soportada por Svelte 5 para facilitar futuros merges.

La API pública `window.IgnisUI` conserva constructores, `$on`, `$set`, `$destroy`
y métodos exportados como `focus` mediante `asClassComponent` de `svelte/legacy`.
La compatibilidad se limita a ese punto de integración con el puente y upstream;
no se activa `compatibility.componentApi: 4` en todos los componentes.

La prueba de navegador comprueba Enter en prompts, selectores reactivos, foco,
guardado/cancelación del editor anidado y liberación de listeners al destruirlo.
Cerrar o bloquear el Gestor de bóvedas destruye su raíz y retira el listener de
refresco; la prueba lo reabre dos veces y comprueba que las instancias cerradas
ya no solicitan catálogos.
`test:management` incluye también el aviso de conexión insegura: debe montarse,
confirmarse y desmontarse con la nueva API sin dejar la ventana presente.

La matriz con Obsidian 1.15.1 compara 54 estados en cada modo: escritorio
780×437, tableta 800×1024 y móvil 390×844. Se verifican los hosts nativo y sin
bóveda, controles, ayudas, errores, estados ocupados y navegación, sin diferencias
entre hosts. Se revisan capturas de formularios en los tres tamaños, y se prueban
además móvil compacto 360×800 y horizontal 844×390.

El patrón del formulario de miembros se expresa como una cadena literal para
preservar sus cuantificadores y escapar el guion para HTML moderno. Se comprueba
su validez con nombres permitidos y rechazados. La prueba de cambio de propietario
espera la confirmación de las escrituras del editor y del layout antes de ejecutar
la acción, manteniendo las protecciones de guardado.

En las verificaciones descritas no se publicaron imágenes, crearon etiquetas ni
modificaron datos de una instalación real. Los assets de Obsidian, credenciales y resultados temporales
quedan fuera del commit.

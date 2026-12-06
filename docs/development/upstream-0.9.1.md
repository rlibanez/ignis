# Integración de upstream 0.9.1

Integración preparada en `develop`, sin commit ni publicación. Base del fork:
`e900b64`; upstream: `9c55e7f` (Ignis 0.9.1). Producto preparado como 1.1.0,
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
repetición aislada de escritorio pasan. Estos casos merecen seguimiento si vuelven
a aparecer en CI; no se han relajado las comprobaciones para ocultarlos.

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

La auditoría posterior queda en un aviso moderado de Svelte. Su versión 4.2.20
permanece sin cambios; migrarla a Svelte 5 queda fuera de esta actualización.
Se comprueban ZIP con nombres Unicode, llaves y corchetes, carpetas vacías,
contenido pendiente y exclusión de enlaces simbólicos. Una suite verde no equivale
a una auditoría exhaustiva de todos los complementos comunitarios.

No se han publicado imágenes, creado etiquetas ni modificado datos de una
instalación real. Los assets de Obsidian, credenciales y resultados temporales
quedan fuera del commit.

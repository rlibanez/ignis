# Integración de upstream 0.9.2

El commit `ea1ff64` de `develop` fusiona la etiqueta
[`v0.9.2+obsidian.1.15.1`](https://github.com/Nystik-gh/ignis/releases/tag/v0.9.2%2Bobsidian.1.15.1)
de upstream (`3010c4d`) sobre `1275219`. El producto se prepara como
[v1.2.0](../releases/1.2.0.md). Se mantienen Obsidian 1.15.1 y el esquema
de identidad 2.

## Guardado

El cliente compara el tamaño y la fecha de modificación de los eventos de
creación y modificación con los datos de las escrituras confirmadas durante
1,5 segundos. Si ambos valores coinciden, descarta el evento como una
notificación de su propia escritura. Un cambio con metadatos distintos puede
llegar al editor sin esperar a que termine ese intervalo.

Si el servidor indica `buffered` o faltan metadatos fiables, se mantiene el
filtro temporal. Dos escrituras con el mismo tamaño y marca de tiempo pueden
resultar indistinguibles para este filtro. La protección frente a conflictos
sigue comprobando la versión esperada del contenido al guardar.

La prueba de navegador en [editor-save-runtime.mjs](../../scripts/lib/editor-save-runtime.mjs)
modifica el archivo en disco justo después de guardarlo y verifica la lectura
desde la caché de Obsidian. También prueba dos guardados consecutivos, un
conflicto con otro escritor y la recuperación del borrador al bloquear la sesión.

## Seguridad y compatibilidad

- El servidor sigue comprobando la sesión y los permisos de bóveda y recurso.
  El filtro opcional `ALLOWED_HOSTS` se suma al origen público configurado.
- El enrutador rechaza identificadores, rutas y contenidos mal formados. Los
  errores asíncronos llegan al manejador de Express. Los sockets rechazados
  disponen de un manejador de errores durante el cierre.
- La ruta autenticada de adjuntos conserva la política de descarga para HTML,
  SVG y otros formatos activos. Los archivos pendientes de escritura se sirven
  con las mismas restricciones que los guardados en disco.
- Se incorporan `path.win32` y la opción `force` de `fs.rm`. El fork excluye
  el servicio experimental de ejecución de comandos de upstream. No se monta
  `/api/exec` ni se entregan sus variables de entorno a los complementos.
  Las pruebas de integración comprueban este comportamiento incluso con las
  variables experimentales configuradas.

## Dependencias de la entrega

El lockfile de v1.2.0 actualiza `minimatch` a 11.0.31 para el manejo de archivos
y `parse5` a 8.1.1 para la documentación. La auditoría completa detectó otros
siete avisos en la cadena Astro → SVGO de `apps/docs`. Los paquetes afectados
se utilizan al generar la documentación y quedan fuera de la imagen del servidor.

La excepción `overrides["svgo@4.1.0"]` del `package.json` raíz fija
`css-select` 7.0.0 y `css-what` 8.1.0. El lockfile resuelve `domutils` 4.1.2
a través de `css-select`. Se mantienen Astro 7.4.14 y Starlight 0.41.3.
El 30 de diciembre de 2026, tanto `npm audit` como la auditoría de producción
de la raíz devolvieron cero avisos tras el cambio.

Estas versiones de `css-select` y `css-what` superan los rangos declarados por
SVGO 4.1.0. Al actualizar Astro o SVGO, comprobar el árbol con
`npm ls svgo css-select css-what domutils`. Retirar la excepción cuando las
dependencias declaradas resuelvan versiones corregidas. Repetir ambas auditorías,
la compilación de la documentación y la comparación de SVG con estilos y selectores.

# Versionado del fork

La versión actual del fork es **1.2.0** y se mantiene en `package.json` y en las
entradas raíz de `package-lock.json`. Los paquetes privados conservan su versión
interna. La base upstream se registra por separado en `package.json > ignis.upstream`
(versión y repositorio). La versión de Obsidian se lee del runtime instalado.

## Versión y compilación

Ignis muestra `1.2.0` en la interfaz, el registro de arranque y `/api/version`.
Ajustes > General enlaza a la release `v1.2.0`. El Gestor de bóvedas
incluye las referencias de versión a upstream y Obsidian.

Cada compilación genera un sello independiente para la caché de recursos.
Los manifiestos de plugins usan el formato SemVer `1.2.0+build`.

## Docker

La instalación normal usa una imagen publicada en GHCR, sin construcción local:

```sh
cp .env.example .env
# Configurar .env para el despliegue antes de continuar.
docker compose pull ignis
docker compose up -d
```

El Compose principal utiliza `ghcr.io/rlibanez/ignis:${IGNIS_VERSION:-1.2.0}`.
Compose lee `.env` para resolver la etiqueta y los valores que el servicio pasa
explícitamente mediante `environment`. Las variables del shell tienen prioridad
en esa interpolación; `--env-file otra-ruta` permite elegir otro archivo.
Recrear el servicio después de modificar la configuración.

El Compose alternativo en `apps/ignis-server/` conserva su bloque `environment`;
para usar la configuración raíz desde ese directorio, añadir `--env-file ../../.env`.
El ejemplo Traefik conserva las variables derivadas de su host/proxy y su secreto
inicial en `environment`; también descarga la imagen GHCR.
Las rutas `_FILE` deben apuntar a archivos montados dentro del contenedor.

Para desarrollar o construir desde el código fuente, comprobar que
`IGNIS_VERSION` coincide con `package.json`, especialmente con un `.env` de
una instalación anterior. Usar el override explícito para compilar en local.

```sh
docker compose -f docker-compose.yml -f docker-compose.build.yml up -d --build
```

Ese override construye `ignis-local:${IGNIS_VERSION:-1.2.0}`. Comprueba la versión
contra `package.json` mediante el argumento de build. Docker ejecuta Node y npm
dentro de la etapa de compilación. Al subir la versión del producto, actualizar
`package.json`, su lockfile y las etiquetas por defecto de los archivos Compose.
El script `npm run docker:build` utiliza `ghcr.io/rlibanez/ignis` por defecto;
`IGNIS_IMAGE` permite otro destino. No publica si no se proporciona `--push`.

Al integrar una nueva versión de upstream, actualizar `ignis.upstream` en
`package.json`.

## Entorno y esquema de datos

`.nvmrc` y Docker usan Node 22.23.4. La CI cubre también Node 24.22.1.
La versión de producto `1.2.0`, la base upstream `0.9.2` y la versión del esquema
SQLite `2` son identificadores independientes. El log lee `schemaVersion` del
marcador `schema_info.version` validado al arrancar. Un mismo número de versión
sin la estructura y checksum esperados no autoriza una migración.

El commit de preparación se crea en `develop`. La [PR de release](releasing.md)
se fusiona en `main` y la etiqueta apunta al commit de fusión. La publicación
de la imagen y la GitHub Release es manual.
Consultar [las notas de v1.2.0](../releases/1.2.0.md) para actualización y rollback.

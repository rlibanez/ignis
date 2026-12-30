# Publicar Ignis v1.2.0

El commit de preparación se crea en `develop`. La PR se fusiona en `main`
dentro de **rlibanez/ignis**. La etiqueta, la imagen de GHCR y la GitHub Release
se publican manualmente desde la revisión resultante.

## Antes de abrir la PR

- Comparar `origin/main...develop` y comprobar el contenido de la entrega.
  La versión anterior es [v1.1.0](../releases/1.1.0.md). La nueva base es
  [upstream 0.9.2](upstream-0.9.2.md), con Obsidian 1.15.1 y esquema SQLite 2.
- Comprobar `1.2.0` en la raíz de `package.json`, las dos entradas de producto
  de `package-lock.json`, `.env.example` y todos los archivos Compose.
  Revisar si el shell o un `.env` anterior fija otra versión.
- Comprobar la fecha del [changelog](../../CHANGELOG.md) y revisar las
  [notas públicas en inglés](../releases/1.2.0.md). Si se aplaza la publicación,
  ajustar la fecha antes de cerrar la PR.
- Mantener fuera del commit las credenciales, los datos, los archivos de
  Obsidian y los resultados de las pruebas.

### Verificaciones locales

Usar una copia limpia con Node 22.23.4 y repetir la suite con Node 24.22.1.
En una copia ya compilada, regenerar los paquetes antes de las pruebas si ha
cambiado la versión para evitar que se reutilice el `build-info.json` anterior.

```sh
npm ci
npm run lint
npm test
npm run build
npm run build --workspace @ignis/docs
npm audit --omit=dev --workspaces=false
npm audit
```

El primer informe de npm cubre las dependencias de producción de la raíz.
El segundo incluye las herramientas de desarrollo y la web de documentación.
Revisar ambos por separado y comprobar qué paquetes llegan a la imagen.
Si cambia el árbol de Astro, revisar la [excepción de SVGO](upstream-0.9.2.md#dependencias-de-la-entrega)
antes de publicar.

```sh
docker compose --env-file .env.example config --images
docker compose --env-file .env.example -f docker-compose.yml -f docker-compose.build.yml config --images
docker build -f apps/ignis-server/Dockerfile --build-arg IGNIS_VERSION=1.2.0 -t ignis:architecture-smoke .
npm run test:image
npm run test:content-faults
npm run test:large-imports
node scripts/check-load.mjs --runs 1 --events
npm run test:management
```

Para probar Obsidian en Chrome, definir `IGNIS_E2E_OBSIDIAN_ASSETS` con la
ruta absoluta al directorio privado de Obsidian 1.15.1 fuera del repositorio.
Si es necesario, indicar también `IGNIS_CHROME_PATH`.

```sh
npm run test:runtime
npm run test:management-parity
node scripts/check-obsidian-runtime.mjs --mobile --tablet --management-parity
node scripts/check-obsidian-runtime.mjs --mobile --device-settings
node scripts/check-obsidian-runtime.mjs --mobile --device-settings --android-device-settings
npm run test:vault-transfers
npm run test:entry-ui
npm run test:terminal-ui
```

El job `real-runtime` de [architecture acceptance](../../.github/workflows/architecture.yml)
solo se ejecuta bajo demanda con `real_runtime` activado en un runner propio
con las etiquetas `self-hosted` e `ignis-acceptance`. En una PR ordinaria se omite.

## Commit y PR

Seleccionar los archivos de la entrega, incluidos los documentos nuevos, y
revisar el índice en `develop` antes de publicar la rama.

```sh
git status --short --branch
git diff --cached --check
git diff --cached
git commit -m "release v1.2.0"
git push origin develop
```

Abrir la [comparación del fork](https://github.com/rlibanez/ignis/compare/main...develop)
y crear la PR **Release v1.2.0** con base `rlibanez/ignis:main` y origen
`rlibanez/ignis:develop`. Incluir los cambios visibles, las pruebas realizadas,
los avisos pendientes y el procedimiento de actualización. Esperar los dos
jobs de Node y el de imagen. Usar **Create a merge commit** y conservar `develop`.

## Etiquetar el commit de fusión

Esperar la CI de `main`. Con el árbol limpio, comprobar que el último commit
coincide con la fusión de la PR y que la etiqueta sigue libre localmente y en GitHub.

```sh
git fetch origin --tags
git switch main
git merge --ff-only origin/main
git log -1 --oneline
git tag --list v1.2.0
git ls-remote --tags origin refs/tags/v1.2.0
```

Si la revisión coincide y la etiqueta está disponible, crearla sobre ese commit.

```sh
git tag -a v1.2.0 -m "Ignis v1.2.0"
git push origin v1.2.0
```

## Publicar y comprobar la imagen

Usar Docker Buildx y una sesión con permiso de escritura en GHCR. Comprobar
que `IGNIS_IMAGE` no sustituye el destino previsto. Construir desde el commit
etiquetado, validar la imagen local y publicar primero la etiqueta de versión.

```sh
npm run docker:build
node scripts/check-image.mjs ghcr.io/rlibanez/ignis:1.2.0
npm run docker:build -- --push --no-latest
docker buildx imagetools inspect ghcr.io/rlibanez/ignis:1.2.0
```

Verificar los manifiestos `linux/amd64` y `linux/arm64`, la descarga pública
y el arranque en las arquitecturas de destino. Registrar el digest del índice.
Cuando la imagen esté validada, promocionarla y comprobar que el digest coincide.

```sh
docker buildx imagetools create -t ghcr.io/rlibanez/ignis:latest ghcr.io/rlibanez/ignis:1.2.0
docker buildx imagetools inspect ghcr.io/rlibanez/ignis:latest
```

## GitHub Release y sincronización

Crear **Ignis v1.2.0** sobre la etiqueta existente `v1.2.0` con las
[notas públicas](../releases/1.2.0.md). Comprobar los enlaces y la imagen
antes de anunciar su disponibilidad. Conservar el commit y los digests publicados.

Si `develop` sigue en la revisión de la PR, incorporar la fusión de GitHub.

```sh
git fetch origin
git switch develop
git merge --ff-only origin/develop
git merge --ff-only origin/main
git push origin develop
```

Si las ramas han divergido, revisar los cambios y reconciliarlos en una PR.
Evitar sobrescribir commits o mover etiquetas publicadas. El despliegue y la
recuperación se realizan por separado según la [guía operativa](../architecture/operations.md).

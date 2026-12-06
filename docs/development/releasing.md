# Publicar una release desde la consola local

Este procedimiento prepara y publica releases del fork sin pull request. Ningún
workflow actual publica imágenes o crea una GitHub Release automáticamente.
La CI se ejecuta al hacer push, también para etiquetas.

## Preparación de v1.1.0

- Producto y lockfile: `1.1.0`; Compose y `.env.example`: `1.1.0`.
- Upstream: `0.9.1`, ya integrado hasta `9c55e7f`.
- Obsidian probado: `1.15.1`; esquema SQLite vigente: `2`.
- Node local/Docker: `22.23.4`; CI adicional: `24.22.1`.
- Notas públicas: [cambios pendientes](../../CHANGELOG.md#110---unreleased). Revisar fecha del changelog y
  compatibilidad de actualización antes de cerrar el commit.
- El README conserva íntegro el README upstream en un `<details>` cerrado.
- Mantener fuera del commit `.env`, credenciales, datos/bóvedas, assets privados
  de Obsidian y resultados locales de las pruebas.

## Verificación previa

Desde la raíz del repositorio, con Node de `.nvmrc` o en un entorno aislado de CI:

```sh
npm ci
npm run lint
npm test
npm run build
npm run test:management
npm run test:load
```

Construir una imagen de prueba y ejecutar las puertas de almacenamiento:

```sh
docker build -f apps/ignis-server/Dockerfile -t ignis:architecture-smoke .
npm run test:image
npm run test:content-faults
npm run test:large-imports
```

Con Chrome instalado y assets privados de Obsidian 1.15.1 fuera del repositorio,
exportar `IGNIS_E2E_OBSIDIAN_ASSETS` con su directorio absoluto y, si hace falta,
`IGNIS_CHROME_PATH`. Ejecutar:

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

Alternativamente, usar el workflow `architecture acceptance`, activando
`real_runtime` sobre el mismo commit en el runner privado configurado. El push
normal **omite** ese trabajo: CI verde no implica que se haya probado Obsidian real.
Las comprobaciones sintéticas, de imagen y carga sí forman parte de la CI normal.

## Commit y fusión local

Revisar el diff y preparar únicamente los archivos de la release. Con los cambios
correctos ya añadidos al índice, crear el commit en `develop`:

```sh
git diff --check
git diff --cached
git commit -m "release v1.1.0"
git push origin develop
```

Esperar la CI de ese commit. Con el árbol limpio, actualizar las referencias y
fusionar localmente por fast-forward:

```sh
git fetch origin
git switch main
git merge --ff-only origin/main
git merge --ff-only develop
git push origin main
```

Si `main` está abierto en otro worktree, ejecutar allí los pasos de `main`.
Un rechazo de fast-forward requiere revisar la divergencia; no usar force push.
Confirmar que `main` apunta al commit revisado de `develop` y esperar la CI de
ese commit en `main` antes de etiquetar. No hay merge commit adicional en este flujo.

## Etiqueta, imagen y notas públicas

Comprobar que `v1.1.0` no existe ya localmente ni en el remoto. Desde `main`, limpio
y con CI aprobada:

```sh
git tag -a v1.1.0 -m "Ignis v1.1.0"
git push origin v1.1.0
```

El script usa `ghcr.io/rlibanez/ignis` por defecto y admite `IGNIS_IMAGE` para cambiarlo.
Con Docker Buildx y acceso de publicación a GHCR (`docker login ghcr.io`),
verificar primero la imagen
local desde esa revisión:

```sh
npm run docker:build
node scripts/check-image.mjs ghcr.io/rlibanez/ignis:1.1.0
```

Publicar la versión multiarquitectura sin mover todavía `latest`:

```sh
npm run docker:build -- --push --no-latest
docker buildx imagetools inspect ghcr.io/rlibanez/ignis:1.1.0
```

Comprobar que el paquete GHCR sea público si se ofrece instalación sin
autenticación; una imagen privada requiere login también en el servidor destino.
Verificar los manifiestos `linux/amd64` y `linux/arm64`; la CI habitual construye y
prueba en su arquitectura de runner, no ejecuta ambas arquitecturas. Probar el
arranque del artefacto publicado en los entornos de destino que se anuncien.
Cuando la versión publicada esté validada, promocionar ese mismo manifiesto:

```sh
docker buildx imagetools create -t ghcr.io/rlibanez/ignis:latest ghcr.io/rlibanez/ignis:1.1.0
```

Crear manualmente la GitHub Release sobre la etiqueta existente `v1.1.0`, título
`Ignis v1.1.0`, usando las notas públicas de la nueva release. Ajustar los enlaces
relativos al pegarlas en GitHub. No marcar como publicada la distribución Docker
hasta que el tag esté disponible y verificado. Registrar el commit y los digests
publicados; no mover ni reutilizar una etiqueta de versión ya liberada.

La actualización de instalaciones y el rollback se realizan por separado,
respaldando conjuntamente datos, bóvedas y configuración como indican las notas.

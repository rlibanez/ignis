<h1 align="center"><img src="images/ignis.png" alt="" width="40" height="40"> Ignis</h1>

<p align="center">Self-hosted Obsidian in your browser, with accounts, private vaults and controlled sharing.</p>

<p align="center"><img src="docs/images/preview.webp" alt="Obsidian running in a browser through Ignis" width="560"></p>

**Ignis v1.2.0** is an independent multi-user fork of
[Nystik-gh/ignis](https://github.com/Nystik-gh/ignis). It keeps the upstream editor
and compatibility shim, adding authentication, ownership, permissions and sharing.
This release integrates upstream **0.9.2** and keeps **Obsidian 1.15.1**.
It improves detection of external edits immediately after a save. The upstream
experimental bridge for running server commands and passing environment
variables to vault plugins is excluded from this fork.

[v1.2.0 release notes](docs/releases/1.2.0.md) · [Changelog](CHANGELOG.md) ·
[Operation and recovery](docs/architecture/operations.md) ·
[Report an issue](https://github.com/rlibanez/ignis/issues)

## Screenshots

Click a screenshot to view it at full size. On GitHub, use Ctrl/Cmd+click or
middle-click to open it in another tab.

<table>
  <tr>
    <td align="center" width="33%">
      <a href="docs/images/01_login.png?raw=true" target="_blank" rel="noopener noreferrer"><img src="docs/images/01_login.png" alt="Sign in" width="280"></a><br>
      <strong>Sign in</strong>
    </td>
    <td align="center" width="33%">
      <a href="docs/images/02_account.png?raw=true" target="_blank" rel="noopener noreferrer"><img src="docs/images/02_account.png" alt="Account settings" width="280"></a><br>
      <strong>Account settings</strong>
    </td>
    <td align="center" width="33%">
      <a href="docs/images/03_manage-users.png?raw=true" target="_blank" rel="noopener noreferrer"><img src="docs/images/03_manage-users.png" alt="User management" width="280"></a><br>
      <strong>User management</strong>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%">
      <a href="docs/images/04_create-user.png?raw=true" target="_blank" rel="noopener noreferrer"><img src="docs/images/04_create-user.png" alt="Create a user" width="280"></a><br>
      <strong>Create a user</strong>
    </td>
    <td align="center" width="33%">
      <a href="docs/images/05_share-resource.png?raw=true" target="_blank" rel="noopener noreferrer"><img src="docs/images/05_share-resource.png" alt="Share a resource" width="280"></a><br>
      <strong>Share a resource</strong>
    </td>
    <td align="center" width="33%">
      <a href="docs/images/06_shared-resources.png?raw=true" target="_blank" rel="noopener noreferrer"><img src="docs/images/06_shared-resources.png" alt="Manage shared access" width="280"></a><br>
      <strong>Manage shared access</strong>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%">
      <a href="docs/images/07_shared-history.png?raw=true" target="_blank" rel="noopener noreferrer"><img src="docs/images/07_shared-history.png" alt="Sharing history" width="280"></a><br>
      <strong>Sharing history</strong>
    </td>
    <td align="center" width="33%">
      <a href="docs/images/08_shared-by-me.png?raw=true" target="_blank" rel="noopener noreferrer"><img src="docs/images/08_shared-by-me.png" alt="Sharing sidebar" width="280"></a><br>
      <strong>Sharing sidebar</strong>
    </td>
    <td align="center" width="33%">
      <a href="docs/images/09_vault-manager.png?raw=true" target="_blank" rel="noopener noreferrer"><img src="docs/images/09_vault-manager.png" alt="Vault manager" width="280"></a><br>
      <strong>Vault manager</strong>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%">
      <a href="docs/images/10_import-vault.png?raw=true" target="_blank" rel="noopener noreferrer"><img src="docs/images/10_import-vault.png" alt="Import vaults" width="280"></a><br>
      <strong>Import vaults</strong>
    </td>
    <td align="center" width="33%">
      <a href="docs/images/11_export-vault.png?raw=true" target="_blank" rel="noopener noreferrer"><img src="docs/images/11_export-vault.png" alt="Export vaults" width="280"></a><br>
      <strong>Export vaults</strong>
    </td>
    <td align="center" width="33%">
      <a href="docs/images/12_device-settings.png?raw=true" target="_blank" rel="noopener noreferrer"><img src="docs/images/12_device-settings.png" alt="Device settings" width="280"></a><br>
      <strong>Device settings</strong>
    </td>
  </tr>
</table>

## Features

### Accounts and access

- Local sign-in, persistent sessions, sign-out, password changes and administrator-assisted password resets.
- Optional OpenID Connect sign-in, account linking and controlled automatic provisioning, with configurable provider branding.
- Initial administrator setup through the web or local CLI. Administrators can create, edit, disable and delete users, manage email verification and close sessions.
- Separate instance administration and vault access: being an administrator does not automatically grant access to another user's vaults.
- Per-user permission to install or restore community plugins, disabled by default for ordinary users and limited to their own vaults.

### Private vaults and sharing

- Create, open, rename, delete and refresh vaults; import existing content and transfer ownership to another member.
- Stable vault identities and owner-scoped storage: `VAULT_ROOT/<username>/<vault>`. Different users can have vaults with the same display name.
- Vault memberships with reader, editor and owner roles.
- Share individual files or folders with read-only or read/write access. Recipients can mount shared resources in their own vaults, and owners can change or revoke access.
- Live updates and permission changes across connected clients, with shared-file indicators and confirmation before deleting shared content.
- Owner-only sharing history showing who granted, changed or revoked access and when. History records access changes, not note edits or reads.

### Import and export

- Import a local folder or ZIP, including automatic detection of multiple vaults, individual names, selections and exclusions.
- Restore Obsidian settings independently of community plugins. Plugins can be omitted, restored without configuration, or restored with their data and activation state, subject to installation permission.
- Export one or several owned vaults as a ZIP, each in its own top-level folder, with separate choices for Obsidian settings and community plugins.
- Exclude resources shared with you, account data and sharing permissions from vault exports. Vault ZIPs are portable content copies, not full server backups.

### Browser, PWA and mobile

- Native Obsidian editor, themes, snippets, workspaces, core plugins and compatible community plugins.
- Responsive Ignis dialogs for phones, tablets and desktop, including the same account and sharing tools with or without an open vault.
- Installable PWA, browser/back-button navigation, tab reordering and consistent last-vault restoration.
- Incoming text, links and files through supported share-target clients, including Android, with a vault and destination picker.
- English and Spanish Ignis screens, configurable application name, and light, dark or automatic system theme for Ignis-owned screens.
- Vault-owner plugin trust preferences independent of the permission to install plugins; browser trust decisions survive sign-out/sign-in on the same client.

### Saving and operation

- Coordinated background reads that leave capacity for opening notes, bounded caches and optional write coalescing for slower storage.
- Pending-save protection on sign-out and recovery downloads for unconfirmed changes.
- Structured logs with client information for local and OIDC sign-in, configurable log rotation, and separate product, upstream, Obsidian and database schema versions.
- Local administration, consistent identity database snapshots, and documented backup/recovery procedures.

## Install with Docker Compose

```sh
git clone git@github.com:rlibanez/ignis.git
cd ignis
git checkout v1.2.0
cp .env.example .env
```

Edit `.env` for your deployment, then download the image and start:

```sh
docker compose pull ignis
docker compose up -d
```

The root Compose file uses **`ghcr.io/rlibanez/ignis:1.2.0`**, without building
from source. The image supplies Node and npm; no host Node installation is required.
Compose reads `.env` to resolve the image tag and the variables explicitly listed
in the service's `environment` block. Changing the configuration requires recreating
the service.
To build from source instead, use the explicit
[local build override](docker-compose.build.yml) described in [versioning](docs/development/versioning.md).
Obsidian is downloaded from its official source on first start and is not bundled
in the repository or image.

The defaults allow HTTP only on localhost. For production, configure HTTPS,
`IGNIS_PUBLIC_ORIGIN` and `IGNIS_TRUSTED_PROXIES` before exposing the service.
The optional `ALLOWED_HOSTS` setting filters HTTP and WebSocket
requests by hostname. It must include the host from `IGNIS_PUBLIC_ORIGIN`
when set. Adding aliases cannot override the public origin check.
An [example for an existing Traefik deployment](apps/ignis-server/examples/traefik/docker-compose.yml)
is included; its environment values and initial setup secret must be supplied.

Create the first administrator interactively:

```sh
docker compose exec ignis npm run auth -- bootstrap
```

Alternatively, set a one-time `IGNIS_INITIAL_ADMIN_KEY` or
`IGNIS_INITIAL_ADMIN_KEY_FILE`, complete `/setup`, then remove the key and recreate
the container. Never reuse the example as an Internet-facing HTTP deployment.
See [.env.example](.env.example) for configuration and
[operation and recovery](docs/architecture/operations.md) for storage, backups and troubleshooting.

## Updating and bringing existing vaults

Upgrading from v1.0.0 or v1.1.0 keeps identity schema 2, accounts, vault
identities and sharing permissions. Existing deployments should set
`IGNIS_VERSION=1.2.0` in their deployment configuration before pulling the image.
An existing `.env` can override the Compose default.

Read the [v1.2.0 compatibility and update notes](docs/releases/1.2.0.md#updating-and-compatibility)
before replacing an existing installation. Back up both the identity data and vault
files from the same stopped state, together with your deployment configuration.
Only explicitly recognized database schemas are upgraded; incompatible databases
are rejected without being reset. Version numbers alone do not establish compatibility.

An upstream installation or older flat vault directory is not adopted automatically.
Keep the original installation intact, set up fresh data and vault roots, create
accounts and import the content through Ignis. Imported content receives new vault
identities; this does not migrate accounts, memberships or sharing permissions.

## Limits and compatibility

- Use HTTPS in production. Server-side filesystem access remains part of the administrator's trust boundary.
- Community plugins run client-side with access to that user's session. Shared recipients must not execute community code installed by another account; plugin code and activation lists are restricted to the vault owner.
- Browser support for Electron/Node APIs is incomplete. Plugins requiring native modules or external processes may not work; compatibility with all plugins is not promised.
- Embeds in shared notes need accessible attachments. Pasting an image into a recipient's private vault root does not share it with the owner of the note.
- Exported settings/plugin data may contain private information. Keep ZIP copies private; use a full server backup to preserve accounts and permissions.
- The tested Obsidian runtime is 1.15.1. Upstream's notes for other runtimes are not a compatibility claim for this fork.

## Development and releases

Use Node **22.23.4** (`.nvmrc`), or the Node **24.22.1** CI configuration:

```sh
npm ci
npm run lint
npm run build
npm test
```

See [architecture](docs/ARCHITECTURE.md), [contributing](CONTRIBUTING.md),
[versioning](docs/development/versioning.md) and the
[release procedure with a pull request to main](docs/development/releasing.md).
Fork issues belong in [rlibanez/ignis](https://github.com/rlibanez/ignis/issues).
The original upstream documentation remains useful for editor features; follow
this fork's instructions for authentication and deployment.

## Credits and license

Built on [Ignis by Nystik-gh](https://github.com/Nystik-gh/ignis), with the upstream
contributors' work and notices preserved below. Licensed under
[GNU AGPL v3.0](LICENSE). Ignis is independent of Dynalist Inc. and Obsidian;
Obsidian source code, binaries and assets are not distributed with this project.
See [LEGAL.md](LEGAL.md).

<details>
<summary>Original upstream README — Ignis 0.9.2 (expand)</summary>

The following is the complete upstream README from commit
[`3010c4d`](https://github.com/Nystik-gh/ignis/commit/3010c4dab54358e157074d3e03ef9628c4aaeaa5).
Deployment instructions, experimental command execution and support links
in this section refer to upstream.

<section>
  <h3 align="center"><img src="images/ignis.png" alt="" width="40" height="40" align="absmiddle"> Ignis</h3>

  <p align="center">
    Run Obsidian in the browser. No remote desktop required.
  </p>

  <p align="center">
    <img src="docs/images/preview.webp" alt="Obsidian running in Firefox through Ignis" width="560">
  </p>

  <h3 align="center">
    <a href="https://ignis.thiefling.com/docs/server/deploy/">Setup instructions</a>
  </h3>

  <p align="center">
    <a href="https://ignis.thiefling.com/docs/">Documentation</a>
  </p>

  <p align="center">
    <a href="https://dev.thiefling.com/ignis/"><img src="https://img.shields.io/badge/-Follow_the_devlog-CF8E2C?logo=data%3Aimage%2Fsvg%2Bxml%3Bbase64%2CPHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyNCIgaGVpZ2h0PSIyNCIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSJub25lIiBzdHJva2U9IndoaXRlIiBzdHJva2Utd2lkdGg9IjIiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIgPiA8cGF0aCBkPSJNMTMuNCAySDZhMiAyIDAgMCAwLTIgMnYxNmEyIDIgMCAwIDAgMiAyaDEyYTIgMiAwIDAgMCAyLTJ2LTcuNCIgLz4gPHBhdGggZD0iTTIgNmg0IiAvPiA8cGF0aCBkPSJNMiAxMGg0IiAvPiA8cGF0aCBkPSJNMiAxNGg0IiAvPiA8cGF0aCBkPSJNMiAxOGg0IiAvPiA8cGF0aCBkPSJNMjEuMzc4IDUuNjI2YTEgMSAwIDEgMC0zLjAwNC0zLjAwNGwtNS4wMSA1LjAxMmEyIDIgMCAwIDAtLjUwNi44NTRsLS44MzcgMi44N2EuNS41IDAgMCAwIC42Mi42MmwyLjg3LS44MzdhMiAyIDAgMCAwIC44NTQtLjUwNnoiIC8%2BIDwvc3ZnPg%3D%3D" alt="Follow development updates on the devlog"></a>
    <a href="https://discord.gg/rgyXBAeNMM"><img src="https://img.shields.io/badge/-Join_the_server-5865F2?logo=discord&logoColor=white" alt="Join the Discord server"></a>
  </p>
</section>

## What is this

Ignis is a compatibility shim that provides browser-compatible implementations of the Electron APIs used by Obsidian, allowing Obsidian to run in a standard browser while keeping your vault on the server. Obsidian is not included in or distributed with this project. The Docker container downloads Obsidian directly from its official source on first run.

### Why

While Obsidian's local-first approach works well for most users, options for accessing your own Obsidian installation remotely have been limited to VNC-based solutions with poor user experience. Ignis provides an alternative for users who want to access their own copy of Obsidian from a browser, in a close-to-native format.

### Project Status

Ignis is under active development as my daily driver for note taking. It's still a new project, so gaps get documented and fixed as I go. You can look at the [roadmap](https://ignis.thiefling.com/docs/roadmap/) for an overview of major planned fixes and features.

## Quick start

Run Ignis with Docker Compose. Use the following compose file for a basic setup.

```yaml
services:
  ignis:
    image: nobbe/ignis:latest
    ports:
      - "8080:8080"
    environment:
      # match these to your host user (run: id)
      - PUID=1000
      - PGID=1000
      # add any other host name or IP you open Ignis with, such as ignis.example.com
      - ALLOWED_HOSTS=localhost
    volumes:
      - ./vaults:/vaults
      - ./data:/app/data
      - obsidian-app:/app/obsidian-app
    restart: unless-stopped

volumes:
  obsidian-app:
```

Save it as `docker-compose.yml`, then run `docker compose up -d` and open `http://localhost:8080`. The first start pulls Obsidian from its official source, so give it a minute or two. With no vaults yet, Ignis opens the vault manager to create your first one.

> [!IMPORTANT]
> Before exposing Ignis to other machines, put authentication in front of it and serve it over HTTPS. It has no built-in auth, so anyone who reaches an open instance can read and write the whole vault, and outside a secure context (HTTPS, or `localhost`) the browser disables features Ignis needs. See [Remote access](https://ignis.thiefling.com/docs/security/remote-access/) and [Authentication](https://ignis.thiefling.com/docs/security/authentication/).

Full setup and configuration are in the [deploy guide](https://ignis.thiefling.com/docs/server/deploy/); the rest of the [documentation](https://ignis.thiefling.com/docs/) covers settings, security, and operations.

## Variants

Ignis currently ships as a self-hosted server, with a desktop plugin variant planned. The server variant lives in [`apps/ignis-server/`](apps/ignis-server/); setup is in the [documentation](https://ignis.thiefling.com/docs/server/deploy/).

## Features

- Core Obsidian: editor, canvas, bases, Web viewer (see [limitations](https://ignis.thiefling.com/docs/using/limitations/#web-pages)), command palette, context menus, themes, and CSS snippets.
- Most community plugins built on Obsidian's plugin API. Plugins needing Node native modules do not load. Plugins needing `child_process` can run programs only on a server with [command execution](https://ignis.thiefling.com/docs/server/command-execution/) turned on.
- File upload (ribbon, right-click, drag-and-drop) and download (files, or folders as ZIP).
- Multi-vault support with create, open, switch, rename, and delete, and a different vault per browser tab.
- Live sync between tabs over WebSocket, so edits propagate within a second.
- Saved workspaces opened in separate tabs via a `?workspace=` URL parameter.
- Notes can be opened directly by URL via a `?file=` parameter, with an "as Ignis URL" option in the note menu 'Copy path' section.
- Obsidian Sync in a logged-in tab, or server-side Headless Sync that runs without a tab open.
- A cross-origin proxy for plugin requests, with a direct-fetch allowlist for CORS-friendly hosts.
- A mobile UI on small screens.
- Saving Ignis to the home screen or desktop as a standalone window.

See the [documentation](https://ignis.thiefling.com/docs/) for the full feature set and setup.

## Limitations

Running Obsidian in a browser means some Electron and Node capabilities have no equivalent, so certain plugins and features are limited or unavailable. See [Limitations](https://ignis.thiefling.com/docs/using/limitations/) and [Plugin compatibility](https://ignis.thiefling.com/docs/using/plugin-compatibility/) for details.

## Performance

A few design decisions worth knowing about for someone evaluating Ignis against large vaults or slow storage:

- A pre-compressed bootstrap response delivers vault info, vault list, metadata tree, and plugin list in a single call.
- The vault file tree is kept up to date by live file events.
- Indexer pre-fetch warms the content cache so Obsidian's startup index hits cache instead of the network.
- Reading a note that is not in the content cache also fetches other uncached notes in one request, as long as the cache has room for them.
- An LRU content cache (50 MB by default) keeps memory use bounded regardless of vault size, so Ignis doesn't hold the whole vault in memory.
- Paths can be excluded from file watching to reduce watcher load on large vaults.
- Write coalescing can be turned on to debounce rapid writes on slow filesystems such as rclone, FUSE, NFS, or SMB mounts. It is set with the 'Write coalesce window' setting or `WRITE_COALESCE_MS`.

See [Settings](https://ignis.thiefling.com/docs/using/settings/) for more in-depth descriptions.

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines, especially on how to report plugin compatibility issues. Check the [open issues](https://github.com/Nystik-gh/ignis/issues) for things to work on.

## Architecture

See [ARCHITECTURE.md](docs/ARCHITECTURE.md) for details on the shim layer, plugin system, and server internals.

## License

This project is licensed under the [GNU Affero General Public License v3.0](LICENSE).

## Legal Notice

Ignis is not affiliated with, endorsed by, or associated with Dynalist Inc. or Obsidian. It is an independently developed interoperability tool and contains no Obsidian source code, binaries, or assets. No part of Obsidian is distributed or included in this repository; the Docker container downloads Obsidian directly from its official source at runtime.

This work falls under the interoperability provisions of [Directive 2009/24/EC](https://eur-lex.europa.eu/eli/dir/2009/24/oj/eng) (the EU Software Directive), Article 6. See [LEGAL.md](LEGAL.md) for the full rationale.

This project exists because its author uses Obsidian daily and wants to access it from a browser. There is no intent to harm Obsidian, Dynalist Inc., or their business. If you are a representative of Dynalist Inc. and wish to discuss this project, please reach out: ignis@thiefling.com

</details>

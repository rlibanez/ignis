---
title: Hardening
description: Important security considerations.
---

Use [HTTPS](/docs/security/remote-access/) for remote access. The multi-user fork requires authentication and checks the public origin. The following settings can restrict access further.

## The cross-origin proxy

Ignis runs a server-side proxy at `/api/proxy` so that plugins can reach hosts the browser would otherwise block by CORS. Since these requests pass through the server, the security surface extends to the server's network position.

By default the proxy reaches any public host and rejects private, loopback, and link-local addresses, which stops it from being turned into a probe of your internal network (a server-side request forgery, or SSRF, surface). The following two settings let you change what the proxy can reach:

- **The allowlist.** From the proxy settings in the [Settings](/docs/using/settings/) panel, you can narrow the proxy to specific hosts, or turn it off entirely if no plugin needs it. A narrower allowlist is a smaller risk surface.
- **`PROXY_ALLOW_PRIVATE_HOSTS`.** This environment variable grants the proxy access to specific private IPs or CIDRs, if you need Obsidian to access any LAN services. This deliberately reopens SSRF only to the targets you list, so keep it minimal and never widen it to a private range you do not control.

There is also a direct-fetch list setting that marks CORS-friendly hosts the browser fetches directly, bypassing the proxy. These requests do not pass through the server and so are not affected by the proxy's security implications.

## Allowed hosts

The multi-user fork checks HTTP requests and WebSocket upgrades against `IGNIS_PUBLIC_ORIGIN`. The optional [`ALLOWED_HOSTS`](/docs/server/environment/) filter accepts a comma-separated list of host names without a scheme or port. For `https://ignis.example.com`, use `ALLOWED_HOSTS=ignis.example.com`. Adding other names cannot authorize a different public origin.

## WebSocket origins

Ignis verifies the browser origin during the authenticated WebSocket handshake. If you also configure [`WS_ORIGINS`](/docs/server/environment/), include the exact public origin with its scheme and any non-default port.

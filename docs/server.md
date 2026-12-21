# Server (Google Cloud, Free Tier)

A small always-on Docker host for all kinds of small services. Among them the
Evolu sync relay for repylo.

| What                 | Value                                                                                          |
| -------------------- | ---------------------------------------------------------------------------------------------- |
| Google Cloud project | `wust-server`                                                                                  |
| VM                   | `server`, zone `us-east1-b`, `e2-micro` (Free Tier), Debian 12, 30 GB standard disk, 1 GB swap |
| Static IP            | `34.74.6.178` (address resource `server-ip`, region `us-east1`)                                |
| Firewall             | rule `web`: tcp 80, 443 to VMs tagged `web`                                                    |
| DNS                  | Netlify DNS, zone `wust.io`: `A server` and `A *.server` → `34.74.6.178`                       |
| Relay URL            | `wss://relay.server.wust.io/` (health: `https://relay.server.wust.io/health`)                  |
| Dockge               | `https://dockge.server.wust.io`                                                                |

The relay URL is set in Netlify (project `repylo`) as `VITE_RELAY_URL` and baked
into the build: after changing it, trigger a new production deploy.

## DNS

Two A records in the Netlify DNS zone `wust.io` point at the VM:

- `server.wust.io` → `34.74.6.178`
- `*.server.wust.io` → `34.74.6.178`

So every service gets `<service>.server.wust.io` without a new DNS record. When
the server moves, change the IP in these two records only.

Fallback addresses that need no DNS: `34-74-6-178.sslip.io` (relay) and
`dockge.34-74-6-178.sslip.io` still work (both names are listed in the Caddyfile
blocks). They can go once everything has run on `server.wust.io` for a while.

## Layout on the VM

```
/opt/caddy/Caddyfile      one block per public service (HTTPS via Let's Encrypt)
/opt/caddy/compose.yaml   the shared Caddy, ports 80/443
/opt/relay/compose.yaml   Evolu relay (container evolu-relay, port 4000)
/opt/dockge/compose.yaml  Dockge web UI for all stacks in /opt
/opt/beszel/compose.yaml  Beszel hub: charts for CPU, RAM, disk, network, per container
/opt/beszel-agent/compose.yaml  Beszel agent (skipped at boot until KEY/TOKEN are filled in)
/opt/<service>/compose.yaml   any further service
```

All containers share the Docker network `web`; Caddy reaches them by
container/service name. The VM's startup script (instance metadata
`startup-script`) runs on every boot: it installs Docker if missing, creates
the network, writes the files above only if they are missing, and runs
`docker compose up -d` in every `/opt/*/` with a `compose.yaml`.

## Dockge (web UI)

`https://dockge.server.wust.io`: status, live logs, start/stop and
editing of every `/opt/<stack>/compose.yaml`, and new stacks. Two logins:
first Caddy's password (user `tobias`, bcrypt hash in `/opt/caddy/Caddyfile`;
new hash with `sudo docker run --rm caddy:2 caddy hash-password`), then
Dockge's own account. Dockge has full control of Docker on the VM.

## Beszel (charts)

`https://beszel.34-74-6-178.sslip.io`, behind the same Caddy password as
Dockge, then Beszel's own account. The agent talks to the hub through the
socket `/opt/beszel/beszel_socket/beszel.sock`. To connect it: in Beszel "Add
system" (host `/beszel_socket/beszel.sock`), copy KEY and TOKEN into
`/opt/beszel-agent/compose.yaml` (e.g. in Dockge) and deploy that stack.

Caddy asks for its password on pages only (`@page not path /api/*`) and strips
the browser's Basic credentials before proxying: Beszel's API answers 401 to
them. `/api/*` is protected by Beszel's own login.

## Add a service

```bash
gcloud compute ssh server --zone us-east1-b --project wust-server
sudo mkdir /opt/myapp && cd /opt/myapp
sudo nano compose.yaml   # see below
sudo docker compose up -d
```

```yaml
services:
  myapp:
    image: docker.io/someone/myapp:1
    networks: [web]
    restart: unless-stopped
    logging: { driver: local }
networks:
  web: { external: true }
```

Make it public over HTTPS with a new block in `/opt/caddy/Caddyfile`, a host
name per service (any `<something>.server.wust.io` resolves to the VM):

```
myapp.server.wust.io {
	reverse_proxy myapp:8080
}
```

```bash
cd /opt/caddy && sudo docker compose exec caddy caddy reload --config /etc/caddy/Caddyfile
```

The Caddyfile is bind-mounted as a single file. Editors or `sed -i` that replace
the file instead of writing into it leave the container on the old version, and
the reload then logs "config is unchanged". In that case run
`sudo docker compose restart caddy` (the relay is gone for a few seconds).

## Limits (stay free)

- 1 GB RAM (plus 1 GB swap), 2 shared vCPUs: only small services.
- Free outbound traffic: 1 GB/month to most of the world; more is billed.
- Only one free `e2-micro` per billing account, only in `us-east1`,
  `us-west1` or `us-central1`, with a standard (not balanced/SSD) disk up to 30 GB.
- An in-use external IPv4 address may be billed (a few US$/month);
  check Billing → Reports in the Cloud console.
- The relay accepts any owner; `EVOLU_RELAY_MAX_OWNER_BYTES` (500 MiB) limits
  each one, not the total.

## Maintenance

```bash
# update images
cd /opt/relay && sudo docker compose pull && sudo docker compose up -d
# logs
sudo docker compose -f /opt/relay/compose.yaml logs --tail 50
```

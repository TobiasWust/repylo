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
| Beszel               | `https://beszel.server.wust.io`                                                                |

The relay URL is set in Netlify (project `repylo`) as `VITE_RELAY_URL` and baked
into the build: after changing it, trigger a new production deploy.

## DNS

Two A records in the Netlify DNS zone `wust.io` point at the VM:

- `server.wust.io` → `34.74.6.178`
- `*.server.wust.io` → `34.74.6.178`

So every service gets `<service>.server.wust.io` without a new DNS record. When
the server moves, change the IP in these two records only.

Fallback addresses that need no DNS, in the base Caddyfile:
`34-74-6-178.sslip.io` (relay), `dockge.34-74-6-178.sslip.io` and
`beszel.34-74-6-178.sslip.io`. They can go once everything has run on
`server.wust.io` for a while.

## Layout on the VM

```
/opt/caddy/compose.yaml   caddy-docker-proxy, ports 80/443
/opt/caddy/Caddyfile      base config: only the sslip.io fallbacks
/opt/relay/compose.yaml   Evolu relay (container evolu-relay, port 4000)
/opt/dockge/compose.yaml  Dockge web UI for all stacks in /opt
/opt/beszel/compose.yaml  Beszel hub: charts for CPU, RAM, disk, network, per container
/opt/beszel-agent/compose.yaml  Beszel agent (skipped at boot until KEY/TOKEN are filled in)
/opt/<service>/compose.yaml   any further service
```

All containers share the Docker network `web`. The VM's startup script
(instance metadata `startup-script`) runs on every boot: it installs Docker if
missing, creates the network, writes the files above only if they are missing,
and runs `docker compose up -d` in every `/opt/*/` with a `compose.yaml`.

## HTTPS: caddy-docker-proxy

Caddy runs as [caddy-docker-proxy](https://github.com/lucaslorentz/caddy-docker-proxy):
it watches Docker and builds its config from the `caddy` labels of containers
on the `web` network, merged with the base Caddyfile. A container with labels
is reachable over HTTPS as soon as it starts (certificate from Let's Encrypt),
and its address goes away when it stops. No reload needed.

```yaml
labels:
  caddy: myapp.server.wust.io
  caddy.reverse_proxy: "{{upstreams 8080}}" # the port inside the container
```

Behind a password (bcrypt hash, every `$` doubled in compose files; new hash
with `sudo docker run --rm caddy:2 caddy hash-password`):

```yaml
labels:
  caddy: myapp.server.wust.io
  caddy.basic_auth.tobias: "$$2a$$14$$..."
  caddy.reverse_proxy: "{{upstreams 8080}}"
```

Labels map to Caddyfile directives: `caddy.<directive>: <args>`, nested with
dots, matchers as `caddy.@name: <matcher>` (see Beszel's compose file). What
Caddy made of them:
`sudo docker logs caddy-caddy-1 2>&1 | grep -i "New Caddyfile" -A 40 | tail -40`.

After editing the base Caddyfile, caddy-docker-proxy picks it up within about
30 seconds; `sudo docker compose -f /opt/caddy/compose.yaml restart` makes it
immediate (the relay is gone for a few seconds).

## Dockge (web UI)

`https://dockge.server.wust.io`: status, live logs, start/stop and editing of
every `/opt/<stack>/compose.yaml`, and new stacks (they land in `/opt`). Two
logins: first Caddy's password (user `tobias`), then Dockge's own account.
Dockge has full control of Docker on the VM.

## Beszel (charts)

`https://beszel.server.wust.io`, behind the same Caddy password, then Beszel's
own account. The agent talks to the hub through the socket
`/opt/beszel/beszel_socket/beszel.sock`. To connect it: in Beszel "Add system"
(host `/beszel_socket/beszel.sock`), copy KEY and TOKEN into
`/opt/beszel-agent/compose.yaml` (e.g. in Dockge) and deploy that stack.

Caddy asks for its password on pages only (`@page not path /api/*`) and strips
the browser's Basic credentials before proxying: Beszel's API answers 401 to
them. `/api/*` is protected by Beszel's own login.

## Add a service

In Dockge: "+ Compose", name it, paste a compose file like this, deploy. Or by
hand:

```bash
gcloud compute ssh server --zone us-east1-b --project wust-server
sudo mkdir /opt/myapp && cd /opt/myapp
sudo nano compose.yaml
sudo docker compose up -d
```

```yaml
services:
  myapp:
    image: docker.io/someone/myapp:1
    networks: [web]
    labels:
      caddy: myapp.server.wust.io
      caddy.reverse_proxy: "{{upstreams 8080}}"
    restart: unless-stopped
    logging: { driver: local }
networks:
  web: { external: true }
```

It's then at `https://myapp.server.wust.io`. Only ports 80 and 443 are open
(firewall rule `web`); anything else stays internal.

## Limits (stay free)

- 1 GB RAM (plus 1 GB swap), 2 shared vCPUs: only small services.
- Free outbound traffic: 1 GB/month to most of the world; more is billed.
- Only one free `e2-micro` per billing account, only in `us-east1`,
  `us-west1` or `us-central1`, with a standard (not balanced/SSD) disk up to 30 GB.
- An in-use external IPv4 address may be billed (a few US$/month);
  check Billing → Reports in the Cloud console.
- The relay accepts any owner; `EVOLU_RELAY_MAX_OWNER_BYTES` (500 MiB) limits
  each one, not the total.

## More power or another host

- Bigger machine: stop the VM,
  `gcloud compute instances set-machine-type server --machine-type e2-small --zone us-east1-b --project wust-server`,
  start it (no longer free).
- Move (e.g. Hetzner): new host with Docker, copy `/opt` and the Docker volumes
  (`rsync`), `docker compose up -d` per stack, then change the two DNS records.

## Maintenance

```bash
# update images
cd /opt/relay && sudo docker compose pull && sudo docker compose up -d
# logs
sudo docker compose -f /opt/relay/compose.yaml logs --tail 50
```

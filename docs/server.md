# Server (Google Cloud, Free Tier)

A small always-on Docker host. It runs the Evolu sync relay for repylo and can
run other small services too.

| What                 | Value                                                                                                |
| -------------------- | ---------------------------------------------------------------------------------------------------- |
| Google Cloud project | `repylo-sync-91320`                                                                                  |
| VM                   | `repylo-relay`, zone `us-east1-b`, `e2-micro` (Free Tier), Debian 12, 30 GB standard disk, 1 GB swap |
| Static IP            | `34.74.175.175` (address resource `repylo-relay-ip`, region `us-east1`)                              |
| Firewall             | rule `repylo-relay-web`: tcp 80, 443 to VMs tagged `relay`                                           |
| Relay URL            | `wss://34-74-175-175.sslip.io/` (health: `https://34-74-175-175.sslip.io/health`)                    |

## Layout on the VM

```
/opt/caddy/Caddyfile      one block per public service (HTTPS via Let's Encrypt)
/opt/caddy/compose.yaml   the shared Caddy, ports 80/443
/opt/relay/compose.yaml   Evolu relay (container evolu-relay, port 4000)
/opt/<service>/compose.yaml   any further service
```

All containers share the Docker network `web`; Caddy reaches them by
container/service name. The VM's startup script (instance metadata
`startup-script`) runs on every boot: it installs Docker if missing, creates
the network, writes the files above only if they are missing, and runs
`docker compose up -d` in every `/opt/*/` with a `compose.yaml`.

## Add a service

```bash
gcloud compute ssh repylo-relay --zone us-east1-b --project repylo-sync-91320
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
name per service (any `<something>.34-74-175-175.sslip.io` resolves to the VM):

```
myapp.34-74-175-175.sslip.io {
	reverse_proxy myapp:8080
}
```

```bash
cd /opt/caddy && sudo docker compose exec caddy caddy reload --config /etc/caddy/Caddyfile
```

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

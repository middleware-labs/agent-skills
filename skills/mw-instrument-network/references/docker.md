# Docker on Linux

Source: https://docs.middleware.io/get-started/agent/docker.md · install script checked 2026-12-15

Pass `references/prerequisites.md` on the Docker **host** first. Needs agent image **2.0.1 or later**. Not available with Docker Desktop on macOS.

With CNM on, the container needs `--privileged`, `--pid host`, `--network host` and two extra mounts: `/sys/fs/cgroup` and `/sys/kernel/tracing`. The script adds them.

## New install

Download and review `docker-install.sh` as in `mw-instrument-host/references/docker.md` (never pipe it into a shell). After the user approves:

```bash
mw_load   # paste the loader from mw-setup/references/discovery.md
env -u MW_PUBLIC_API_KEY -u MW_RUM_TOKEN \
  MW_AGENT_FEATURES_CLOUD_NETWORK_MONITORING=true \
  bash "$HOME/.cache/mw-install/docker-install.sh"
```

- The script copies **every exported `MW_*` variable** into the container. `env -u` keeps unrelated credentials out of it.
- It uses the latest release. Set `MW_VERSION` to pin one.

## Existing container

A running container can't gain mounts or environment variables, so it has to be replaced. The script doesn't do that: it runs `docker run` with a fixed name (`mw-agent-` plus the first five characters of the key), which fails if that name is taken.

1. **Record what it has now,** without printing the environment, which holds the key:
   ```bash
   docker ps --format '{{.Names}}\t{{.Image}}' | grep -E 'mw-(host-)?agent'
   docker inspect <container> --format '{{.Config.Image}}{{println}}{{range .HostConfig.Binds}}{{println .}}{{end}}'
   docker inspect <container> --format '{{range .Config.Env}}{{println .}}{{end}}' | cut -d= -f1 | grep '^MW_'
   ```
   Extra log mounts and settings such as `MW_HOST_TAGS` must be carried over. The script only offers extra log paths when `MW_ADVANCE_LOG_PATH_SETUP=true`.
2. **Confirm with the user.** Telemetry stops while the container is replaced, and apps sending to the agent see export errors.
3. **Keep the old one for rollback,** then run the new-install command with the same settings:
   ```bash
   docker stop <container> && docker rename <container> <container>-before-cnm
   docker update --restart=no <container>-before-cnm
   ```
4. **After verifying,** remove the old container. To roll back, remove the new one, rename the old one back, set `--restart=always` on it and start it.

## docker compose

Add to the agent service, then run `docker compose up -d <service>`:

```yaml
    image: ghcr.io/middleware-labs/mw-host-agent:2.0.3   # 2.0.1 or later
    privileged: true
    pid: host
    network_mode: host
    environment:
      MW_AGENT_FEATURES_CLOUD_NETWORK_MONITORING: "true"
    volumes:
      - /sys/fs/cgroup:/sys/fs/cgroup
      - /sys/kernel/tracing:/sys/kernel/tracing
```

This is the script's setup written as compose, and hasn't been tested end to end. Keep the service's existing environment and volumes. If it wasn't on the host network before, apps that reached it by container name need a new address: see `mw-instrument-apm/references/modes.md`.

## Verify

```bash
docker ps --format '{{.Names}}\t{{.Image}}\t{{.Status}}' | grep -E 'mw-(host-)?agent'
docker logs --since 10m <container> 2>&1 | grep -iE 'obi|ebpf|btf|error' | tail -30
```

## Turn it off

Replace the container again without the variable, or restore the old one.

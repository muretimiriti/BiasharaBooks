# Incident Response — BiasharaBooks

_Written by the author, not AI — see the assessment's AI-use rules._

## Severity levels

Define what Sev1/Sev2/Sev3 (or however many levels you want) mean *for this app specifically* — not a generic definition copied from somewhere else. What's actually critical here: can't log in? Can't generate invoices? The DB is unreachable? Rank them.

| Severity | What it means here | Example |
| --- | --- | --- |
| Sev1 | Core function is down for everyone — nothing works site-wide | Can't log in, DB is down, site returns 500 for all requests |
| Sev2 | A real feature is broken or degraded, but the app is otherwise usable — a workaround exists, or it only affects some users | PDF generation failing, slow responses, a secondary feature erroring |
| Sev3 | Affects nobody's ability to use the app right now | A dashboard panel showing wrong units, a typo in an email template |

## Detection

How would you actually notice each of the above? Point at what's real in this repo: the Alertmanager rules in `monitoring/prometheus/alerts.yml`, the blackbox probe against `/api/health`, the Slack channel alerts land in. Where are the gaps — what could go wrong that nothing here would catch?

**Implemented and alerting today**

| Signal | Warning | Critical |
| --- | --- | --- |
| CPU (sustained) | 80% / 10 min | 95% / 5 min |
| Memory | 80% / 10 min | 90% / 5 min |
| Disk usage (`/`) | 80% / 10 min | 90% / 5 min |
| Postgres connections | >70% of `max_connections` / 5 min | >90% / 2 min |
| `/api/health` (via nginx) | — | probe failing, 1 min |
| Instance reachability | — | target down, 2 min |

**Would add with more time — not built yet**

| Signal | Why it's missing |
| --- | --- |
| CPU credits (B-series burstable) | Hypervisor-level metric; only Azure Monitor sees it, not `node_exporter` |
| HTTP 5xx rate | Would need app-level request instrumentation — `prom-client` currently only exposes default Node.js process metrics, nothing per-request |
| p95 latency | Same gap — no request-duration histogram exists; nginx's `stub_status` also has no per-status or latency data |
| Failed-login rate | No auth-attempt counter exists anywhere in the codebase today |

## Triage

When an alert fires, what's the first thing you'd actually check? (e.g. which dashboard, which `docker compose logs`, which Prometheus query.) Be concrete — name the real commands/URLs you'd use on this VM.

1. SSH-tunnel into the system via `ssh -i ~/.ssh/biasharabooks_admin -L 3002:127.0.0.1:3001 -L 9091:127.0.0.1:9090 -L 9094:127.0.0.1:9093 biasharaadmin@20.87.222.164`.
2. Access Alertmanager at `http://localhost:9094` — tells me exactly what fired.
3. From there into Grafana at `http://localhost:3002`, checking the health probe panel (through nginx).
4. Into Prometheus at `http://localhost:9091`, checking the exact expression that's firing the alert.

If it's anything to do with the VM itself:
- `docker compose -f ~/app/docker-compose.yml ps` — check container status.
- `docker compose -f ~/app/docker-compose.yml logs app --tail 100` — check logs for the crash/error.
- `curl http://127.0.0.1:3000/api/health` — check the app's health status directly, inside the VM.
- `docker system df` — if it's a disk alert.

## Mitigation

For each severity level or scenario, what's the immediate action to stop the bleeding — not fix the root cause yet, just stop it getting worse? (Restart a container? Scale down traffic? Take the site offline deliberately?)

| Failure | Action |
| --- | --- |
| App down / crash-looping | Restart the app container. It is the fastest and cheapest fix. |
| Bad deploy (new code broke something) | Redeploy the previous GHCR image tag. |
| Disk filling | Run `docker image prune -a`. |
| DB connections maxed | Restart the app container to drop its connection pool. |
| Nginx 502/504 | Check the app container's health first. A 502 or 504 means Nginx is working and the app behind it is not. |

## Communication

For a solo project, this might just be "update the Slack channel" — say so plainly rather than describing a process that doesn't actually apply to how this is run.

I get paged via Slack — that's where the alerts go. Since I'm the only person running the show, there's no need to communicate this to anyone else. If I'm unreachable, nothing happens. For all Sev1 alerts, the ping repeats every 15 minutes until I respond.

## Resolution & rollback

Given Task 6's pipeline, what's your actual rollback story? Redeploy a previous image tag? Revert via Terraform? Restore the DB from... what backup, exactly — is there one? (If not, that's a real gap worth naming here, not glossing over.)

Redeploy a previous image tag, then investigate the new changes that introduced the breakage.

If the bad deploy shipped a schema change, rolling back the image alone doesn't undo that — I'd need to check for and revert the migration too before the old code is safe to run against the database again.

**Database backup: there isn't one.** Postgres runs in a container writing to a local Docker volume on the VM's own disk — no `pg_dump` schedule, no Azure disk snapshot, nothing off-box. If the VM or its disk is lost, the data is gone with it. The rollback story above covers a bad deploy; it does not cover data loss or corruption. That's a real gap, not something this incident plan currently solves.

## Postmortem

What would you want written down after a real incident, and why? (Timeline, root cause, what alerted first/didn't, what you'd change.)

A note in `NOTES.md`, and a follow-up alert rule if the incident exposed a detection gap. What actually gets written: the timeline (when it started, when it was detected, when it was resolved), the root cause, which alert fired first and which didn't fire or fired too late, and the one concrete change that would have caught or prevented it sooner.

## Worked example

Pick one concrete scenario and walk it through end-to-end, using the sections above: e.g. "the VM's disk fills up" or "the deploy pipeline pushes a broken migration." Show you understand the actual mechanics of *this* system, not a textbook answer.

### Scenario: the DB's disk fills up

**Detection.** `HighDiskUsage` fires first — gives me time to act before it becomes critical.

**Triage.** `df -h /`, then `docker system df`. There are two likely causes:
- Dangling image layers from repeated deploys, never pruned.
- Unbounded container logs — check with `du -sh /var/lib/docker/containers/*/*.log`.

**Mitigate.**
- If it's images: `docker image prune -a` — doesn't touch running containers or volumes, safe to run live.
- If it's logs: truncate or rotate them.

**Communicate.** No one — I'm the only one managing the system. I'd note it to myself to make sure I have it covered, especially if it was a critical issue.

**Resolve.** Confirm the alerts have cleared, then fix whichever caused it so it doesn't recur: add a prune step to `ci.yml` for the images case, or set `max-size`/`max-file` on the log driver in `docker-compose.prod.yml` for the logs case.

**Postmortem.** It's a pipeline gap, so the real fix is in `ci.yml`, not just this one incident.

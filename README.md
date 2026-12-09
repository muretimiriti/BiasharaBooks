# BiasharaBooks

Invoicing starter for Kenyan SMEs and freelancers — clients, invoices with line items, and PDF generation. Built as Task 1 of the Savannah Informatics DevOps take-home assessment; later tasks containerize it, deploy it to Azure, and add CI/CD and monitoring.

## Stack

- Next.js (App Router, TypeScript) + PostgreSQL
- Prisma ORM
- Auth.js (credentials provider)
- `@react-pdf/renderer` for invoice PDFs
- `prom-client` for `/metrics` (Prometheus scraping, wired up fully in Task 7)

## Scope (Task 1)

This is a thin, real slice of BiasharaBooks, not a throwaway demo: single org, clients, invoices with line items, PDF download. Deliberately **not** in this slice yet:

- Expense upload/tagging and eTIMS validation
- Monthly VAT summary (output vs input)
- Overdue reminders, email delivery
- M-Pesa integration
- Multi-org / multi-tenant isolation

These are the "Advanced"/later-week items from the original product write-up — may be added later in the week if time allows.

## Getting started

### Local dev (hot reload)

```bash
pnpm install
docker compose up -d db
pnpm prisma migrate dev
pnpm prisma db seed
pnpm dev
```

### Fully containerized (Task 2)

```bash
docker compose up --build
```

Runs Postgres and the built Next.js image together. Run migrations against the
`db` service once beforehand (`DATABASE_URL` pointing at `localhost:5432`,
published by the `db` service) — the production image deliberately has no
npm/pnpm in it, so migrations aren't run from inside the app container.

Either way, open [http://localhost:3000](http://localhost:3000). `/health` checks DB connectivity; `/api/metrics` exposes Prometheus metrics.

### Task 3 — deployed VM

Live at `http://20.87.222.164` (Azure, `southafricanorth`, `Standard_B2s_v2`, static public IP). Nginx (`infra/cloud-init.yaml`) reverse-proxies `:80`/`:443` to the app container, which only listens on loopback `:3000`; the app itself runs via `docker-compose.prod.yml` against the GHCR-published image. Demo login: `admin@example.com` / `password123` (seeded data only, no real customer data behind it — left reachable on the public IP deliberately, so the live app can be reviewed without a tunnel; the whole resource group is disposable and can be torn down after review).

### Task 4 — cloud storage

Storage account `biasharabooksst597b3d` (`StorageV2`, `Standard_LRS`, same resource group/region as the VM), account-level `allowBlobPublicAccess=false`, private container `artifacts`. Access is Azure AD/RBAC only (`Storage Blob Data Contributor`, scoped to this storage account, no account keys used anywhere) — anonymous reads confirmed blocked (`PublicAccessNotPermitted`). A real invoice PDF generated from the live app was uploaded and retrieved via `az storage blob upload`/`download --auth-mode login`, with a `sha256sum` match confirming round-trip integrity.

### Task 5 — infrastructure as code

`terraform/` (azurerm provider) defines the Task 3 VM, VNet/subnet, NSG + rules, public IP, NIC and the NSG association. State lives in a separate `tfstate` container in the Task 4 storage account (Azure AD auth, no account key). Rather than destroy and recreate the manually-built Task 3 resources, they were brought under management with `terraform import`, one resource at a time — `terraform plan` came back with zero diffs on the first try, and a real `terraform apply` (adding consistent tags across all six resources) was run to prove the apply loop works, with zero downtime and a clean re-plan afterward. `custom_data` (the cloud-init bootstrap) is excluded from drift detection via `lifecycle.ignore_changes`, since Azure's API doesn't return it for comparison.

```bash
cd terraform
cp terraform.tfvars.example terraform.tfvars   # fill in your admin SSH public key
terraform init
terraform plan
```

### Task 6 — CI/CD pipeline

`.github/workflows/ci.yml` now pushes to GHCR and deploys on every push to `main`. `docker-build` builds and pushes (`GITHUB_TOKEN` only — the package stays private, no long-lived registry credential anywhere); `deploy` then authenticates to Azure via OIDC (`azure/login`, a federated credential scoped to this repo's main-branch pushes, no client secret stored), resolves the Task 3 VM's public IP live from Azure instead of hardcoding it, records the deployment as a JSON artifact in the Task 4 storage account, runs Prisma migrations over an SSH tunnel to the VM's loopback-only Postgres, then streams the new image to the VM over SSH (`docker save | ssh | docker load` — the VM never gets a registry credential either) and restarts the app container. A `curl /api/health` closes the job. Verified end-to-end: a real push ran the full pipeline, the live app updated, and the deployment record landed in Blob.

### Task 7 — monitoring

`monitoring/` (separate `docker-compose.monitoring.yml`, `network_mode: host`, every service bound to `127.0.0.1` only — nothing here is reachable except over an SSH tunnel): Prometheus, Alertmanager, Grafana, `node_exporter` (host CPU/mem/disk), cAdvisor (per-container), `postgres_exporter`, `nginx-prometheus-exporter` (via nginx's built-in `stub_status`, now on an internal-only `127.0.0.1:8081` vhost), and `blackbox_exporter` probing `/api/health` through nginx — the same path a real user hits, not just the app container directly.

Alert rules (`monitoring/prometheus/alerts.yml`) cover instance-down, the health probe failing, CPU/memory/disk thresholds, and Postgres connection saturation — verified firing for real (a temporary always-true test rule was added, confirmed reaching Alertmanager, confirmed grouped/routed to the `slack` receiver, then removed) rather than assumed from config alone. Routing/grouping/inhibition live in `monitoring/alertmanager/alertmanager.yml.template`, rendered to the real config at deploy time via `envsubst` so the Slack webhook URL is never committed (`monitoring/slack-app-manifest.yml` pre-configures the Slack app; the webhook URL itself is only generated at install time, so it's a manual one-time step).

**Known gaps, documented rather than silently skipped**:
- nginx's `stub_status` gives connection/request-rate visibility only — no per-status-code breakdown or request latency. The module that would (`nginx-module-vts`) isn't packaged for Ubuntu 24.04, and compiling nginx from source just for this wasn't worth risking the live reverse proxy. Real HTTP error-rate/latency alerting would need either app-level request instrumentation or a log-based exporter — a real follow-up, not implemented here.
- Azure's own "CPU Credits Remaining" metric (relevant on a burstable `B2s_v2`) isn't visible to Prometheus at all — that's a platform-level metric only Azure Monitor can see, not something `node_exporter` running inside the guest OS has access to.
- The app's `/metrics` only registers `prom-client`'s default Node.js process metrics — there's no per-request HTTP instrumentation, so there's no real 5xx-rate or p95-latency alerting yet, despite both appearing in the design table above as things the app layer should watch. A real follow-up, not implemented here.
- cAdvisor can't break metrics down **per container** on this VM: Docker Engine 29.x (very new) uses an on-disk image/container metadata layout cAdvisor's released versions don't understand yet (`failed to identify the read-write layer ID` — confirmed by log, not guessed), so the per-container `name` label never populates, on either the version first tried (`v0.49.1`, whose bundled Docker client also predates this Engine's API) or a newer one (`v0.52.1`, which registers its Docker factory successfully but then fails the same way per-container). The dashboard panels were retitled to reflect what's actually shown — an aggregate across all containers, not a per-container breakdown — rather than silently leaving a misleading "Container CPU/memory" label on data that isn't that.

```bash
ssh -i ~/.ssh/biasharabooks_admin -L 3002:127.0.0.1:3001 -L 9091:127.0.0.1:9090 -L 9094:127.0.0.1:9093 biasharaadmin@20.87.222.164
# Grafana: http://localhost:3002  Prometheus: http://localhost:9091  Alertmanager: http://localhost:9094
```

See [INCIDENT-RESPONSE.md](./INCIDENT-RESPONSE.md) for the incident response procedures — written by the author per the assessment's AI-use rules.

### Bonus — KVM/QEMU VM

See [bonus-kvm/README.md](./bonus-kvm/README.md). A separate VM via raw QEMU/KVM (no libvirt), run on the operator's own machine — distinct from the Azure VM used in Tasks 3–7. Ubuntu 24.04, SSH-key-only access, sized conservatively (1 vCPU / 768MB). KVM hardware acceleration and virtio disk/net/balloon devices confirmed from inside the guest; a `qemu-guest-agent` virtio-serial channel queried directly from the host (`guest-ping`, `guest-info`) and used to freeze/thaw the guest filesystem live — out-of-band from SSH entirely. `bonus-kvm/create-vm.sh` is idempotent and reproducible; the VM isn't left running.

## Approach & challenges

_Written by the author, not AI — see the assessment's AI-use rules. Fill in per task: what was tried, what was hard, why a choice was made._

### Task 1 — Version control integration

Started with a holistic mapping of the system: decided on the web app and its stack first (framework, DB, etc.), since that choice drives resource usage for everything downstream. Chose a private GitHub repo with SSH push, to match the "secure system integration" criterion.

Challenge: CodeQL kept failing on the private repo. Traced it to GitHub Advanced Security — required for code scanning — being an organization-only feature that personal accounts can't enable at any price. Made the repo public to get real scanning coverage rather than leave the check failing.

### Task 2 — Containerization

Chose to containerize the DB and app instead of relying on locally installed versions, for consistency: the version lives in code, not the OS; every environment is the same; config is declarative; resetting is easy; the VM itself stays simpler.

That choice brings its own risks, each closed deliberately: data loss (named volume), exposure (reached only through internal Compose networking, never directly), picking up a bad base image (Trivy scanning), startup ordering (health probes so the app waits for the DB), and secrets (gitignored, with gitleaks scanning as a backstop — if one ever slipped through anyway, the fix is rotating the credential, not just deleting the line).

Challenge: CI's "Container Image Scan" job failed on npm's own vendored CLI dependencies (cross-spawn, tar, pacote) baked into the `node:22-alpine` base image — not our app's dependency tree at all. Fixed by not inheriting `corepack` into the runner stage, since the running container only ever needs `node server.js`, never npm.

### Task 3 — Cloud infrastructure

Put Nginx in front of the app as a reverse proxy: the app container listens only on loopback (`127.0.0.1:3000`), and Nginx on `:80`/`:443` is the only thing actually exposed, filtering and forwarding real traffic to it. Used two separate SSH keypairs — an interactive admin key (sudo) and a CI-only deploy key (docker group, no sudo) — so a compromised CI secret still can't get root.

Challenges:
- Pre-decided `Standard_B2s` turned out to have a real capacity restriction in `southafricanorth` (`SkuNotAvailable`, confirmed via `az vm list-skus`) — swapped to `Standard_B2s_v2`, same burstable family.
- OS disk defaulted to `Premium_LRS` and was never reconsidered against the budget-conscious goal — `StandardSSD_LRS` would've been cheaper for a demo VM with no real IOPS need.
- The NSG's port 80/443 rules initially allowed both TCP and UDP (`az vm open-port`'s default) — wider than HTTP(S) actually needs, while SSH was correctly TCP-only. Caught during a later review pass and tightened to `Tcp`-only via Terraform; applied live with a zero-downtime `plan`/`apply` and the site re-verified healthy afterward.

### Task 4 — Cloud storage and networking

Challenge: being subscription Owner did not grant blob data-plane access — `az storage blob upload --auth-mode login` was denied until `Storage Blob Data Contributor` was explicitly assigned, scoped to just this one storage account.

Decision: `Standard_LRS` (cheapest redundancy tier) chosen knowingly over GRS/ZRS — a single-datacenter-failure risk accepted for cost.

Gap found and closed: the storage account had no blob soft-delete or versioning enabled, checked directly (`isVersioningEnabled: null`, `deleteRetentionPolicy.enabled: false`) — a bad `apply` or accidental overwrite would have had no rollback. Enabled versioning plus 7-day blob and container soft-delete; confirmed on afterward.

### Task 5 — Infrastructure as code

Overrode the suggested destroy-and-recreate approach in favor of `terraform import`. Trusted my own judgment here because destroy-and-recreate would (1) introduce real downtime, (2) risk drift during the rebuild, and (3) delete the Task 3/4 work that was already live.

Terraform state ended up in the same storage account as the Task 4 demo artifact, in its own container isolated by RBAC — a convenience tradeoff over a separate, more tightly-locked-down bootstrap account just for state.

### Task 6 — CI/CD pipeline

Positioned CI as early as Task 1 rather than waiting until Task 6, and used the same shift-left reasoning to push security scanning in from the start too — to catch issues early, follow DevOps shift-left principles, get security coverage from day one, and get automated delivery working early rather than bolted on at the end.

Payoff: the security pipeline caught a real HIGH-severity ReDoS CVE (pulled in transitively through Prisma) before it reached anywhere else — confirmed clean with Trivy locally, then fixed.

### Task 7 — Site reliability engineering

Grounded the monitoring design in three standard frameworks rather than picking metrics ad hoc: Google's four golden signals (latency, traffic, errors, saturation) for the site as a whole; RED (rate, errors, duration) for the app and Nginx; and USE (utilization, saturation, errors) for host resources and the database.

| Layer | What to watch | Tool | Why | Alert or dashboard |
| --- | --- | --- | --- | --- |
| User's view | `/` and `/health` return 200, response time | `blackbox_exporter`, from outside the VM | The actual user experience — if the VM dies, monitoring on it dies too | Alert |
| App (RED) | Requests/sec, 5xx share, p95 latency | `prom-client` at `/metrics` | Shows up-but-broken or slow; p95 not averages, since averages hide the slow tail | Alert on error share and p95 |
| Nginx | 502/504 errors, active connections | nginx exporter | A 502 means Nginx is fine but the app behind it is down | Dashboard |
| Database | Up/down, connections vs max, DB size | `postgres_exporter` | DB down means app down; running out of connections is a classic silent failure | Alert on down; dashboard the rest |
| Host (USE) | CPU, available memory, disk free/fill rate, network | `node_exporter` | A full disk kills Postgres and Docker; too little memory triggers the OOM killer | Alert on disk and memory; dashboard CPU |
| Containers | Restarts, unhealthy status | Docker healthchecks / cAdvisor | A container stuck restarting can hide behind an "up" probe | Alert on repeated restarts |
| Monitoring itself | Prometheus targets up, a heartbeat alert that always fires | Prometheus, Alertmanager | Monitoring that's silently stopped is worse than none | Alert |

Deliberately alert on symptoms, not just causes: 90% CPU with fast page loads isn't an incident, and paging on it trains people to ignore alerts; a rising 5xx rate is an incident even with CPU idle. So alerts cover user-facing symptoms plus causes about to become symptoms (disk filling, DB down), everything else is dashboard-only, and every alert carries a `for:` duration (2–5 minutes) so one blip doesn't page.

Backed by two SLOs: 99.5% of external probes succeeding over 30 days (≈3.6 hours/month error budget), and 95% of requests finishing under a justified latency ceiling.

Set up Prometheus/Alertmanager/Grafana (plus node_exporter, cAdvisor, postgres_exporter, nginx_exporter, blackbox_exporter) as a separate compose stack, bound to `127.0.0.1` only end to end and reachable solely over an SSH tunnel — treated reachability itself as part of the security surface, not just what gets measured. Alert rules were verified firing for real — a temporary always-true test rule confirmed reaching Alertmanager and routing to Slack, then removed — rather than assumed correct from config alone.

Challenges:
- nginx's VTS module (`nginx-module-vts`), which would give real per-status-code and latency metrics, isn't packaged for Ubuntu 24.04. Rather than compile nginx from source and risk the live reverse proxy for a monitoring nice-to-have, used the built-in `stub_status` instead (connection/request-rate counts only) and documented the gap plainly rather than quietly shipping weaker coverage than claimed.
- cAdvisor can't break metrics down per container on this VM: Docker Engine 29.x's on-disk image/container metadata layout isn't understood by cAdvisor's released versions (`failed to identify the read-write layer ID`, confirmed by log, not guessed). Tried two versions; kept the newer one (clearer, more specific error) and retitled the affected dashboard panels to show an honest aggregate instead of a misleading per-container label.
- Wiring up the real Slack webhook surfaced two separate bugs: a `chmod 600` on the rendered `alertmanager.yml` silently broke config reload (Alertmanager kept running its old config, so a retest looked like the same failure), and the first real webhook routed to the app's own Home/DM space (`messages_tab_disabled`) because the Slack manifest's `bot_user`+`incoming-webhook` combination defaults away from a real channel — fixed by recreating the webhook and explicitly picking one.
- Azure's "CPU Credits Remaining" metric isn't visible to `node_exporter` at all — it's hypervisor-level, only Azure Monitor sees it. Flagged as a real follow-up rather than left unmentioned.

### Bonus — Linux virtualization and hypervisor

Before launching anything, checking `ps aux`/`docker ps` showed this is a real desktop (Chrome, VS Code, other unrelated Docker stacks) already running, not a disposable sandbox, with memory already tight — shaped how conservatively the VM was sized.

`qemu-guest-agent` installed cleanly via cloud-init but stayed `inactive` — not a guest-side problem: the QEMU command line never wired up the virtio-serial channel device for it to attach to. Found via `systemctl status` rather than assuming cloud-init's `runcmd` had worked; fixed by relaunching with the device added.

## AI usage

See [NOTES.md](./NOTES.md) for the per-task "what I used AI for" log and time log, and the assessment's AI-reflection answers.

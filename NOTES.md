# Notes — BiasharaBooks DevOps assessment

Keep this updated as you go. Log time in real time, unrounded — the brief asks for honesty here, not rounded-down estimates.

## Time log

| Date | Task | Duration | Notes |
| --- | --- | --- | --- |
| 2026-12-04 (approx.) | Prior planning | 6h | Architecture, cloud provider, and stack decisions made before any code was written. |
| 2026-12-04 | Task 1 — Version control integration | 4h | Scaffolded the Next.js/Prisma app and repo; started the remote private, switched it public once CodeQL's org-only restriction surfaced. |
| 2026-12-04 | Task 2 — Containerization | 1h | Multi-stage Dockerfile; traced a container-scan failure to npm's vendored deps and stripped corepack from the runner stage. |
| 2026-12-05 | Task 3 — Cloud infrastructure | 4h | Azure VM, NSG, static IP, cloud-init; Nginx reverse-proxying to the app on loopback; two-SSH-keypair model. |
| 2026-12-05 | Task 4 — Cloud storage and networking | 4h | Azure Blob Storage for uploads; hit the Owner-role-doesn't-grant-blob-access gap and fixed it with RBAC; chose `Standard_LRS` knowing the tradeoff. |
| 2026-12-07 | Task 5 — Infrastructure as code | 2.5h | Terraform for the VM/VNet/NSG; imported the existing live resources instead of destroy-and-recreate, to avoid downtime and drift. |
| 2026-12-07 | Task 6 — CI/CD pipeline | 1h | GitHub Actions: lint/test, GHCR build and push, OIDC login to Azure, deploy to the VM; positioned CI at Task 1 instead of waiting, which caught a real ReDoS CVE early. |
| 2026-12-07 | Task 7 — Site reliability engineering | 2h | Prometheus/Alertmanager/Grafana stack, alert rules, Slack alerting; debugged a silent `chmod 600` reload failure and a Slack channel misroute; wrote the incident-response procedure. |
| 2026-12-07 | Bonus — Linux virtualization and hypervisor | 3h | KVM/QEMU VM on the host, SSH access, virtio features verified; confirmed the host was a real desktop not a sandbox first; fixed a virtio-serial guest-agent channel bug. |
| 2026-12-09 | Documentation / AI-reflection / examiner prep | 4h | README/NOTES approach write-ups, closing out flagged gaps (NSG protocol, storage soft-delete), INCIDENT-RESPONSE.md, and examiner Q&A prep. |

## AI usage log (per task — a few lines is enough)

### Task 1 — Version control integration
- What I asked AI for: Scaffolding the Next.js/Prisma app and relational schema (clients, invoices, line items).
- What I kept / changed: Kept the scaffold; decided the private→public repo call myself once CodeQL's organization-only restriction became clear.

### Task 2 — Containerization
- What I asked AI for: Multi-stage Dockerfile boilerplate.
- What I kept / changed: Directed the consistency rationale and risk list myself; AI traced the container-scan failure to npm's vendored deps and proposed stripping corepack from the runner stage — verified with a local Trivy scan before trusting it.

### Task 3 — Cloud infrastructure
- What I asked AI for: Drafted the cloud-init/user-data script and the Nginx reverse-proxy config.
- What I kept / changed: Chose the two-keypair SSH model and the reverse-proxy approach myself; AI caught the real `SkuNotAvailable` SKU restriction. The NSG TCP/UDP gap was mine — caught rereading the Terraform file (see AI reflection Q4).

### Task 4 — Cloud storage and networking
- What I asked AI for: Looked up `az storage blob` CLI syntax for upload/download/RBAC commands.
- What I kept / changed: Accepted the RBAC approach once the Owner-doesn't-grant-blob-access gap surfaced; chose `Standard_LRS` over GRS/ZRS myself, knowing the tradeoff.

### Task 5 — Infrastructure as code
- What I asked AI for: Terraform resource boilerplate (VM, VNet/subnet, NSG, NIC).
- What I kept / changed: Overrode the suggested destroy-and-recreate approach in favor of `terraform import` — my own call, not AI's suggestion.

### Task 6 — CI/CD pipeline
- What I asked AI for: Drafted the pipeline YAML (GHCR push, OIDC Azure login, the deploy mechanism); helped debug the GHCR permission and OIDC federated-credential errors.
- What I kept / changed: Decided to position CI at Task 1 and shift security left myself; the ReDoS CVE catch came from that decision paying off.

### Task 7 — Site reliability engineering
- What I asked AI for: Drafted the Prometheus/Alertmanager/Grafana compose stack, alert rules, and the Slack app manifest; helped debug the `chmod 600` silent-reload failure, the Slack `messages_tab_disabled` misroute, and the nginx VTS-unavailable fallback to `stub_status`.
- What I kept / changed: Decided what to monitor and the alert thresholds myself before any config was drafted; kept the stack choice, but the two Slack bugs and the nginx/cAdvisor gaps were AI's root-causing, confirmed via logs/Slack before trusting either fix.

### Bonus — Linux virtualization and hypervisor
- What I asked AI for: Drafted `create-vm.sh` and the cloud-init `user-data`.
- What I kept / changed: Decided the conservative VM sizing myself, after checking the host was a real desktop, not a sandbox; AI found and fixed the virtio-serial guest-agent channel bug.

## AI reflection (answer in your own words — see the brief, page 7)

1. What did you use AI for across the tasks? (per task, not in general)
   See the AI usage log above, per task.

2. Which tools did you use? Spec-driven/agent workflow framework, if any, and how it actually ran for you.
   I used Claude Code's chat-based CLI workflow — no spec-driven or agent framework, just direct conversation per task. I also used a security baseline workflow to automate the scanning (CodeQL, Trivy, gitleaks, ZAP).
   Other tools: Azure (VM, Storage, Portal/CLI), VS Code, Git/GitHub (PRs, `gh` CLI), GitHub Actions pipelines, Docker/Docker Compose, GHCR, Terraform, Nginx, Prisma, pnpm, Prometheus/Alertmanager/Grafana, Slack, SSH, KVM/QEMU.

3. One example where an AI suggestion improved your work — what did you prompt it with?
   When the Container Image Scan failed (Task 2), I pasted the logs and asked it, using my `/production-debugging` skill, to trace the error back to its origin and lay out possible fixes before I decided on the remedy. It traced it to npm's vendored CLI deps in the base image and proposed stripping corepack from the runner stage — I verified that with a local Trivy scan before trusting it.

4. One example where AI output was wrong, incomplete, or subtly unsafe — how did you catch it?
   The NSG's port 80/443 rules were created via `az vm open-port`, which defaults to protocol `*` (TCP and UDP) — wider than HTTP(S) needs — while the SSH rule was correctly TCP-only (Task 3). I caught it rereading the Terraform file itself: all three NSG rules sit right next to each other in `main.tf`, and the SSH rule explicitly says `protocol = "Tcp"` while HTTP and HTTPS both say `protocol = "*"` — that inconsistency stood out once I was looking at all three together. I closed it by tightening both to `Tcp`-only in Terraform, applied live with zero downtime, and re-verified the site healthy afterward.

5. Two decisions you made without AI, and why you trusted your own judgment there.
   - Overrode the suggested destroy-and-recreate approach for Terraform in favor of `terraform import`, because destroy-and-recreate would (1) introduce real downtime, (2) risk drift during the rebuild, and (3) delete the Task 3/4 work that was already live.
   - Positioned CI at the very start of the project (Task 1) instead of waiting until Task 6, and pushed security scanning in alongside it — to catch issues early, follow DevOps shift-left principles, get security coverage from day one, and get automated delivery working early.

6. One part of your code/config/infra you'd struggle to defend, and why.
   Task 3 and the Bonus task — both touch virtualization and VMs. Most of my background is in building pipelines and security, and I've been moving into monitoring; I don't have a lot of hands-on experience with VMs. The one week I spent working with them this time gave me real insight into how they work, but with more time I'd want to go deeper on configuration and setup.

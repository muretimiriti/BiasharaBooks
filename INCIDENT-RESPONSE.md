# Incident Response — BiasharaBooks

_Written by the author, not AI — see the assessment's AI-use rules. This is a template: headings and prompts only. Fill in each section in your own words; you need to be able to defend every line._

## Severity levels

Define what Sev1/Sev2/Sev3 (or however many levels you want) mean *for this app specifically* — not a generic definition copied from somewhere else. What's actually critical here: can't log in? Can't generate invoices? The DB is unreachable? Rank them.

| Severity | What it means here | Example |
| --- | --- | --- |
| | | |

## Detection

How would you actually notice each of the above? Point at what's real in this repo: the Alertmanager rules in `monitoring/prometheus/alerts.yml`, the blackbox probe against `/api/health`, the Slack channel alerts land in. Where are the gaps — what could go wrong that nothing here would catch?

## Triage

When an alert fires, what's the first thing you'd actually check? (e.g. which dashboard, which `docker compose logs`, which Prometheus query.) Be concrete — name the real commands/URLs you'd use on this VM.

## Mitigation

For each severity level or scenario, what's the immediate action to stop the bleeding — not fix the root cause yet, just stop it getting worse? (Restart a container? Scale down traffic? Take the site offline deliberately?)

## Communication

For a solo project, this might just be "update the Slack channel" — say so plainly rather than describing a process that doesn't actually apply to how this is run.

## Resolution & rollback

Given Task 6's pipeline, what's your actual rollback story? Redeploy a previous image tag? Revert via Terraform? Restore the DB from... what backup, exactly — is there one? (If not, that's a real gap worth naming here, not glossing over.)

## Postmortem

What would you want written down after a real incident, and why? (Timeline, root cause, what alerted first/didn't, what you'd change.)

## Worked example

Pick one concrete scenario and walk it through end-to-end, using the sections above: e.g. "the VM's disk fills up" or "the deploy pipeline pushes a broken migration." Show you understand the actual mechanics of *this* system, not a textbook answer.

import "server-only";
import { collectDefaultMetrics, Registry } from "prom-client";

declare global {
  var __metricsRegistry: Registry | undefined;
}

// Reuse one registry across hot reloads / module reloads so
// collectDefaultMetrics isn't registered twice.
export const registry =
  global.__metricsRegistry ??
  (() => {
    const r = new Registry();
    collectDefaultMetrics({ register: r });
    return r;
  })();

if (process.env.NODE_ENV !== "production") {
  global.__metricsRegistry = registry;
}

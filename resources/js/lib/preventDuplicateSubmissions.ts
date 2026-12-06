import { router } from "@inertiajs/react";
import { useEffect, useState } from "react";

type BusyListener = (busy: boolean) => void;

function isMutation(method: unknown) {
  const value = String(method ?? "get").toLowerCase();
  return value !== "get" && value !== "head";
}

function newKey() {
  return crypto.randomUUID();
}

function visitFingerprint(visit: { method?: unknown; url?: unknown; data?: unknown }) {
  const url = visit.url instanceof URL ? visit.url.href : String(visit.url ?? "");
  return `${String(visit.method ?? "").toLowerCase()}|${url}|${JSON.stringify(visit.data ?? {})}`;
}

function installGuard() {
  let inFlight = false;
  let idempotencyKey = newKey();
  let lastFingerprint = "";
  const listeners = new Set<BusyListener>();

  const notify = (busy: boolean) => {
    listeners.forEach((listener) => listener(busy));
  };

  router.on("before", (event) => {
    const visit = event.detail.visit;
    if (!isMutation(visit?.method)) return;
    if (inFlight) {
      event.preventDefault();
      return;
    }

    // A new operation (different URL or payload) must not reuse a completed key.
    // Identical retries keep the same key so the backend can replay.
    const fingerprint = visitFingerprint(visit);
    if (fingerprint !== lastFingerprint) {
      idempotencyKey = newKey();
      lastFingerprint = fingerprint;
    }

    inFlight = true;
    notify(true);
    event.detail.visit.headers = {
      ...event.detail.visit.headers,
      "Idempotency-Key": idempotencyKey,
    };
  });

  // Inertia success details are `{ page }`, not `{ visit }`. Always mint a fresh
  // key after a completed visit so the next save is a new operation.
  router.on("success", () => {
    idempotencyKey = newKey();
    lastFingerprint = "";
  });

  router.on("finish", (event) => {
    if (!isMutation(event.detail.visit?.method)) return;
    inFlight = false;
    notify(false);
  });

  router.on("cancel", () => {
    inFlight = false;
    notify(false);
  });

  return {
    subscribe(listener: BusyListener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

const guard = installGuard();

export function useMutationBusy() {
  const [busy, setBusy] = useState(false);
  useEffect(() => guard.subscribe(setBusy), []);
  return busy;
}

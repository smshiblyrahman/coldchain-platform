"use client";

import { useState } from "react";

export function IdempotencyDemo() {
  const [log, setLog] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  async function replaySameRequest() {
    setBusy(true);
    setLog([]);
    const key = `demo-key-${Date.now()}`;
    const body = { shipmentId: "SHIP-IDEM-DEMO", tempZone: "CHILLED_2_8", palletCount: 1 };
    const out: string[] = [];
    const first = await fetch("/api/bookings", { method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": key }, body: JSON.stringify(body) });
    out.push(`Attempt 1 (original): ${first.status} ${JSON.stringify(await first.json())}`);
    for (let i = 0; i < 3; i++) {
      const retry = await fetch("/api/bookings", { method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": key }, body: JSON.stringify(body) });
      out.push(`Retry ${i + 1} (same key+body): ${retry.status} ${JSON.stringify(await retry.json())}`);
    }
    const conflicting = await fetch("/api/bookings", { method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": key }, body: JSON.stringify({ ...body, palletCount: 99 }) });
    out.push(`Conflicting retry (same key, different body): ${conflicting.status} ${JSON.stringify(await conflicting.json())}`);
    setLog(out);
    setBusy(false);
  }

  return (
    <section className="panel">
      <p className="eyebrow">RETRY PROTECTION</p><h2>Idempotency replay</h2>
      <p>Simulates a partner ERP that aggressively retries a timed-out booking request with the same Idempotency-Key. Expect: 1 real booking (<code>201</code>), 3 identical replays returning the SAME cached response (no double-booking), then 1 rejected conflict when the key is reused with a different body.</p>
      <button className="button button-primary" disabled={busy} onClick={replaySameRequest}>{busy ? "Replaying..." : "Run replay test"}</button>
      <ol>{log.map((l, i) => <li key={i}>{l}</li>)}</ol>
    </section>
  );
}

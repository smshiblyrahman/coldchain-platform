"use client";

import { useState } from "react";

export function BookingSimulator() {
  const [results, setResults] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  async function fireConcurrent(n: number, pallets: number) {
    setBusy(true);
    setResults([]);
    const calls = Array.from({ length: n }, (_, i) =>
      fetch("/api/bookings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": `sim-${Date.now()}-${i}`,
        },
        body: JSON.stringify({ shipmentId: `SHIP-${i}`, tempZone: "FROZEN_MINUS20", palletCount: pallets }),
      }).then(async (r) => `${r.status}: ${JSON.stringify(await r.json())}`)
    );
    const out = await Promise.all(calls);
    setResults(out);
    setBusy(false);
  }

  return (
    <section className="panel">
      <p className="eyebrow">TRANSACTION SAFETY</p><h2>Concurrency test</h2>
      <p>Fires N simultaneous bookings for FROZEN_MINUS20 pallets to prove atomic all-or-nothing allocation under contention.</p>
      <button className="button button-primary" disabled={busy} onClick={() => fireConcurrent(10, 3)}>
        {busy ? "Running test..." : "Fire 10 concurrent bookings"}
      </button>
      <ul>
        {results.map((r, i) => <li key={i}>{r}</li>)}
      </ul>
    </section>
  );
}

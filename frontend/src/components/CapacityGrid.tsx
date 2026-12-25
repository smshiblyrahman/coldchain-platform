"use client";

import { useEffect, useState } from "react";

interface Truck {
  id: string;
  tempZone: string;
  capacityPallets: number;
  usedPallets: number;
  status: string;
  route: { originHub: string; destHub: string };
}

export function CapacityGrid() {
  const [trucks, setTrucks] = useState<Truck[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function refresh() {
    const res = await fetch("/api/trucks");
    setTrucks(await res.json());
  }

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 3000);
    return () => clearInterval(t);
  }, []);

  async function copyId(id: string) {
    await navigator.clipboard.writeText(id);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  }

  return (
    <section className="panel capacity-panel">
      <div className="panel-heading"><div><h2>Live capacity</h2><p className="helper-text">Refreshes every 3 seconds</p></div><button className="button button-outline" onClick={refresh}>Refresh</button></div>
      <p className="helper-text">Select a truck ID to copy its full identifier for rescue triage.</p>
      <table>
        <thead>
          <tr>
            <th>Truck (click to copy full id)</th>
            <th>Route</th>
            <th>Zone</th>
            <th>Used / Capacity</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {trucks.map((t) => (
            <tr key={t.id}>
              <td>
                <button className="button button-outline id-button" onClick={() => copyId(t.id)} title={t.id} aria-label={`Copy truck ID ${t.id}`}>
                  {t.id.slice(0, 8)} {copiedId === t.id ? "✓ copied" : "⧉"}
                </button>
              </td>
              <td>{t.route.originHub} → {t.route.destHub}</td>
              <td>{t.tempZone}</td>
              <td><div className="capacity-value"><span>{t.usedPallets} / {t.capacityPallets}</span><span className="capacity-bar"><span style={{ width: `${Math.min(100, (t.usedPallets / t.capacityPallets) * 100)}%` }} /></span></div></td>
              <td><span className={`status-pill status-${t.status.toLowerCase()}`}>{t.status}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

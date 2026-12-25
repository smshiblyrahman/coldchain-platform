"use client";

import { useState } from "react";

interface RescuePlan {
  id: string;
  version: number;
  options: { id: string; candidateTruckId: string; score: number }[];
}

export function DisruptionPanel() {
  const [truckId, setTruckId] = useState("");
  const [plan, setPlan] = useState<RescuePlan | null>(null);
  const [narration, setNarration] = useState("");
  const [conflictLog, setConflictLog] = useState<string[]>([]);

  async function triggerDisruption() {
    const res = await fetch("/api/disruptions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ truckId, type: "COOLING_FAIL" }) });
    const data = await res.json();
    setPlan(data.rescuePlan);
    setNarration(data.narration);
  }

  async function raceApprovals() {
    if (!plan || plan.options.length === 0) {
      setConflictLog(["No rescue candidates were found for this disruption — nothing to approve. Try Reset Demo Data to free up truck capacity, then trigger again."]);
      return;
    }
    setConflictLog([]);
    const optionId = plan.options[0].id;
    const calls = ["Dispatcher A", "Dispatcher B"].map((who) =>
      fetch(`/api/rescue-plans/${plan.id}/approve`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ optionId, version: plan.version, approvedBy: who }) }).then(async (r) => `${who}: ${r.status} ${JSON.stringify(await r.json())}`)
    );
    setConflictLog(await Promise.all(calls));
  }

  return (
    <section className="panel">
      <p className="eyebrow">COOLING FAILURE WORKFLOW</p><h2>Disruption and rescue triage</h2>
      <div className="action-row"><input aria-label="Truck ID to disrupt" placeholder="Truck ID to disrupt" value={truckId} onChange={(e) => setTruckId(e.target.value)} />
      <button className="button button-danger" onClick={triggerDisruption}>Trigger cooling failure</button></div>
      {plan && (
        <div className="rescue-results">
          <h3>Ranked rescue options</h3>
          {plan.options.length === 0 ? <p className="empty-state"><em>No compatible trucks with spare capacity were found.</em></p> : <ol>{plan.options.map((o) => <li key={o.id}><span>Truck {o.candidateTruckId.slice(0, 8)}</span><strong>{o.score}</strong></li>)}</ol>}
          <p className="narration"><strong>AI narration</strong><br />{narration}</p>
          <button className="button button-primary" onClick={raceApprovals} disabled={plan.options.length === 0}>Simulate dispatcher race</button>
          <ul>{conflictLog.map((l, i) => <li key={i}>{l}</li>)}</ul>
        </div>
      )}
    </section>
  );
}

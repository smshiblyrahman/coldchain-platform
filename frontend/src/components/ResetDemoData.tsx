"use client";

import { useState } from "react";

export function ResetDemoData({ onReset }: { onReset?: () => void }) {
  const [status, setStatus] = useState("");

  async function reset() {
    setStatus("Resetting...");
    const res = await fetch("/api/admin/reset-demo", { method: "POST" });
    const data = await res.json();
    setStatus(`Reset ${data.trucksReset} trucks, cleared bookings/disruptions.`);
    onReset?.();
  }

  return (
    <section className="reset-card">
      <button className="button button-outline" onClick={reset}>{status === "Resetting..." ? "Resetting..." : "Reset demo data"}</button>
      {status && <span className="reset-status">{status}</span>}
      <p className="helper-text"><em>Restore spare capacity and clear demo records.</em></p>
    </section>
  );
}

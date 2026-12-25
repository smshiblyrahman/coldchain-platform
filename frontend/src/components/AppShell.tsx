"use client";

import Link from "next/link";
import { useState } from "react";

const links = [
  ["/", "Overview", "◈"],
  ["/capacity", "Live Capacity", "▦"],
  ["/bookings", "Booking Safety", "↯"],
  ["/rescue", "Rescue Triage", "!"],
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className={`app-shell${collapsed ? " sidebar-collapsed" : ""}`}>
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-mark">CC</div>
          <div className="brand-copy"><p className="eyebrow">RAJTECH BD</p><strong>ColdChain Ops</strong></div>
        </div>
        <nav className="sidebar-nav" aria-label="Operations navigation">
          <p className="nav-label">Workspace</p>
          {links.map(([href, label, icon]) => <Link key={href} href={href} className="nav-item"><span className="nav-icon">{icon}</span><span className="nav-text">{label}</span></Link>)}
        </nav>
        <div className="sidebar-footer"><span className="status-dot" /><span className="nav-text">System operational</span></div>
        <button className="sidebar-toggle" onClick={() => setCollapsed((value) => !value)} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} title={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
          <span aria-hidden="true">{collapsed ? "›" : "‹"}</span><span className="toggle-text">{collapsed ? "Expand" : "Collapse"}</span>
        </button>
      </aside>
      <div className="workspace">
        <header className="topbar"><div><p className="eyebrow">OPERATIONS CONSOLE</p><h1>ColdChain <span>Ops Console</span></h1></div><div className="system-status"><span className="status-dot" /> Live operations</div></header>
        <main className="content">{children}</main>
      </div>
    </div>
  );
}

import type { ScoredCandidate } from "./rescueSolver.js";

export interface RescueNarrator {
  narrate(disruptionSummary: string, top: ScoredCandidate[]): Promise<string>;
}

const OLLAMA_URL = process.env.OLLAMA_URL || "http://ollama:11434";
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || "llama3.2:1b";

/**
 * Calls a local Ollama instance purely to produce a human-readable summary
 * for the dispatcher. It NEVER re-ranks or selects candidates -- scores and
 * order come from rescueSolver.ts (deterministic) and are only described
 * here, not decided.
 */
export class OllamaRescueNarrator implements RescueNarrator {
  async narrate(disruptionSummary: string, top: ScoredCandidate[]): Promise<string> {
    const prompt = `You are a dispatch assistant. Summarize in 2-3 sentences, for a human dispatcher, why these pre-ranked rescue truck options (already scored and ordered by a deterministic system -- do not re-rank them) are being suggested.

Disruption: ${disruptionSummary}

Ranked options (best first):
${top.map((c, i) => `${i + 1}. Truck ${c.truckId} (score ${c.score}): ${c.reasons.join("; ")}`).join("\n")}

Write only the summary, no preamble.`;

    try {
      const res = await fetch(`${OLLAMA_URL}/api/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: OLLAMA_MODEL, prompt, stream: false }),
      });
      if (!res.ok) throw new Error(`Ollama HTTP ${res.status}`);
      const data = (await res.json()) as { response: string };
      return data.response.trim();
    } catch {
      // Fallback: deterministic plain-text summary if local LLM unavailable.
      // The platform must still function with zero paid API key / offline LLM.
      return `Top recommendation: Truck ${top[0]?.truckId ?? "N/A"} (score ${
        top[0]?.score ?? 0
      }). ${top[0]?.reasons.join("; ") ?? ""}`;
    }
  }
}

/** Test/dev stand-in, no network calls. */
export class StubRescueNarrator implements RescueNarrator {
  async narrate(_disruptionSummary: string, top: ScoredCandidate[]): Promise<string> {
    return `Stub narration: best option Truck ${top[0]?.truckId ?? "N/A"}.`;
  }
}

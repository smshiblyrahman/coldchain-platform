export interface CandidateTruckInput {
  id: string;
  tempZone: string;
  spareCapacity: number;
  sameRoute: boolean;
  etaMinutes: number;
}

export interface ScoredCandidate {
  truckId: string;
  score: number;
  reasons: string[];
}

/**
 * Pure, deterministic, unit-testable scoring function for rescue candidates.
 * No AI in the decision path — this is the only thing that ranks trucks.
 * Higher score = better rescue option.
 */
export function scoreRescueCandidates(
  neededTempZone: string,
  neededPallets: number,
  candidates: CandidateTruckInput[]
): ScoredCandidate[] {
  return candidates
    .filter((c) => c.tempZone === neededTempZone && c.spareCapacity >= neededPallets)
    .map((c) => {
      let score = 0;
      const reasons: string[] = [];

      score += 50; // zone match + capacity match already guaranteed by filter
      reasons.push(`Compatible temp zone (${c.tempZone}) with ${c.spareCapacity} spare pallets`);

      if (c.sameRoute) {
        score += 30;
        reasons.push("Same route corridor, minimal detour");
      }

      const etaScore = Math.max(0, 20 - c.etaMinutes / 5);
      score += etaScore;
      reasons.push(`ETA to rendezvous ~${c.etaMinutes} min`);

      return { truckId: c.id, score: Math.round(score * 100) / 100, reasons };
    })
    .sort((a, b) => b.score - a.score);
}

/**
 * Ranks compared products by what the shopper marked as important: the average of the 0-to-1 scores
 * the server gives per criterion. Returns null while nothing is chosen.
 */
export function rankByPriorities(priorities, chosen, ids) {
  const used = priorities.filter((p) => chosen.includes(p.key));
  if (!used.length || !ids.length) return null;
  const ranking = ids
    .map((id) => ({
      id,
      score: Math.round((used.reduce((sum, p) => sum + (p.scores[id] ?? 0), 0) / used.length) * 100),
      parts: used.map((p) => ({ label: p.label, score: Math.round((p.scores[id] ?? 0) * 100), unknown: p.unknown.includes(id) }))
    }))
    .sort((a, b) => b.score - a.score);
  return { ranking, bestIds: ranking.filter((r) => r.score === ranking[0].score).map((r) => r.id), labels: used.map((p) => p.label) };
}

/** "A", "A and B", "A, B and C" */
export function listWords(words) {
  return words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
}

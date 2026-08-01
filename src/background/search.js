import { getSessions } from "../shared/storage.js"
import { fuzzyScore } from "../shared/fuzzy.js"

export async function searchSessions(query, projectId) {
  const sessions = await getSessions()
  const q = String(query || "").trim()
  const scoped = projectId ? sessions.filter((s) => s.projectId === projectId) : sessions

  if (!q) {
    return scoped
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map((session) => ({ session, score: 0 }))
  }

  const results = scoped.map((session) => {
    let score = fuzzyScore(q, session.name)
    for (const tab of session.tabs) {
      score = Math.max(score, fuzzyScore(q, tab.title), fuzzyScore(q, tab.url))
    }
    return { session, score }
  })
  return results
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || b.session.updatedAt - a.session.updatedAt)
}

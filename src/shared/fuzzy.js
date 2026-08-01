export function levenshtein(a, b) {
  const m = a.length
  const n = b.length
  if (!m) return n
  if (!n) return m
  let prev = new Array(n + 1)
  let curr = new Array(n + 1)
  for (let j = 0; j <= n; j++) prev[j] = j
  for (let i = 1; i <= m; i++) {
    curr[0] = i
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost)
    }
    const tmp = prev
    prev = curr
    curr = tmp
  }
  return prev[n]
}

export function fuzzyScore(query, text) {
  const q = query.toLowerCase()
  const t = String(text || "").toLowerCase()
  if (!q) return 0
  if (t.includes(q)) return 1
  const window = t.slice(0, q.length + 4)
  const dist = levenshtein(q, window)
  return Math.max(0, 1 - dist / Math.max(q.length, 1))
}

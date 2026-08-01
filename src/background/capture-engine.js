import { getSessions, getStatsCounter, setSessions, setStatsCounter, uid } from "../shared/storage.js"
import { updateBadge } from "./badge.js"

export async function captureSession() {
  const [tabs, windowInfo, groups] = await Promise.all([
    chrome.tabs.query({ currentWindow: true }),
    chrome.windows.getCurrent(),
    chrome.tabGroups.query({})
  ])
  const winId = windowInfo.id
  const winGroups = groups.filter((g) => g.windowId === winId)
  const validTabs = tabs.filter((t) => t.url && /^(https?|file|ftp):/i.test(t.url))
  const sessionTabs = validTabs.map((t) => ({
    url: t.url,
    title: t.title || t.url,
    favIconUrl: t.favIconUrl || "",
    groupId: t.groupId > 0 ? t.groupId : null,
    active: t.active
  }))
  const sessionGroups = winGroups.map((g) => ({
    id: g.id,
    title: g.title,
    color: g.color,
    collapsed: g.collapsed
  }))
  return { tabs: sessionTabs, groups: sessionGroups }
}

export function sessionHash(session) {
  const parts = []
  for (const tab of session.tabs) parts.push(tab.url)
  parts.push("|")
  for (const group of session.groups) parts.push(`${group.id}:${group.title}`)
  return fnv1a(parts.join("\n"))
}

function fnv1a(str) {
  let h = 0x811c9dc5
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = (h * 0x01000193) >>> 0
  }
  return h.toString(16)
}

const MAX_SESSIONS_PER_PROJECT = 50

export async function saveSession({ name, projectId, session }) {
  const hash = sessionHash(session)
  const sessions = await getSessions()
  const projectSessions = sessions.filter((s) => s.projectId === projectId)
  const existing = projectSessions.find((s) => s.hash === hash)
  const stats = await getStatsCounter()
  let sessionId
  let action

  if (existing) {
    existing.tabs = session.tabs
    existing.groups = session.groups
    existing.updatedAt = Date.now()
    sessionId = existing.id
    action = "updated"
  } else {
    sessionId = uid()
    sessions.push({
      id: sessionId,
      name,
      projectId,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      hash,
      tabs: session.tabs,
      groups: session.groups
    })
    stats.totalSaved += 1
    stats.tabsSaved += session.tabs.length
    await setStatsCounter(stats)
    action = "created"
  }

  const overflow = projectSessions.length - MAX_SESSIONS_PER_PROJECT
  if (overflow > 0) {
    const ordered = [...projectSessions].sort((a, b) => b.updatedAt - a.updatedAt)
    const toRemove = ordered.slice(MAX_SESSIONS_PER_PROJECT)
    const removeIds = new Set(toRemove.map((s) => s.id))
    for (let i = sessions.length - 1; i >= 0; i--) {
      if (removeIds.has(sessions[i].id)) sessions.splice(i, 1)
    }
  }

  await setSessions(sessions)
  await updateBadge()
  return { sessionId, action }
}

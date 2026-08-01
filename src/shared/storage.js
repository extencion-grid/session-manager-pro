export const DEFAULT_SETTINGS = {
  autoSaveMinutes: 15,
  defaultProject: "",
  notifications: true
}

const SESSIONS_KEY = "sessions"
const PROJECTS_KEY = "projects"
const SETTINGS_KEY = "settings"
const STATS_KEY = "stats"

export async function getSessions() {
  const { sessions } = await chrome.storage.local.get(SESSIONS_KEY)
  return sessions || []
}

export async function setSessions(sessions) {
  await chrome.storage.local.set({ [SESSIONS_KEY]: sessions })
}

export async function getProjects() {
  const { projects } = await chrome.storage.local.get(PROJECTS_KEY)
  return projects || []
}

export async function setProjects(projects) {
  await chrome.storage.local.set({ [PROJECTS_KEY]: projects })
}

export async function getSettings() {
  const { settings } = await chrome.storage.local.get(SETTINGS_KEY)
  return { ...DEFAULT_SETTINGS, ...settings }
}

export async function setSettings(settings) {
  await chrome.storage.local.set({ [SETTINGS_KEY]: { ...DEFAULT_SETTINGS, ...settings } })
}

export async function getStatsCounter() {
  const { stats } = await chrome.storage.local.get(STATS_KEY)
  return stats || { totalSaved: 0, totalRestored: 0, tabsSaved: 0 }
}

export async function setStatsCounter(stats) {
  await chrome.storage.local.set({ [STATS_KEY]: stats })
}

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
}

import { MSG } from "../shared/messages.js"
import {
  getProjects,
  getSessions,
  getSettings,
  setProjects,
  setSessions,
  setSettings,
  uid
} from "../shared/storage.js"
import { saveSession, captureSession } from "./capture-engine.js"
import { restoreSession } from "./restore-engine.js"
import { runAutoSave, setupAutoSave } from "./auto-save.js"
import { searchSessions } from "./search.js"
import { getStats } from "./stats.js"
import { exportSessions, importSessions } from "./io.js"
import { updateBadge } from "./badge.js"

chrome.runtime.onInstalled.addListener(() => {
  initialize().catch(() => {})
})

async function initialize() {
  const projects = await getProjects()
  if (projects.length === 0) {
    const id = uid()
    await setProjects([{ id, name: "General", color: "#4f46e5", icon: "folder" }])
    const settings = await getSettings()
    if (!settings.defaultProject) {
      await setSettings({ defaultProject: id })
    }
  }
  await setupAutoSave()
  await updateBadge()
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  handleMessage(msg)
    .then((resp) => sendResponse({ ok: true, ...resp }))
    .catch((err) => sendResponse({ ok: false, error: err.message }))
  return true
})

async function handleMessage(msg) {
  switch (msg && msg.type) {
    case MSG.SAVE_SESSION: {
      const settings = await getSettings()
      const projectId = msg.projectId || settings.defaultProject
      const name = (msg.name || "").trim() || defaultName()
      const session = await captureSession()
      const result = await saveSession({ name, projectId, session })
      return { sessionId: result.sessionId, action: result.action }
    }

    case MSG.RESTORE_SESSION: {
      const sessions = await getSessions()
      const session = sessions.find((s) => s.id === msg.id)
      if (!session) return { ok: false, error: "Sesión no encontrada" }
      const result = await restoreSession(session, !!msg.onlyActive)
      return { opened: result.opened, skipped: result.skipped }
    }

    case MSG.LIST_SESSIONS: {
      let sessions = await getSessions()
      if (msg.projectId) sessions = sessions.filter((s) => s.projectId === msg.projectId)
      sessions = [...sessions].sort((a, b) => b.updatedAt - a.updatedAt)
      return { sessions }
    }

    case MSG.SEARCH_SESSIONS: {
      const results = await searchSessions(msg.query, msg.projectId)
      const ranking = {}
      const sessions = results.map((r) => {
        ranking[r.session.id] = r.score
        return r.session
      })
      return { sessions, ranking }
    }

    case MSG.DELETE_SESSION: {
      const sessions = await getSessions()
      await setSessions(sessions.filter((s) => s.id !== msg.id))
      await updateBadge()
      return {}
    }

    case MSG.CREATE_PROJECT: {
      const projects = await getProjects()
      const id = uid()
      projects.push({ id, name: msg.name, color: msg.color || "#4f46e5", icon: msg.icon || "folder" })
      await setProjects(projects)
      return { id }
    }

    case MSG.UPDATE_PROJECT: {
      const projects = await getProjects()
      const idx = projects.findIndex((p) => p.id === msg.project.id)
      if (idx >= 0) projects[idx] = { ...projects[idx], ...msg.project }
      await setProjects(projects)
      return {}
    }

    case MSG.DELETE_PROJECT: {
      const projects = await getProjects()
      await setProjects(projects.filter((p) => p.id !== msg.id))
      const sessions = await getSessions()
      await setSessions(sessions.filter((s) => s.projectId !== msg.id))
      await updateBadge()
      return {}
    }

    case MSG.GET_PROJECTS:
      return { projects: await getProjects() }

    case MSG.UPDATE_SESSION_PROJECT: {
      const sessions = await getSessions()
      const session = sessions.find((s) => s.id === msg.sessionId)
      if (session) session.projectId = msg.projectId
      await setSessions(sessions)
      await updateBadge()
      return {}
    }

    case MSG.MOVE_TAB: {
      const sessions = await getSessions()
      const source = sessions.find((s) => s.id === msg.sessionId)
      const target = sessions.find((s) => s.id === msg.targetSessionId)
      if (source && target) {
        const [tab] = source.tabs.splice(msg.tabIndex, 1)
        if (tab) {
          tab.groupId = null
          target.tabs.push(tab)
          source.updatedAt = Date.now()
          target.updatedAt = Date.now()
        }
      }
      await setSessions(sessions)
      return {}
    }

    case MSG.GET_STATS:
      return { stats: await getStats() }

    case MSG.EXPORT_SESSIONS: {
      const result = await exportSessions(msg.sessionIds)
      return { filename: result.filename }
    }

    case MSG.IMPORT_SESSIONS: {
      const result = await importSessions(msg.json)
      await updateBadge()
      return { count: result.count, errors: result.errors }
    }

    case MSG.GET_SETTINGS:
      return { settings: await getSettings() }

    case MSG.UPDATE_SETTINGS:
      await setSettings(msg.settings)
      await setupAutoSave()
      return {}

    default:
      return {}
  }
}

function defaultName() {
  const d = new Date()
  const pad = (n) => String(n).padStart(2, "0")
  return `Sesión ${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "autoSave") {
    runAutoSave().catch(() => {})
  }
})

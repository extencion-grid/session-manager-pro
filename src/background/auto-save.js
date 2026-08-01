import { getSessions, getSettings } from "../shared/storage.js"
import { captureSession, saveSession, sessionHash } from "./capture-engine.js"

const ALARM_NAME = "autoSave"

export async function setupAutoSave() {
  const settings = await getSettings()
  const periodInMinutes = Math.max(1, settings.autoSaveMinutes || 15)
  await chrome.alarms.create(ALARM_NAME, { periodInMinutes })
}

export async function runAutoSave() {
  const settings = await getSettings()
  const projectId = settings.defaultProject
  if (!projectId) return
  const session = await captureSession()
  if (session.tabs.length === 0) return
  const hash = sessionHash(session)

  const sessions = await getSessions()
  const last = sessions
    .filter((s) => s.projectId === projectId)
    .sort((a, b) => b.updatedAt - a.updatedAt)[0]
  if (last && last.hash === hash) return

  const now = new Date()
  const pad = (n) => String(n).padStart(2, "0")
  const name = `Auto ${pad(now.getDate())}/${pad(now.getMonth() + 1)} ${pad(now.getHours())}:${pad(now.getMinutes())}`
  const { action } = await saveSession({ name, projectId, session })

  if (settings.notifications && action === "created") {
    try {
      await chrome.notifications.create("autoSave", {
        type: "basic",
        iconUrl: chrome.runtime.getURL("icons/icon48.png"),
        title: "Session Manager Pro",
        message: `Sesión auto-guardada: ${name}`
      })
    } catch {
      // notificaciones no disponibles
    }
  }
}

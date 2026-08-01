import { getProjects, getSessions, setProjects, setSessions } from "../shared/storage.js"

function stamp() {
  const d = new Date()
  const pad = (n) => String(n).padStart(2, "0")
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`
}

export async function exportSessions(sessionIds) {
  const sessions = (await getSessions()).filter((s) => !sessionIds || sessionIds.includes(s.id))
  const projects = await getProjects()
  const payload = {
    app: "session-manager-pro",
    version: 1,
    exportedAt: Date.now(),
    projects,
    sessions
  }
  const dataUrl = `data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(payload, null, 2))}`
  const filename = `sesiones-${stamp()}.json`
  await chrome.downloads.download({ url: dataUrl, filename, saveAs: true })
  return { filename }
}

export async function importSessions(json) {
  let data
  try {
    data = JSON.parse(json)
  } catch {
    return { count: 0, errors: ["El archivo no es un JSON válido."] }
  }
  if (!data || !Array.isArray(data.sessions) || !Array.isArray(data.projects)) {
    return { count: 0, errors: ["El esquema del archivo no es válido."] }
  }

  const sessions = await getSessions()
  const projects = await getProjects()
  const existingSessions = new Set(sessions.map((s) => s.id))
  const existingProjects = new Set(projects.map((p) => p.id))
  const errors = []
  let count = 0

  for (const project of data.projects) {
    if (!project || !project.id || !project.name) {
      errors.push("Proyecto inválido omitido.")
      continue
    }
    if (!existingProjects.has(project.id)) {
      projects.push({
        id: project.id,
        name: project.name,
        color: project.color || "#4f46e5",
        icon: project.icon || "folder"
      })
      existingProjects.add(project.id)
    }
  }

  for (const session of data.sessions) {
    if (!session || !session.id || !session.name || !Array.isArray(session.tabs)) {
      errors.push("Sesión inválida omitida.")
      continue
    }
    if (existingSessions.has(session.id)) {
      errors.push(`Sesión duplicada omitida: ${session.name}`)
      continue
    }
    sessions.push({
      id: session.id,
      name: session.name,
      projectId: session.projectId || "",
      createdAt: session.createdAt || Date.now(),
      updatedAt: session.updatedAt || Date.now(),
      hash: session.hash || "",
      tabs: session.tabs,
      groups: Array.isArray(session.groups) ? session.groups : []
    })
    existingSessions.add(session.id)
    count += 1
  }

  await Promise.all([setSessions(sessions), setProjects(projects)])
  return { count, errors }
}

import { MSG } from "../shared/messages.js"

const state = {
  sessions: [],
  projects: []
}

const els = {
  openDashboard: document.getElementById("openDashboard"),
  sessionName: document.getElementById("sessionName"),
  projectSelect: document.getElementById("projectSelect"),
  saveBtn: document.getElementById("saveBtn"),
  saveResult: document.getElementById("saveResult"),
  search: document.getElementById("search"),
  sessionList: document.getElementById("sessionList"),
  empty: document.getElementById("empty"),
  countFooter: document.getElementById("countFooter")
}

function send(msg) {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(msg, (resp) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message))
        return
      }
      if (resp && resp.ok === false) {
        reject(new Error(resp.error || "Error desconocido"))
        return
      }
      resolve(resp)
    })
  })
}

function timeAgo(ts) {
  const diff = Date.now() - ts
  const minutes = Math.floor(diff / 60000)
  if (minutes < 1) return "ahora"
  if (minutes < 60) return `hace ${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `hace ${hours} h`
  const days = Math.floor(hours / 24)
  return `hace ${days} d`
}

function projectName(id) {
  const project = state.projects.find((p) => p.id === id)
  return project ? project.name : "Sin proyecto"
}

async function refresh() {
  const [sessionsResp, projectsResp] = await Promise.all([
    send({ type: MSG.LIST_SESSIONS }),
    send({ type: MSG.GET_PROJECTS })
  ])
  state.sessions = sessionsResp.sessions
  state.projects = projectsResp.projects
  renderProjectSelect()
  render()
}

function renderProjectSelect() {
  const prev = els.projectSelect.value
  els.projectSelect.textContent = ""
  for (const project of state.projects) {
    const opt = document.createElement("option")
    opt.value = project.id
    opt.textContent = project.name
    els.projectSelect.appendChild(opt)
  }
  if (prev && [...els.projectSelect.options].some((o) => o.value === prev)) {
    els.projectSelect.value = prev
  }
}

function render() {
  const query = els.search.value.trim()
  const visible = query
    ? state.sessions.filter((s) =>
        s.name.toLowerCase().includes(query.toLowerCase()) ||
        s.tabs.some((t) => t.title.toLowerCase().includes(query.toLowerCase()) || t.url.includes(query))
      )
    : state.sessions

  els.empty.hidden = state.sessions.length > 0
  els.sessionList.textContent = ""
  els.countFooter.textContent = `${state.sessions.length} sesiones · ${projectNameForActiveProject()}`
  for (const session of visible) {
    els.sessionList.appendChild(sessionItem(session))
  }
}

function projectNameForActiveProject() {
  const project = state.projects.find((p) => p.id === els.projectSelect.value)
  return project ? `proyecto: ${project.name}` : ""
}

function sessionItem(session) {
  const item = document.createElement("div")
  item.className = "session-item"

  const info = document.createElement("div")
  info.className = "info"

  const name = document.createElement("div")
  name.className = "name"
  name.textContent = session.name

  const meta = document.createElement("div")
  meta.className = "meta"
  meta.textContent = `${session.tabs.length} pestañas · ${projectName(session.projectId)} · ${timeAgo(session.updatedAt)}`

  const actions = document.createElement("div")
  actions.className = "actions"

  const restoreBtn = document.createElement("button")
  restoreBtn.textContent = "Restaurar"
  restoreBtn.title = "Restaurar todas las pestañas"
  restoreBtn.addEventListener("click", async () => {
    restoreBtn.disabled = true
    await send({ type: MSG.RESTORE_SESSION, id: session.id })
  })

  const activeBtn = document.createElement("button")
  activeBtn.textContent = "Activa"
  activeBtn.title = "Restaurar solo la pestaña activa"
  activeBtn.addEventListener("click", async () => {
    activeBtn.disabled = true
    await send({ type: MSG.RESTORE_SESSION, id: session.id, onlyActive: true })
  })

  const deleteBtn = document.createElement("button")
  deleteBtn.textContent = "Borrar"
  deleteBtn.addEventListener("click", async () => {
    await send({ type: MSG.DELETE_SESSION, id: session.id })
    await refresh()
  })

  actions.appendChild(restoreBtn)
  actions.appendChild(activeBtn)
  actions.appendChild(deleteBtn)
  info.appendChild(name)
  info.appendChild(meta)
  item.appendChild(info)
  item.appendChild(actions)
  return item
}

els.openDashboard.addEventListener("click", () => {
  chrome.tabs.create({ url: chrome.runtime.getURL("src/dashboard/dashboard.html") })
})

els.saveBtn.addEventListener("click", async () => {
  els.saveBtn.disabled = true
  els.saveBtn.textContent = "Guardando…"
  els.saveResult.hidden = false
  try {
    const resp = await send({
      type: MSG.SAVE_SESSION,
      name: els.sessionName.value,
      projectId: els.projectSelect.value
    })
    els.saveResult.textContent = resp.action === "created"
      ? "Sesión guardada correctamente."
      : "Sesión actualizada (no había cambios)."
    els.sessionName.value = ""
    await refresh()
  } finally {
    els.saveBtn.disabled = false
    els.saveBtn.textContent = "Guardar"
  }
})

els.search.addEventListener("input", render)

refresh().catch(() => {})

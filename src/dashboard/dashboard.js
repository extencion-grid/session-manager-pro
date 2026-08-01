import { MSG } from "../shared/messages.js"

const state = {
  sessions: [],
  projects: [],
  activeProject: "all",
  query: ""
}

const els = {
  addProject: document.getElementById("addProject"),
  projectForm: document.getElementById("projectForm"),
  projectName: document.getElementById("projectName"),
  projectColor: document.getElementById("projectColor"),
  projectCreate: document.getElementById("projectCreate"),
  projectList: document.getElementById("projectList"),
  search: document.getElementById("search"),
  saveBtn: document.getElementById("saveBtn"),
  exportBtn: document.getElementById("exportBtn"),
  importBtn: document.getElementById("importBtn"),
  importFile: document.getElementById("importFile"),
  stats: document.getElementById("stats"),
  sessionsGrid: document.getElementById("sessionsGrid"),
  empty: document.getElementById("empty")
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

function projectColor(id) {
  const project = state.projects.find((p) => p.id === id)
  return project ? project.color : "#94a3b8"
}

async function refresh() {
  const [sessionsResp, projectsResp, statsResp] = await Promise.all([
    send({ type: MSG.LIST_SESSIONS }),
    send({ type: MSG.GET_PROJECTS }),
    send({ type: MSG.GET_STATS })
  ])
  state.sessions = sessionsResp.sessions
  state.projects = projectsResp.projects
  renderSidebar()
  renderStats(statsResp.stats)
  renderGrid()
}

function renderSidebar() {
  els.projectList.textContent = ""

  const all = document.createElement("div")
  all.className = `project-item${state.activeProject === "all" ? " active" : ""}`
  const dot = document.createElement("span")
  dot.className = "dot"
  dot.style.background = "#94a3b8"
  const name = document.createElement("span")
  name.className = "pname"
  name.textContent = "Todos"
  const count = document.createElement("span")
  count.className = "count"
  count.textContent = state.sessions.length
  all.appendChild(dot)
  all.appendChild(name)
  all.appendChild(count)
  all.addEventListener("click", () => {
    state.activeProject = "all"
    renderSidebar()
    renderGrid()
  })
  els.projectList.appendChild(all)

  for (const project of state.projects) {
    const item = document.createElement("div")
    item.className = `project-item${state.activeProject === project.id ? " active" : ""}`
    item.dataset.projectId = project.id

    const pdot = document.createElement("span")
    pdot.className = "dot"
    pdot.style.background = project.color

    const pname = document.createElement("span")
    pname.className = "pname"
    pname.textContent = project.name

    const pcount = document.createElement("span")
    pcount.className = "count"
    pcount.textContent = state.sessions.filter((s) => s.projectId === project.id).length

    const del = document.createElement("button")
    del.className = "del"
    del.textContent = "×"
    del.title = "Borrar proyecto y sus sesiones"
    del.addEventListener("click", async (e) => {
      e.stopPropagation()
      if (!window.confirm(`¿Borrar el proyecto "${project.name}" y sus sesiones?`)) return
      await send({ type: MSG.DELETE_PROJECT, id: project.id })
      if (state.activeProject === project.id) state.activeProject = "all"
      await refresh()
    })

    item.appendChild(pdot)
    item.appendChild(pname)
    item.appendChild(pcount)
    item.appendChild(del)
    item.addEventListener("click", () => {
      state.activeProject = project.id
      renderSidebar()
      renderGrid()
    })
    item.addEventListener("dragover", (e) => {
      e.preventDefault()
      item.classList.add("drag-over")
    })
    item.addEventListener("dragleave", () => {
      item.classList.remove("drag-over")
    })
    item.addEventListener("drop", async (e) => {
      e.preventDefault()
      item.classList.remove("drag-over")
      const sessionId = e.dataTransfer.getData("text/plain")
      if (!sessionId) return
      await send({ type: MSG.UPDATE_SESSION_PROJECT, sessionId, projectId: project.id })
      await refresh()
    })
    els.projectList.appendChild(item)
  }
}

function renderStats(stats) {
  els.stats.textContent = ""
  const items = [
    ["Sesiones", stats.sessions],
    ["Proyectos", stats.projects],
    ["Pestañas", stats.tabs],
    ["Guardadas", stats.totalSaved],
    ["Restauradas", stats.totalRestored],
    ["Mem. est.", `${stats.memoryMB} MB`]
  ]
  for (const [label, value] of items) {
    const stat = document.createElement("div")
    stat.className = "stat"
    const v = document.createElement("div")
    v.className = "value"
    v.textContent = value
    const l = document.createElement("div")
    l.className = "label"
    l.textContent = label
    stat.appendChild(v)
    stat.appendChild(l)
    els.stats.appendChild(stat)
  }
}

function visibleSessions() {
  const q = state.query.trim().toLowerCase()
  return state.sessions.filter((s) => {
    if (state.activeProject !== "all" && s.projectId !== state.activeProject) return false
    if (!q) return true
    return (
      s.name.toLowerCase().includes(q) ||
      s.tabs.some((t) => t.title.toLowerCase().includes(q) || t.url.toLowerCase().includes(q))
    )
  })
}

function renderGrid() {
  const list = visibleSessions()
  els.empty.hidden = list.length > 0
  els.sessionsGrid.textContent = ""
  for (const session of list) {
    els.sessionsGrid.appendChild(card(session))
  }
}

function card(session) {
  const el = document.createElement("div")
  el.className = "card"
  el.draggable = true
  el.dataset.sessionId = session.id
  el.addEventListener("dragstart", (e) => {
    e.dataTransfer.setData("text/plain", session.id)
    el.classList.add("dragging")
  })
  el.addEventListener("dragend", () => {
    el.classList.remove("dragging")
  })

  const head = document.createElement("div")
  head.className = "c-head"
  const color = document.createElement("span")
  color.className = "c-color"
  color.style.background = projectColor(session.projectId)
  const name = document.createElement("span")
  name.className = "c-name"
  name.textContent = session.name
  head.appendChild(color)
  head.appendChild(name)

  const meta = document.createElement("div")
  meta.className = "c-meta"
  meta.textContent = `${session.tabs.length} pestañas · ${timeAgo(session.updatedAt)}`

  const tabs = document.createElement("div")
  tabs.className = "c-tabs"
  tabs.textContent = session.tabs.map((t) => t.title || t.url).slice(0, 3).join(" · ")

  const actions = document.createElement("div")
  actions.className = "c-actions"

  const restore = document.createElement("button")
  restore.textContent = "Restaurar"
  restore.addEventListener("click", async () => {
    await send({ type: MSG.RESTORE_SESSION, id: session.id })
  })

  const active = document.createElement("button")
  active.textContent = "Solo activa"
  active.addEventListener("click", async () => {
    await send({ type: MSG.RESTORE_SESSION, id: session.id, onlyActive: true })
  })

  const del = document.createElement("button")
  del.className = "danger"
  del.textContent = "Borrar"
  del.addEventListener("click", async () => {
    if (!window.confirm(`¿Borrar la sesión "${session.name}"?`)) return
    await send({ type: MSG.DELETE_SESSION, id: session.id })
    await refresh()
  })

  actions.appendChild(restore)
  actions.appendChild(active)
  actions.appendChild(del)
  el.appendChild(head)
  el.appendChild(meta)
  el.appendChild(tabs)
  el.appendChild(actions)
  return el
}

els.addProject.addEventListener("click", () => {
  els.projectForm.hidden = !els.projectForm.hidden
})

els.projectCreate.addEventListener("click", async () => {
  const name = els.projectName.value.trim()
  if (!name) return
  await send({ type: MSG.CREATE_PROJECT, name, color: els.projectColor.value, icon: "folder" })
  els.projectName.value = ""
  els.projectForm.hidden = true
  await refresh()
})

els.search.addEventListener("input", () => {
  state.query = els.search.value
  renderGrid()
})

els.saveBtn.addEventListener("click", async () => {
  const projectId = state.activeProject === "all" ? (state.projects[0] ? state.projects[0].id : "") : state.activeProject
  const resp = await send({ type: MSG.SAVE_SESSION, name: "", projectId })
  await refresh()
  window.alert(resp.action === "created" ? "Sesión guardada." : "Sesión actualizada.")
})

els.exportBtn.addEventListener("click", async () => {
  await send({ type: MSG.EXPORT_SESSIONS })
})

els.importBtn.addEventListener("click", () => {
  els.importFile.click()
})

els.importFile.addEventListener("change", async () => {
  const file = els.importFile.files[0]
  if (!file) return
  const json = await file.text()
  const resp = await send({ type: MSG.IMPORT_SESSIONS, json })
  let message = `Importadas ${resp.count} sesiones.`
  if (resp.errors.length > 0) message += `\n\n${resp.errors.slice(0, 5).join("\n")}`
  window.alert(message)
  els.importFile.value = ""
  await refresh()
})

refresh().catch(() => {})

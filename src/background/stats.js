import { getProjects, getSessions, getStatsCounter } from "../shared/storage.js"

export function memoryEstimate(session) {
  const now = Date.now()
  const ageMinutes = Math.floor((now - session.createdAt) / 60000)
  return session.tabs.reduce((acc) => acc + (30 + 0.5 * Math.min(480, ageMinutes)), 0)
}

export async function getStats() {
  const [sessions, projects, counter] = await Promise.all([
    getSessions(),
    getProjects(),
    getStatsCounter()
  ])
  const tabsPerProject = {}
  for (const session of sessions) {
    tabsPerProject[session.projectId] = (tabsPerProject[session.projectId] || 0) + session.tabs.length
  }
  const totalTabs = sessions.reduce((acc, s) => acc + s.tabs.length, 0)
  const totalMemory = sessions.reduce((acc, s) => acc + memoryEstimate(s), 0)
  return {
    ...counter,
    sessions: sessions.length,
    projects: projects.length,
    tabs: totalTabs,
    tabsPerProject,
    memoryMB: Math.round(totalMemory)
  }
}

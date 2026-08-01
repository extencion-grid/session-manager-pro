import { getStatsCounter, setStatsCounter } from "../shared/storage.js"
import { updateBadge } from "./badge.js"

const CREATE_DELAY_MS = 100
const MAX_GROUP_TABS = 10

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export async function restoreSession(session, onlyActive) {
  let tabsToOpen = session.tabs
  if (onlyActive) {
    const active = session.tabs.find((t) => t.active)
    tabsToOpen = active ? [active] : session.tabs.slice(0, 1)
  }

  let opened = 0
  let skipped = 0
  const pendingGroups = new Map()

  for (const tab of session.tabs) {
    if (!tabsToOpen.includes(tab)) continue
    try {
      const created = await chrome.tabs.create({ url: tab.url, active: false })
      opened += 1
      if (tab.groupId) {
        if (!pendingGroups.has(tab.groupId)) pendingGroups.set(tab.groupId, [])
        const list = pendingGroups.get(tab.groupId)
        if (list.length < MAX_GROUP_TABS) list.push(created.id)
      }
    } catch {
      skipped += 1
    }
    await sleep(CREATE_DELAY_MS)
  }

  await restoreGroups(session.groups, pendingGroups)

  if (!onlyActive) {
    const activeTab = session.tabs.find((t) => t.active)
    if (activeTab) {
      const tabs = await chrome.tabs.query({ url: activeTab.url })
      if (tabs.length > 0) {
        await chrome.tabs.update(tabs[0].id, { active: true })
      }
    }
  }

  const stats = await getStatsCounter()
  stats.totalRestored += 1
  await setStatsCounter(stats)
  await updateBadge()
  return { opened, skipped }
}

async function restoreGroups(sessionGroups, pendingGroups) {
  for (const [groupId, tabIds] of pendingGroups) {
    const meta = sessionGroups.find((g) => g.id === Number(groupId))
    if (!meta || tabIds.length < 2) continue
    try {
      const newGroupId = await chrome.tabs.group({ tabIds })
      await chrome.tabGroups.update(newGroupId, { title: meta.title, color: meta.color })
      if (meta.collapsed) {
        await chrome.tabGroups.update(newGroupId, { collapsed: true })
      }
    } catch {
      // grupos limitados por ventana: se omite el agrupado
    }
  }
}

import { getSessions } from "../shared/storage.js"

export async function updateBadge() {
  const sessions = await getSessions()
  const text = sessions.length > 0 ? String(sessions.length) : ""
  await chrome.action.setBadgeText({ text })
  await chrome.action.setBadgeBackgroundColor({ color: "#4f46e5" })
}

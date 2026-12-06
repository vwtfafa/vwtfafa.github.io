import { useEffect, useState } from "react"
import { projects } from "../data/projects"

const modrinthProjects = projects.filter((p) => p.modrinthId)

const CACHE_KEY = "modrinthCache-v2"
const CACHE_TTL = 60 * 60 * 1000 // 1 hour
const API = "https://api.modrinth.com/v2"

export function parseFallbackDownloads(value) {
  if (value == null) return 0
  const match = String(value).trim().match(/^([\d.,]+)\s*K?$/i)
  if (!match) return 0
  const num = parseFloat(match[1].replace(",", "."))
  if (Number.isNaN(num)) return 0
  return String(value).toUpperCase().includes("K")
    ? Math.round(num * 1000)
    : Math.round(num)
}

function getCached() {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (!raw) return null
    const { data, timestamp } = JSON.parse(raw)
    if (Date.now() - timestamp < CACHE_TTL) return data
  } catch {
    /* storage unavailable */
  }
  return null
}

function setCached(data) {
  try {
    localStorage.setItem(
      CACHE_KEY,
      JSON.stringify({ data, timestamp: Date.now() }),
    )
  } catch {
    /* storage full or unavailable */
  }
}

async function fetchProject(project) {
  try {
    const res = await fetch(`${API}/project/${project.modrinthId}`)
    if (!res.ok) throw new Error(project.modrinthId)
    const meta = await res.json()
    const versionsRes = await fetch(
      `${API}/project/${project.modrinthId}/version`,
    )
    const versions = versionsRes.ok ? await versionsRes.json() : []
    return [
      project.modrinthId,
      {
        downloads: meta.downloads ?? 0,
        iconUrl: meta.icon_url,
        latestVersion: versions[0]?.version_number ?? null,
        latestDate: versions[0]?.date_published ?? null,
        changelog: versions[0]?.changelog ?? null,
        gallery: Array.isArray(meta.gallery) ? meta.gallery : [],
        versionCount: versions.length,
      },
    ]
  } catch {
    return [project.modrinthId, null]
  }
}

// One shared cache + one in-flight request per page load. Without this every
// component using the hook fired its own copy of all Modrinth requests.
let memory = getCached()
let inflight = null

function loadModrinth() {
  if (memory) return Promise.resolve(memory)
  if (inflight) return inflight

  inflight = Promise.all(modrinthProjects.map(fetchProject))
    .then((entries) => {
      let totalDownloads = 0
      for (const [, value] of entries) {
        totalDownloads += value?.downloads ?? 0
      }
      const cache = { map: Object.fromEntries(entries), totalDownloads }
      memory = cache
      setCached(cache)
      return cache
    })
    .finally(() => {
      inflight = null
    })

  return inflight
}

export function useModrinth() {
  const [data, setData] = useState(() => memory ?? getCached())

  useEffect(() => {
    if (data) return
    let cancelled = false
    loadModrinth()
      .then((cache) => {
        if (!cancelled) setData(cache)
      })
      .catch(() => {
        /* keep static fallback numbers */
      })
    return () => {
      cancelled = true
    }
  }, [data])

  return data
}

export function formatDownloads(n) {
  if (n >= 1_000_000) {
    return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`
  }
  if (n >= 1000) {
    return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}K`
  }
  return String(n)
}

export function timeAgo(dateString, lang) {
  const diff = Date.now() - new Date(dateString).getTime()
  const days = Math.floor(diff / 86400000)
  if (lang === "de") {
    if (days === 0) return "heute"
    if (days === 1) return "gestern"
    if (days < 30) return `vor ${days} Tagen`
    const months = Math.floor(days / 30)
    return months === 1 ? "vor 1 Monat" : `vor ${months} Monaten`
  }
  if (days === 0) return "today"
  if (days === 1) return "yesterday"
  if (days < 30) return `${days} days ago`
  const months = Math.floor(days / 30)
  return months === 1 ? "1 month ago" : `${months} months ago`
}

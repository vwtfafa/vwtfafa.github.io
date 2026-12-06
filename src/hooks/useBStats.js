import { useEffect, useState } from "react"
import { projects } from "../data/projects"

const bstatsPlugins = projects.filter((p) => p.bstats)

const CACHE_KEY = "bstatsCache"
const CACHE_TTL = 30 * 60 * 1000 // 30 minutes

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

function lastValue(rows) {
  if (!Array.isArray(rows) || rows.length === 0) return null
  const value = rows.at(-1)?.[1]
  return typeof value === "number" && Number.isFinite(value) ? value : null
}

async function fetchLatest(id) {
  const res = await fetch(
    `https://bstats.org/api/v1/plugins/${id}/charts/servers/data?global=true`,
  )
  if (!res.ok) throw new Error(`servers ${id}`)
  const servers = await res.json()
  const playersRes = await fetch(
    `https://bstats.org/api/v1/plugins/${id}/charts/players/data?global=true`,
  )
  const players = playersRes.ok ? await playersRes.json() : []

  const serverValues = Array.isArray(servers)
    ? servers
        .map(([, value]) => value)
        .filter((value) => typeof value === "number" && Number.isFinite(value))
    : []

  return {
    servers: lastValue(servers),
    serversRecord:
      serverValues.length > 0 ? Math.max(...serverValues) : null,
    players: lastValue(players),
  }
}

// Shared cache + in-flight request, same reason as useModrinth.
let memory = getCached()
let inflight = null

function loadBStats() {
  if (memory) return Promise.resolve(memory)
  if (inflight) return inflight

  inflight = Promise.all(
    bstatsPlugins.map(async (project) => {
      try {
        return [project.id, await fetchLatest(project.bstats.id)]
      } catch {
        return [project.id, null]
      }
    }),
  )
    .then((entries) => {
      const cache = Object.fromEntries(entries)
      memory = cache
      setCached(cache)
      return cache
    })
    .finally(() => {
      inflight = null
    })

  return inflight
}

export function useBStats() {
  const [data, setData] = useState(() => memory ?? getCached())

  useEffect(() => {
    if (data) return
    let cancelled = false
    loadBStats()
      .then((cache) => {
        if (!cancelled) setData(cache)
      })
      .catch(() => {
        /* metrics section falls back to placeholders */
      })
    return () => {
      cancelled = true
    }
  }, [data])

  return data
}

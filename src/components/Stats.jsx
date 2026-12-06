import { useLanguage } from "../context/LanguageContext"
import { projects } from "../data/projects"
import {
  useModrinth,
  formatDownloads,
  parseFallbackDownloads,
} from "../hooks/useModrinth"
import { useBStats } from "../hooks/useBStats"

const START_YEAR = 2023

const fallbackDownloads = projects.reduce(
  (sum, project) => sum + parseFallbackDownloads(project.downloads),
  0,
)

const yearsActive = Math.max(1, new Date().getFullYear() - START_YEAR)

export default function Stats() {
  const { t } = useLanguage()
  const modrinth = useModrinth()
  const bstats = useBStats()

  const totalServers = bstats
    ? Object.values(bstats).reduce((sum, s) => sum + (s?.servers ?? 0), 0)
    : null

  const stats = [
    {
      value: modrinth ? `${Object.keys(modrinth.map).length}` : `${projects.length}`,
      label: t("stats.projects"),
    },
    {
      value: modrinth
        ? `${formatDownloads(modrinth.totalDownloads)}+`
        : `${formatDownloads(fallbackDownloads)}+`,
      label: t("stats.downloads"),
    },
    {
      value: totalServers !== null ? `${totalServers}` : "…",
      label: t("stats.servers"),
    },
    { value: String(yearsActive), label: t("stats.years") },
  ]

  return (
    <section className="stats">
      {stats.map((stat) => (
        <div className="stat" key={stat.label}>
          <span className="stat-value">{stat.value}</span>
          <span className="stat-label">{stat.label}</span>
        </div>
      ))}
    </section>
  )
}

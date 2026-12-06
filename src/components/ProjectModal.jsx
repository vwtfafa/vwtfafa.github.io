import { useEffect, useRef, useState } from "react"
import { useLanguage } from "../context/LanguageContext"

export default function ProjectModal({
  project,
  live,
  ghStats,
  onClose,
}) {
  const { t, lang } = useLanguage()
  const [copiedCmd, setCopiedCmd] = useState(null)
  const [linkCopied, setLinkCopied] = useState(false)
  const modalRef = useRef(null)
  const previousFocus = useRef(null)

  useEffect(() => {
    if (!project) return

    const modal = modalRef.current
    previousFocus.current = document.activeElement
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"

    const getFocusable = () =>
      modal
        ? Array.from(
            modal.querySelectorAll(
              'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])',
            ),
          ).filter((el) => el.offsetParent !== null)
        : []

    const focusFirst = () => {
      const items = getFocusable()
      ;(items[0] ?? modal)?.focus()
    }
    const raf = requestAnimationFrame(focusFirst)

    const onKey = (e) => {
      if (e.key === "Escape") {
        onClose()
        return
      }
      if (e.key !== "Tab") return

      const items = getFocusable()
      if (items.length === 0) {
        e.preventDefault()
        modal?.focus()
        return
      }

      const first = items[0]
      const last = items[items.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }

    window.addEventListener("keydown", onKey)
    return () => {
      cancelAnimationFrame(raf)
      document.body.style.overflow = previousOverflow
      window.removeEventListener("keydown", onKey)
      previousFocus.current?.focus?.()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project?.id])

  if (!project) return null

  const commands = t(`projects.items.${project.id}.commands`)
  const name = t(`projects.items.${project.id}.name`)
  const desc = t(`projects.items.${project.id}.desc`)
  const gallery = live?.gallery ?? []
  const compat = project.compat ?? null

  const copyCommand = async (cmd) => {
    const code = cmd.split(" – ")[0].split(" - ")[0].trim()
    try {
      await navigator.clipboard.writeText(code)
    } catch {
      const el = document.createElement("textarea")
      el.value = code
      document.body.appendChild(el)
      el.select()
      document.execCommand("copy")
      document.body.removeChild(el)
    }
    setCopiedCmd(cmd)
    setTimeout(() => setCopiedCmd(null), 1500)
  }

  const copyLink = async () => {
    const url = `${window.location.origin}${window.location.pathname}#projekt/${project.id}`
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      const el = document.createElement("textarea")
      el.value = url
      document.body.appendChild(el)
      el.select()
      document.execCommand("copy")
      document.body.removeChild(el)
    }
    setLinkCopied(true)
    setTimeout(() => setLinkCopied(false), 1500)
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        ref={modalRef}
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={name}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <button className="modal-close" onClick={onClose} aria-label="Close">
          ✕
        </button>

        <div className="modal-head">
          {(live?.iconUrl || project.iconSrc || gallery[0]?.url) && (
            <img
              src={live?.iconUrl || project.iconSrc || gallery[0].url}
              alt={name}
              className="modal-icon"
              loading="lazy"
            />
          )}
          <div className="modal-head-info">
            <h3 className="modal-title">{name}</h3>
            <div className="modal-tags">
              {project.tags.map((tag) => (
                <span className="tag" key={tag}>
                  {tag}
                </span>
              ))}
            </div>
          </div>
        </div>

        <p className="modal-desc">{desc}</p>

        <div className="modal-stats">
          {live?.downloads != null && (
            <span className="modal-stat">⬇ {live.downloads.toLocaleString(lang === "de" ? "de-DE" : "en-US")}</span>
          )}
          {live?.latestVersion && (
            <span className="modal-stat">v{live.latestVersion}</span>
          )}
          {ghStats && (
            <span className="modal-stat">⭐ {ghStats.stars}</span>
          )}
        </div>

        {compat && (
          <div className="modal-section">
            <h4 className="modal-section-title">
              {t("projects.compatTitle")}
            </h4>
            <dl className="compat-list">
              <div className="compat-row">
                <dt>{t("projects.compatMc")}</dt>
                <dd>{compat.mc?.join(" · ") || t("projects.compatNone")}</dd>
              </div>
              <div className="compat-row">
                <dt>{t("projects.compatLoaders")}</dt>
                <dd>{compat.loaders?.join(" · ") || t("projects.compatNone")}</dd>
              </div>
              <div className="compat-row">
                <dt>{t("projects.compatJava")}</dt>
                <dd>{compat.java ? `Java ${compat.java}+` : t("projects.compatNone")}</dd>
              </div>
              <div className="compat-row">
                <dt>{t("projects.compatDeps")}</dt>
                <dd>{compat.deps?.length > 0 ? compat.deps.join(", ") : t("projects.compatNoDeps")}</dd>
              </div>
            </dl>
          </div>
        )}

        {Array.isArray(commands) && commands.length > 0 && (
          <div className="modal-section">
            <h4 className="modal-section-title">
              ⌨ {t("projects.commandsToggle")}
            </h4>
            <ul className="commands-list">
              {commands.map((cmd) => (
                <li key={cmd} className="cmd-row">
                  <span>{cmd}</span>
                  {cmd.startsWith("/") && (
                    <button
                      className="cmd-copy"
                      onClick={() => copyCommand(cmd)}
                      aria-label={`Copy ${cmd}`}
                      title="Copy command"
                    >
                      {copiedCmd === cmd ? "✓" : "⧉"}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {live?.changelog && (
          <div className="modal-section">
            <h4 className="modal-section-title">
              {lang === "de"
                ? "Neuestes Release"
                : "Latest release"}
            </h4>
            <div
              className="modal-changelog"
              dangerouslySetInnerHTML={{ __html: live.changelog }}
            />
          </div>
        )}

        {gallery.length > 0 && (
          <div className="modal-section">
            <h4 className="modal-section-title">
              {lang === "de" ? "Screenshots" : "Screenshots"}
            </h4>
            <div className="modal-gallery">
              {gallery.map((img) => (
                <img
                  key={img.url}
                  src={img.url}
                  alt={img.title || name}
                  className="modal-gallery-img"
                  loading="lazy"
                />
              ))}
            </div>
          </div>
        )}

        <div className="modal-links">
          {project.modrinth && (
            <a
              href={project.modrinth}
              target="_blank"
              rel="noopener noreferrer"
              className="project-link link-modrinth"
            >
              {t("projects.links.modrinth")} ↗
            </a>
          )}
          {project.github && (
            <a
              href={project.github}
              target="_blank"
              rel="noopener noreferrer"
              className="project-link link-github"
            >
              {t("projects.links.github")} ↗
            </a>
          )}
          <button className="project-link link-share" onClick={copyLink}>
            {linkCopied ? t("projects.linkCopied") : `🔗 ${t("projects.share")}`}
          </button>
        </div>
      </div>
    </div>
  )
}

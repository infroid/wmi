import { useEffect, useState } from 'react'
import { asset, SECTIONS, studioLink } from '../data/links'

export function Header() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      document.getElementById('menu-button')?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <header className="masthead">
      <div className="wrap masthead-row">
        <a className="brand" href="#top">
          <img src={asset('brand/wmi-monogram-v3.webp')} alt="" width="40" height="40" />
          <span>
            Wear My India
            <small lang="hi">वेयर माय इंडिया</small>
          </span>
        </a>
        <button
          id="menu-button"
          type="button"
          className="btn btn-quiet menu-button"
          aria-expanded={open}
          aria-controls="site-nav"
          onClick={() => setOpen(!open)}
        >
          {open ? 'Close' : 'Menu'}
        </button>
        <nav id="site-nav" className={open ? 'site-nav is-open' : 'site-nav'} aria-label="Sections">
          {SECTIONS.map((section) => (
            <a key={section.id} href={`#${section.id}`} onClick={() => setOpen(false)}>
              {section.label}
            </a>
          ))}
        </nav>
        <a className="btn btn-primary masthead-cta" href={studioLink()}>
          <span>
            Design<span className="from-phone"> your saree</span>
          </span>
        </a>
      </div>
    </header>
  )
}

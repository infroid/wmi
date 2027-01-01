import { asset, SECTIONS, studioLink } from '../data/links'

export function Footer() {
  return (
    <>
      <section className="closing" aria-labelledby="closing-title">
        <div className="wrap">
          <h2 id="closing-title">Your saree begins with one choice.</h2>
          <a className="btn btn-large btn-on-dark" href={studioLink()}>Design your saree</a>
        </div>
      </section>
      <footer className="footer">
        <div className="wrap footer-grid">
          <div>
            <img src={asset('brand/wmi-monogram-v3.webp')} alt="" width="56" height="56" loading="lazy" />
            <p className="footer-name">Wear My India</p>
            <p lang="hi">वेयर माय इंडिया</p>
            <p>Wear your roots.</p>
          </div>
          <nav aria-label="Footer">
            <a href={studioLink()}>The design studio</a>
            {SECTIONS.map((section) => (
              <a key={section.id} href={`#${section.id}`}>{section.label}</a>
            ))}
          </nav>
          <p className="footer-note">
            Campaign imagery is concept art, not photographs of available merchandise. Cloth pictures are drawn by the
            studio; dyed colour and texture differ from a screen.
          </p>
          <p className="footer-base">&copy; {new Date().getFullYear()} Wear My India. An Infroid venture.</p>
        </div>
      </footer>
    </>
  )
}

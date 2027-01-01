import { Crafts } from './components/Crafts'
import { Desktop } from './components/Desktop'
import { Detail } from './components/Detail'
import { Footer } from './components/Footer'
import { Header } from './components/Header'
import { Hero } from './components/Hero'
import { House } from './components/House'
import { Order } from './components/Order'

export function App() {
  return (
    <div id="top">
      <a className="skip-link" href="#main">Skip to content</a>
      <Header />
      <main id="main" tabIndex={-1}>
        <Hero />
        <Detail />
        <Crafts />
        <Order />
        <House />
        <Desktop />
      </main>
      <Footer />
    </div>
  )
}

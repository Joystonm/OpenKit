import { Link } from 'react-router-dom'
import { Github, Mail, Shield } from 'lucide-react'
import { LogoMark } from './Logo'
import { CATEGORIES } from '@/data/categories'
import { TOOL_COUNT } from '@/tools/registry'

const GITHUB_URL = import.meta.env.VITE_GITHUB_URL as string | undefined

export function Footer() {
  const year = new Date().getFullYear()

  return (
    <footer className="mt-16 border-t-2 border-ink bg-card">
      <div className="container-page grid gap-10 py-12 md:grid-cols-4">
        <div className="md:col-span-1">
          <div className="flex items-center gap-2.5">
            <LogoMark />
            <span className="font-display text-xl font-bold tracking-tight">OpenKit</span>
          </div>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-ink-600">
            {TOOL_COUNT} free tools for everyday work. No signup, no subscriptions, no
            watermarks, no limits.
          </p>
          <p className="mt-4 inline-flex items-center gap-2 border-2 border-ink bg-accent-mint px-3 py-1.5 font-display text-xs font-bold uppercase tracking-wide">
            <Shield className="h-3.5 w-3.5" aria-hidden />
            Files stay on your device
          </p>
        </div>

        <nav aria-labelledby="footer-tools">
          <h2 id="footer-tools" className="font-display text-sm font-bold uppercase tracking-wider">
            Tools
          </h2>
          <ul className="mt-4 space-y-2 text-sm">
            <li>
              <Link to="/tools" className="hover:underline">
                All tools
              </Link>
            </li>
            <li>
              <Link to="/tools?sort=popular" className="hover:underline">
                Most popular
              </Link>
            </li>
            <li>
              <Link to="/tools?sort=newest" className="hover:underline">
                Recently added
              </Link>
            </li>
            <li>
              <Link to="/favorites" className="hover:underline">
                Favorites
              </Link>
            </li>
            <li>
              <Link to="/recent" className="hover:underline">
                Recently used
              </Link>
            </li>
          </ul>
        </nav>

        <nav aria-labelledby="footer-categories">
          <h2 id="footer-categories" className="font-display text-sm font-bold uppercase tracking-wider">
            Categories
          </h2>
          <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            {CATEGORIES.slice(0, 10).map((category) => (
              <li key={category.id}>
                <Link to={`/categories/${category.slug}`} className="hover:underline">
                  {category.name}
                </Link>
              </li>
            ))}
            <li>
              <Link to="/categories" className="font-bold hover:underline">
                All categories →
              </Link>
            </li>
          </ul>
        </nav>

        <nav aria-labelledby="footer-about">
          <h2 id="footer-about" className="font-display text-sm font-bold uppercase tracking-wider">
            About
          </h2>
          <ul className="mt-4 space-y-2 text-sm">
            <li>
              <Link to="/about" className="hover:underline">
                About OpenKit
              </Link>
            </li>
            <li>
              <Link to="/privacy" className="hover:underline">
                Privacy
              </Link>
            </li>
            <li>
              <Link to="/contact" className="hover:underline">
                Contact
              </Link>
            </li>
            {GITHUB_URL ? (
              <li>
                <a
                  href={GITHUB_URL}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-center gap-2 hover:underline"
                >
                  <Github className="h-4 w-4" aria-hidden />
                  GitHub
                </a>
              </li>
            ) : null}
          </ul>
          <Link
            to="/contact"
            className="mt-4 inline-flex items-center gap-2 border-2 border-ink bg-accent-yellow px-3 py-1.5 font-display text-xs font-bold uppercase tracking-wide shadow-brutal-sm hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none"
          >
            <Mail className="h-3.5 w-3.5" aria-hidden />
            Say hello
          </Link>
        </nav>
      </div>

      <div className="border-t-2 border-ink">
        <div className="container-page flex flex-col items-center justify-between gap-3 py-5 text-center sm:flex-row sm:text-left">
          <p className="font-display text-sm font-bold">Made for everyone. Free for everyone.</p>
          <p className="text-xs text-ink-400">
            © {year} OpenKit · Built with React, TypeScript and Convex
          </p>
        </div>
      </div>
    </footer>
  )
}

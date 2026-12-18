import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Menu, Moon, Search, Star, Sun, X } from 'lucide-react'
import clsx from 'clsx'
import { Logo } from './Logo'
import { useTheme } from '@/hooks/useTheme'
import { useSearchDialog } from '@/components/search/SearchProvider'
import { useFavorites } from '@/hooks/useLibrary'

const LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/tools', label: 'All Tools', end: false },
  { to: '/categories', label: 'Categories', end: false },
  { to: '/favorites', label: 'Favorites', end: false },
]

export function Nav() {
  const { theme, toggle } = useTheme()
  const { open } = useSearchDialog()
  const { count } = useFavorites()
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()

  useEffect(() => {
    setMenuOpen(false)
  }, [location.pathname])

  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [menuOpen])

  return (
    <header className="sticky top-0 z-50 border-b-2 border-ink bg-paper/95 backdrop-blur supports-[backdrop-filter]:bg-paper/80">
      <nav className="container-page flex h-16 items-center justify-between gap-3">
        {/* The logo is already a link to the homepage — wrapping it in
            another link would nest two anchors. */}
        <Logo className="shrink-0" />

        {/* Center links — desktop */}
        <ul className="hidden items-center gap-1 lg:flex">
          {LINKS.map((link) => (
            <li key={link.to}>
              <NavLink
                to={link.to}
                end={link.end}
                className={({ isActive }) =>
                  clsx(
                    'relative px-3 py-2 font-display text-sm font-bold transition-colors',
                    isActive ? 'bg-accent-yellow' : 'hover:bg-paper hover:text-ink',
                  )
                }
              >
                {link.label}
                {link.to === '/favorites' && count > 0 && (
                  <span className="ml-1.5 inline-flex h-5 min-w-[1.25rem] items-center justify-center border-2 border-ink bg-accent-coral px-1 text-[10px]">
                    {count}
                  </span>
                )}
              </NavLink>
            </li>
          ))}
        </ul>

        {/* Right: search + theme */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => open()}
            className="hidden items-center gap-2 border-2 border-ink bg-card px-3 py-2 text-sm text-ink-400 transition-colors hover:bg-accent-yellow sm:flex"
            aria-label="Search tools"
          >
            <Search className="h-4 w-4" aria-hidden />
            <span className="hidden lg:inline">Search</span>
            <kbd className="hidden border border-ink-200 bg-paper px-1.5 py-0.5 font-mono text-[10px] lg:inline">
              {isMac() ? '⌘K' : 'Ctrl K'}
            </kbd>
          </button>

          <button
            type="button"
            onClick={() => open()}
            className="icon-btn bg-card sm:hidden"
            aria-label="Search tools"
          >
            <Search className="h-4 w-4" aria-hidden />
          </button>

          <button
            type="button"
            onClick={toggle}
            className="icon-btn bg-accent-blue"
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4" aria-hidden />
            ) : (
              <Moon className="h-4 w-4" aria-hidden />
            )}
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="icon-btn bg-card lg:hidden"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          >
            {menuOpen ? <X className="h-4 w-4" aria-hidden /> : <Menu className="h-4 w-4" aria-hidden />}
          </button>
        </div>
      </nav>

      {/* Mobile menu */}
      {menuOpen && (
        <div
          id="mobile-menu"
          className="border-t-2 border-ink bg-paper lg:hidden"
        >
          <ul className="container-page flex flex-col py-3">
            {LINKS.map((link) => (
              <li key={link.to}>
                <NavLink
                  to={link.to}
                  end={link.end}
                  className={({ isActive }) =>
                    clsx(
                      'flex items-center gap-2 border-2 border-transparent px-3 py-3 font-display text-base font-bold',
                      isActive ? 'border-ink bg-accent-yellow' : 'hover:bg-card',
                    )
                  }
                >
                  {link.label}
                  {link.to === '/favorites' && count > 0 && (
                    <span className="inline-flex h-5 min-w-[1.25rem] items-center justify-center border-2 border-ink bg-accent-coral px-1 text-[10px]">
                      {count}
                    </span>
                  )}
                </NavLink>
              </li>
            ))}
            <li>
              <Link
                to="/recent"
                className="flex items-center gap-2 border-2 border-transparent px-3 py-3 font-display text-base font-bold hover:bg-card"
              >
                Recently Used
              </Link>
            </li>
            <li className="mt-2 flex items-center gap-2 px-3 text-xs text-ink-400">
              <Star className="h-3.5 w-3.5" aria-hidden />
              Favourites are stored on this device only.
            </li>
          </ul>
        </div>
      )}
    </header>
  )
}

function isMac(): boolean {
  if (typeof navigator === 'undefined') return false
  return /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent)
}

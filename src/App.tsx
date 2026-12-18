import { Suspense, lazy, useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Nav } from '@/components/layout/Nav'
import { Footer } from '@/components/layout/Footer'
import { SearchDialog } from '@/components/search/SearchDialog'
import { SearchProvider, useSearchDialog } from '@/components/search/SearchProvider'
import { FileDropOverlay } from '@/components/files/FileDropOverlay'
import { PageLoader } from '@/components/layout/PageLoader'

const HomePage = lazy(() => import('@/pages/Home'))
const AllToolsPage = lazy(() => import('@/pages/AllTools'))
const CategoriesPage = lazy(() => import('@/pages/Categories'))
const CategoryPage = lazy(() => import('@/pages/Category'))
const ToolPage = lazy(() => import('@/pages/Tool'))
const FavoritesPage = lazy(() => import('@/pages/Favorites'))
const RecentPage = lazy(() => import('@/pages/Recent'))
const AboutPage = lazy(() => import('@/pages/About'))
const PrivacyPage = lazy(() => import('@/pages/Privacy'))
const ContactPage = lazy(() => import('@/pages/Contact'))
const NotFoundPage = lazy(() => import('@/pages/NotFound'))

/** Reset the scroll position on navigation. */
function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }, [pathname])
  return null
}

/** Wire the ⌘K / Ctrl+K shortcut to the global search dialog. */
function GlobalSearchShortcut() {
  const { open } = useSearchDialog()

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        open()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open])

  return null
}

export default function App() {
  return (
    <SearchProvider>
      <ScrollToTop />
      <GlobalSearchShortcut />

      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[200] focus:border-2 focus:border-ink focus:bg-accent-yellow focus:px-4 focus:py-2 focus:font-display focus:font-bold"
      >
        Skip to content
      </a>

      <div className="flex min-h-screen flex-col">
        <Nav />
        <main id="main" className="flex-1">
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/tools" element={<AllToolsPage />} />
              <Route path="/tools/:slug" element={<ToolPage />} />
              <Route path="/categories" element={<CategoriesPage />} />
              <Route path="/categories/:slug" element={<CategoryPage />} />
              <Route path="/favorites" element={<FavoritesPage />} />
              <Route path="/recent" element={<RecentPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/privacy" element={<PrivacyPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/home" element={<Navigate to="/" replace />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </main>
        <Footer />
      </div>

      <SearchDialog />
      <FileDropOverlay />
    </SearchProvider>
  )
}

import { Link } from 'react-router-dom'
import { ArrowRight, Boxes, Heart, Shield, Zap } from 'lucide-react'
import { useSeo } from '@/hooks/useSeo'
import { TOOL_COUNT } from '@/tools/registry'
import { CATEGORIES } from '@/data/categories'

export default function AboutPage() {
  useSeo({
    title: 'About',
    description:
      'OpenKit is a collection of free online tools that run in your browser. No signup, no subscriptions, no paywalls — just working tools.',
    path: '/about',
  })

  return (
    <div className="container-page section">
      <header className="max-w-3xl">
        <span className="chip chip-coral">About</span>
        <h1 className="mt-3 text-balance font-display text-4xl font-bold sm:text-5xl">
          Free tools, no fine print
        </h1>
        <p className="mt-4 text-pretty text-lg leading-relaxed text-ink-600">
          OpenKit is a growing collection of {TOOL_COUNT} genuinely working online tools across{' '}
          {CATEGORIES.length} categories — image editors, PDF utilities, developer helpers, text
          utilities, generators and more. Everything is free, and nothing asks you to create an
          account.
        </p>
      </header>

      <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            icon: Boxes,
            title: `${TOOL_COUNT} tools`,
            body: 'Every entry in the catalogue is implemented and routable — no placeholder pages.',
          },
          {
            icon: Shield,
            title: 'Local first',
            body: 'Supported files are processed inside your browser, so they never touch a server.',
          },
          {
            icon: Zap,
            title: 'No sign-up',
            body: 'No email, no password, no trial, no upgrade button waiting at the end.',
          },
          {
            icon: Heart,
            title: 'Made for everyone',
            body: 'Free for everyone, with no artificial limits on how often you use a tool.',
          },
        ].map((item) => (
          <div key={item.title} className="border-2 border-ink bg-card p-5">
            <item.icon className="h-6 w-6" aria-hidden />
            <h2 className="mt-3 font-display text-base font-bold">{item.title}</h2>
            <p className="mt-1 text-sm leading-relaxed text-ink-600">{item.body}</p>
          </div>
        ))}
      </div>

      <section className="mt-14 max-w-3xl">
        <h2 className="font-display text-2xl font-bold">How OpenKit is built</h2>
        <div className="mt-4 space-y-4 text-pretty leading-relaxed text-ink-600">
          <p>
            The catalogue is a structured registry: every tool has a stable id, a unique slug, a
            description, a category, keywords and a lazy-loaded implementation. Adding a tool means
            adding an entry and a component — the directory, search, filters, sitemap and counts
            all follow automatically.
          </p>
          <p>
            Most tools use browser-native APIs — Canvas for images, the File and Blob APIs for
            files, Web Crypto for randomness, MediaRecorder for audio and video. That keeps the
            tools fast, keeps your data on your machine, and means they keep working even when the
            network does not.
          </p>
          <p>
            Tool discovery is powered by Convex. The catalogue, its categories, and the feedback
            and suggestion forms behind it all read from a real database in production, with a
            seeded local fallback for development.
          </p>
        </div>
      </section>

      <section className="mt-12 border-2 border-ink bg-accent-yellow p-6 sm:p-8">
        <h2 className="font-display text-2xl font-bold">Made for everyone. Free for everyone.</h2>
        <p className="mt-2 max-w-2xl text-pretty text-ink-700">
          If a tool is missing, or one of them misbehaves, we want to know. Feedback and tool
          suggestions are welcome — no account required.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link to="/contact" className="btn btn-md btn-dark">
            Get in touch
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
          <Link to="/tools" className="btn btn-md btn-default">
            Browse the tools
          </Link>
        </div>
      </section>
    </div>
  )
}

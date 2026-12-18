import { Link } from 'react-router-dom'
import { EyeOff, HardDrive, KeyRound, Server } from 'lucide-react'
import { useSeo } from '@/hooks/useSeo'
import { useClearLocalData } from '@/hooks/useLibrary'

export default function PrivacyPage() {
  useSeo({
    title: 'Privacy',
    description:
      'How OpenKit handles your data: local browser processing, localStorage-only favourites and history, no accounts, no file uploads, no advertising trackers.',
    path: '/privacy',
  })

  const { clearAll } = useClearLocalData()

  return (
    <div className="container-page section">
      <header className="max-w-3xl">
        <span className="chip chip-mint">Privacy</span>
        <h1 className="mt-3 font-display text-4xl font-bold sm:text-5xl">Privacy</h1>
        <p className="mt-4 text-pretty text-lg leading-relaxed text-ink-600">
          OpenKit is built so that most of what you do here never has to reach a server. This page
          explains exactly what happens to your data.
        </p>
      </header>

      <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            icon: HardDrive,
            title: 'Local processing',
            body: 'Supported files are processed in your browser. They are not uploaded.',
          },
          {
            icon: KeyRound,
            title: 'No accounts',
            body: 'There is no sign-up, so we hold no passwords, emails or user records.',
          },
          {
            icon: EyeOff,
            title: 'No trackers',
            body: 'No advertising networks, no third-party analytics scripts, no fingerprinting.',
          },
          {
            icon: Server,
            title: 'Clear disclosure',
            body: 'Tools that need a server say so on the tool page, before you use them.',
          },
        ].map((item) => (
          <div key={item.title} className="border-2 border-ink bg-card p-5">
            <item.icon className="h-6 w-6" aria-hidden />
            <h2 className="mt-3 font-display text-base font-bold">{item.title}</h2>
            <p className="mt-1 text-sm leading-relaxed text-ink-600">{item.body}</p>
          </div>
        ))}
      </div>

      <div className="mt-14 max-w-3xl space-y-10">
        <section>
          <h2 className="font-display text-2xl font-bold">What stays on your device</h2>
          <ul className="mt-4 space-y-2 text-pretty leading-relaxed text-ink-600">
            <li>
              <strong className="text-ink">Favourites</strong> — the tools you star. Stored in your
              browser&rsquo;s localStorage under <code className="font-mono text-sm">openkit.favorites</code>.
            </li>
            <li>
              <strong className="text-ink">Recently used</strong> — the tools, categories and
              searches you opened. Stored locally under{' '}
              <code className="font-mono text-sm">openkit.recent*</code> keys.
            </li>
            <li>
              <strong className="text-ink">Recent files</strong> — the name, size and type of files
              you opened. Never the contents.
            </li>
            <li>
              <strong className="text-ink">Theme preference</strong> — light or dark, stored under{' '}
              <code className="font-mono text-sm">openkit.theme</code>.
            </li>
          </ul>
          <p className="mt-4 text-pretty leading-relaxed text-ink-600">
            None of this is uploaded, synced or shared, and it stays on this device. Clearing your
            browser data removes all of it — you can also clear it here:
          </p>
          <button type="button" onClick={clearAll} className="btn btn-md btn-danger mt-4">
            Clear all local OpenKit data
          </button>
        </section>

        <section>
          <h2 className="font-display text-2xl font-bold">What leaves your device</h2>
          <p className="mt-4 text-pretty leading-relaxed text-ink-600">
            Two things, and only two:
          </p>
          <ol className="mt-3 list-decimal space-y-3 pl-6 text-pretty leading-relaxed text-ink-600">
            <li>
              <strong className="text-ink">Catalogue requests.</strong> The tool list and category
              list are read from the Convex deployment that backs the site. These requests contain
              no information about you or your files.
            </li>
            <li>
              <strong className="text-ink">Feedback and suggestions.</strong> If you choose to send
              feedback or suggest a tool, the text you type and the tool it refers to are stored in
              the Convex database so the maintainers can read it. Nothing else is attached, and
              there is no account behind it.
            </li>
          </ol>
          <p className="mt-4 text-pretty leading-relaxed text-ink-600">
            Tools that genuinely require server-side work say so on their own page. Those tools are
            the only ones that transmit the file you give them.
          </p>
        </section>

        <section>
          <h2 className="font-display text-2xl font-bold">Files and uploads</h2>
          <p className="mt-4 text-pretty leading-relaxed text-ink-600">
            For every tool marked as running locally, the file you choose is read with the
            browser&rsquo;s own File and Blob APIs and processed in the page you are looking at.
            The file contents are not sent to us, are not written to the database, and are not
            included in any log. Only the file&rsquo;s name, size and type are remembered locally
            so the recent-files list can show them to you.
          </p>
        </section>

        <section>
          <h2 className="font-display text-2xl font-bold">Third parties</h2>
          <p className="mt-4 text-pretty leading-relaxed text-ink-600">
            The pages are served as a static build from a web host, and the catalogue is read from
            the Convex deployment that backs it. Google Fonts serves the typefaces. Neither is used
            to track you across other sites.
          </p>
        </section>

        <section>
          <h2 className="font-display text-2xl font-bold">Contact</h2>
          <p className="mt-4 text-pretty leading-relaxed text-ink-600">
            Questions about any of this?{' '}
            <Link to="/contact" className="underline underline-offset-2">
              Get in touch
            </Link>{' '}
            and we will answer plainly.
          </p>
        </section>
      </div>
    </div>
  )
}

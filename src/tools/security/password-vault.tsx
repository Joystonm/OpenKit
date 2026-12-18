import { useEffect, useState } from 'react'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { formatBytes } from '@/utils/download'
import { Notice, TextAreaField, TextField } from './ui'
import {
  decodeEnvelope,
  estimateStrength,
  makeEnvelope,
  readEnvelope,
  VAULT_ITERATIONS,
  VAULT_STORAGE_KEY,
  type VaultContents,
  type VaultEntry,
} from './lib/vault'
import { randomBytes, utf8ToBytes } from './crypto-lib'

/**
 * A password vault that lives in this browser.
 *
 * Everything is encrypted with AES-256-GCM under a key derived from the
 * master passphrase, and the encrypted blob is kept in local storage. Nothing
 * is ever sent anywhere.
 */
export default function PasswordVaultTool(_props: ToolComponentProps) {
  const [unlocked, setUnlocked] = useState(false)
  const [entries, setEntries] = useState<VaultEntry[]>([])
  const [passphrase, setPassphrase] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [revealed, setRevealed] = useState<string | null>(null)
  const [draft, setDraft] = useState({ title: '', username: '', password: '', url: '', note: '' })
  const [storedSize, setStoredSize] = useState(0)

  useEffect(() => {
    const raw = localStorage.getItem(VAULT_STORAGE_KEY)
    setStoredSize(raw ? raw.length : 0)
  }, [unlocked, entries])

  /** Derive the encryption key from the passphrase and salt. */
  const deriveKey = async (salt: Uint8Array, iterations: number) => {
    const material = await crypto.subtle.importKey(
      'raw',
      utf8ToBytes(passphrase) as BufferSource,
      'PBKDF2',
      false,
      ['deriveKey'],
    )
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: salt as BufferSource, iterations, hash: 'SHA-256' },
      material,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt'],
    )
  }

  const unlock = async () => {
    setBusy(true)
    setError(null)
    try {
      const raw = localStorage.getItem(VAULT_STORAGE_KEY)
      if (!raw) {
        throw new Error('There is no vault in this browser yet. Create one below.')
      }
      const envelope = readEnvelope(raw)
      if (!envelope) throw new Error('The stored vault is not readable.')

      const { salt, iv, ciphertext } = decodeEnvelope(envelope)
      const key = await deriveKey(salt, envelope.iterations)
      let plain: ArrayBuffer
      try {
        plain = await crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: iv as BufferSource },
          key,
          ciphertext as BufferSource,
        )
      } catch {
        throw new Error('That passphrase did not open the vault.')
      }
      const contents = JSON.parse(new TextDecoder().decode(plain)) as VaultContents
      setEntries(contents.entries ?? [])
      setUnlocked(true)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The vault could not be opened.')
    } finally {
      setBusy(false)
    }
  }

  const create = async () => {
    setBusy(true)
    setError(null)
    try {
      if (passphrase.length < 8) {
        throw new Error('Use a passphrase of at least 8 characters.')
      }
      const salt = randomBytes(16)
      const iv = randomBytes(12)
      const key = await deriveKey(salt, VAULT_ITERATIONS)
      const contents: VaultContents = { entries: [] }
      const plain = utf8ToBytes(JSON.stringify(contents))
      const ciphertext = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv: iv as BufferSource },
        key,
        plain as BufferSource,
      )
      localStorage.setItem(
        VAULT_STORAGE_KEY,
        JSON.stringify(makeEnvelope(VAULT_ITERATIONS, salt, iv, new Uint8Array(ciphertext))),
      )
      setEntries([])
      setUnlocked(true)
      setStoredSize(localStorage.getItem(VAULT_STORAGE_KEY)?.length ?? 0)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The vault could not be created.')
    } finally {
      setBusy(false)
    }
  }

  /** Save the current entries back into the encrypted blob. */
  const persist = async (next: VaultEntry[]) => {
    const raw = localStorage.getItem(VAULT_STORAGE_KEY)
    if (!raw) throw new Error('The vault is no longer in this browser.')
    const envelope = readEnvelope(raw)
    if (!envelope) throw new Error('The stored vault is not readable.')
    const { salt, iv } = decodeEnvelope(envelope)
    const key = await deriveKey(salt, envelope.iterations)
    const plain = utf8ToBytes(JSON.stringify({ entries: next }))
    const ciphertext = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      key,
      plain as BufferSource,
    )
    localStorage.setItem(
      VAULT_STORAGE_KEY,
      JSON.stringify(makeEnvelope(envelope.iterations, salt, iv, new Uint8Array(ciphertext))),
    )
    setEntries(next)
    setStoredSize(localStorage.getItem(VAULT_STORAGE_KEY)?.length ?? 0)
  }

  const addEntry = async () => {
    if (!draft.title.trim() && !draft.username.trim()) {
      setError('Give the entry a title or a username.')
      return
    }
    try {
      await persist([
        {
          id: crypto.randomUUID(),
          title: draft.title,
          username: draft.username,
          password: draft.password,
          url: draft.url,
          note: draft.note,
          updatedAt: new Date().toISOString(),
        },
        ...entries,
      ])
      setDraft({ title: '', username: '', password: '', url: '', note: '' })
      setError(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The entry could not be saved.')
    }
  }

  const removeEntry = async (id: string) => {
    try {
      await persist(entries.filter((entry) => entry.id !== id))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The entry could not be removed.')
    }
  }

  const lock = () => {
    setUnlocked(false)
    setEntries([])
    setPassphrase('')
    setRevealed(null)
  }

  const strength = estimateStrength(draft.password)

  return (
    <ToolShell
      inputTitle={unlocked ? 'Add an entry' : 'Unlock'}
      outputTitle="Your vault"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          {!unlocked ? (
            <>
              <TextField
                label="Master passphrase"
                htmlFor="vault-passphrase"
                value={passphrase}
                onChange={setPassphrase}
                type="password"
                placeholder="The one that unlocks the vault"
              />
              <div className="flex flex-wrap gap-2">
                <Button variant="primary" onClick={() => void unlock()} disabled={busy}>
                  {busy ? 'Working…' : 'Unlock vault'}
                </Button>
                <Button variant="secondary" onClick={() => void create()} disabled={busy}>
                  Create a new vault
                </Button>
              </div>
              <Notice tone="yellow">
                There is no way to recover a forgotten passphrase — the vault cannot be reset
                without losing everything in it. Write it down and keep it somewhere safe.
              </Notice>
            </>
          ) : (
            <>
              <TextField
                label="Title"
                htmlFor="vault-title"
                value={draft.title}
                onChange={(value) => setDraft({ ...draft, title: value })}
                placeholder="What is this for?"
              />
              <TextField
                label="Username"
                htmlFor="vault-username"
                value={draft.username}
                onChange={(value) => setDraft({ ...draft, username: value })}
              />
              <TextField
                label="Password"
                htmlFor="vault-password"
                value={draft.password}
                onChange={(value) => setDraft({ ...draft, password: value })}
                type="password"
              />
              <TextField
                label="Website"
                htmlFor="vault-url"
                value={draft.url}
                onChange={(value) => setDraft({ ...draft, url: value })}
                placeholder="example.com"
              />
              <TextAreaField
                label="Note"
                htmlFor="vault-note"
                value={draft.note}
                onChange={(value) => setDraft({ ...draft, note: value })}
                rows={3}
              />
              {draft.password && (
                <p className="font-mono text-[11px] text-ink-600">
                  Estimated strength: {strength.label} ({strength.bits} bits) — a rough estimate,
                  not a breach check.
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button variant="primary" onClick={() => void addEntry()}>
                  Save entry
                </Button>
                <Button variant="ghost" onClick={lock}>
                  Lock
                </Button>
              </div>
            </>
          )}
          {error && <ErrorState message={error} onRetry={() => setError(null)} />}
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Entries" value={entries.length} tone="mint" />
            <StatBox label="State" value={unlocked ? 'Unlocked' : 'Locked'} tone="yellow" />
            <StatBox label="Stored size" value={formatBytes(storedSize)} tone="blue" />
            <StatBox label="Encryption" value="AES-256-GCM" />
          </StatRow>

          {unlocked && entries.length > 0 && (
            <div className="flex flex-col gap-2">
              {entries.map((entry) => (
                <div key={entry.id} className="border-2 border-ink bg-card p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-display text-sm font-bold">
                        {entry.title || entry.username || 'Untitled'}
                      </p>
                      {entry.username && (
                        <p className="font-mono text-[11px] text-ink-600">{entry.username}</p>
                      )}
                      {entry.url && (
                        <p className="font-mono text-[11px] text-ink-600">{entry.url}</p>
                      )}
                    </div>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => void removeEntry(entry.id)}
                    >
                      Delete
                    </Button>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <code className="border-2 border-ink bg-accent-yellow/40 px-2 py-1 font-mono text-xs">
                      {revealed === entry.id ? entry.password || '(empty)' : '••••••••••••'}
                    </code>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setRevealed(revealed === entry.id ? null : entry.id)}
                    >
                      {revealed === entry.id ? 'Hide' : 'Reveal'}
                    </Button>
                    {entry.password && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => void navigator.clipboard?.writeText(entry.password)}
                      >
                        Copy
                      </Button>
                    )}
                  </div>
                  {entry.note && (
                    <p className="mt-2 whitespace-pre-wrap text-[13px] text-ink-600">
                      {entry.note}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}

          {unlocked && entries.length === 0 && (
            <p className="text-sm text-ink-600">
              The vault is open and empty. Add an entry on the left.
            </p>
          )}
          {!unlocked && (
            <p className="text-sm text-ink-600">
              The vault is locked. Enter the master passphrase to open it.
            </p>
          )}

          <Notice tone="yellow">
            The vault is stored only in this browser&apos;s local storage. It is not backed up,
            not synced and not protected by an account — and clearing this site&apos;s data
            destroys it for good. OpenKit never receives your passphrase or your entries, and
            nobody at OpenKit can open the vault.
          </Notice>
        </>
      }
    />
  )
}

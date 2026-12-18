import { useId, useMemo, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolInput, ToolOutput } from '@/components/tools/TextToolFrame'
import { Button, IconButton } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { Field, ProblemRow, SubHead, urlError } from './shared'

/**
 * Robots.txt generator.
 *
 * Builds a valid robots.txt from user-agent groups and allow/disallow rules,
 * and highlights the common mistakes (paths without a leading slash, a path
 * that is both allowed and disallowed, a non-numeric crawl delay, and so on).
 */

interface Rule {
  id: number
  directive: 'Allow' | 'Disallow'
  path: string
}

interface Group {
  id: number
  agent: string
  crawlDelay: string
  rules: Rule[]
}

let nextId = 1
const makeId = () => nextId++

function initialGroups(): Group[] {
  return [
    {
      id: makeId(),
      agent: '*',
      crawlDelay: '',
      rules: [
        { id: makeId(), directive: 'Allow', path: '/' },
        { id: makeId(), directive: 'Disallow', path: '/admin/' },
        { id: makeId(), directive: 'Disallow', path: '/search' },
      ],
    },
  ]
}

interface Problem {
  id: number
  tone: 'warn' | 'error' | 'ok'
  message: string
}

export default function RobotsTxtTool(_props: ToolComponentProps) {
  const id = useId()
  const [groups, setGroups] = useState<Group[]>(initialGroups)
  const [sitemap, setSitemap] = useState('https://example.com/sitemap.xml')
  const [host, setHost] = useState('example.com')

  const updateGroup = (groupId: number, patch: Partial<Group>) =>
    setGroups((prev) => prev.map((g) => (g.id === groupId ? { ...g, ...patch } : g)))

  const updateRule = (groupId: number, ruleId: number, patch: Partial<Rule>) =>
    setGroups((prev) =>
      prev.map((g) =>
        g.id === groupId
          ? { ...g, rules: g.rules.map((r) => (r.id === ruleId ? { ...r, ...patch } : r)) }
          : g,
      ),
    )

  const removeRule = (groupId: number, ruleId: number) =>
    setGroups((prev) =>
      prev.map((g) => (g.id === groupId ? { ...g, rules: g.rules.filter((r) => r.id !== ruleId) } : g)),
    )

  const addRule = (groupId: number) =>
    setGroups((prev) =>
      prev.map((g) =>
        g.id === groupId
          ? { ...g, rules: [...g.rules, { id: makeId(), directive: 'Disallow', path: '' }] }
          : g,
      ),
    )

  const addGroup = () =>
    setGroups((prev) => [
      ...prev,
      { id: makeId(), agent: '', crawlDelay: '', rules: [{ id: makeId(), directive: 'Allow', path: '/' }] },
    ])

  const removeGroup = (groupId: number) =>
    setGroups((prev) => prev.filter((g) => g.id !== groupId))

  const problems = useMemo<Problem[]>(() => {
    const found: Problem[] = []
    let pid = 0
    const push = (tone: Problem['tone'], message: string) => found.push({ id: pid++, tone, message })

    if (groups.length === 0) {
      push('error', 'No user-agent groups — a robots.txt needs at least one group.')
    }

    for (const group of groups) {
      const agent = group.agent.trim()
      if (!agent) {
        push('error', 'A user-agent group has an empty User-agent value.')
      } else if (agent !== '*' && !/^[a-z0-9._-]+$/i.test(agent)) {
        push('warn', `User-agent "${agent}" contains unusual characters — use a name, a path or *.`)
      }

      const delay = group.crawlDelay.trim()
      if (delay) {
        const value = Number(delay)
        if (!Number.isFinite(value) || value < 0) {
          push('error', `Crawl-delay "${delay}" must be a positive number of seconds.`)
        }
      }

      if (group.rules.length === 0) {
        push('warn', `The group "${agent || '(unnamed)'}" has no rules — everything will be crawlable.`)
      }

      const allowed = new Set<string>()
      const blocked = new Set<string>()
      for (const rule of group.rules) {
        const path = rule.path.trim()
        if (!path) {
          push(
            'warn',
            `An empty ${rule.directive} rule is dropped from the output — it means "allow everything" for that group.`,
          )
          continue
        }
        if (!path.startsWith('/')) {
          push('warn', `Path "${path}" should start with "/" — e.g. /${path}`)
        }
        if (path === '/' && rule.directive === 'Disallow') {
          push('warn', 'Disallow: / blocks your whole site from every crawler.')
        }
        if (rule.directive === 'Allow') allowed.add(path)
        else blocked.add(path)
      }

      for (const path of allowed) {
        if (blocked.has(path)) {
          push('error', `"${path}" is both Allowed and Disallowed in the same group — the Allow wins, so the Disallow has no effect.`)
        }
      }
    }

    if (sitemap.trim()) {
      const problem = urlError(sitemap)
      if (problem) push('error', `Sitemap URL: ${problem}`)
    }
    if (host.trim() && !/^[a-z0-9.-]+(:\d+)?$/i.test(host.trim())) {
      push('warn', `Host "${host}" does not look like a hostname.`)
    }

    return found
  }, [groups, sitemap, host])

  const text = useMemo(() => {
    const blocks: string[] = []
    blocks.push('# robots.txt — generated with OpenKit')
    blocks.push('')
    for (const group of groups) {
      blocks.push(`User-agent: ${group.agent.trim() || '(unnamed)'}`)
      for (const rule of group.rules) {
        const path = rule.path.trim()
        // An empty path carries no information — an empty Disallow means
        // "allow everything" and an empty Allow does the same.
        if (!path) continue
        blocks.push(`${rule.directive}: ${path}`)
      }
      const delay = group.crawlDelay.trim()
      if (delay) blocks.push(`Crawl-delay: ${delay}`)
      blocks.push('')
    }
    if (host.trim()) {
      blocks.push(`Host: ${host.trim()}`)
      blocks.push('')
    }
    if (sitemap.trim()) {
      blocks.push(`Sitemap: ${sitemap.trim()}`)
      blocks.push('')
    }
    return blocks.join('\n').replace(/\n+$/, '\n')
  }, [groups, host, sitemap])

  const errorCount = problems.filter((p) => p.tone === 'error').length
  const warnCount = problems.filter((p) => p.tone === 'warn').length

  return (
    <ToolShell
      inputTitle="Rules"
      outputTitle="robots.txt"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          {groups.map((group, index) => (
            <div key={group.id} className="border-2 border-ink bg-paper p-3">
              <div className="flex items-center justify-between gap-2">
                <SubHead>Group {index + 1}</SubHead>
                {groups.length > 1 && (
                  <IconButton
                    label={`Remove group ${index + 1}`}
                    variant="danger"
                    onClick={() => removeGroup(group.id)}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </IconButton>
                )}
              </div>

              <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field
                  label="User-agent"
                  htmlFor={`${id}-agent-${group.id}`}
                  hint="Use * for every crawler, or a name like Googlebot."
                >
                  <ToolInput
                    id={`${id}-agent-${group.id}`}
                    value={group.agent}
                    onChange={(v) => updateGroup(group.id, { agent: v })}
                    placeholder="*"
                  />
                </Field>
                <Field
                  label="Crawl-delay (seconds)"
                  htmlFor={`${id}-delay-${group.id}`}
                  hint="Optional. Many crawlers ignore it."
                >
                  <ToolInput
                    id={`${id}-delay-${group.id}`}
                    value={group.crawlDelay}
                    onChange={(v) => updateGroup(group.id, { crawlDelay: v })}
                    placeholder="10"
                  />
                </Field>
              </div>

              <div className="mt-3 flex flex-col gap-2">
                {group.rules.map((rule) => (
                  <div key={rule.id} className="flex flex-wrap items-end gap-2">
                    <div className="min-w-[120px] flex-1">
                      <label className="label" htmlFor={`${id}-dir-${rule.id}`}>
                        Directive
                      </label>
                      <select
                        id={`${id}-dir-${rule.id}`}
                        className="select"
                        value={rule.directive}
                        onChange={(e) =>
                          updateRule(group.id, rule.id, {
                            directive: e.target.value as 'Allow' | 'Disallow',
                          })
                        }
                      >
                        <option value="Allow">Allow</option>
                        <option value="Disallow">Disallow</option>
                      </select>
                    </div>
                    <div className="min-w-[140px] flex-[2]">
                      <label className="label" htmlFor={`${id}-path-${rule.id}`}>
                        Path
                      </label>
                      <ToolInput
                        id={`${id}-path-${rule.id}`}
                        value={rule.path}
                        onChange={(v) => updateRule(group.id, rule.id, { path: v })}
                        placeholder="/private/"
                      />
                    </div>
                    <IconButton
                      label={`Remove rule ${rule.path || '(empty)'}`}
                      variant="danger"
                      onClick={() => removeRule(group.id, rule.id)}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden />
                    </IconButton>
                  </div>
                ))}
              </div>

              <div className="mt-2 flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Plus className="h-4 w-4" aria-hidden />}
                  onClick={() => addRule(group.id)}
                >
                  Add rule
                </Button>
              </div>
            </div>
          ))}

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={addGroup}>
              Add user-agent group
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setGroups(initialGroups())
                setSitemap('https://example.com/sitemap.xml')
                setHost('example.com')
              }}
            >
              Reset
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Sitemap URL" htmlFor={`${id}-sitemap`} hint="Absolute URL to your sitemap.xml.">
              <ToolInput
                id={`${id}-sitemap`}
                value={sitemap}
                onChange={setSitemap}
                placeholder="https://example.com/sitemap.xml"
              />
            </Field>
            <Field label="Host" htmlFor={`${id}-host`} hint="Optional — Google ignores this directive.">
              <ToolInput
                id={`${id}-host`}
                value={host}
                onChange={setHost}
                placeholder="example.com"
              />
            </Field>
          </div>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Groups" value={groups.length} tone="yellow" />
            <StatBox
              label="Rules"
              value={groups.reduce((total, g) => total + g.rules.length, 0)}
              tone="blue"
            />
            <StatBox label="Errors" value={errorCount} tone="coral" />
            <StatBox label="Warnings" value={warnCount} tone="mint" />
          </StatRow>

          {problems.length === 0 ? (
            <p className="border-2 border-ink bg-accent-mint px-3 py-2 text-sm font-medium">
              OK — no problems found in this robots.txt.
            </p>
          ) : (
            <div className="border-2 border-ink bg-paper p-3">
              <SubHead className="mb-2">Checks</SubHead>
              <ul className="flex flex-col gap-1.5">
                {problems.map((problem) => (
                  <ProblemRow key={problem.id} tone={problem.tone}>
                    {problem.message}
                  </ProblemRow>
                ))}
              </ul>
            </div>
          )}

          {sitemap.trim() && urlError(sitemap) && (
            <ErrorState
              title="Sitemap URL problem"
              message={urlError(sitemap) ?? ''}
              onRetry={() => setSitemap('')}
            />
          )}

          <ToolOutput
            value={text}
            downloadName="robots.txt"
            mime="text/plain;charset=utf-8"
            copyLabel="Copy robots.txt"
          />
        </>
      }
    />
  )
}

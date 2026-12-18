import { useMemo, useState } from 'react'
import { ToolShell } from '@/components/tools/ToolShell'
import { ToolInput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'
import {
  DOCKER_RUNTIMES,
  buildDockerfile,
  defaultDockerfileOptions,
  type DockerRuntime,
} from './dockerfile'

/**
 * Dockerfile Generator — writes a small multi-stage Dockerfile and a matching
 * `.dockerignore` for the runtime you choose.
 */
export default function DockerfileGeneratorTool(_props: ToolComponentProps) {
  const nodeDefaults = defaultDockerfileOptions('node')
  const [runtime, setRuntime] = useState<DockerRuntime>('node')
  const [version, setVersion] = useState(nodeDefaults.version)
  const [port, setPort] = useState(String(nodeDefaults.port))
  const [buildCommand, setBuildCommand] = useState(nodeDefaults.buildCommand)
  const [startCommand, setStartCommand] = useState(nodeDefaults.startCommand)
  const [packageManager, setPackageManager] = useState<'npm' | 'pnpm' | 'yarn'>('npm')
  const [outputDir, setOutputDir] = useState('dist')

  const changeRuntime = (next: DockerRuntime) => {
    setRuntime(next)
    const defaults = defaultDockerfileOptions(next)
    setVersion(defaults.version)
    setPort(String(defaults.port))
    setBuildCommand(defaults.buildCommand)
    setStartCommand(defaults.startCommand)
  }

  const result = useMemo(
    () =>
      buildDockerfile({
        runtime,
        version: version.trim(),
        port: Math.max(1, Math.min(65535, Number(port) || 3000)),
        startCommand: startCommand.trim(),
        buildCommand: buildCommand.trim(),
        packageManager,
        outputDir: outputDir.trim() || 'dist',
      }),
    [runtime, version, port, buildCommand, startCommand, packageManager, outputDir],
  )

  const current = DOCKER_RUNTIMES.find((entry) => entry.id === runtime) ?? DOCKER_RUNTIMES[0]

  return (
    <ToolShell
      inputTitle="Project"
      outputTitle="Files"
      inputAccent="blue"
      outputAccent="mint"
      input={
        <div className="flex min-w-0 flex-col gap-3">
          <div>
            <label className="label" htmlFor="dev-docker-runtime">
              Runtime
            </label>
            <select
              id="dev-docker-runtime"
              className="select"
              value={runtime}
              onChange={(event) => changeRuntime(event.target.value as DockerRuntime)}
            >
              {DOCKER_RUNTIMES.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.label}
                </option>
              ))}
            </select>
            <p className="hint mt-1">{current.blurb}</p>
          </div>

          <ToolInput
            id="dev-docker-version"
            label="Base image version"
            value={version}
            onChange={setVersion}
            placeholder={current.defaultVersion}
          />

          <ToolInput
            id="dev-docker-port"
            label="Exposed port"
            value={port}
            onChange={setPort}
            type="number"
            hint="The port the container listens on."
          />

          <ToolInput
            id="dev-docker-build"
            label="Build command"
            value={buildCommand}
            onChange={setBuildCommand}
            placeholder={current.defaultBuild}
          />

          <ToolInput
            id="dev-docker-start"
            label="Start command"
            value={startCommand}
            onChange={setStartCommand}
            placeholder={current.defaultStart}
          />

          {runtime === 'node' && (
            <div>
              <label className="label" htmlFor="dev-docker-pm">
                Package manager
              </label>
              <select
                id="dev-docker-pm"
                className="select"
                value={packageManager}
                onChange={(event) =>
                  setPackageManager(event.target.value as 'npm' | 'pnpm' | 'yarn')
                }
              >
                <option value="npm">npm</option>
                <option value="pnpm">pnpm</option>
                <option value="yarn">yarn</option>
              </select>
            </div>
          )}

          {runtime === 'static' && (
            <ToolInput
              id="dev-docker-outdir"
              label="Build output directory"
              value={outputDir}
              onChange={setOutputDir}
              placeholder="dist"
              hint="Where the built site is written inside the builder image."
            />
          )}

          <Button variant="ghost" onClick={() => changeRuntime(runtime)}>
            Reset to defaults
          </Button>
        </div>
      }
      output={
        <div className="flex min-w-0 flex-col gap-4" aria-live="polite">
          <div className="min-w-0">
            <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
              Dockerfile
            </h3>
            <pre className="output-area max-h-[420px] overflow-auto whitespace-pre">
              {result.dockerfile}
            </pre>
            <div className="mt-2 flex flex-wrap gap-2">
              <CopyButton value={result.dockerfile} label="Copy Dockerfile" size="sm" />
              <DownloadButton
                value={result.dockerfile}
                filename="Dockerfile"
                label="Download Dockerfile"
                size="sm"
              />
            </div>
          </div>

          <div className="min-w-0">
            <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
              .dockerignore
            </h3>
            <pre className="output-area max-h-[280px] overflow-auto whitespace-pre">
              {result.dockerignore}
            </pre>
            <div className="mt-2 flex flex-wrap gap-2">
              <CopyButton value={result.dockerignore} label="Copy .dockerignore" size="sm" />
              <DownloadButton
                value={result.dockerignore}
                filename=".dockerignore"
                label="Download .dockerignore"
                size="sm"
              />
            </div>
          </div>

          <div className="min-w-0">
            <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
              Stages
            </h3>
            <ul className="flex flex-col gap-2">
              {result.stages.map((stage) => (
                <li key={stage.name} className="border-2 border-ink-200 bg-card px-3 py-2">
                  <p className="font-display text-xs font-bold uppercase tracking-wide">{stage.name}</p>
                  <p className="mt-1 text-xs text-ink-600">{stage.purpose}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      }
    />
  )
}

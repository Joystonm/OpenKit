import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea, ToolOutput, ToolInput } from '@/components/tools/TextToolFrame'
import { Panel } from '@/components/ui/Panel'
import { EmptyState } from '@/components/ui/EmptyState'
import { CopyButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'
import { GITIGNORE_TEMPLATES, buildGitignore, groupTemplates } from './lib/gitignore'
import {
  DOCKERFILE_PRESETS,
  buildDockerfile,
  buildDockerignore,
  dockerfileNotes,
  parseEnvLines,
} from './lib/dockerfile'
import type { DockerfileLanguage, DockerfileOptions } from './lib/dockerfile'
import {
  WORKFLOW_PRESETS,
  WORKFLOW_PATH,
  buildWorkflow,
  workflowNotes,
} from './lib/github-actions'
import type { WorkflowLanguage, WorkflowOptions } from './lib/github-actions'
import { collectionToJson, openApiToPostman } from './lib/postman'
import { Notice, ResetButton, ToolCheckbox, ToolError, ToolSelect } from './ui'

/**
 * Project scaffolding tools: .gitignore, Dockerfile, GitHub Actions workflow
 * and OpenAPI to Postman conversion.
 *
 * The generated files are starting points built from the settings in the
 * form. The tools say so, rather than presenting the output as a finished
 * artefact for the user's particular project.
 */

const DOCKERFILE_LANGUAGES = Object.keys(DOCKERFILE_PRESETS) as DockerfileLanguage[]

const WORKFLOW_LANGUAGES = Object.keys(WORKFLOW_PRESETS) as WorkflowLanguage[]

export default function DeveloperProjectTool({ tool }: ToolComponentProps) {
  /* -------------------------------------------------------- gitignore --- */

  const [selectedTemplates, setSelectedTemplates] = useState<string[]>([
    'node',
    'macos',
    'vscode',
  ])
  const [customLines, setCustomLines] = useState('')

  const gitignoreText = useMemo(
    () =>
      buildGitignore(
        selectedTemplates,
        customLines
          .split(/\r\n|\r|\n/)
          .map((line) => line.trim())
          .filter((line) => line !== ''),
      ),
    [selectedTemplates, customLines],
  )

  const templateGroups = useMemo(() => groupTemplates(GITIGNORE_TEMPLATES), [])

  /* -------------------------------------------------------- Dockerfile --- */

  const [dockerLanguage, setDockerLanguage] = useState<DockerfileLanguage>('node')
  const [dockerBaseImage, setDockerBaseImage] = useState('')
  const [dockerPort, setDockerPort] = useState('')
  const [dockerWorkDir, setDockerWorkDir] = useState('')
  const [dockerUser, setDockerUser] = useState('')
  const [dockerEnv, setDockerEnv] = useState('')
  const [dockerMultiStage, setDockerMultiStage] = useState(false)

  const dockerOptions = useMemo<DockerfileOptions>(() => {
    const preset = DOCKERFILE_PRESETS[dockerLanguage]
    return {
      language: dockerLanguage,
      baseImage: dockerBaseImage.trim() || preset.baseImage,
      packageManager: preset.packageManager,
      installCommand: preset.installCommand,
      buildCommand: preset.buildCommand,
      startCommand: preset.startCommand,
      port: dockerPort.trim() || preset.port,
      envVars: parseEnvLines(dockerEnv),
      workDir: dockerWorkDir.trim() || preset.workDir,
      user: dockerUser.trim(),
      multiStage: dockerMultiStage,
    }
  }, [
    dockerLanguage,
    dockerBaseImage,
    dockerPort,
    dockerWorkDir,
    dockerUser,
    dockerEnv,
    dockerMultiStage,
  ])

  const dockerfileText = useMemo(() => buildDockerfile(dockerOptions), [dockerOptions])
  const dockerNotes = useMemo(() => dockerfileNotes(dockerOptions), [dockerOptions])

  /* ---------------------------------------------------- GitHub Actions --- */

  const [workflowName, setWorkflowName] = useState('CI')
  const [workflowLanguage, setWorkflowLanguage] = useState<WorkflowLanguage>('node')
  const [workflowVersion, setWorkflowVersion] = useState('')
  const [workflowBranches, setWorkflowBranches] = useState('main')
  const [workflowCron, setWorkflowCron] = useState('0 3 * * *')
  const [workflowSchedule, setWorkflowSchedule] = useState(false)
  const [workflowMatrix, setWorkflowMatrix] = useState(false)
  const [workflowCache, setWorkflowCache] = useState(true)

  const workflowOptions = useMemo<WorkflowOptions>(() => {
    const preset = WORKFLOW_PRESETS[workflowLanguage]
    return {
      name: workflowName.trim() || 'CI',
      triggers: {
        push: true,
        pullRequest: true,
        workflowDispatch: true,
        schedule: workflowSchedule,
        cron: workflowCron,
        branches: workflowBranches,
      },
      language: workflowLanguage,
      version: workflowVersion.trim() || preset.defaultVersion,
      matrix: workflowMatrix,
      packageManager: preset.packageManager,
      installCommand: preset.install,
      lintCommand: preset.lint,
      testCommand: preset.test,
      buildCommand: preset.build,
      cache: workflowCache,
    }
  }, [
    workflowName,
    workflowLanguage,
    workflowVersion,
    workflowBranches,
    workflowCron,
    workflowSchedule,
    workflowMatrix,
    workflowCache,
  ])

  const workflowText = useMemo(() => buildWorkflow(workflowOptions), [workflowOptions])
  const workflowNoteList = useMemo(() => workflowNotes(workflowOptions), [workflowOptions])

  /* ----------------------------------------------------- OpenAPI → Postman --- */

  const [openapiSource, setOpenapiSource] = useState('')

  const postmanResult = useMemo(() => {
    if (openapiSource.trim() === '') return null
    return openApiToPostman(openapiSource)
  }, [openapiSource])

  const postmanJson = useMemo(() => {
    if (!postmanResult || postmanResult.error || postmanResult.collection === null) return ''
    return collectionToJson(postmanResult.collection)
  }, [postmanResult])

  switch (tool.id) {
    case 'gitignore-generator': {
      const patternCount = gitignoreText
        .split('\n')
        .filter((line) => line.trim() !== '' && !line.trimStart().startsWith('#')).length

      return (
        <ToolShell
          inputTitle="Templates"
          outputTitle=".gitignore"
          input={
            <>
              <div>
                <p className="label">Templates</p>
                <div className="flex flex-col gap-3">
                  {templateGroups.map((group) => (
                    <fieldset key={group.group} className="border-2 border-ink-200 px-3 py-2">
                      <legend className="px-1 font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                        {group.group}
                      </legend>
                      <div className="flex flex-col gap-1.5">
                        {group.templates.map((template) => (
                          <ToolCheckbox
                            key={template.id}
                            label={template.label}
                            checked={selectedTemplates.includes(template.id)}
                            onChange={(checked) =>
                              setSelectedTemplates((current) =>
                                checked
                                  ? [...current, template.id]
                                  : current.filter((id) => id !== template.id),
                              )
                            }
                          />
                        ))}
                      </div>
                    </fieldset>
                  ))}
                </div>
              </div>

              <ToolTextArea
                label="Extra patterns (one per line)"
                id="gitignore-generator-custom"
                value={customLines}
                onChange={setCustomLines}
                rows={5}
                placeholder={'.cache/\n*.local.json'}
                hint="Added after the templates, so they can override them."
              />

              <ResetButton
                onClick={() => {
                  setSelectedTemplates([])
                  setCustomLines('')
                }}
              />
            </>
          }
          output={
            <>
              <StatRow>
                <StatBox label="Templates" value={selectedTemplates.length} tone="yellow" />
                <StatBox label="Patterns" value={patternCount} tone="blue" />
                <StatBox
                  label="Custom"
                  value={
                    customLines.split(/\r\n|\r|\n/).filter((line) => line.trim() !== '').length
                  }
                  tone="mint"
                />
              </StatRow>

              {selectedTemplates.length === 0 && customLines.trim() === '' ? (
                <EmptyState
                  title="Nothing selected yet"
                  description="Pick one or more templates on the left to build the file."
                />
              ) : (
                <>
                  <Notice tone="blue">
                    Patterns are combined as written, so a later template can re-include a file an
                    earlier one ignored. Read the result before committing it.
                  </Notice>
                  <ToolOutput
                    value={gitignoreText}
                    downloadName=".gitignore"
                    mime="text/plain;charset=utf-8"
                    emptyMessage="Pick a template to see the file."
                  />
                </>
              )}
            </>
          }
        />
      )
    }

    case 'dockerfile-generator': {
      return (
        <ToolShell
          inputTitle="Service"
          outputTitle="Dockerfile"
          input={
            <>
              <ToolSelect
                id="dockerfile-generator-language"
                label="Language"
                value={dockerLanguage}
                onChange={(value) => setDockerLanguage(value as DockerfileLanguage)}
                options={DOCKERFILE_LANGUAGES.map((language) => ({
                  value: language,
                  label: language,
                }))}
              />
              <ToolInput
                label="Base image"
                id="dockerfile-generator-base"
                value={dockerBaseImage}
                onChange={setDockerBaseImage}
                placeholder={DOCKERFILE_PRESETS[dockerLanguage].baseImage}
                hint="Leave empty to use the image for the chosen language."
              />
              <ToolInput
                label="Exposed port"
                id="dockerfile-generator-port"
                value={dockerPort}
                onChange={setDockerPort}
                placeholder={DOCKERFILE_PRESETS[dockerLanguage].port}
              />
              <ToolInput
                label="Working directory"
                id="dockerfile-generator-workdir"
                value={dockerWorkDir}
                onChange={setDockerWorkDir}
                placeholder={DOCKERFILE_PRESETS[dockerLanguage].workDir}
              />
              <ToolInput
                label="Run as user"
                id="dockerfile-generator-user"
                value={dockerUser}
                onChange={setDockerUser}
                placeholder="app"
                hint="Leave empty to keep the image's own user."
              />
              <ToolTextArea
                label="Environment variables (one per line)"
                id="dockerfile-generator-env"
                value={dockerEnv}
                onChange={setDockerEnv}
                rows={4}
                placeholder="NODE_ENV=production"
                hint="Use KEY=value. A line without = is written as a bare ENV."
              />
              <ToolCheckbox
                label="Multi-stage build"
                checked={dockerMultiStage}
                onChange={setDockerMultiStage}
                hint="Builds in one image and copies the artefact into a smaller runtime image."
              />
              <ResetButton
                onClick={() => {
                  setDockerLanguage('node')
                  setDockerBaseImage('')
                  setDockerPort('')
                  setDockerWorkDir('')
                  setDockerUser('')
                  setDockerEnv('')
                  setDockerMultiStage(false)
                }}
              />
            </>
          }
          output={
            <>
              <StatRow>
                <StatBox label="Language" value={dockerLanguage} tone="yellow" />
                <StatBox label="Base image" value={dockerOptions.baseImage} tone="blue" />
                <StatBox label="Port" value={dockerOptions.port} />
                <StatBox
                  label="Stages"
                  value={dockerMultiStage ? 2 : 1}
                  tone="mint"
                />
              </StatRow>

              {dockerNotes.length > 0 && (
                <Panel title="Worth checking">
                  <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
                    {dockerNotes.map((note) => (
                      <li key={note}>{note}</li>
                    ))}
                  </ul>
                </Panel>
              )}

              <Notice tone="yellow">
                The commands come from the defaults for the chosen language. They are a starting
                point — check them against your project before building.
              </Notice>

              <ToolOutput
                value={dockerfileText}
                downloadName="Dockerfile"
                mime="text/plain;charset=utf-8"
                emptyMessage="The Dockerfile appears here."
              />

              <Panel title=".dockerignore">
                <pre className="output-area max-h-[260px] overflow-auto whitespace-pre-wrap break-words">
                  {buildDockerignore()}
                </pre>
              </Panel>
            </>
          }
        />
      )
    }

    case 'github-actions-generator': {
      return (
        <ToolShell
          inputTitle="Workflow"
          outputTitle="YAML"
          input={
            <>
              <ToolInput
                label="Workflow name"
                id="github-actions-generator-name"
                value={workflowName}
                onChange={setWorkflowName}
                placeholder="CI"
              />
              <ToolSelect
                id="github-actions-generator-language"
                label="Language"
                value={workflowLanguage}
                onChange={(value) => setWorkflowLanguage(value as WorkflowLanguage)}
                options={WORKFLOW_LANGUAGES.map((language) => ({
                  value: language,
                  label: language,
                }))}
              />
              <ToolInput
                label="Runtime version"
                id="github-actions-generator-version"
                value={workflowVersion}
                onChange={setWorkflowVersion}
                placeholder={WORKFLOW_PRESETS[workflowLanguage].defaultVersion}
                hint="Leave empty to use the default for the chosen language."
              />
              <ToolInput
                label="Branches"
                id="github-actions-generator-branches"
                value={workflowBranches}
                onChange={setWorkflowBranches}
                placeholder="main"
                hint="Comma separated. Leave empty to run on every branch."
              />
              <ToolCheckbox
                label="Run on a schedule"
                checked={workflowSchedule}
                onChange={setWorkflowSchedule}
              />
              {workflowSchedule && (
                <ToolInput
                  label="Cron expression"
                  id="github-actions-generator-cron"
                  value={workflowCron}
                  onChange={setWorkflowCron}
                  placeholder="0 3 * * *"
                  hint="UTC, in the usual five-field cron format."
                />
              )}
              <ToolCheckbox
                label="Test several versions"
                checked={workflowMatrix}
                onChange={setWorkflowMatrix}
              />
              <ToolCheckbox
                label="Cache dependencies"
                checked={workflowCache}
                onChange={setWorkflowCache}
              />
              <ResetButton
                onClick={() => {
                  setWorkflowName('CI')
                  setWorkflowLanguage('node')
                  setWorkflowVersion('')
                  setWorkflowBranches('main')
                  setWorkflowCron('0 3 * * *')
                  setWorkflowSchedule(false)
                  setWorkflowMatrix(false)
                  setWorkflowCache(true)
                }}
              />
            </>
          }
          output={
            <>
              <StatRow>
                <StatBox label="Language" value={workflowLanguage} tone="yellow" />
                <StatBox label="Version" value={workflowOptions.version} tone="blue" />
                <StatBox label="Matrix" value={workflowMatrix ? 'on' : 'off'} tone="mint" />
                <StatBox label="Cache" value={workflowCache ? 'on' : 'off'} />
              </StatRow>

              <Panel title="Where it goes">
                <p className="font-mono text-[13px] break-all">{WORKFLOW_PATH}</p>
              </Panel>

              {workflowNoteList.length > 0 && (
                <Panel title="Worth checking">
                  <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
                    {workflowNoteList.map((note) => (
                      <li key={note}>{note}</li>
                    ))}
                  </ul>
                </Panel>
              )}

              <ToolOutput
                value={workflowText}
                downloadName="ci.yml"
                mime="text/yaml;charset=utf-8"
                emptyMessage="The workflow appears here."
                actions={
                  <CopyButton value={workflowText} label="Copy YAML" size="sm" variant="ghost" />
                }
              />
            </>
          }
        />
      )
    }

    case 'openapi-to-postman': {
      return (
        <ToolShell
          inputTitle="Specification"
          outputTitle="Collection"
          input={
            <>
              <ToolTextArea
                label="OpenAPI document (JSON or YAML)"
                id="openapi-to-postman-input"
                value={openapiSource}
                onChange={setOpenapiSource}
                rows={14}
                placeholder={
                  'openapi: 3.0.3\ninfo:\n  title: Example API\n  version: 1.0.0\npaths:\n  /users:\n    get:\n      responses:\n        "200":\n          description: ok'
                }
                hint="Both OpenAPI 3 JSON and its YAML form are accepted."
              />
              <ResetButton onClick={() => setOpenapiSource('')} />
            </>
          }
          output={
            <>
              {postmanResult?.error && <ToolError message={postmanResult.error} />}
              {!postmanResult && (
                <EmptyState
                  title="Nothing to convert yet"
                  description="Paste an OpenAPI document on the left."
                />
              )}
              {postmanResult && !postmanResult.error && (
                <>
                  {postmanResult.notes.length > 0 && (
                    <Panel title="Notes">
                      <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
                        {postmanResult.notes.map((note) => (
                          <li key={note}>{note}</li>
                        ))}
                      </ul>
                    </Panel>
                  )}
                  <ToolOutput
                    value={postmanJson}
                    downloadName="postman-collection.json"
                    mime="application/json"
                    emptyMessage="The collection appears here."
                  />
                </>
              )}
            </>
          }
        />
      )
    }

    default:
      return (
        <ToolShell
          input={
            <EmptyState title="Unknown tool" description="This developer tool is not implemented." />
          }
          output={
            <EmptyState title="Unknown tool" description="This developer tool is not implemented." />
          }
        />
      )
  }
}

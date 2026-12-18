/**
 * GitHub Actions workflow generation.
 *
 * Produces a workflow file that runs on the triggers you choose, against the
 * runtime versions you pick, with the install, test and build commands filled
 * in for the language.
 */

export type WorkflowLanguage = 'node' | 'python' | 'go' | 'java' | 'rust' | 'dotnet' | 'ruby' | 'php'

export interface WorkflowTriggers {
  push: boolean
  pullRequest: boolean
  workflowDispatch: boolean
  schedule: boolean
  /** A cron expression, used when the schedule trigger is on. */
  cron: string
  /** Branch filter for the push trigger, e.g. `main`. */
  branches: string
}

export interface WorkflowOptions {
  name: string
  triggers: WorkflowTriggers
  language: WorkflowLanguage
  /** The runtime version, e.g. `22` for Node or `3.12` for Python. */
  version: string
  /** Run several versions in a matrix. */
  matrix: boolean
  packageManager: string
  installCommand: string
  lintCommand: string
  testCommand: string
  buildCommand: string
  /** Cache the package directory between runs. */
  cache: boolean
}

/** Default settings for each language. */
export const WORKFLOW_PRESETS: Record<
  WorkflowLanguage,
  {
    setup: string
    /** The runtime version the workflow targets by default. */
    defaultVersion: string
    packageManager: string
    install: string
    lint: string
    test: string
    build: string
    cacheKey: string
    cachePath: string
  }
> = {
  node: {
    setup: 'actions/setup-node@v4',
    defaultVersion: '22',
    packageManager: 'npm',
    install: 'npm ci',
    lint: 'npm run lint',
    test: 'npm test',
    build: 'npm run build',
    cacheKey: 'npm',
    cachePath: '~/.npm',
  },
  python: {
    setup: 'actions/setup-python@v5',
    defaultVersion: '3.12',
    packageManager: 'pip',
    install: 'pip install -r requirements.txt',
    lint: 'ruff check .',
    test: 'pytest',
    build: 'python -m build',
    cacheKey: 'pip',
    cachePath: '~/.cache/pip',
  },
  go: {
    setup: 'actions/setup-go@v5',
    defaultVersion: '1.23',
    packageManager: 'go',
    install: 'go mod download',
    lint: 'go vet ./...',
    test: 'go test ./...',
    build: 'go build -o app .',
    cacheKey: 'go',
    cachePath: '~/go/pkg/mod',
  },
  java: {
    setup: 'actions/setup-java@v4',
    defaultVersion: '21',
    packageManager: 'maven',
    install: 'mvn -B dependency:go-offline',
    lint: 'mvn -B checkstyle:check',
    test: 'mvn -B test',
    build: 'mvn -B package -DskipTests',
    cacheKey: 'maven',
    cachePath: '~/.m2/repository',
  },
  rust: {
    setup: 'dtolnay/rust-toolchain@stable',
    defaultVersion: 'stable',
    packageManager: 'cargo',
    install: 'cargo fetch --locked',
    lint: 'cargo fmt --check && cargo clippy -- -D warnings',
    test: 'cargo test',
    build: 'cargo build --release',
    cacheKey: 'cargo',
    cachePath: '~/.cargo/registry',
  },
  dotnet: {
    setup: 'actions/setup-dotnet@v4',
    defaultVersion: '8.0',
    packageManager: 'dotnet',
    install: 'dotnet restore',
    lint: 'dotnet format --verify-no-changes',
    test: 'dotnet test',
    build: 'dotnet build -c Release',
    cacheKey: 'nuget',
    cachePath: '~/.nuget/packages',
  },
  ruby: {
    setup: 'ruby/setup-ruby@v1',
    defaultVersion: '3.3',
    packageManager: 'bundler',
    install: 'bundle install',
    lint: 'rubocop',
    test: 'bundle exec rspec',
    build: 'bundle exec rake build',
    cacheKey: 'bundler',
    cachePath: 'vendor/bundle',
  },
  php: {
    setup: 'shivammathur/setup-php@v2',
    defaultVersion: '8.3',
    packageManager: 'composer',
    install: 'composer install --no-progress --prefer-dist',
    lint: 'php -l index.php',
    test: 'vendor/bin/phpunit',
    build: 'composer dump-autoload --optimize',
    cacheKey: 'composer',
    cachePath: 'vendor/cache',
  },
}

/** The setup action for each language, with the version filled in. */
function setupStep(language: WorkflowLanguage, version: string): string[] {
  const preset = WORKFLOW_PRESETS[language]
  switch (language) {
    case 'node':
      return ['      - uses: actions/setup-node@v4', `        with:`, `          node-version: '${version}'`]
    case 'python':
      return [
        '      - uses: actions/setup-python@v5',
        '        with:',
        `          python-version: '${version}'`,
      ]
    case 'go':
      return ['      - uses: actions/setup-go@v5', '        with:', `          go-version: '${version}'`]
    case 'java':
      return [
        '      - uses: actions/setup-java@v4',
        '        with:',
        `          distribution: 'temurin'`,
        `          java-version: '${version}'`,
      ]
    case 'dotnet':
      return [
        '      - uses: actions/setup-dotnet@v4',
        '        with:',
        `          dotnet-version: '${version}'`,
      ]
    case 'ruby':
      return [
        '      - uses: ruby/setup-ruby@v1',
        '        with:',
        `          ruby-version: '${version}'`,
      ]
    case 'php':
      return [
        '      - uses: shivammathur/setup-php@v2',
        '        with:',
        `          php-version: '${version}'`,
      ]
    default:
      return [`      - uses: ${preset.setup}`]
  }
}

/** Build the workflow YAML for the given options. */
export function buildWorkflow(options: WorkflowOptions): string {
  const preset = WORKFLOW_PRESETS[options.language]
  const lines: string[] = []

  lines.push(`name: ${options.name || 'CI'}`)
  lines.push('')
  lines.push('on:')
  if (options.triggers.push) {
    lines.push('  push:')
    const branches = options.triggers.branches.trim()
    if (branches !== '') {
      lines.push('    branches:')
      for (const branch of branches.split(',').map((b) => b.trim()).filter(Boolean)) {
        lines.push(`      - '${branch}'`)
      }
    } else {
      lines.push('    branches:')
      lines.push("      - '**'")
    }
  }
  if (options.triggers.pullRequest) {
    lines.push('  pull_request:')
  }
  if (options.triggers.schedule) {
    const cron = options.triggers.cron.trim() || '0 3 * * *'
    lines.push('  schedule:')
    lines.push(`    - cron: '${cron}'`)
  }
  if (options.triggers.workflowDispatch) {
    lines.push('  workflow_dispatch:')
  }
  if (
    !options.triggers.push &&
    !options.triggers.pullRequest &&
    !options.triggers.schedule &&
    !options.triggers.workflowDispatch
  ) {
    lines.push('  workflow_dispatch:')
  }

  lines.push('')
  lines.push('jobs:')
  lines.push('  build:')
  lines.push('    runs-on: ubuntu-latest')
  lines.push('')

  if (options.matrix) {
    lines.push('    strategy:')
    lines.push('      fail-fast: false')
    lines.push('      matrix:')
    lines.push(`        ${options.language === 'node' ? 'node' : options.language}: ['${options.version}']`)
  }

  lines.push('    steps:')
  lines.push('      - name: Check out the repository')
  lines.push('        uses: actions/checkout@v4')
  lines.push('')
  lines.push('      - name: Set up the runtime')
  for (const line of setupStep(options.language, options.version)) lines.push(line)
  lines.push('')

  if (options.cache) {
    lines.push('      - name: Cache dependencies')
    lines.push(`        uses: actions/cache@v4`)
    lines.push('        with:')
    lines.push(`          path: ${preset.cachePath}`)
    lines.push('          key: ' + preset.cacheKey + '-' + "${hashFiles('**/lockfile*')}")
    lines.push('')
  }

  const install = options.installCommand.trim()
  if (install !== '') {
    lines.push('      - name: Install dependencies')
    lines.push(`        run: ${install}`)
    lines.push('')
  }

  const lint = options.lintCommand.trim()
  if (lint !== '') {
    lines.push('      - name: Lint')
    lines.push(`        run: ${lint}`)
    lines.push('')
  }

  const test = options.testCommand.trim()
  if (test !== '') {
    lines.push('      - name: Test')
    lines.push(`        run: ${test}`)
    lines.push('')
  }

  const build = options.buildCommand.trim()
  if (build !== '') {
    lines.push('      - name: Build')
    lines.push(`        run: ${build}`)
    lines.push('')
  }

  while (lines.length > 0 && lines[lines.length - 1] === '') lines.pop()
  lines.push('')
  return lines.join('\n')
}

/** The file path a workflow is usually saved to. */
export const WORKFLOW_PATH = '.github/workflows/ci.yml'

/** Notes about what the generated workflow does and does not do. */
export function workflowNotes(options: WorkflowOptions): string[] {
  const notes: string[] = []
  if (!options.triggers.pullRequest) {
    notes.push('Pull requests do not run this workflow, so checks only appear on direct pushes.')
  }
  if (!options.cache) {
    notes.push('Dependency caching is off, so every run installs from scratch.')
  }
  if (options.matrix) {
    notes.push('The matrix has a single entry — add more versions to test several runtimes at once.')
  }
  if (!options.lintCommand.trim() && !options.testCommand.trim()) {
    notes.push('The workflow neither lints nor tests, so it only checks that the project builds.')
  }
  return notes
}

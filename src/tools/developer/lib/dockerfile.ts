/**
 * Dockerfile generation.
 *
 * The options describe a service rather than a specific project, so the file
 * that comes out is a sensible starting point that still has to be adjusted
 * for the project at hand.
 */

export type DockerfileLanguage =
  | 'node'
  | 'python'
  | 'go'
  | 'rust'
  | 'java'
  | 'dotnet'
  | 'php'
  | 'ruby'
  | 'static'

export interface DockerfileOptions {
  language: DockerfileLanguage
  /** The image the build starts from, e.g. `node:22-alpine`. */
  baseImage: string
  packageManager: string
  installCommand: string
  buildCommand: string
  startCommand: string
  port: string
  /** Environment variables as `KEY=value` strings. */
  envVars: string[]
  workDir: string
  /** The user the container runs as. Empty means the image default. */
  user: string
  multiStage: boolean
}

/** Default settings for each language, used to seed the form. */
export const DOCKERFILE_PRESETS: Record<
  DockerfileLanguage,
  {
    baseImage: string
    packageManager: string
    installCommand: string
    buildCommand: string
    startCommand: string
    port: string
    workDir: string
    runtimeBaseImage: string
  }
> = {
  node: {
    baseImage: 'node:22-alpine',
    packageManager: 'npm',
    installCommand: 'npm ci',
    buildCommand: 'npm run build',
    startCommand: 'npm start',
    port: '3000',
    workDir: '/app',
    runtimeBaseImage: 'node:22-alpine',
  },
  python: {
    baseImage: 'python:3.12-slim',
    packageManager: 'pip',
    installCommand: 'pip install --no-cache-dir -r requirements.txt',
    buildCommand: '',
    startCommand: 'python app.py',
    port: '8000',
    workDir: '/app',
    runtimeBaseImage: 'python:3.12-slim',
  },
  go: {
    baseImage: 'golang:1.23-alpine',
    packageManager: 'go',
    installCommand: 'go mod download',
    buildCommand: 'go build -o /out/app .',
    startCommand: '/app',
    port: '8080',
    workDir: '/app',
    runtimeBaseImage: 'alpine:3.20',
  },
  rust: {
    baseImage: 'rust:1.82',
    packageManager: 'cargo',
    installCommand: 'cargo fetch --locked',
    buildCommand: 'cargo build --release',
    startCommand: '/app/app',
    port: '8080',
    workDir: '/app',
    runtimeBaseImage: 'debian:bookworm-slim',
  },
  java: {
    baseImage: 'eclipse-temurin:21-jdk',
    packageManager: 'maven',
    installCommand: 'mvn -B dependency:go-offline',
    buildCommand: 'mvn -B package -DskipTests',
    startCommand: 'java -jar target/*.jar',
    port: '8080',
    workDir: '/app',
    runtimeBaseImage: 'eclipse-temurin:21-jre',
  },
  dotnet: {
    baseImage: 'mcr.microsoft.com/dotnet/sdk:8.0',
    packageManager: 'dotnet',
    installCommand: 'dotnet restore',
    buildCommand: 'dotnet publish -c Release -o /out',
    startCommand: 'dotnet App.dll',
    port: '8080',
    workDir: '/app',
    runtimeBaseImage: 'mcr.microsoft.com/dotnet/aspnet:8.0',
  },
  php: {
    baseImage: 'php:8.3-cli-alpine',
    packageManager: 'composer',
    installCommand: 'composer install --no-dev --optimize-autoloader',
    buildCommand: '',
    startCommand: 'php -S 0.0.0.0:8000 -t public',
    port: '8000',
    workDir: '/app',
    runtimeBaseImage: 'php:8.3-cli-alpine',
  },
  ruby: {
    baseImage: 'ruby:3.3-slim',
    packageManager: 'bundler',
    installCommand: 'bundle install',
    buildCommand: '',
    startCommand: 'bundle exec rails server -b 0.0.0.0',
    port: '3000',
    workDir: '/app',
    runtimeBaseImage: 'ruby:3.3-slim',
  },
  static: {
    baseImage: 'nginx:1.27-alpine',
    packageManager: 'none',
    installCommand: '',
    buildCommand: '',
    startCommand: '',
    port: '80',
    workDir: '/usr/share/nginx/html',
    runtimeBaseImage: 'nginx:1.27-alpine',
  },
}

/** Languages that copy the built artefact into a smaller runtime image. */
const MULTI_STAGE_LANGUAGES: DockerfileLanguage[] = ['node', 'go', 'rust', 'java', 'dotnet']

/** Parse `KEY=value` lines into an array, ignoring blanks and comments. */
export function parseEnvLines(source: string): string[] {
  return source
    .split(/\r\n|\r|\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('#'))
}

/** Build the Dockerfile text for the given options. */
export function buildDockerfile(options: DockerfileOptions): string {
  const lines: string[] = []
  const useMultiStage = options.multiStage && MULTI_STAGE_LANGUAGES.includes(options.language)

  if (useMultiStage) {
    lines.push('# Build stage')
    lines.push(`FROM ${options.baseImage} AS builder`)
    lines.push(`WORKDIR ${options.workDir}`)
  } else {
    lines.push(`FROM ${options.baseImage}`)
    lines.push(`WORKDIR ${options.workDir}`)
  }

  lines.push('')
  lines.push('# Install dependencies first so the layer is cached')
  if (options.installCommand.trim() !== '') {
    lines.push(`RUN ${options.installCommand.trim()}`)
  }

  lines.push('')
  lines.push('# Copy the project')
  lines.push('COPY . .')

  if (options.buildCommand.trim() !== '') {
    lines.push('')
    lines.push('# Build')
    lines.push(`RUN ${options.buildCommand.trim()}`)
  }

  if (useMultiStage) {
    const preset = DOCKERFILE_PRESETS[options.language]
    lines.push('')
    lines.push('# Runtime stage')
    lines.push(`FROM ${preset.runtimeBaseImage}`)
    lines.push(`WORKDIR ${options.workDir}`)
    if (options.language === 'go' || options.language === 'rust') {
      lines.push('COPY --from=builder /out/ .')
    } else if (options.language === 'java') {
      lines.push('COPY --from=builder /app/target/ .')
    } else {
      lines.push('COPY --from=builder /app/ .')
    }
  }

  const envVars = options.envVars.map((entry) => entry.trim()).filter(Boolean)
  if (envVars.length > 0) {
    lines.push('')
    lines.push('# Environment')
    for (const entry of envVars) {
      const [key, ...rest] = entry.split('=')
      const value = rest.join('=')
      if (value === '') {
        lines.push(`ENV ${key}`)
      } else {
        lines.push(`ENV ${key}=${value}`)
      }
    }
  }

  const port = options.port.trim()
  if (port !== '') {
    lines.push('')
    lines.push('EXPOSE ' + port)
  }

  if (options.user.trim() !== '') {
    lines.push('')
    lines.push(`USER ${options.user.trim()}`)
  }

  const start = options.startCommand.trim()
  if (start !== '') {
    lines.push('')
    lines.push('# Start the service')
    lines.push(`CMD ${start}`)
  }

  lines.push('')
  return lines.join('\n')
}

/** The default .dockerignore for a project. */
export function buildDockerignore(): string {
  return [
    '.git',
    '.gitignore',
    'node_modules',
    'vendor',
    'target',
    'dist',
    'build',
    '__pycache__',
    '.venv',
    'venv',
    '.env',
    '.env.*',
    '!.env.example',
    '*.log',
    '.DS_Store',
    'Dockerfile',
    '.dockerignore',
    'docker-compose*.yml',
    'coverage',
    '.pytest_cache',
    '.mypy_cache',
    '',
  ].join('\n')
}

/** A short note about what the generated file assumes. */
export function dockerfileNotes(options: DockerfileOptions): string[] {
  const notes: string[] = []
  if (!options.multiStage) {
    notes.push(
      'The build runs in a single stage, so the final image carries the toolchain as well as the app.',
    )
  }
  if (options.language === 'static') {
    notes.push('A static site is copied straight into the web server image; there is no build step.')
  }
  if (options.user.trim() === '') {
    notes.push(
      'The container still runs as the image default user. Add a USER line with a non-root account for production.',
    )
  }
  if (options.envVars.length === 0) {
    notes.push('No environment variables are set; anything the app needs has to come from outside.')
  }
  return notes
}

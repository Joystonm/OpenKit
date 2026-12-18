/**
 * .gitignore templates.
 *
 * Each template is a list of patterns that Git uses to decide which files
 * never belong in a repository. Templates are combined here rather than
 * copied by hand, because the rules for a stack rarely change but the order
 * in which people add them usually does.
 */

export interface GitignoreTemplate {
  id: string
  label: string
  /** Grouping used to lay the picker out. */
  group: string
  lines: string[]
}

export const GITIGNORE_TEMPLATES: GitignoreTemplate[] = [
  {
    id: 'node',
    label: 'Node.js',
    group: 'JavaScript',
    lines: [
      'node_modules/',
      'npm-debug.log*',
      'yarn-debug.log*',
      'yarn-error.log*',
      'pnpm-debug.log*',
      '.pnp.*',
      '.yarn/cache',
      '.yarn/install-state.gz',
    ],
  },
  {
    id: 'next',
    label: 'Next.js',
    group: 'JavaScript',
    lines: ['.next/', 'out/', 'build/', 'next-env.d.ts', 'vercel.json'],
  },
  {
    id: 'react',
    label: 'React (Create React App)',
    group: 'JavaScript',
    lines: ['build/', '.cache/', 'coverage/'],
  },
  {
    id: 'vue',
    label: 'Vue / Nuxt',
    group: 'JavaScript',
    lines: ['dist/', '.nuxt/', '.output/', '.vuepress/dist/'],
  },
  {
    id: 'angular',
    label: 'Angular',
    group: 'JavaScript',
    lines: ['.angular/', 'dist/'],
  },
  {
    id: 'svelte',
    label: 'Svelte / SvelteKit',
    group: 'JavaScript',
    lines: ['.svelte-kit/', 'build/', '.vercel/'],
  },
  {
    id: 'typescript',
    label: 'TypeScript',
    group: 'JavaScript',
    lines: ['*.tsbuildinfo', '*.tsbuildinfo.*'],
  },
  {
    id: 'python',
    label: 'Python',
    group: 'Python',
    lines: [
      '__pycache__/',
      '*.py[cod]',
      '*.egg-info/',
      '.eggs/',
      '.venv/',
      'venv/',
      'env/',
      '.mypy_cache/',
      '.pytest_cache/',
      '.ruff_cache/',
      '.coverage',
      'htmlcov/',
      '.ipynb_checkpoints/',
    ],
  },
  {
    id: 'django',
    label: 'Django',
    group: 'Python',
    lines: ['*.log', 'local_settings.py', 'db.sqlite3', 'db.sqlite3-journal', 'media/'],
  },
  {
    id: 'flask',
    label: 'Flask',
    group: 'Python',
    lines: ['instance/', '.flaskenv'],
  },
  {
    id: 'ruby',
    label: 'Ruby / Rails',
    group: 'Ruby',
    lines: [
      '*.gem',
      '.bundle/',
      'vendor/bundle/',
      'Gemfile.lock',
      '.ruby-version',
      'log/*.log',
      'tmp/',
      'storage/',
    ],
  },
  {
    id: 'go',
    label: 'Go',
    group: 'Go',
    lines: ['*.exe', '*.exe~', '*.dll', '*.so', '*.dylib', 'bin/', 'vendor/', '*.test'],
  },
  {
    id: 'rust',
    label: 'Rust / Cargo',
    group: 'Rust',
    lines: ['/target/', '**/*.rs.bk', 'Cargo.lock'],
  },
  {
    id: 'java',
    label: 'Java / Maven',
    group: 'JVM',
    lines: [
      'target/',
      '*.class',
      '*.jar',
      '*.war',
      '*.ear',
      '.classpath',
      '.project',
      '.settings/',
      'hs_err_pid*',
    ],
  },
  {
    id: 'gradle',
    label: 'Gradle',
    group: 'JVM',
    lines: ['.gradle/', 'build/', '!gradle/wrapper/gradle-wrapper.jar', 'out/'],
  },
  {
    id: 'kotlin',
    label: 'Kotlin',
    group: 'JVM',
    lines: ['*.kotlin_module', '.kotlin/'],
  },
  {
    id: 'php',
    label: 'PHP / Composer',
    group: 'PHP',
    lines: ['/vendor/', 'composer.phar', '.phpunit.result.cache', '.php-cs-fixer.cache'],
  },
  {
    id: 'dotnet',
    label: '.NET',
    group: '.NET',
    lines: ['bin/', 'obj/', '*.user', '*.suo', '.vs/', 'TestResults/'],
  },
  {
    id: 'elixir',
    label: 'Elixir / Mix',
    group: 'Elixir',
    lines: ['/_build/', '/cover/', '/deps/', '/doc/', '/.fetch', 'erl_crash.dump'],
  },
  {
    id: 'swift',
    label: 'Swift / Xcode',
    group: 'Apple',
    lines: [
      '.build/',
      '*.xcuserstate',
      'xcuserdata/',
      'DerivedData/',
      '.swiftpm/',
      'Package.resolved',
    ],
  },
  {
    id: 'flutter',
    label: 'Flutter / Dart',
    group: 'Mobile',
    lines: ['.dart_tool/', '.packages', 'build/', '.flutter-plugins', 'pubspec.lock'],
  },
  {
    id: 'android',
    label: 'Android Studio',
    group: 'Mobile',
    lines: ['local.properties', '.idea/', '*.iml', 'captures/', '.externalNativeBuild/'],
  },
  {
    id: 'terraform',
    label: 'Terraform',
    group: 'Infrastructure',
    lines: [
      '.terraform/',
      '*.tfstate',
      '*.tfstate.*',
      'crash.log',
      'crash.*.log',
      '.terraform.tfstate.lock.info',
      'override.tf',
      'override.tf.json',
    ],
  },
  {
    id: 'docker',
    label: 'Docker',
    group: 'Infrastructure',
    lines: ['.dockerignore', 'docker-compose.override.yml', '.docker/'],
  },
  {
    id: 'macos',
    label: 'macOS',
    group: 'Operating system',
    lines: [
      '.DS_Store',
      '.AppleDouble',
      '.LSOverride',
      'Icon?',
      '._*',
      '.Spotlight-V100',
      '.Trashes',
    ],
  },
  {
    id: 'windows',
    label: 'Windows',
    group: 'Operating system',
    lines: ['Thumbs.db', 'ehthumbs.db', 'Desktop.ini', '$RECYCLE.BIN/', '*.lnk'],
  },
  {
    id: 'linux',
    label: 'Linux',
    group: 'Operating system',
    lines: ['*~', '.fuse_hidden*', '.directory', '.Trash-*', '.nfs*'],
  },
  {
    id: 'jetbrains',
    label: 'JetBrains IDEs',
    group: 'Editors and IDEs',
    lines: ['.idea/', '*.iml', '*.ipr', '*.iws', 'out/'],
  },
  {
    id: 'vscode',
    label: 'VS Code',
    group: 'Editors and IDEs',
    lines: ['.vscode/*', '!.vscode/settings.json', '!.vscode/extensions.json', '*.code-workspace'],
  },
  {
    id: 'vim',
    label: 'Vim / Neovim',
    group: 'Editors and IDEs',
    lines: ['.vim/', '*.swp', '*.swo', '*.vimrc.local'],
  },
  {
    id: 'emacs',
    label: 'Emacs',
    group: 'Editors and IDEs',
    lines: ['*~', '*.elc', '.emacs.desktop', '.emacs.d/'],
  },
  {
    id: 'env',
    label: 'Environment files',
    group: 'Secrets and config',
    lines: ['.env', '.env.*', '!.env.example', '*.pem', '*.key', 'secrets/'],
  },
  {
    id: 'logs',
    label: 'Logs and coverage',
    group: 'Secrets and config',
    lines: ['logs/', '*.log', 'npm-debug.log*', 'coverage/', '.nyc_output/'],
  },
  {
    id: 'os-ide',
    label: 'Editors and OS files',
    group: 'Secrets and config',
    lines: ['.idea/', '.vscode/', '.DS_Store', 'Thumbs.db', '*.swp'],
  },
]

/** Templates grouped for the picker, in a stable order. */
export function groupTemplates(
  templates: GitignoreTemplate[] = GITIGNORE_TEMPLATES,
): { group: string; templates: GitignoreTemplate[] }[] {
  const groups = new Map<string, GitignoreTemplate[]>()
  for (const template of templates) {
    const list = groups.get(template.group) ?? []
    list.push(template)
    groups.set(template.group, list)
  }
  return [...groups.entries()].map(([group, items]) => ({ group, templates: items }))
}

/**
 * Build a .gitignore file from the chosen templates.
 *
 * Each template becomes its own commented section, and patterns that another
 * template already contributed are dropped so the file stays readable.
 */
export function buildGitignore(
  templateIds: string[],
  customLines: string[] = [],
  templates: GitignoreTemplate[] = GITIGNORE_TEMPLATES,
): string {
  const sections: string[] = []
  const seen = new Set<string>()

  for (const id of templateIds) {
    const template = templates.find((entry) => entry.id === id)
    if (!template) continue
    const lines = template.lines.filter((line) => {
      if (seen.has(line)) return false
      seen.add(line)
      return true
    })
    if (lines.length === 0) continue
    sections.push(`# ${template.label}\n${lines.join('\n')}`)
  }

  const custom = customLines
    .map((line) => line.trim())
    .filter((line) => line !== '' && !seen.has(line))
  if (custom.length > 0) {
    sections.push(`# Custom\n${custom.join('\n')}`)
  }

  if (sections.length === 0) return ''
  return `${sections.join('\n\n')}\n`
}

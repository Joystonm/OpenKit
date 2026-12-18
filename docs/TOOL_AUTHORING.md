# OpenKit — Tool Authoring Guide

Every OpenKit tool is a real, working utility that runs entirely in the browser.
This document is the contract for adding tools. Follow it exactly.

---

## 1. Non-negotiable rules

1. **Every tool must genuinely work.** Implement the real algorithm. A button that
   does nothing, or produces a hard-coded result, is a bug — not a placeholder.
2. **No network calls.** Never `fetch()` an API, never upload a file. All
   processing is local: Canvas, Web APIs, or plain JavaScript.
3. **Never claim a file was processed if it wasn't.** If a tool cannot support a
   format, say so in the UI rather than pretending.
4. **Only create files under your assigned category folder.** Do not edit shared
   files (`src/components/*`, `src/utils/*`, `src/types/*`, `src/tools/registry.ts`).
   If you need something that does not exist, implement it inside your own file.
5. **TypeScript must compile** under `strict` with `noUnusedLocals` and
   `noUnusedParameters` enabled. No `any` in public signatures, no unused imports.
6. **Accessible.** Every input needs a `<label htmlFor>`. Buttons need real text
   or an `aria-label`. Colour is never the only signal.

---

## 2. File layout

For a category `foo`, create `src/tools/foo/`:

```
src/tools/foo/
  index.ts        # the registry entries for this category
  some-tool.tsx   # implementation files
  other-tool.tsx
```

`index.ts` must export exactly:

```ts
export const fooTools: ToolMeta[] = defineTools([ ... ])
```

The export name must match what `src/tools/registry.ts` imports. The existing
stub files already have the right shape — replace their contents.

---

## 3. The registry entry

```ts
import { defineTools } from '../define'
import type { ToolMeta } from '@/types/tool'

export const fooTools: ToolMeta[] = defineTools([
  {
    id: 'my-tool',                       // unique, kebab-case, stable
    name: 'My Tool',                     // display name
    slug: 'my-tool',                    // URL segment: /tools/my-tool
    description: 'One sentence, ≤160 chars, says what it does.',
    categoryId: 'foo',                   // must match the category id
    icon: 'Sparkles',                    // from the icon list below
    keywords: ['search', 'term', 'synonym'],
    tags: ['foo', 'kind'],
    aliases: ['natural phrase a user would type', 'another phrasing'],
    featured: false,                     // true = appears in the homepage grid
    popular: false,                      // true = appears in popular lists
    load: () => import('./my-tool'),     // lazy import of the implementation
  },
])
```

Field rules:

- `id` — unique across the whole catalogue.
- `slug` — unique, kebab-case, matches `id` unless the tool is a deliberate
  variant (e.g. `png-to-jpg` has id `png-to-jpg`).
- `description` — start with a verb, describe the outcome, mention the input.
  This is shown on cards and used for SEO meta descriptions.
- `keywords` — words a user might search that are *not* in the name.
- `aliases` — full natural-language task phrases. This is what makes
  "make image smaller" find the Image Compressor.
- `featured` — at most ~12 per category; these render on the homepage.
- `popular` — at most ~10 per category; these seed the "popular tools" list.

`defineTool` fills in the rest (`status: 'live'`, `processing: 'local'`, etc.).

---

## 4. The implementation component

```tsx
import { useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'

export default function MyTool({ tool }: ToolComponentProps) {
  const [value, setValue] = useState('')
  return <div>{/* ... */}</div>
}
```

- The file's **default export** is the component.
- `tool` gives you the registry entry (use `tool.id` when one file serves
  several catalogue entries).
- `params` is a `URLSearchParams` for query-string prefill (e.g. `?q=hello`).

**Sharing one file across several entries is encouraged.** If five tools differ
only by a mode, put them in one file and branch on `tool.id`. This keeps the
bundle small and the catalogue maintainable.

---

## 5. Available building blocks

Import from these paths — do not rewrite them:

| Import | What it gives you |
| --- | --- |
| `@/components/tools/ToolShell` | `ToolShell` (two-column input/output layout), `StatBox`, `StatRow` |
| `@/components/tools/TextToolFrame` | `ToolTextArea`, `ToolInput`, `ToolOutput` |
| `@/components/tools/FileDrop` | `FileDrop` (drag-and-drop + browse) |
| `@/components/ui/Panel` | `Panel` (bordered section with a header) |
| `@/components/ui/Button` | `Button`, `IconButton` |
| `@/components/ui/ActionButtons` | `CopyButton`, `DownloadButton` |
| `@/components/ui/EmptyState` | `EmptyState`, `ErrorState` |
| `@/utils/download` | `downloadBlob`, `downloadText`, `downloadJson`, `formatBytes`, `withExtension`, `readFileAsText`, `readFileAsArrayBuffer`, `loadImageFile` |
| `@/utils/text` | `splitWords`, `splitSentences`, `splitParagraphs`, `splitLines`, `analyseReadability`, `countSyllables`, `toSlug`, `convertCase`, `stripHtml`, `stripMarkdown`, `markdownToHtml`, `readingTime`, `round` |
| `@/types/tool` | `ToolComponentProps`, `ToolMeta` |

### `ToolShell` props

```tsx
<ToolShell
  inputTitle="Input"
  outputTitle="Output"
  inputAccent="yellow"    // yellow | blue | coral | mint | none
  outputAccent="mint"
  settings={<optional settings row above the columns/>}
  input={<your input UI/>}
  output={<your output UI/>}
/>
```

### CSS utility classes (use these instead of inventing styles)

```
.btn .btn-sm .btn-md .btn-lg
.btn-default .btn-primary .btn-secondary .btn-dark .btn-ghost .btn-danger
.icon-btn
.card .card-brutal .panel
.input .textarea .select
.label .hint
.container-page .section .rule
.chip .chip-yellow .chip-blue .chip-coral .chip-mint .chip-ink
.code-area .output-area .prose-preview
```

The design is neo-brutalist: **2px black borders, offset black shadows
(`.shadow-brutal`, `.shadow-brutal-sm`, `.shadow-brutal-lg`), warm off-white
background `#F7F5EF`, near-black text `#171717`**. Accent colours
(yellow `#FFE45C`, blue `#78A9FF`, coral `#FF8066`, mint `#9FE3BE`) are used
sparingly — pick one per tool, not one per element.

Tailwind classes are also available directly: `bg-accent-yellow`, `text-ink-600`,
`border-ink`, `font-display`, `font-mono`, `shadow-brutal`, `rounded-sm`, etc.

### Fonts

`font-display` (Space Grotesk) for headings/buttons, `font-sans` (Inter) for body,
`font-mono` (JetBrains Mono) for code and data.

---

## 6. Icons

Use only these names (they are the ones registered in `src/components/icons.tsx`):

```
Activity AlignCenter AlignLeft AlignRight Archive ArrowLeft ArrowLeftRight
ArrowRight ArrowUpDown Asterisk AudioLines Banknote BarChart3 Baseline Binary
Blocks Bold BookOpen Bot Box Braces Bug Building2 Calculator CalendarClock
Camera Captions CaseSensitive Check ChevronDown ChevronLeft ChevronRight
ChevronUp Circle Clapperboard ClipboardCheck Clock Code Code2 Columns Contrast
Copy Cpu Crop Crown Database Diamond Download Droplet Eraser Eye File
FileArchive FileAudio FileCode FileImage FileJson FileSpreadsheet FileText
FileType FileVideo Files Filter FlipHorizontal FlipHorizontal2 FlipVertical2
FolderOpen FolderSync Gauge GitBranch GitCompare Globe GraduationCap Grid2x2
Grid3x3 Grip Hash Headphones Heart Hexagon Heading Hourglass Image Images
Italic Key Languages Layers LayoutGrid Link Link2 List ListOrdered
Lock Mail Maximize Maximize2 Merge MessageSquare Mic Minimize2 Minus Monitor
Moon Move Music Network Package Palette Paperclip Pause PenTool Percent Play
Plus Podcast QrCode Quote Radio Receipt Regex Repeat Replace RotateCcw
RotateCw Rows Ruler Save Scale Scissors Search Send Server Settings Share2
Shield ShieldCheck Sigma SlidersHorizontal Smile Sparkles Split Star
Strikethrough Sun Table Table2 Tag Tags Terminal TextCursorInput Timer
ToggleLeft ToggleRight Trash2 TrendingDown TrendingUp Triangle Underline
Upload User Users Video Volume2 Wand2 Waypoints Wifi Wrench X Zap ZoomIn
```

---

## 7. Patterns to follow

### Text in → text out

```tsx
const [text, setText] = useState('')
const output = useMemo(() => transform(text), [text])

return (
  <ToolShell
    inputTitle="Input"
    outputTitle="Result"
    input={<ToolTextArea value={text} onChange={setText} rows={10} placeholder="…" />}
    output={<ToolOutput value={output} downloadName="result.txt" emptyMessage="Result appears here." />}
  />
)
```

### Numbers in → numbers out

```tsx
const [value, setValue] = useState('42')
const result = useMemo(() => compute(Number(value)), [value])

return (
  <ToolShell
    input={<ToolInput label="Value" value={value} onChange={setValue} type="number" />}
    output={
      <>
        <StatRow>
          <StatBox label="Result" value={result} tone="yellow" />
        </StatRow>
        <CopyButton value={String(result)} label="Copy result" size="sm" />
      </>
    }
  />
)
```

### File in → file out

```tsx
const [file, setFile] = useState<File | null>(null)
const [result, setResult] = useState<{ blob: Blob; name: string } | null>(null)

return (
  <ToolShell
    inputTitle="File"
    input={<FileDrop onFiles={(files) => setFile(files[0] ?? null)} accept="image/*" />}
    output={
      <>
        <Button onClick={() => downloadBlob(result.blob, result.name)}>Download</Button>
        <img src={preview} alt="Preview" className="max-w-full border-2 border-ink" />
      </>
    }
  />
)
```

### Error handling

Wrap anything that can throw. Show `ErrorState` with a human message — never a
raw stack trace, never a silent failure.

```tsx
try {
  const parsed = JSON.parse(text)
  setError(null)
} catch (e) {
  setError(e instanceof Error ? e.message : 'Invalid input')
}
```

---

## 8. Installed libraries you may use

`pdf-lib`, `papaparse`, `jszip`, `qrcode`, `date-fns`, `zod`, `file-saver`,
`clsx`, `lucide-react`. Use `papaparse` for CSV rather than hand-rolling a
parser. Use `pdf-lib` for PDF work. Everything else is browser-native.

---

## 8b. Wave-two group folders (`src/tools/extra/<group>/`)

Later batches of tools live in an **extra group** so that several people can add
tools at the same time without ever writing to the same file:

```
src/tools/extra/<group>/
  index.ts        # exports exactly one array of tool metadata
  some-tool.tsx   # implementation files
```

The group module exports:

```ts
import { defineTools } from '../../define'   // note: two levels up
import type { ToolMeta } from '@/types/tool'

export const <group>Tools: ToolMeta[] = defineTools([ ... ])
```

- The `categoryId` of each entry still points at one of the 24 categories — the
  folder name is only a batching detail.
- `src/tools/extra/index.ts` and `src/tools/registry.ts` are generated by
  `npm run sync:registry`. **Do not edit them by hand.**
- Slugs must be unique across the whole catalogue. Grep
  `src/tools/*/index.ts` for `slug: '` before choosing one.

---

## 9. Definition of done

Before you finish, confirm for every tool you wrote:

- [ ] It produces a correct result for a realistic input.
- [ ] It shows a helpful error for bad input instead of crashing.
- [ ] It has a working Reset / Clear where it makes sense.
- [ ] The output can be copied or downloaded where that makes sense.
- [ ] `npm run build` passes with no TypeScript errors from your files.
- [ ] No `fetch`, no `XMLHttpRequest`, no external service.
- [ ] Every input has a label; every icon-only button has `aria-label`.
- [ ] The mobile layout works (no horizontal overflow, controls wrap).

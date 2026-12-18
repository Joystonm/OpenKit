import { useMemo, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'
import {
  CheckRow,
  MethodNote,
  NumberInput,
  SelectInput,
  TextAreaInput,
  TextInput,
  clamp,
  contentWordList,
  formatDuration,
  lineList,
} from './shared'

/* ------------------------------------------------------------------ */
/* Tool 1 — Prompt Builder                                             */
/* ------------------------------------------------------------------ */

type ToneId = 'neutral' | 'friendly' | 'formal' | 'persuasive' | 'technical' | 'empathetic'

const TONES: { value: ToneId; label: string; guidance: string }[] = [
  { value: 'neutral', label: 'Neutral', guidance: 'Balanced and matter-of-fact, without strong emotion.' },
  { value: 'friendly', label: 'Friendly', guidance: 'Warm and conversational, like a helpful colleague.' },
  { value: 'formal', label: 'Formal', guidance: 'Precise and professional; avoid contractions and slang.' },
  { value: 'persuasive', label: 'Persuasive', guidance: 'Make a case; lead with the strongest benefit and support it.' },
  { value: 'technical', label: 'Technical', guidance: 'Use domain terminology; prioritise accuracy over simplicity.' },
  { value: 'empathetic', label: 'Empathetic', guidance: 'Acknowledge the reader’s situation before answering it.' },
]

type FormatId =
  | 'paragraph'
  | 'bullets'
  | 'steps'
  | 'table'
  | 'json'
  | 'markdown'
  | 'email'
  | 'summary'

const FORMATS: { value: FormatId; label: string; guidance: string }[] = [
  { value: 'paragraph', label: 'Paragraphs', guidance: 'Continuous prose, no lists or headings.' },
  { value: 'bullets', label: 'Bullet list', guidance: 'One idea per bullet, each on its own line.' },
  { value: 'steps', label: 'Numbered steps', guidance: 'Ordered steps, each with a short imperative title.' },
  { value: 'table', label: 'Table', guidance: 'A markdown table with a header row.' },
  { value: 'json', label: 'JSON', guidance: 'Valid JSON only, with no prose outside it.' },
  { value: 'markdown', label: 'Markdown', guidance: 'Markdown with headings, lists and emphasis.' },
  { value: 'email', label: 'Email', guidance: 'Subject line, greeting, body paragraphs and a sign-off.' },
  { value: 'summary', label: 'Short summary', guidance: 'Three or four sentences maximum.' },
]

function PromptBuilderTool() {
  const [role, setRole] = useState('')
  const [task, setTask] = useState('')
  const [context, setContext] = useState('')
  const [tone, setTone] = useState<ToneId>('neutral')
  const [format, setFormat] = useState<FormatId>('paragraph')
  const [constraints, setConstraints] = useState('')
  const [includeRole, setIncludeRole] = useState(true)

  const toneMeta = TONES.find((entry) => entry.value === tone) ?? TONES[0]
  const formatMeta = FORMATS.find((entry) => entry.value === format) ?? FORMATS[0]
  const constraintLines = lineList(constraints)

  const prompt = useMemo(() => {
    const sections: string[] = []

    if (includeRole && role.trim()) {
      sections.push(`ROLE\nYou are a ${role.trim()}.`)
    }
    if (task.trim()) {
      sections.push(`TASK\n${task.trim()}`)
    }
    if (context.trim()) {
      sections.push(`CONTEXT\n${context.trim()}`)
    }
    sections.push(`TONE\n${toneMeta.label} — ${toneMeta.guidance}`)
    sections.push(`OUTPUT FORMAT\n${formatMeta.label} — ${formatMeta.guidance}`)
    if (constraintLines.length > 0) {
      sections.push(`CONSTRAINTS\n${constraintLines.map((line) => `- ${line}`).join('\n')}`)
    }

    return sections.join('\n\n')
  }, [includeRole, role, task, context, toneMeta, formatMeta, constraintLines])

  const stats = useMemo(() => {
    const words = prompt.trim() ? prompt.trim().split(/\s+/).length : 0
    return {
      words,
      characters: prompt.length,
      tokens: Math.ceil(prompt.length / 4),
      sections: prompt ? prompt.split(/\n\n(?=[A-Z])/).length : 0,
    }
  }, [prompt])

  const reset = () => {
    setRole('')
    setTask('')
    setContext('')
    setTone('neutral')
    setFormat('paragraph')
    setConstraints('')
    setIncludeRole(true)
  }

  return (
    <ToolShell
      inputTitle="Prompt parts"
      outputTitle="Assembled prompt"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <TextInput
            label="Role"
            htmlFor="pb-role"
            value={role}
            onChange={setRole}
            placeholder="senior technical writer"
            hint="Who the assistant should be."
          />
          <CheckRow
            label="Include the role section"
            htmlFor="pb-role-toggle"
            checked={includeRole}
            onChange={setIncludeRole}
          />
          <TextAreaInput
            label="Task"
            htmlFor="pb-task"
            value={task}
            onChange={setTask}
            rows={4}
            placeholder="Explain how database indexes speed up slow queries."
          />
          <TextAreaInput
            label="Context"
            htmlFor="pb-context"
            value={context}
            onChange={setContext}
            rows={4}
            placeholder="The audience is junior backend engineers on a Postgres 15 database."
            hint="Anything the assistant should know before it starts."
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <SelectInput
              label="Tone"
              htmlFor="pb-tone"
              value={tone}
              onChange={setTone}
              options={TONES.map((entry) => ({ value: entry.value, label: entry.label }))}
            />
            <SelectInput
              label="Output format"
              htmlFor="pb-format"
              value={format}
              onChange={setFormat}
              options={FORMATS.map((entry) => ({ value: entry.value, label: entry.label }))}
            />
          </div>
          <TextAreaInput
            label="Constraints"
            htmlFor="pb-constraints"
            value={constraints}
            onChange={setConstraints}
            rows={4}
            placeholder={'Under 300 words\nUse concrete examples\nDo not use jargon'}
            hint="One constraint per line."
          />
          <Button variant="primary" onClick={reset} icon={<RotateCcw className="h-4 w-4" aria-hidden />}>
            Reset
          </Button>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Words" value={stats.words} tone="yellow" />
            <StatBox label="Characters" value={stats.characters} tone="blue" />
            <StatBox label="Sections" value={stats.sections} tone="coral" />
            <StatBox label="Approx. tokens" value={stats.tokens} hint="chars ÷ 4" />
          </StatRow>
          <MethodNote>
            This tool assembles the sections you provide into one prompt and hands it back as text.
            It does not call any model — you decide where the prompt goes.
          </MethodNote>
          <div aria-live="polite" className="min-w-0">
            {prompt ? (
              <pre className="output-area max-h-[520px] overflow-auto whitespace-pre-wrap break-words">
                {prompt}
              </pre>
            ) : (
              <p className="text-sm text-ink-400">
                Fill in a task (or any other section) to build the prompt.
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <CopyButton value={prompt} label="Copy prompt" size="sm" />
            <DownloadButton value={prompt} filename="prompt.txt" label="Download .txt" size="sm" />
          </div>
        </>
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* Tool 2 — AI Image Prompt Builder                                     */
/* ------------------------------------------------------------------ */

type StyleId =
  | 'photorealistic'
  | 'cinematic'
  | 'oil-painting'
  | 'anime'
  | '3d-render'
  | 'minimalist'
  | 'pixel-art'
  | 'watercolour'
  | 'cyberpunk'

const IMAGE_STYLES: { value: StyleId; label: string; tags: string; negatives: string }[] = [
  {
    value: 'photorealistic',
    label: 'Photorealistic',
    tags: 'photorealistic, highly detailed, realistic skin texture, natural pores',
    negatives: 'illustration, cartoon, painting, 3d render',
  },
  {
    value: 'cinematic',
    label: 'Cinematic',
    tags: 'cinematic film still, anamorphic lens, dramatic colour grading, shallow depth of field',
    negatives: 'flat lighting, amateur snapshot, harsh flash',
  },
  {
    value: 'oil-painting',
    label: 'Oil painting',
    tags: 'oil painting on canvas, visible brush strokes, impasto texture, museum lighting',
    negatives: 'photograph, 3d render, flat digital art',
  },
  {
    value: 'anime',
    label: 'Anime',
    tags: 'anime illustration, cel shading, clean line art, expressive eyes',
    negatives: 'photorealistic, 3d render, gritty realism',
  },
  {
    value: '3d-render',
    label: '3D render',
    tags: '3d render, octane style, subsurface scattering, soft global illumination',
    negatives: 'sketch, flat illustration, photo grain',
  },
  {
    value: 'minimalist',
    label: 'Minimalist',
    tags: 'minimalist illustration, flat shapes, generous negative space, two-tone palette',
    negatives: 'busy composition, cluttered background, heavy texture',
  },
  {
    value: 'pixel-art',
    label: 'Pixel art',
    tags: 'pixel art, 16-bit, crisp pixel edges, limited palette',
    negatives: 'smooth gradients, photograph, high resolution blur',
  },
  {
    value: 'watercolour',
    label: 'Watercolour',
    tags: 'watercolour painting, soft washes, visible paper texture, bleeding edges',
    negatives: '3d render, photograph, hard vector edges',
  },
  {
    value: 'cyberpunk',
    label: 'Cyberpunk',
    tags: 'cyberpunk, neon signage, rain-slicked surfaces, volumetric haze',
    negatives: 'pastoral, bright daylight, rustic',
  },
]

const LIGHTINGS = [
  { value: 'golden-hour', label: 'Golden hour', phrase: 'golden hour lighting, warm low sun, long soft shadows' },
  { value: 'studio', label: 'Soft studio', phrase: 'soft studio lighting, large diffuser, even catchlights' },
  { value: 'chiaroscuro', label: 'Chiaroscuro', phrase: 'dramatic chiaroscuro, single hard key light, deep shadow' },
  { value: 'neon', label: 'Neon', phrase: 'neon lighting, cyan and magenta glow, wet reflections' },
  { value: 'overcast', label: 'Overcast', phrase: 'overcast daylight, soft shadows, muted contrast' },
  { value: 'backlit', label: 'Backlit', phrase: 'backlit, glowing rim light, atmospheric haze' },
  { value: 'moonlight', label: 'Moonlight', phrase: 'moonlight, cool blue cast, subtle silver highlights' },
  { value: 'candlelit', label: 'Candlelit', phrase: 'candlelight, warm flickering glow, intimate falloff' },
]

const COMPOSITIONS = [
  { value: 'close-up', label: 'Close-up', phrase: 'close-up portrait, shallow depth of field' },
  { value: 'medium', label: 'Medium shot', phrase: 'medium shot, subject centred in frame' },
  { value: 'wide', label: 'Wide shot', phrase: 'wide establishing shot, environmental detail' },
  { value: 'thirds', label: "Rule of thirds", phrase: 'rule of thirds composition, subject off-centre' },
  { value: 'symmetry', label: 'Symmetrical', phrase: 'symmetrical composition, strong central axis' },
  { value: 'aerial', label: 'Top-down', phrase: 'top-down aerial view, geometric patterns' },
  { value: 'low-angle', label: 'Low angle', phrase: 'low angle, subject towering against the sky' },
  { value: 'macro', label: 'Macro', phrase: 'macro detail, extreme close focus, fine texture' },
]

const ASPECT_RATIOS = [
  { value: '1:1', label: '1:1 — square' },
  { value: '16:9', label: '16:9 — landscape' },
  { value: '9:16', label: '9:16 — vertical' },
  { value: '4:3', label: '4:3 — classic' },
  { value: '3:2', label: '3:2 — photo' },
  { value: '21:9', label: '21:9 — ultrawide' },
]

function ImagePromptTool() {
  const [subject, setSubject] = useState('')
  const [style, setStyle] = useState<StyleId>('photorealistic')
  const [lighting, setLighting] = useState('golden-hour')
  const [composition, setComposition] = useState('medium')
  const [aspect, setAspect] = useState('16:9')
  const [details, setDetails] = useState('')
  const [quality, setQuality] = useState(true)
  const [negativeExtra, setNegativeExtra] = useState('')

  const styleMeta = IMAGE_STYLES.find((entry) => entry.value === style) ?? IMAGE_STYLES[0]
  const lightingMeta = LIGHTINGS.find((entry) => entry.value === lighting) ?? LIGHTINGS[0]
  const compositionMeta = COMPOSITIONS.find((entry) => entry.value === composition) ?? COMPOSITIONS[0]

  const prompt = useMemo(() => {
    const parts = [subject.trim()]
    if (!parts[0]) return ''
    parts.push(styleMeta.tags)
    parts.push(lightingMeta.phrase)
    parts.push(compositionMeta.phrase)
    for (const detail of lineList(details)) parts.push(detail)
    if (quality) parts.push('high resolution, sharp focus, well-composed')
    parts.push(`aspect ratio ${aspect}`)
    return parts.filter(Boolean).join(', ')
  }, [subject, styleMeta, lightingMeta, compositionMeta, details, quality, aspect])

  const negative = useMemo(() => {
    const extras = lineList(negativeExtra)
    return [styleMeta.negatives, ...extras].join(', ')
  }, [styleMeta, negativeExtra])

  const reset = () => {
    setSubject('')
    setStyle('photorealistic')
    setLighting('golden-hour')
    setComposition('medium')
    setAspect('16:9')
    setDetails('')
    setQuality(true)
    setNegativeExtra('')
  }

  return (
    <ToolShell
      inputTitle="Image brief"
      outputTitle="Image prompt"
      inputAccent="blue"
      outputAccent="mint"
      input={
        <>
          <TextInput
            label="Subject"
            htmlFor="ip-subject"
            value={subject}
            onChange={setSubject}
            placeholder="a weathered fishing boat moored at dawn"
          />
          <SelectInput
            label="Style"
            htmlFor="ip-style"
            value={style}
            onChange={setStyle}
            options={IMAGE_STYLES.map((entry) => ({ value: entry.value, label: entry.label }))}
          />
          <SelectInput
            label="Lighting"
            htmlFor="ip-lighting"
            value={lighting}
            onChange={setLighting}
            options={LIGHTINGS.map((entry) => ({ value: entry.value, label: entry.label }))}
          />
          <SelectInput
            label="Composition"
            htmlFor="ip-composition"
            value={composition}
            onChange={setComposition}
            options={COMPOSITIONS.map((entry) => ({ value: entry.value, label: entry.label }))}
          />
          <SelectInput
            label="Aspect ratio"
            htmlFor="ip-aspect"
            value={aspect}
            onChange={setAspect}
            options={ASPECT_RATIOS}
          />
          <TextAreaInput
            label="Extra details"
            htmlFor="ip-details"
            value={details}
            onChange={setDetails}
            rows={3}
            placeholder={'salt-stained hull\nseagulls in the distance\nmisty horizon'}
            hint="One detail per line."
          />
          <CheckRow
            label="Add quality tags"
            htmlFor="ip-quality"
            checked={quality}
            onChange={setQuality}
          />
          <TextAreaInput
            label="Extra negatives"
            htmlFor="ip-negative"
            value={negativeExtra}
            onChange={setNegativeExtra}
            rows={2}
            placeholder={'watermark\nblurry'}
            hint="Things to keep out of the image."
          />
          <Button variant="primary" onClick={reset} icon={<RotateCcw className="h-4 w-4" aria-hidden />}>
            Reset
          </Button>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Prompt length" value={`${prompt.length} chars`} tone="blue" />
            <StatBox label="Aspect" value={aspect} tone="yellow" />
            <StatBox label="Style" value={styleMeta.label} tone="coral" />
            <StatBox label="Tags" value={prompt ? prompt.split(',').length : 0} tone="mint" />
          </StatRow>
          <MethodNote>
            The prompt is assembled from your choices as a comma-separated list, plus a matching
            negative prompt. Nothing is submitted to an image model here.
          </MethodNote>
          <div aria-live="polite" className="flex min-w-0 flex-col gap-2">
            <div>
              <div className="label">Prompt</div>
              {prompt ? (
                <pre className="output-area whitespace-pre-wrap break-words">{prompt}</pre>
              ) : (
                <p className="text-sm text-ink-400">Add a subject to build the prompt.</p>
              )}
            </div>
            <div>
              <div className="label">Negative prompt</div>
              <pre className="output-area whitespace-pre-wrap break-words">{negative}</pre>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <CopyButton value={prompt} label="Copy prompt" size="sm" />
            <DownloadButton value={prompt} filename="image-prompt.txt" label="Download .txt" size="sm" />
          </div>
        </>
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* Tool 3 — Outline Generator                                           */
/* ------------------------------------------------------------------ */

type OutlineTypeId = 'auto' | 'howto' | 'explainer' | 'benefits' | 'comparison' | 'announcement'

const OUTLINE_TYPES: { value: OutlineTypeId; label: string }[] = [
  { value: 'auto', label: 'Detect from topic' },
  { value: 'howto', label: 'How-to guide' },
  { value: 'explainer', label: 'Explainer' },
  { value: 'benefits', label: 'Benefits list' },
  { value: 'comparison', label: 'Comparison' },
  { value: 'announcement', label: 'Announcement' },
]

interface SectionTemplate {
  heading: (topic: string) => string
}

const OUTLINE_POOLS: Record<Exclude<OutlineTypeId, 'auto'>, SectionTemplate[]> = {
  howto: [
    { heading: (topic) => `Introduction: what you will achieve with ${topic}` },
    { heading: () => 'Before you start: prerequisites and tools' },
    { heading: () => 'Step 1: lay the groundwork' },
    { heading: () => 'Step 2: work through the core task' },
    { heading: () => 'Step 3: refine, test and correct' },
    { heading: () => 'Step 4: ship it and review the result' },
    { heading: () => 'Troubleshooting: common mistakes to avoid' },
    { heading: () => 'Next steps and where to go deeper' },
  ],
  explainer: [
    { heading: (topic) => `Introduction: why ${topic} matters` },
    { heading: () => 'Background: the context you need first' },
    { heading: (topic) => `How ${topic} actually works` },
    { heading: () => 'Key components and terminology' },
    { heading: () => 'A worked example' },
    { heading: () => 'Common misconceptions' },
    { heading: () => 'Trade-offs and limitations' },
    { heading: () => 'Summary and next steps' },
  ],
  benefits: [
    { heading: (topic) => `Introduction: the problem ${topic} solves` },
    { heading: () => 'The benefits, ranked by impact' },
    { heading: () => 'Benefit one in detail' },
    { heading: () => 'Benefit two in detail' },
    { heading: () => 'Who it is not for' },
    { heading: () => 'How to get the most value from it' },
    { heading: () => 'Summary' },
  ],
  comparison: [
    { heading: () => 'Introduction: what is being compared' },
    { heading: () => 'Option A: the case for it' },
    { heading: () => 'Option B: the case for it' },
    { heading: () => 'Head-to-head criteria' },
    { heading: () => 'Cost, effort and time to switch' },
    { heading: () => 'Recommendation' },
    { heading: () => 'Summary' },
  ],
  announcement: [
    { heading: () => 'The headline: what is happening' },
    { heading: () => 'Why it matters now' },
    { heading: () => 'What changes for customers' },
    { heading: () => 'What changes for the team' },
    { heading: () => 'Timeline and availability' },
    { heading: () => 'How to prepare' },
    { heading: () => 'Questions and next steps' },
  ],
}

const BULLET_PROMPTS = [
  'Open with the single idea the reader should remember about {focus}.',
  'Explain {focus} in plain language before adding any detail.',
  'Give one concrete example of {focus}.',
  'Add a number, date or comparison that makes {focus} credible.',
  "Answer the reader's first objection about {focus}.",
  'Show a before-and-after for {focus}.',
  'End the section with a one-line takeaway about {focus}.',
]

function detectOutlineType(topic: string): Exclude<OutlineTypeId, 'auto'> {
  const text = topic.toLowerCase()
  if (/\b(how to|guide|tutorial|steps|setup|install|learn)\b/.test(text)) return 'howto'
  if (/\b(vs|versus|compare|comparison|alternative|difference)\b/.test(text)) return 'comparison'
  if (/\b(benefit|benefit[s]?|why|advantages?|pros)\b/.test(text)) return 'benefits'
  if (/\b(launch|announce|announcement|release|news|update)\b/.test(text)) return 'announcement'
  return 'explainer'
}

function OutlineTool() {
  const [topic, setTopic] = useState('')
  const [type, setType] = useState<OutlineTypeId>('auto')
  const [count, setCount] = useState(6)
  const [notes, setNotes] = useState('')

  const resolvedType = type === 'auto' ? detectOutlineType(topic) : type
  const pool = OUTLINE_POOLS[resolvedType]

  const focus = useMemo(() => {
    const words = contentWordList(notes || topic)
    if (words.length === 0) return (topic.trim() || 'the topic').toLowerCase()
    const longest = words.reduce((best, word) => (word.length > best.length ? word : best), words[0])
    return longest.length >= 4 ? longest : topic.trim().toLowerCase()
  }, [notes, topic])

  const outline = useMemo(() => {
    const cleanTopic = topic.trim()
    if (!cleanTopic) return ''

    const sections: string[] = []
    const total = clamp(count, 3, 12)
    for (let index = 0; index < total; index += 1) {
      const template = pool[index % pool.length]
      const heading = template.heading(cleanTopic)
      const prompts: string[] = []
      for (let p = 0; p < 3; p += 1) {
        const templateIndex = (index * 2 + p) % BULLET_PROMPTS.length
        prompts.push(`- ${BULLET_PROMPTS[templateIndex].replace(/\{focus\}/g, focus)}`)
      }
      sections.push(`${index + 1}. ${heading}\n${prompts.join('\n')}`)
    }
    return sections.join('\n\n')
  }, [topic, count, pool, focus])

  const reset = () => {
    setTopic('')
    setType('auto')
    setCount(6)
    setNotes('')
  }

  return (
    <ToolShell
      inputTitle="Outline brief"
      outputTitle="Outline"
      inputAccent="yellow"
      outputAccent="blue"
      input={
        <>
          <TextInput
            label="Topic"
            htmlFor="ol-topic"
            value={topic}
            onChange={setTopic}
            placeholder="how to set up a home backup routine"
          />
          <SelectInput
            label="Outline type"
            htmlFor="ol-type"
            value={type}
            onChange={setType}
            options={OUTLINE_TYPES}
            hint={
              type === 'auto'
                ? `Detected from the topic: ${resolvedType}.`
                : undefined
            }
          />
          <NumberInput
            label="Number of sections"
            htmlFor="ol-count"
            value={count}
            onChange={(value) => setCount(clamp(Math.round(value) || 3, 3, 12))}
            min={3}
            max={12}
            hint="Between 3 and 12 sections."
          />
          <TextAreaInput
            label="Notes or key points"
            htmlFor="ol-notes"
            value={notes}
            onChange={setNotes}
            rows={4}
            placeholder="mention backups for photos and documents"
            hint="Used to pick the word each writing prompt is about."
          />
          <Button variant="primary" onClick={reset} icon={<RotateCcw className="h-4 w-4" aria-hidden />}>
            Reset
          </Button>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Sections" value={outline ? outline.split('\n\n').length : 0} tone="yellow" />
            <StatBox label="Type" value={resolvedType} tone="blue" />
            <StatBox label="Writing prompts" value={outline ? outline.split('\n').filter((line) => line.startsWith('- ')).length : 0} tone="coral" />
            <StatBox label="Focus word" value={focus} tone="mint" />
          </StatRow>
          <MethodNote>
            The headings come from fixed structural templates for the chosen type, and each bullet is a
            writing prompt to fill in — not generated prose.
          </MethodNote>
          <div aria-live="polite" className="min-w-0">
            {outline ? (
              <pre className="output-area max-h-[520px] overflow-auto whitespace-pre-wrap break-words">
                {outline}
              </pre>
            ) : (
              <p className="text-sm text-ink-400">Add a topic to build the outline.</p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <CopyButton value={outline} label="Copy outline" size="sm" />
            <DownloadButton value={outline} filename="outline.md" mime="text/markdown;charset=utf-8" label="Download .md" size="sm" />
          </div>
        </>
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* Tool 10 — Email Draft Generator                                      */
/* ------------------------------------------------------------------ */

type EmailToneId = 'friendly' | 'formal' | 'urgent' | 'apologetic' | 'promotional'

const EMAIL_TONES: {
  value: EmailToneId
  label: string
  subjects: string[]
  greeting: (recipient: string) => string
  opening: string
  closing: string
  signOff: string
}[] = [
  {
    value: 'friendly',
    label: 'Friendly',
    subjects: ['{purpose}', 'Quick one about {purpose}', 'A short note on {purpose}'],
    greeting: (recipient) => `Hi ${recipient || 'there'},`,
    opening: 'Hope you are doing well.',
    closing: 'Happy to talk it through if that helps.',
    signOff: 'Best,',
  },
  {
    value: 'formal',
    label: 'Formal',
    subjects: ['Regarding {purpose}', '{purpose}', 'Re: {purpose}'],
    greeting: (recipient) => `Dear ${recipient || 'Sir or Madam'},`,
    opening: 'I hope this message finds you well.',
    closing: 'Please let me know if you would like to discuss this further.',
    signOff: 'Kind regards,',
  },
  {
    value: 'urgent',
    label: 'Urgent',
    subjects: ['Action needed: {purpose}', 'Urgent: {purpose}', 'Time-sensitive: {purpose}'],
    greeting: (recipient) => `Hi ${recipient || 'there'},`,
    opening: 'This needs your attention today, so I will keep it short.',
    closing: 'Could you let me know either way by end of day?',
    signOff: 'Thanks,',
  },
  {
    value: 'apologetic',
    label: 'Apologetic',
    subjects: ['Sorry about {purpose}', 'Apologies regarding {purpose}', 'A correction on {purpose}'],
    greeting: (recipient) => `Hi ${recipient || 'there'},`,
    opening: 'I owe you an apology on this one.',
    closing: 'Again, I am sorry for the inconvenience this caused.',
    signOff: 'Apologies,',
  },
  {
    value: 'promotional',
    label: 'Promotional',
    subjects: ['{purpose} is here', 'Introducing {purpose}', 'Take a look: {purpose}'],
    greeting: (recipient) => `Hi ${recipient || 'there'},`,
    opening: 'I think you will like this one.',
    closing: 'Give it a try and let me know what you think.',
    signOff: 'Cheers,',
  },
]

function EmailTool() {
  const [purpose, setPurpose] = useState('')
  const [recipient, setRecipient] = useState('')
  const [sender, setSender] = useState('')
  const [points, setPoints] = useState('')
  const [tone, setTone] = useState<EmailToneId>('friendly')
  const [includeSubject, setIncludeSubject] = useState(true)

  const toneMeta = EMAIL_TONES.find((entry) => entry.value === tone) ?? EMAIL_TONES[0]
  const pointLines = lineList(points)

  const draft = useMemo(() => {
    const cleanPurpose = purpose.trim()
    if (!cleanPurpose) return ''
    const lowerPurpose = cleanPurpose.charAt(0).toLowerCase() + cleanPurpose.slice(1)
    const subjectTemplate = toneMeta.subjects[pointLines.length % toneMeta.subjects.length]
    const subject = subjectTemplate.replace(/\{purpose\}/g, lowerPurpose)

    const body: string[] = []
    body.push(toneMeta.opening)
    body.push('')
    body.push(`I am writing about ${lowerPurpose}.`)
    if (pointLines.length > 0) {
      body.push('')
      body.push(...pointLines.map((point) => `- ${point}`))
      body.push('')
    }
    body.push(toneMeta.closing)
    body.push('')
    body.push(toneMeta.signOff)
    body.push(sender.trim() || 'Your name')

    const header = includeSubject ? `Subject: ${subject}\n\n` : ''
    return `${header}${toneMeta.greeting(recipient.trim())}\n\n${body.join('\n')}`
  }, [purpose, recipient, sender, pointLines, toneMeta, includeSubject])

  const subject = useMemo(() => {
    if (!purpose.trim()) return ''
    const lowerPurpose = purpose.trim().charAt(0).toLowerCase() + purpose.trim().slice(1)
    const template = toneMeta.subjects[pointLines.length % toneMeta.subjects.length]
    return template.replace(/\{purpose\}/g, lowerPurpose)
  }, [purpose, pointLines, toneMeta])

  const reset = () => {
    setPurpose('')
    setRecipient('')
    setSender('')
    setPoints('')
    setTone('friendly')
    setIncludeSubject(true)
  }

  return (
    <ToolShell
      inputTitle="Email brief"
      outputTitle="Draft"
      inputAccent="coral"
      outputAccent="mint"
      input={
        <>
          <TextInput
            label="Purpose"
            htmlFor="em-purpose"
            value={purpose}
            onChange={setPurpose}
            placeholder="following up on the invoice"
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <TextInput
              label="Recipient name"
              htmlFor="em-recipient"
              value={recipient}
              onChange={setRecipient}
              placeholder="Alex"
            />
            <TextInput
              label="Your name"
              htmlFor="em-sender"
              value={sender}
              onChange={setSender}
              placeholder="Sam"
            />
          </div>
          <TextAreaInput
            label="Key points"
            htmlFor="em-points"
            value={points}
            onChange={setPoints}
            rows={5}
            placeholder={'The invoice was paid on Tuesday\nA receipt is attached\nHappy to resend it'}
            hint="One point per line — each becomes its own line in the body."
          />
          <SelectInput
            label="Tone"
            htmlFor="em-tone"
            value={tone}
            onChange={setTone}
            options={EMAIL_TONES.map((entry) => ({ value: entry.value, label: entry.label }))}
          />
          <CheckRow
            label="Include a subject line"
            htmlFor="em-subject"
            checked={includeSubject}
            onChange={setIncludeSubject}
          />
          <Button variant="primary" onClick={reset} icon={<RotateCcw className="h-4 w-4" aria-hidden />}>
            Reset
          </Button>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Tone" value={toneMeta.label} tone="coral" />
            <StatBox label="Key points" value={pointLines.length} tone="yellow" />
            <StatBox label="Words" value={draft ? draft.split(/\s+/).filter(Boolean).length : 0} tone="blue" />
            <StatBox label="Characters" value={draft.length} tone="mint" />
          </StatRow>
          <MethodNote>
            The draft is assembled from your purpose and key points using a fixed template for the
            chosen tone — subject line, greeting, body and sign-off. No model is involved, so edit
            the wording before you send it.
          </MethodNote>
          <div aria-live="polite" className="min-w-0">
            {draft ? (
              <>
                {includeSubject && (
                  <p className="mb-2 border-2 border-ink bg-accent-coral/30 px-3 py-2">
                    <span className="font-display text-xs font-bold uppercase tracking-wide">Subject</span>{' '}
                    <span className="font-mono text-sm break-words">{subject}</span>
                  </p>
                )}
                <pre className="output-area whitespace-pre-wrap break-words">{draft}</pre>
              </>
            ) : (
              <p className="text-sm text-ink-400">Describe the purpose of the email to draft it.</p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <CopyButton value={draft} label="Copy draft" size="sm" />
            <DownloadButton value={draft} filename="email-draft.txt" label="Download .txt" size="sm" />
          </div>
        </>
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* Tool 11 — Chatbot Flow Builder                                       */
/* ------------------------------------------------------------------ */

interface FlowIntent {
  intent: string
  user: string
  bot: string
}

function parseIntents(raw: string): FlowIntent[] {
  return raw
    .split(/\r\n|\r|\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => {
      const parts = line.split('|').map((part) => part.trim())
      if (parts.length >= 3) {
        return { intent: parts[0], user: parts[1], bot: parts.slice(2).join('|') }
      }
      if (parts.length === 2) {
        return { intent: parts[0], user: parts[1], bot: '' }
      }
      return { intent: line, user: '', bot: '' }
    })
}

function ChatbotFlowTool() {
  const [flowName, setFlowName] = useState('')
  const [raw, setRaw] = useState('')
  const [fallback, setFallback] = useState('Sorry, I did not catch that. Try rephrasing your question.')

  const intents = useMemo(() => parseIntents(raw), [raw])

  const script = useMemo(() => {
    if (intents.length === 0) return ''
    const lines: string[] = [`FLOW: ${flowName.trim() || 'Untitled flow'}`, '']
    intents.forEach((entry, index) => {
      lines.push(`Step ${index + 1} — Intent: ${entry.intent || '(unnamed)'}`)
      if (entry.user) lines.push(`  User: ${entry.user}`)
      if (entry.bot) lines.push(`  Bot:  ${entry.bot}`)
      lines.push('')
    })
    if (fallback.trim()) {
      lines.push('Fallback')
      lines.push('  User: anything else')
      lines.push(`  Bot:  ${fallback.trim()}`)
      lines.push('')
    }
    return lines.join('\n').trim()
  }, [intents, flowName, fallback])

  const json = useMemo(
    () =>
      JSON.stringify(
        {
          flow: flowName.trim() || 'Untitled flow',
          intents: intents.map((entry) => ({
            intent: entry.intent,
            userMessage: entry.user,
            botReply: entry.bot,
          })),
          fallback: fallback.trim(),
        },
        null,
        2,
      ),
    [intents, flowName, fallback],
  )

  const reset = () => {
    setFlowName('')
    setRaw('')
    setFallback('Sorry, I did not catch that. Try rephrasing your question.')
  }

  return (
    <ToolShell
      inputTitle="Flow definition"
      outputTitle="Conversation script"
      inputAccent="blue"
      outputAccent="yellow"
      input={
        <>
          <TextInput
            label="Flow name"
            htmlFor="cf-name"
            value={flowName}
            onChange={setFlowName}
            placeholder="Customer support"
          />
          <TextAreaInput
            label="Intents"
            htmlFor="cf-intents"
            value={raw}
            onChange={setRaw}
            rows={9}
            placeholder={'greeting | hi there | Hello! How can I help?\nbilling | where is my invoice | Your invoice is in the billing tab.\nrefund | can I get a refund | Refunds are issued within 5 days.'}
            hint="One intent per line: name | what the user says | what the bot replies."
          />
          <TextInput
            label="Fallback reply"
            htmlFor="cf-fallback"
            value={fallback}
            onChange={setFallback}
            hint="Used when nothing matches."
          />
          <Button variant="primary" onClick={reset} icon={<RotateCcw className="h-4 w-4" aria-hidden />}>
            Reset
          </Button>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Intents" value={intents.length} tone="blue" />
            <StatBox label="Steps" value={intents.length + (fallback.trim() ? 1 : 0)} tone="yellow" />
            <StatBox label="Lines" value={script ? script.split('\n').length : 0} tone="coral" />
            <StatBox label="JSON size" value={`${json.length} chars`} tone="mint" />
          </StatRow>
          <MethodNote>
            The script and the JSON both come straight from the lines you wrote. Nothing is inferred
            or rephrased — edit the intents to change the flow.
          </MethodNote>
          <div aria-live="polite" className="min-w-0">
            {script ? (
              <pre className="output-area max-h-[520px] overflow-auto whitespace-pre-wrap break-words">
                {script}
              </pre>
            ) : (
              <p className="text-sm text-ink-400">Add at least one intent to build the flow.</p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <CopyButton value={script} label="Copy script" size="sm" />
            <CopyButton value={json} label="Copy JSON" size="sm" />
            <DownloadButton value={json} filename="chatbot-flow.json" mime="application/json;charset=utf-8" label="Download .json" size="sm" />
          </div>
        </>
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* Tool 12 — Persona Generator                                           */
/* ------------------------------------------------------------------ */

function PersonaTool() {
  const [name, setName] = useState('')
  const [role, setRole] = useState('')
  const [context, setContext] = useState('')
  const [goals, setGoals] = useState('')
  const [traits, setTraits] = useState('')
  const [objections, setObjections] = useState('')

  const goalLines = lineList(goals)
  const traitList = lineList(traits).flatMap((entry) => entry.split(',')).map((entry) => entry.trim()).filter(Boolean)
  const objectionLines = lineList(objections)

  const card = useMemo(() => {
    const personaName = name.trim() || 'Unnamed persona'
    if (!name.trim() && !role.trim() && goalLines.length === 0 && traitList.length === 0) return ''

    const primaryGoal = goalLines[0] ?? 'get more done with less effort'
    const topTrait = traitList[0] ?? 'pragmatic'
    const topObjection = objectionLines[0] ?? 'this is another tool that will not be adopted'

    const sections: string[] = []
    sections.push(`# ${personaName}`)
    sections.push('')
    sections.push(`**Role:** ${role.trim() || 'unspecified role'}`)
    if (context.trim()) {
      sections.push('')
      sections.push(`**Context:** ${context.trim()}`)
    }
    sections.push('')
    sections.push('## Snapshot')
    sections.push('')
    sections.push(`- ${personaName} is ${topTrait} and works on ${role.trim() || 'their area'}.`)
    sections.push(`- They care most about ${primaryGoal}.`)
    sections.push(`- They are likely to push back with: "${topObjection}".`)
    sections.push('')
    sections.push('## Goals')
    sections.push('')
    if (goalLines.length > 0) {
      sections.push(...goalLines.map((goal) => `- ${goal}`))
    } else {
      sections.push('- (add goals on the left)')
    }
    sections.push('')
    sections.push('## Traits')
    sections.push('')
    sections.push(traitList.length > 0 ? traitList.map((trait) => `- ${trait}`).join('\n') : '- (add traits on the left)')
    sections.push('')
    sections.push('## Objections')
    sections.push('')
    if (objectionLines.length > 0) {
      sections.push(...objectionLines.map((objection) => `- ${objection}`))
    } else {
      sections.push('- (add objections on the left)')
    }
    sections.push('')
    sections.push('## How they would describe it')
    sections.push('')
    sections.push(
      `"I need it to help me ${primaryGoal}. If it does that without making my day harder, I will keep using it."`,
    )
    sections.push('')
    sections.push('## In their words')
    sections.push('')
    sections.push(
      `"Works well when it stays out of my way. The thing I would push on is ${topObjection}."`,
    )

    return sections.join('\n')
  }, [name, role, context, goalLines, traitList, objectionLines])

  const reset = () => {
    setName('')
    setRole('')
    setContext('')
    setGoals('')
    setTraits('')
    setObjections('')
  }

  return (
    <ToolShell
      inputTitle="Persona inputs"
      outputTitle="Persona card"
      inputAccent="mint"
      outputAccent="yellow"
      input={
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <TextInput
              label="Name"
              htmlFor="pn-name"
              value={name}
              onChange={setName}
              placeholder="Dana the Ops Manager"
            />
            <TextInput
              label="Role"
              htmlFor="pn-role"
              value={role}
              onChange={setRole}
              placeholder="Operations manager at a 30-person agency"
            />
          </div>
          <TextInput
            label="Context"
            htmlFor="pn-context"
            value={context}
            onChange={setContext}
            placeholder="Has used three reporting tools in two years and gave up on all of them."
            hint="A short background line for the card."
          />
          <TextAreaInput
            label="Goals"
            htmlFor="pn-goals"
            value={goals}
            onChange={setGoals}
            rows={4}
            placeholder={'Produce a weekly report in under an hour\nStop chasing status updates by email'}
            hint="One goal per line."
          />
          <TextAreaInput
            label="Traits"
            htmlFor="pn-traits"
            value={traits}
            onChange={setTraits}
            rows={3}
            placeholder="sceptical, time-poor, spreadsheet-native"
            hint="Comma separated."
          />
          <TextAreaInput
            label="Objections"
            htmlFor="pn-objections"
            value={objections}
            onChange={setObjections}
            rows={4}
            placeholder={'Another tool to learn\nNobody will update the data'}
            hint="One objection per line."
          />
          <Button variant="primary" onClick={reset} icon={<RotateCcw className="h-4 w-4" aria-hidden />}>
            Reset
          </Button>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Goals" value={goalLines.length} tone="yellow" />
            <StatBox label="Traits" value={traitList.length} tone="blue" />
            <StatBox label="Objections" value={objectionLines.length} tone="coral" />
            <StatBox label="Sections" value={card ? card.split('\n## ').length : 0} tone="mint" />
          </StatRow>
          <MethodNote>
            The card is assembled from the details you gave, using fixed wording for the snapshot and
            the quoted lines. Nothing is invented about the persona.
          </MethodNote>
          <div aria-live="polite" className="min-w-0">
            {card ? (
              <pre className="output-area max-h-[520px] overflow-auto whitespace-pre-wrap break-words">
                {card}
              </pre>
            ) : (
              <p className="text-sm text-ink-400">Add a name, role, goal or trait to build the card.</p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <CopyButton value={card} label="Copy card" size="sm" />
            <DownloadButton value={card} filename="persona.md" mime="text/markdown;charset=utf-8" label="Download .md" size="sm" />
          </div>
        </>
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* Tool 15 — Script Generator                                            */
/* ------------------------------------------------------------------ */

type ScriptToneId = 'conversational' | 'formal' | 'energetic' | 'calm'

const SCRIPT_TONES: { value: ScriptToneId; label: string; intro: string[]; outro: string[] }[] = [
  {
    value: 'conversational',
    label: 'Conversational',
    intro: [
      'Hi, and welcome — we are going to spend a few minutes on {topic}.',
      'I will keep this short and practical, and skip anything that does not help.',
      'If you have done this before, some of it will look familiar.',
      'If not, that is completely fine, because we start from the beginning.',
      'By the end you will have something you can actually use.',
    ],
    outro: [
      'That is {topic} in a nutshell, and that is genuinely all you need to begin.',
      'The single thing worth remembering is to start small and keep it simple.',
      'Write your version down somewhere you will actually find it again.',
      'Then give it a fixed slot in your week so it happens on its own.',
      'Thanks for spending a few minutes with me — go and try it today.',
    ],
  },
  {
    value: 'formal',
    label: 'Formal',
    intro: [
      'Good morning, and thank you for joining this briefing on {topic}.',
      'The aim is to explain the material clearly, and in the order that is most useful.',
      'Please let me know if anything needs to be slowed down or repeated.',
      'The outline is short, and each section builds directly on the one before it.',
      'By the end you should have a practical understanding of the subject.',
    ],
    outro: [
      'That concludes the briefing on {topic}.',
      'The summary notes are available alongside this recording, for your reference.',
      'Please review the written version and note any questions it raises.',
      'The next step is to apply this to one real example of your own.',
      'Thank you for your time and attention today.',
    ],
  },
  {
    value: 'energetic',
    label: 'Energetic',
    intro: [
      'Hey everyone — ready for this?',
      'We are diving straight into {topic}, no long preamble.',
      'Everything here is stuff you can use today, not next quarter.',
      'Stick with me, it gets good about a minute in.',
      'By the end you will know exactly what to do next.',
    ],
    outro: [
      'That is {topic}, and that is the whole story.',
      'You have everything you need to start, so go and start.',
      'The only thing left is doing it once, badly, and improving from there.',
      'Try it today — even a rough first run beats a perfect plan.',
      'See you next time.',
    ],
  },
  {
    value: 'calm',
    label: 'Calm',
    intro: [
      'Hello, and thanks for being here.',
      'We are going to take a quiet, unhurried look at {topic}.',
      'There is no rush, and nothing here needs any special equipment.',
      'We will go one step at a time, and stop whenever you need to.',
      'By the end, the whole thing should feel quite ordinary.',
    ],
    outro: [
      'That is all there is to say about {topic} for now.',
      'Nothing about it needs to happen all at once.',
      'Come back to it whenever you like, and take it at your own pace.',
      'If one part did not land, that is worth revisiting later.',
      'Thank you for listening, and take care.',
    ],
  },
]

const SCRIPT_SEGMENT_TITLES = [
  'What {topic} actually is',
  'Why {topic} matters',
  'How {topic} works',
  'Getting started with {topic}',
  'Where people go wrong',
  'Tips worth remembering',
  'Questions people ask',
  'Where to go next',
]

/**
 * The sentence pool for body segments, grouped by theme so the order of the
 * pool matches the order of the segment titles.
 */
const SCRIPT_BODY_TEMPLATES = [
  // What it is
  '{Topic} is simply a way of handling one specific job, and the moment you see the steps it stops being mysterious.',
  'At its core, {topic} turns a pile of small decisions into a single routine you can repeat.',
  'You will meet {topic} in lots of places, but the underlying idea is always the same shape.',
  'Think of {topic} as a set of decisions you make once and reuse, rather than something you rediscover every time.',
  'None of this is complicated in principle — the difficulty lives entirely in the doing.',
  'The vocabulary around {topic} sounds heavier than it is, and most of it disappears after the first attempt.',
  'Once the shape of {topic} is familiar, it stops being a topic and becomes a habit.',
  // Why it matters
  'Most of the value of {topic} comes from what you stop having to think about.',
  'People rarely take up {topic} because it is exciting; they take it up because it removes a recurring irritation.',
  'The cost of not doing {topic} properly is usually paid in small, repeated losses.',
  'Time spent on {topic} comes back every single week, which is why it compounds so quickly.',
  'If {topic} only saves a few minutes a day, it is still worth doing — it just takes a month to notice.',
  'The strongest argument for {topic} is what happens on the day you do not do it.',
  'Once {topic} is in place, everything you build on top of it gets easier.',
  // How it works
  'The mechanics are simple: gather the inputs, apply a rule, and store the result.',
  'Underneath, {topic} is a loop — you set it up, it runs, and it tells you what it found.',
  'Each part of {topic} does exactly one job, and the whole thing only works when those jobs line up.',
  'Most of the fiddly work in {topic} sits in the boundaries, not in the middle.',
  'Once you can describe what goes in and what comes out, {topic} stops being mysterious.',
  'Everything in {topic} is reversible, so it is safe to try before you are certain.',
  'The more you watch it working, the more obvious the design behind it becomes.',
  // Getting started
  'Start with the smallest version that could possibly be useful, and make that work.',
  'Write down what you want to happen at the end before you touch a single setting.',
  'Do the first run by hand, so that you know what a correct result actually looks like.',
  'Keep a note of the settings you used, because you will want them again next time.',
  'Do one part properly before you add a second part.',
  'Give it a fixed slot in your routine so it happens without you having to remember.',
  'Expect the first attempt to look messy, and treat that as information rather than failure.',
  // Where people go wrong
  'The most common mistake is trying to cover every case before the simple case works.',
  'Skipping the small decisions is what makes {topic} fragile later on.',
  'People usually change too many things at once, and then cannot tell which change helped.',
  'Skipping the setup because it seemed obvious is how {topic} usually goes wrong.',
  'Leaving the first working version behind is a surprisingly common mistake.',
  'If you cannot explain what a setting does, it is probably not doing anything for you.',
  'The most expensive mistake is not checking the result until it already matters.',
  // Tips worth remembering
  'Write the result down somewhere you will actually look.',
  'Prefer the boring option when both options work — boring options are easier to debug.',
  'Do the boring parts on a schedule so the interesting parts stay interesting.',
  'Keep a short list of what went wrong, and add to it every single time.',
  'If you have to remember a step every time, the step is in the wrong place.',
  'Check the output against a known-good example once a month.',
  'Small improvements you actually keep beat large ones you quietly abandon.',
  // Questions people ask
  'How long does it take to get comfortable? Most people are productive within an hour or two.',
  'Does it need any special equipment? Almost certainly not.',
  'What happens if you get it wrong? You correct it, which is exactly why you start small.',
  'Can you undo it? Yes, and that is worth confirming before you rely on it.',
  'Does it work offline? The tools here run entirely in your browser, so they do.',
  'Is it worth the effort? It depends entirely on how often you will do it.',
  'What if I only need it occasionally? Then keep it manual and revisit it later.',
  // Where to go next
  'The next step is to write down your own version of this, in your own words.',
  'Take what worked here and adapt it, rather than copying it exactly.',
  'Set a date to look at it again, and note what you would change.',
  'Share the written version with someone who will use it — they will spot what you cannot.',
  'Automate the part that annoyed you most, and leave the rest alone.',
  'Keep the notes somewhere you can find them without any effort.',
  'That is the whole of it, and it is enough to get going.',
]

const SCRIPT_FILLERS = [
  'Let me pause there for a second.',
  'Take a moment to think about that.',
  'That is worth repeating slowly.',
  'Have a look at that again.',
  'That covers the main idea.',
  'Keep that in mind for later.',
  'Here is the part that trips people up.',
  'Give that a second of thought.',
  'This is where the effort usually goes.',
  'Let us look at it from the other side.',
  'That is the point worth taking away.',
  'It sounds obvious once it is said out loud.',
  'I will come back to that in a moment.',
  'Notice how small each of those steps is.',
  'Say that again in your own words.',
]

function countWords(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).length : 0
}

/**
 * Fill a slot with sentences that fit it.
 *
 * Sentences that would push the segment past its word target are skipped
 * rather than trimmed, so the script always reads as whole sentences.
 */
function fillWithSentences(candidates: string[], target: number): string[] {
  const picked: string[] = []
  let count = 0
  for (const sentence of candidates) {
    const words = countWords(sentence)
    if (picked.length === 0) {
      picked.push(sentence)
      count += words
      continue
    }
    if (count + words > target * 1.1) continue
    picked.push(sentence)
    count += words
  }
  return picked
}

/** Top a slot up with transitional lines when the sentence pool runs short. */
function topUpWithFillers(sentences: string[], target: number, offset: number): string[] {
  const result = [...sentences]
  let count = countWords(result.join(' '))
  let guard = 0
  // Only pad when the gap is worth a sentence of its own.
  while (target - count >= 6 && guard < 40) {
    result.push(SCRIPT_FILLERS[(offset + guard) % SCRIPT_FILLERS.length])
    count = countWords(result.join(' '))
    guard += 1
  }
  return result
}

interface ScriptSegment {
  title: string
  seconds: number
  words: number
  lines: string[]
}

function ScriptTool() {
  const [topic, setTopic] = useState('')
  const [duration, setDuration] = useState(3)
  const [segments, setSegments] = useState(3)
  const [wordsPerMinute, setWordsPerMinute] = useState(150)
  const [tone, setTone] = useState<ScriptToneId>('conversational')

  const toneMeta = SCRIPT_TONES.find((entry) => entry.value === tone) ?? SCRIPT_TONES[0]

  const script = useMemo(() => {
    const cleanTopic = topic.trim()
    if (!cleanTopic) return { segments: [] as ScriptSegment[], total: 0 }

    const totalSeconds = Math.max(30, Math.round(duration * 60))
    const bodyCount = clamp(Math.round(segments), 1, 8)
    const wpm = clamp(Math.round(wordsPerMinute), 80, 300)

    // Split the budget: 15% intro, 15% outro, the rest across body segments.
    const introSeconds = Math.max(5, Math.round(totalSeconds * 0.15))
    const outroSeconds = Math.max(5, Math.round(totalSeconds * 0.15))
    let bodyBudget = totalSeconds - introSeconds - outroSeconds
    if (bodyBudget < bodyCount) {
      bodyBudget = bodyCount
    }
    const perSegment = Math.floor(bodyBudget / bodyCount)
    const bodySeconds: number[] = []
    let remainder = bodyBudget - perSegment * bodyCount
    for (let index = 0; index < bodyCount; index += 1) {
      const extra = remainder > 0 ? 1 : 0
      remainder -= extra
      bodySeconds.push(perSegment + extra)
    }

    const makeSegment = (
      title: string,
      seconds: number,
      sentences: string[],
      fillerOffset: number,
    ): ScriptSegment => {
      const targetWords = Math.round((seconds / 60) * wpm)
      const fitted = fillWithSentences(sentences, targetWords)
      const filled = topUpWithFillers(fitted, targetWords, fillerOffset)
      const words = countWords(filled.join(' '))
      return { title, seconds, words, lines: filled }
    }

    const introSentences = toneMeta.intro.map((line) => line.replace(/\{topic\}/g, cleanTopic))
    const intro = makeSegment('Introduction', introSeconds, introSentences, 0)

    // The body pool is walked once, in order, so no sentence is used twice
    // until the whole pool has been spoken.
    const pool = SCRIPT_BODY_TEMPLATES.map((template) =>
      template
        .replace(/\{topic\}/g, cleanTopic)
        .replace(/\{Topic\}/g, cleanTopic)
        .replace(/^(\w)/, (first) => first.toUpperCase()),
    )
    let cursor = 0

    const bodyTitles = SCRIPT_SEGMENT_TITLES.slice(0, bodyCount)
    const body: ScriptSegment[] = bodyTitles.map((rawTitle, index) => {
      const title = rawTitle.replace(/\{topic\}/g, cleanTopic)
      const targetWords = Math.round((bodySeconds[index] / 60) * wpm)
      const picked: string[] = []
      let count = 0
      let scanned = 0
      // Each segment looks at a bounded window of the pool, so a segment that
      // cannot be filled does not swallow the sentences the next one needs.
      while (count < targetWords && scanned < 30) {
        const sentence = pool[cursor % pool.length]
        cursor += 1
        scanned += 1
        const words = countWords(sentence)
        if (picked.length > 0 && count + words > targetWords * 1.1) continue
        picked.push(sentence)
        count += words
      }
      const filled = topUpWithFillers(picked, targetWords, index * 3)
      return {
        title,
        seconds: bodySeconds[index],
        words: countWords(filled.join(' ')),
        lines: filled,
      }
    })

    const outroSentences = toneMeta.outro.map((line) => line.replace(/\{topic\}/g, cleanTopic))
    const outro = makeSegment('Outro', outroSeconds, outroSentences, 7)

    return { segments: [intro, ...body, outro], total: totalSeconds }
  }, [topic, duration, segments, wordsPerMinute, toneMeta])

  const allocatedTotal = script.segments.reduce((sum, segment) => sum + segment.seconds, 0)
  const wordTotal = script.segments.reduce((sum, segment) => sum + segment.words, 0)

  const scriptText = useMemo(
    () =>
      script.segments
        .map((segment) => {
          const head = `[${segment.title}] — ${formatDuration(segment.seconds)} (${segment.words} words)`
          return `${head}\n${segment.lines.join(' ')}`
        })
        .join('\n\n'),
    [script.segments],
  )

  const reset = () => {
    setTopic('')
    setDuration(3)
    setSegments(3)
    setWordsPerMinute(150)
    setTone('conversational')
  }

  return (
    <ToolShell
      inputTitle="Script brief"
      outputTitle="Timed script"
      inputAccent="yellow"
      outputAccent="coral"
      input={
        <>
          <TextInput
            label="Topic"
            htmlFor="sc-topic"
            value={topic}
            onChange={setTopic}
            placeholder="setting up a backup routine"
          />
          <NumberInput
            label="Target duration (minutes)"
            htmlFor="sc-duration"
            value={duration}
            onChange={(value) => setDuration(clamp(Math.round(value) || 1, 1, 60))}
            min={1}
            max={60}
          />
          <NumberInput
            label="Body segments"
            htmlFor="sc-segments"
            value={segments}
            onChange={(value) => setSegments(clamp(Math.round(value) || 1, 1, 8))}
            min={1}
            max={8}
            hint="Plus an introduction and an outro."
          />
          <NumberInput
            label="Speaking pace (words per minute)"
            htmlFor="sc-wpm"
            value={wordsPerMinute}
            onChange={(value) => setWordsPerMinute(clamp(Math.round(value) || 150, 80, 300))}
            min={80}
            max={300}
          />
          <SelectInput
            label="Tone"
            htmlFor="sc-tone"
            value={tone}
            onChange={setTone}
            options={SCRIPT_TONES.map((entry) => ({ value: entry.value, label: entry.label }))}
          />
          <Button variant="primary" onClick={reset} icon={<RotateCcw className="h-4 w-4" aria-hidden />}>
            Reset
          </Button>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Total time" value={formatDuration(allocatedTotal)} tone="yellow" />
            <StatBox label="Target" value={formatDuration(script.total)} tone="blue" />
            <StatBox label="Segments" value={script.segments.length} tone="coral" />
            <StatBox label="Words" value={wordTotal} tone="mint" hint={`at ${wordsPerMinute} wpm`} />
          </StatRow>
          <MethodNote>
            The target duration is split into whole-second slots that add up exactly to the total
            you asked for. Each slot is then filled with sentences sized to that slot at your chosen
            speaking pace, so the timings stay honest. The sentences come from a fixed library, so
            rewrite them in your own voice before you record.
          </MethodNote>
          <div aria-live="polite" className="min-w-0">
            {script.segments.length === 0 ? (
              <p className="text-sm text-ink-400">Add a topic to write the script.</p>
            ) : (
              <div className="flex flex-col gap-3">
                {script.segments.map((segment) => (
                  <div key={segment.title} className="border-2 border-ink bg-card">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-ink bg-accent-coral px-3 py-1.5">
                      <span className="font-display text-xs font-bold uppercase tracking-wide">
                        {segment.title}
                      </span>
                      <span className="font-mono text-[11px]">
                        {formatDuration(segment.seconds)} · {segment.words} words
                      </span>
                    </div>
                    <p className="px-3 py-2 text-sm break-words">{segment.lines.join(' ')}</p>
                  </div>
                ))}
                <p className="border-2 border-ink bg-accent-yellow/40 px-3 py-2 font-mono text-xs">
                  Total: {formatDuration(allocatedTotal)} across {script.segments.length} segments
                  {allocatedTotal === script.total ? ' — matches the target.' : ''}
                </p>
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <CopyButton value={scriptText} label="Copy script" size="sm" />
            <DownloadButton value={scriptText} filename="script.txt" label="Download .txt" size="sm" />
          </div>
        </>
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* Router                                                              */
/* ------------------------------------------------------------------ */

export default function AiPromptingTool({ tool }: ToolComponentProps) {
  switch (tool.id) {
    case 'ai-prompt-builder':
      return <PromptBuilderTool />
    case 'ai-image-prompt':
      return <ImagePromptTool />
    case 'ai-outline-generator':
      return <OutlineTool />
    case 'ai-email-generator':
      return <EmailTool />
    case 'ai-chatbot-flow':
      return <ChatbotFlowTool />
    case 'ai-persona-generator':
      return <PersonaTool />
    case 'ai-script-generator':
      return <ScriptTool />
    default:
      return null
  }
}

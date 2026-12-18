/**
 * The resume model and the text it turns into.
 *
 * Everything here is plain string work, so the same functions produce the
 * Markdown, the HTML and the plain-text versions of a resume and the report
 * that goes with it.
 */

export interface ResumeContact {
  name: string
  headline: string
  email: string
  phone: string
  location: string
  website: string
  linkedin: string
}

export interface ResumeExperience {
  id: string
  role: string
  company: string
  location: string
  start: string
  end: string
  /** One bullet per line. */
  bullets: string
}

export interface ResumeEducation {
  id: string
  qualification: string
  school: string
  year: string
  detail: string
}

export interface ResumeData {
  contact: ResumeContact
  summary: string
  experience: ResumeExperience[]
  education: ResumeEducation[]
  /** Skills, one per line or separated by commas. */
  skills: string
  languages: string
}

export const EMPTY_RESUME: ResumeData = {
  contact: {
    name: '',
    headline: '',
    email: '',
    phone: '',
    location: '',
    website: '',
    linkedin: '',
  },
  summary: '',
  experience: [],
  education: [],
  skills: '',
  languages: '',
}

/** Split a skills field into a clean list. */
export function splitList(value: string): string[] {
  return value
    .split(/[\n,]/)
    .map((entry) => entry.trim())
    .filter(Boolean)
}

/** The bullet points of an experience entry. */
export function bulletLines(entry: ResumeExperience): string[] {
  return entry.bullets
    .split('\n')
    .map((line) => line.replace(/^[-•*]\s*/, '').trim())
    .filter(Boolean)
}

/** Escape a string for HTML. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/* ------------------------------------------------------------------ */
/* The three output formats                                            */
/* ------------------------------------------------------------------ */

/** The contact line, joined with a middot. */
function contactLine(contact: ResumeContact): string {
  return [contact.email, contact.phone, contact.location, contact.website, contact.linkedin]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(' · ')
}

/** The resume as Markdown. */
export function resumeToMarkdown(data: ResumeData): string {
  const lines: string[] = []
  const { contact } = data

  if (contact.name.trim()) lines.push(`# ${contact.name.trim()}`)
  if (contact.headline.trim()) lines.push(`**${contact.headline.trim()}**`)
  const contactText = contactLine(contact)
  if (contactText) lines.push(contactText)

  if (data.summary.trim()) {
    lines.push('', '## Summary', '', data.summary.trim())
  }

  const experience = data.experience.filter(
    (entry) => entry.role.trim() || entry.company.trim() || bulletLines(entry).length > 0,
  )
  if (experience.length > 0) {
    lines.push('', '## Experience')
    for (const entry of experience) {
      const title = [entry.role.trim(), entry.company.trim()].filter(Boolean).join(' — ')
      lines.push('', `### ${title || 'Role'}`)
      const period = [entry.start.trim(), entry.end.trim()].filter(Boolean).join(' to ')
      const meta = [entry.location.trim(), period].filter(Boolean).join(' · ')
      if (meta) lines.push('', `*${meta}*`)
      const bullets = bulletLines(entry)
      if (bullets.length > 0) {
        lines.push('')
        for (const bullet of bullets) lines.push(`- ${bullet}`)
      }
    }
  }

  const education = data.education.filter(
    (entry) => entry.qualification.trim() || entry.school.trim() || entry.detail.trim(),
  )
  if (education.length > 0) {
    lines.push('', '## Education')
    for (const entry of education) {
      const title = [entry.qualification.trim(), entry.school.trim()].filter(Boolean).join(' — ')
      lines.push('', `### ${title || 'Qualification'}`)
      const meta = [entry.year.trim(), entry.detail.trim()].filter(Boolean).join(' · ')
      if (meta) lines.push('', `*${meta}*`)
    }
  }

  const skills = splitList(data.skills)
  if (skills.length > 0) {
    lines.push('', '## Skills', '', skills.join(', '))
  }

  const languages = splitList(data.languages)
  if (languages.length > 0) {
    lines.push('', '## Languages', '', languages.join(', '))
  }

  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()
}

/** The resume as plain text. */
export function resumeToPlainText(data: ResumeData): string {
  return resumeToMarkdown(data)
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\*(.+?)\*/g, '$1')
    .replace(/^-\s+/gm, '• ')
}

/** The resume as a print-ready HTML document. */
export function resumeToHtml(data: ResumeData): string {
  const { contact } = data
  const parts: string[] = []

  parts.push('<header class="head">')
  parts.push(`<h1>${escapeHtml(contact.name.trim() || 'Your name')}</h1>`)
  if (contact.headline.trim()) parts.push(`<p class="headline">${escapeHtml(contact.headline.trim())}</p>`)
  const contactText = contactLine(contact)
  if (contactText) parts.push(`<p class="contact">${escapeHtml(contactText)}</p>`)
  parts.push('</header>')

  if (data.summary.trim()) {
    parts.push('<section><h2>Summary</h2>')
    parts.push(`<p>${escapeHtml(data.summary.trim())}</p></section>`)
  }

  const experience = data.experience.filter(
    (entry) => entry.role.trim() || entry.company.trim() || bulletLines(entry).length > 0,
  )
  if (experience.length > 0) {
    parts.push('<section><h2>Experience</h2>')
    for (const entry of experience) {
      parts.push('<article>')
      parts.push('<div class="row"><span class="left">')
      parts.push(
        `<strong>${escapeHtml([entry.role.trim(), entry.company.trim()].filter(Boolean).join(' — ') || 'Role')}</strong>`,
      )
      parts.push('</span><span class="right">')
      const period = [entry.start.trim(), entry.end.trim()].filter(Boolean).join(' – ')
      const meta = [entry.location.trim(), period].filter(Boolean).join(' · ')
      parts.push(`${escapeHtml(meta)}`)
      parts.push('</span></div>')
      const bullets = bulletLines(entry)
      if (bullets.length > 0) {
        parts.push('<ul>')
        for (const bullet of bullets) parts.push(`<li>${escapeHtml(bullet)}</li>`)
        parts.push('</ul>')
      }
      parts.push('</article>')
    }
    parts.push('</section>')
  }

  const education = data.education.filter(
    (entry) => entry.qualification.trim() || entry.school.trim() || entry.detail.trim(),
  )
  if (education.length > 0) {
    parts.push('<section><h2>Education</h2>')
    for (const entry of education) {
      parts.push('<article>')
      parts.push('<div class="row"><span class="left">')
      parts.push(
        `<strong>${escapeHtml(
          [entry.qualification.trim(), entry.school.trim()].filter(Boolean).join(' — ') || 'Qualification',
        )}</strong>`,
      )
      parts.push('</span><span class="right">')
      parts.push(
        `${escapeHtml([entry.year.trim(), entry.detail.trim()].filter(Boolean).join(' · '))}`,
      )
      parts.push('</span></div>')
      parts.push('</article>')
    }
    parts.push('</section>')
  }

  const skills = splitList(data.skills)
  if (skills.length > 0) {
    parts.push('<section><h2>Skills</h2>')
    parts.push(`<p>${escapeHtml(skills.join(' · '))}</p></section>`)
  }

  const languages = splitList(data.languages)
  if (languages.length > 0) {
    parts.push('<section><h2>Languages</h2>')
    parts.push(`<p>${escapeHtml(languages.join(' · '))}</p></section>`)
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(contact.name.trim() || 'Resume')}</title>
<style>
  @page { size: A4; margin: 16mm 15mm; }
  * { box-sizing: border-box; }
  body { font-family: Calibri, "Helvetica Neue", Arial, sans-serif; font-size: 11pt; line-height: 1.45; color: #171717; margin: 0; padding: 24px; max-width: 210mm; background: #fff; }
  .head { border-bottom: 2px solid #171717; padding-bottom: 8px; margin-bottom: 14px; }
  h1 { font-size: 22pt; margin: 0 0 2px; letter-spacing: -0.01em; }
  .headline { font-size: 12pt; margin: 0 0 4px; font-weight: 600; }
  .contact { font-size: 10pt; margin: 0; color: #444; }
  h2 { font-size: 11pt; text-transform: uppercase; letter-spacing: 0.09em; border-bottom: 1px solid #999; margin: 16px 0 6px; padding-bottom: 2px; }
  h3 { font-size: 11pt; margin: 8px 0 0; }
  p { margin: 0 0 6px; }
  .row { display: flex; justify-content: space-between; gap: 12px; align-items: baseline; }
  .right { font-size: 10pt; color: #555; text-align: right; }
  ul { margin: 3px 0 8px; padding-left: 18px; }
  li { margin: 0 0 2px; }
  article { margin-bottom: 8px; }
  @media print { body { padding: 0; } }
</style>
</head>
<body>
${parts.join('\n')}
</body>
</html>`
}

/* ------------------------------------------------------------------ */
/* The report                                                          */
/* ------------------------------------------------------------------ */

/** Words that carry no meaning when comparing a resume to a job description. */
const STOP_WORDS = new Set([
  'the','and','for','with','that','this','from','have','has','had','are','was','were','will','would',
  'should','could','can','you','your','our','their','they','them','his','her','its','all','any','but',
  'not','are','who','what','when','where','which','while','into','than','then','there','these','those',
  'been','being','being','such','own','same','also','about','after','before','because','both','each',
  'more','most','other','some','only','over','under','again','further','once','here','out','off',
  'over','very','just','now','only','role','work','working','team','teams','job','jobs','company',
  'companies','year','years','including','include','includes','such','well','able','strong','good',
  'new','using','use','used','across','within','help','helps','join','joining','please','apply',
  'applicant','candidates','candidate','position','opportunity','environment','business','people',
  'person','time','times','need','needs','like','want','looking','looking','sure','ensure','ensuring',
  'we','our','us','me','my','i','he','she','his','hers','them','theirs','am','is','be','been','being',
  'do','does','did','doing','have','has','had','having','will','shall','may','might','must','one','two',
])

/** Verbs that usually open a strong resume bullet. */
const ACTION_VERBS = new Set([
  'accelerated','achieved','administered','analysed','analyzed','authored','automated','built','boosted',
  'budgeted','built','captured','centralised','centralized','championed','coached','collaborated',
  'consolidated','constructed','converted','coordinated','created','cut','decreased','delivered','designed',
  'developed','devised','diagnosed','directed','drove','earned','eliminated','enabled','engineered',
  'enhanced','established','evaluated','executed','expanded','expedited','facilitated','forecast',
  'formulated','founded','generated','grew','guided','halved','headed','identified','implemented',
  'improved','increased','influenced','initiated','instituted','introduced','launched','led','levelled',
  'leveled','maintained','managed','marketed','maximised','maximized','measured','mentored','migrated',
  'minimised','minimized','modernised','modernized','negotiated','operated','optimised','optimized',
  'orchestrated','organised','organized','overhauled','oversaw','performed','pioneered','planned',
  'prepared','presented','prioritised','prioritized','produced','programmed','projected','promoted',
  'prototyped','published','raised','rebuilt','received','recorded','reduced','refactored','relaunched',
  'replaced','reported','researched','resolved','restructured','revamped','reviewed','revised','saved',
  'scaled','secured','shaped','shipped','simplified','solved','spearheaded','standardised','standardized',
  'streamlined','strengthened','supervised','supported','surpassed','surveyed','sustained','trained',
  'transformed','translated','tripled','unified','upgraded','validated','won','wrote','reviewed',
])

/** The result of checking a resume against a job description. */
export interface ResumeAnalysis {
  /** Words in the resume. */
  wordCount: number
  /** Characters in the resume, including spaces. */
  characterCount: number
  /** How many bullet points the resume has. */
  bulletCount: number
  /** Pages the resume would take, at roughly 450 words a page. */
  estimatedPages: number
  /** The sections a resume usually needs. */
  missingSections: string[]
  /** Words from the job description that appear in the resume. */
  matchedKeywords: string[]
  /** Words from the job description that do not appear in the resume. */
  missingKeywords: string[]
  /** How many bullets start with an action verb. */
  bulletsWithVerb: number
  /** The bullets that do not start with a verb. */
  bulletsWithoutVerb: string[]
}

/** The words of a job description that are worth looking for. */
export function jobKeywords(jobDescription: string): string[] {
  const words = jobDescription.toLowerCase().match(/[a-z][a-z+#.-]{2,}/g) ?? []
  const seen = new Set<string>()
  for (const word of words) {
    const clean = word.replace(/[.-]+$/, '')
    if (clean.length < 3) continue
    if (STOP_WORDS.has(clean)) continue
    seen.add(clean)
  }
  return [...seen]
}

/** Check a resume against a job description and report what is missing. */
export function analyseResume(data: ResumeData, jobDescription = ''): ResumeAnalysis {
  const plain = resumeToPlainText(data)
  const wordCount = (plain.match(/[\p{L}\p{N}][\p{L}\p{N}'’\-]*/gu) ?? []).length

  const bullets = data.experience.flatMap(bulletLines)
  const bulletsWithVerb = bullets.filter((bullet) => {
    const first = bullet.toLowerCase().match(/^[a-z]+/)?.[0] ?? ''
    return ACTION_VERBS.has(first)
  })
  const bulletsWithoutVerb = bullets.filter((bullet) => {
    const first = bullet.toLowerCase().match(/^[a-z]+/)?.[0] ?? ''
    return !ACTION_VERBS.has(first)
  })

  const missingSections: string[] = []
  if (!data.contact.name.trim()) missingSections.push('name')
  if (!data.contact.email.trim() && !data.contact.phone.trim()) missingSections.push('contact details')
  if (!data.summary.trim()) missingSections.push('summary')
  if (!data.experience.some((entry) => entry.role.trim() || entry.company.trim())) {
    missingSections.push('experience')
  }
  if (!data.education.some((entry) => entry.qualification.trim() || entry.school.trim())) {
    missingSections.push('education')
  }
  if (splitList(data.skills).length === 0) missingSections.push('skills')

  const resumeWords = new Set(
    (plain.toLowerCase().match(/[a-z][a-z+#.-]{2,}/g) ?? []).map((word) => word.replace(/[.-]+$/, '')),
  )

  const keywords = jobKeywords(jobDescription)
  const matchedKeywords = keywords.filter((word) => resumeWords.has(word))
  const missingKeywords = keywords.filter((word) => !resumeWords.has(word))

  return {
    wordCount,
    characterCount: plain.length,
    bulletCount: bullets.length,
    estimatedPages: Math.max(wordCount > 0 ? 1 : 0, Math.round((wordCount / 450) * 10) / 10),
    missingSections,
    matchedKeywords,
    missingKeywords,
    bulletsWithVerb: bulletsWithVerb.length,
    bulletsWithoutVerb,
  }
}

import { useCallback, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea } from '@/components/tools/TextToolFrame'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { downloadBlob, safeFilename } from '@/utils/download'
import { buildDocx, markdownToBlocks } from './doc-utils'
import {
  EMPTY_RESUME,
  analyseResume,
  resumeToHtml,
  resumeToMarkdown,
  resumeToPlainText,
  type ResumeData,
  type ResumeEducation,
  type ResumeExperience,
} from './resume-lib'

/**
 * Resume Builder — writes a plain, ATS-friendly resume from a form.
 *
 * The same data is rendered as HTML, Markdown, plain text and a Word
 * document, and checked against a pasted job description. Everything is
 * produced in the browser and nothing is sent anywhere.
 */

/** A counter that gives every list row a stable key. */
let rowCounter = 0
const newRowId = () => {
  rowCounter += 1
  return `row-${rowCounter}`
}

function emptyExperience(): ResumeExperience {
  return {
    id: newRowId(),
    role: '',
    company: '',
    location: '',
    start: '',
    end: '',
    bullets: '',
  }
}

function emptyEducation(): ResumeEducation {
  return { id: newRowId(), qualification: '', school: '', year: '', detail: '' }
}

/** A small labelled text field. */
function Field({
  id,
  label,
  value,
  onChange,
  placeholder,
  className = '',
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  className?: string
}) {
  return (
    <div className={`min-w-0 ${className}`}>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className="input"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  )
}

export default function ResumeBuilderTool(_props: ToolComponentProps) {
  const [data, setData] = useState<ResumeData>(EMPTY_RESUME)
  const [jobDescription, setJobDescription] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const setContact = useCallback(
    (key: keyof ResumeData['contact'], value: string) => {
      setData((current) => ({ ...current, contact: { ...current.contact, [key]: value } }))
    },
    [],
  )

  const updateExperience = useCallback((id: string, patch: Partial<ResumeExperience>) => {
    setData((current) => ({
      ...current,
      experience: current.experience.map((entry) => (entry.id === id ? { ...entry, ...patch } : entry)),
    }))
  }, [])

  const updateEducation = useCallback((id: string, patch: Partial<ResumeEducation>) => {
    setData((current) => ({
      ...current,
      education: current.education.map((entry) => (entry.id === id ? { ...entry, ...patch } : entry)),
    }))
  }, [])

  const markdown = useMemo(() => resumeToMarkdown(data), [data])
  const plain = useMemo(() => resumeToPlainText(data), [data])
  const html = useMemo(() => resumeToHtml(data), [data])
  const analysis = useMemo(() => analyseResume(data, jobDescription), [data, jobDescription])

  const downloadDocx = useCallback(async () => {
    setBusy(true)
    setError(null)
    try {
      const blocks = markdownToBlocks(markdown)
      const blob = await buildDocx(blocks, { title: data.contact.name || 'Resume' })
      downloadBlob(blob, `${safeFilename(data.contact.name || 'resume')}.docx`)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The Word document could not be built.')
    } finally {
      setBusy(false)
    }
  }, [data.contact.name, markdown])

  const name = data.contact.name.trim() || 'resume'

  return (
    <ToolShell
      inputTitle="Your details"
      outputTitle="Resume"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field
              id="resume-name"
              label="Full name"
              value={data.contact.name}
              onChange={(value) => setContact('name', value)}
              placeholder="Alex Morgan"
            />
            <Field
              id="resume-headline"
              label="Job title"
              value={data.contact.headline}
              onChange={(value) => setContact('headline', value)}
              placeholder="Senior Product Designer"
            />
            <Field
              id="resume-email"
              label="Email"
              value={data.contact.email}
              onChange={(value) => setContact('email', value)}
              placeholder="alex@example.com"
            />
            <Field
              id="resume-phone"
              label="Phone"
              value={data.contact.phone}
              onChange={(value) => setContact('phone', value)}
              placeholder="+44 7700 900000"
            />
            <Field
              id="resume-location"
              label="Location"
              value={data.contact.location}
              onChange={(value) => setContact('location', value)}
              placeholder="Bristol, UK"
            />
            <Field
              id="resume-website"
              label="Website"
              value={data.contact.website}
              onChange={(value) => setContact('website', value)}
              placeholder="alexmorgan.example"
            />
            <Field
              id="resume-linkedin"
              label="LinkedIn"
              value={data.contact.linkedin}
              onChange={(value) => setContact('linkedin', value)}
              placeholder="linkedin.com/in/alexmorgan"
            />
          </div>

          <ToolTextArea
            id="resume-summary"
            label="Summary"
            value={data.summary}
            onChange={(value) => setData((current) => ({ ...current, summary: value }))}
            rows={4}
            placeholder="Two or three lines about what you do and what you are good at."
            hint="A short summary at the top of a resume is read by most recruiters first."
          />

          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="label">Experience</span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  setData((current) => ({
                    ...current,
                    experience: [...current.experience, emptyExperience()],
                  }))
                }
              >
                Add a job
              </Button>
            </div>

            {data.experience.length === 0 ? (
              <p className="hint">No jobs yet. Add the most recent one first.</p>
            ) : (
              <div className="flex flex-col gap-3">
                {data.experience.map((entry, index) => (
                  <div key={entry.id} className="border-2 border-ink bg-card p-3">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="font-display text-[11px] font-bold uppercase tracking-widest text-ink-600">
                        Job {index + 1}
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setData((current) => ({
                            ...current,
                            experience: current.experience.filter((row) => row.id !== entry.id),
                          }))
                        }
                      >
                        Remove
                      </Button>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <Field
                        id={`${entry.id}-role`}
                        label="Role"
                        value={entry.role}
                        onChange={(value) => updateExperience(entry.id, { role: value })}
                        placeholder="Product Designer"
                      />
                      <Field
                        id={`${entry.id}-company`}
                        label="Company"
                        value={entry.company}
                        onChange={(value) => updateExperience(entry.id, { company: value })}
                        placeholder="Northwind Ltd"
                      />
                      <Field
                        id={`${entry.id}-location`}
                        label="Location"
                        value={entry.location}
                        onChange={(value) => updateExperience(entry.id, { location: value })}
                        placeholder="Remote"
                      />
                      <div className="grid grid-cols-2 gap-3">
                        <Field
                          id={`${entry.id}-start`}
                          label="From"
                          value={entry.start}
                          onChange={(value) => updateExperience(entry.id, { start: value })}
                          placeholder="2023"
                        />
                        <Field
                          id={`${entry.id}-end`}
                          label="To"
                          value={entry.end}
                          onChange={(value) => updateExperience(entry.id, { end: value })}
                          placeholder="Present"
                        />
                      </div>
                    </div>

                    <div className="mt-3">
                      <ToolTextArea
                        id={`${entry.id}-bullets`}
                        label="What you did"
                        value={entry.bullets}
                        onChange={(value) => updateExperience(entry.id, { bullets: value })}
                        rows={4}
                        placeholder={'Led the redesign of the checkout, lifting conversion by 12%.'}
                        hint="One achievement per line. Start with a verb and add a number where you can."
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="label">Education</span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  setData((current) => ({
                    ...current,
                    education: [...current.education, emptyEducation()],
                  }))
                }
              >
                Add a qualification
              </Button>
            </div>

            {data.education.length === 0 ? (
              <p className="hint">No qualifications yet.</p>
            ) : (
              <div className="flex flex-col gap-3">
                {data.education.map((entry, index) => (
                  <div key={entry.id} className="border-2 border-ink bg-card p-3">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="font-display text-[11px] font-bold uppercase tracking-widest text-ink-600">
                        Qualification {index + 1}
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setData((current) => ({
                            ...current,
                            education: current.education.filter((row) => row.id !== entry.id),
                          }))
                        }
                      >
                        Remove
                      </Button>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <Field
                        id={`${entry.id}-qualification`}
                        label="Qualification"
                        value={entry.qualification}
                        onChange={(value) => updateEducation(entry.id, { qualification: value })}
                        placeholder="BSc Computer Science"
                      />
                      <Field
                        id={`${entry.id}-school`}
                        label="School"
                        value={entry.school}
                        onChange={(value) => updateEducation(entry.id, { school: value })}
                        placeholder="University of Bristol"
                      />
                      <Field
                        id={`${entry.id}-year`}
                        label="Year"
                        value={entry.year}
                        onChange={(value) => updateEducation(entry.id, { year: value })}
                        placeholder="2016 – 2019"
                      />
                      <Field
                        id={`${entry.id}-detail`}
                        label="Detail"
                        value={entry.detail}
                        onChange={(value) => updateEducation(entry.id, { detail: value })}
                        placeholder="First class honours"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <ToolTextArea
            id="resume-skills"
            label="Skills"
            value={data.skills}
            onChange={(value) => setData((current) => ({ ...current, skills: value }))}
            rows={3}
            placeholder={'TypeScript, React, Node.js, Figma'}
            hint="Separate with commas or put one on each line."
          />

          <ToolTextArea
            id="resume-languages"
            label="Languages"
            value={data.languages}
            onChange={(value) => setData((current) => ({ ...current, languages: value }))}
            rows={2}
            placeholder="English (native), German (fluent)"
          />
        </>
      }
      settings={
        <div className="card flex flex-col gap-3 p-4">
          <ToolTextArea
            id="resume-job-description"
            label="Job description (optional)"
            value={jobDescription}
            onChange={setJobDescription}
            rows={5}
            placeholder="Paste the job advert here to see which of its words your resume does not use yet."
            hint="Nothing is sent anywhere — the comparison happens in this tab."
          />
          <StatRow>
            <StatBox label="Words" value={analysis.wordCount.toLocaleString()} tone="yellow" />
            <StatBox
              label="Rough length"
              value={`${analysis.estimatedPages} page(s)`}
              tone="blue"
              hint="about 450 words a page"
            />
            <StatBox label="Bullet points" value={analysis.bulletCount} tone="coral" />
            <StatBox label="Characters" value={analysis.characterCount.toLocaleString()} tone="mint" />
          </StatRow>
        </div>
      }
      output={
        <>
          {error && <ErrorState title="Could not build the file" message={error} />}

          <div className="flex flex-wrap items-center gap-2">
            <DownloadButton
              value={html}
              filename={`${safeFilename(name)}.html`}
              mime="text/html;charset=utf-8"
              label="Download HTML"
              size="sm"
            />
            <DownloadButton
              value={markdown}
              filename={`${safeFilename(name)}.md`}
              mime="text/markdown;charset=utf-8"
              label="Download Markdown"
              size="sm"
            />
            <DownloadButton
              value={plain}
              filename={`${safeFilename(name)}.txt`}
              mime="text/plain;charset=utf-8"
              label="Download text"
              size="sm"
            />
            <CopyButton value={plain} label="Copy text" size="sm" />
            <Button variant="primary" size="sm" onClick={() => void downloadDocx()} disabled={busy}>
              {busy ? 'Building…' : 'Download Word (.docx)'}
            </Button>
          </div>

          {analysis.missingSections.length > 0 && (
            <p className="border-2 border-ink bg-accent-coral/25 px-3 py-2 text-[12px] leading-relaxed">
              Still missing: {analysis.missingSections.join(', ')}. A resume with these filled in reads
              better to both a recruiter and an applicant tracking system.
            </p>
          )}

          {jobDescription.trim() && (
            <div className="border-2 border-ink bg-card">
              <div className="border-b-2 border-ink bg-accent-mint px-3 py-1.5 font-display text-[11px] font-bold uppercase tracking-widest">
                Against the job description
              </div>
              <div className="flex flex-col gap-2 p-3 text-[12px] leading-relaxed">
                <p>
                  {analysis.matchedKeywords.length} of{' '}
                  {analysis.matchedKeywords.length + analysis.missingKeywords.length} significant
                  words from the advert appear in your resume.
                </p>
                {analysis.missingKeywords.length > 0 && (
                  <div>
                    <p className="font-display font-bold uppercase tracking-wide text-ink-600">
                      Words the advert uses that you do not
                    </p>
                    <p className="mt-1">
                      {analysis.missingKeywords.slice(0, 40).join(', ')}
                      {analysis.missingKeywords.length > 40 ? ' …' : ''}
                    </p>
                    <p className="mt-1 text-ink-600">
                      Only add a word if it is true for you — a resume that claims skills you do not
                      have is worse than a shorter one.
                    </p>
                  </div>
                )}
                {analysis.bulletsWithoutVerb.length > 0 && (
                  <div>
                    <p className="font-display font-bold uppercase tracking-wide text-ink-600">
                      Bullets that do not start with a verb
                    </p>
                    <ul className="mt-1 list-disc pl-5">
                      {analysis.bulletsWithoutVerb.slice(0, 8).map((bullet, index) => (
                        <li key={index}>{bullet}</li>
                      ))}
                    </ul>
                    <p className="mt-1 text-ink-600">
                      {analysis.bulletsWithVerb} of {analysis.bulletCount} bullets start with an
                      action verb.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          <div>
            <span className="label">Preview</span>
            <div className="max-h-[560px] overflow-auto border-2 border-ink bg-card p-4">
              {markdown ? (
                <pre className="whitespace-pre-wrap break-words font-sans text-[13px] leading-relaxed">
                  {plain}
                </pre>
              ) : (
                <p className="text-sm text-ink-400">
                  Fill in the form on the left and the resume appears here.
                </p>
              )}
            </div>
          </div>

          <p className="hint">
            The resume is a single column with no tables, no images and no text boxes, so an
            applicant tracking system can read it. The HTML download opens in a browser and prints
            straight to PDF from there.
          </p>
        </>
      }
    />
  )
}

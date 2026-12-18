import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { Clapperboard, Gauge } from 'lucide-react'
import type { ToolComponentProps } from '@/types/tool'
import {
  DEFAULT_VOICE_PROFILE,
  buildVideoScript,
  scoreVoice,
  type VoiceFindingKind,
  type VoiceProfile,
} from './lib'
import {
  DetailRow,
  Meter,
  NumberField,
  ProblemList,
  ProblemRow,
  SliderField,
  SubHead,
  Tag,
  TemplateNotice,
  TextAreaField,
  TextField,
} from './ui'

/**
 * The brand voice checker and short video script writer.
 *
 * One file serves two catalogue entries; each one branches on `tool.id`.
 */
export default function SocialBrandTool({ tool }: ToolComponentProps) {
  switch (tool.id) {
    case 'soc-brand-voice-checker':
      return <BrandVoiceTool />
    case 'soc-short-video-script-writer':
      return <VideoScriptTool />
    default:
      return (
        <EmptyState
          title="Unknown tool"
          description={`No social brand tool is registered under the id "${tool.id}".`}
        />
      )
  }
}

/* -------------------------------------------------------------------------- */
/*  Brand voice checker                                                          */
/* -------------------------------------------------------------------------- */

const FINDING_TONE: Record<VoiceFindingKind, 'warn' | 'error' | 'ok' | 'info'> = {
  'dont-word': 'error',
  'missing-do-word': 'info',
  'long-sentence': 'warn',
  'reading-level': 'warn',
  tone: 'warn',
  jargon: 'warn',
  empty: 'info',
}

function BrandVoiceTool() {
  const [copy, setCopy] = useState(
    'Leverage our new synergy engine to unlock actionable insights for your team. We utilize best practice workflows that utilise the full potential of your stakeholders.',
  )
  const [formality, setFormality] = useState(DEFAULT_VOICE_PROFILE.formality)
  const [friendliness, setFriendliness] = useState(DEFAULT_VOICE_PROFILE.friendliness)
  const [energy, setEnergy] = useState(DEFAULT_VOICE_PROFILE.energy)
  const [jargon, setJargon] = useState(DEFAULT_VOICE_PROFILE.jargon)
  const [dontWords, setDontWords] = useState(DEFAULT_VOICE_PROFILE.dontWords.join(', '))
  const [doWords, setDoWords] = useState(DEFAULT_VOICE_PROFILE.doWords.join(', '))
  const [maxSentence, setMaxSentence] = useState(String(DEFAULT_VOICE_PROFILE.maxSentenceWords))
  const [targetGrade, setTargetGrade] = useState(String(DEFAULT_VOICE_PROFILE.targetGrade))

  const profile = useMemo<VoiceProfile>(
    () => ({
      formality,
      friendliness,
      energy,
      jargon,
      doWords: doWords.split(',').map((word) => word.trim()).filter((word) => word !== ''),
      dontWords: dontWords.split(',').map((word) => word.trim()).filter((word) => word !== ''),
      maxSentenceWords: Number(maxSentence) || DEFAULT_VOICE_PROFILE.maxSentenceWords,
      targetGrade: Number(targetGrade) || DEFAULT_VOICE_PROFILE.targetGrade,
    }),
    [formality, friendliness, energy, jargon, doWords, dontWords, maxSentence, targetGrade],
  )

  const report = useMemo(() => scoreVoice(copy, profile), [copy, profile])

  const reset = () => {
    setCopy(
      'Leverage our new synergy engine to unlock actionable insights for your team. We utilize best practice workflows that utilise the full potential of your stakeholders.',
    )
    setFormality(DEFAULT_VOICE_PROFILE.formality)
    setFriendliness(DEFAULT_VOICE_PROFILE.friendliness)
    setEnergy(DEFAULT_VOICE_PROFILE.energy)
    setJargon(DEFAULT_VOICE_PROFILE.jargon)
    setDontWords(DEFAULT_VOICE_PROFILE.dontWords.join(', '))
    setDoWords(DEFAULT_VOICE_PROFILE.doWords.join(', '))
    setMaxSentence(String(DEFAULT_VOICE_PROFILE.maxSentenceWords))
    setTargetGrade(String(DEFAULT_VOICE_PROFILE.targetGrade))
  }

  return (
    <ToolShell
      inputTitle="Your copy"
      outputTitle="Voice report"
      inputAccent="coral"
      outputAccent="yellow"
      input={
        <div className="flex flex-col gap-3">
          <TextAreaField
            id="soc-voice-copy"
            label="Copy to check"
            value={copy}
            onChange={setCopy}
            rows={7}
            hint="Paste a draft and the checker reports where it drifts from your voice."
          />

          <SubHead>Tone</SubHead>

          <SliderField
            id="soc-voice-formality"
            label="Formality"
            value={formality}
            min={0}
            max={100}
            onChange={setFormality}
            display={`${formality} / 100`}
            hint="0 is casual and conversational, 100 is formal and institutional."
          />

          <SliderField
            id="soc-voice-friendliness"
            label="Friendliness"
            value={friendliness}
            min={0}
            max={100}
            onChange={setFriendliness}
            display={`${friendliness} / 100`}
            hint="0 is distant, 100 is warm and chatty."
          />

          <SliderField
            id="soc-voice-energy"
            label="Energy"
            value={energy}
            min={0}
            max={100}
            onChange={setEnergy}
            display={`${energy} / 100`}
            hint="Flat and calm at 0, punchy and loud at 100."
          />

          <SliderField
            id="soc-voice-jargon"
            label="Jargon tolerance"
            value={jargon}
            min={0}
            max={60}
            onChange={setJargon}
            display={`${jargon}% of words`}
            hint="How much of your copy is allowed to be industry jargon."
          />

          <SubHead>Words</SubHead>

          <TextField
            id="soc-voice-dont"
            label="Words to avoid (comma separated)"
            value={dontWords}
            onChange={setDontWords}
            placeholder="utilize, leverage, synergy"
          />

          <TextField
            id="soc-voice-do"
            label="Words to lean on (comma separated)"
            value={doWords}
            onChange={setDoWords}
            placeholder="help, simple, you"
          />

          <NumberField
            id="soc-voice-sentence"
            label="Maximum words per sentence"
            value={maxSentence}
            onChange={setMaxSentence}
            min={5}
            max={60}
          />

          <NumberField
            id="soc-voice-grade"
            label="Target reading grade"
            value={targetGrade}
            onChange={setTargetGrade}
            min={1}
            max={18}
            hint="Measured with the Flesch–Kincaid grade level."
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={reset}>
              Reset
            </Button>
          </div>
        </div>
      }
      output={
        <div className="flex flex-col gap-3" aria-live="polite">
          <TemplateNotice>
            The score is a rule-based check against the settings you defined — it does not judge
            whether the writing is good, only whether it matches the voice you asked for.
          </TemplateNotice>

          {report.words === 0 ? (
            <EmptyState
              icon={<Gauge className="h-6 w-6" aria-hidden />}
              title="Nothing to check"
              description="Paste some copy and the report appears here."
            />
          ) : (
            <>
              <StatRow>
                <StatBox
                  label="Voice score"
                  value={`${report.score}/100`}
                  tone={report.score >= 85 ? 'mint' : report.score >= 65 ? 'yellow' : 'coral'}
                />
                <StatBox label="Verdict" value={report.verdict} tone="blue" />
                <StatBox label="Words" value={report.words} tone="yellow" />
                <StatBox label="Sentences" value={report.sentences} tone="mint" />
              </StatRow>

              <Meter
                label="Voice score"
                value={report.score}
                tone={report.score >= 85 ? 'mint' : report.score >= 65 ? 'yellow' : 'coral'}
              />

              <div>
                <SubHead>Measured against your settings</SubHead>
                <div className="mt-1">
                  <DetailRow
                    label="Formality"
                    value={
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[13px]">{report.formality}</span>
                        <span className="text-ink-400">target {profile.formality}</span>
                        <Tag
                          tone={
                            Math.abs(report.formality - profile.formality) <= 15 ? 'mint' : 'coral'
                          }
                        >
                          {Math.abs(report.formality - profile.formality) <= 15
                            ? 'on target'
                            : 'drifting'}
                        </Tag>
                      </span>
                    }
                  />
                  <DetailRow
                    label="Friendliness"
                    value={
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[13px]">{report.friendliness}</span>
                        <span className="text-ink-400">target {profile.friendliness}</span>
                        <Tag
                          tone={
                            Math.abs(report.friendliness - profile.friendliness) <= 15
                              ? 'mint'
                              : 'coral'
                          }
                        >
                          {Math.abs(report.friendliness - profile.friendliness) <= 15
                            ? 'on target'
                            : 'drifting'}
                        </Tag>
                      </span>
                    }
                  />
                  <DetailRow
                    label="Energy"
                    value={
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[13px]">{report.energy}</span>
                        <span className="text-ink-400">target {profile.energy}</span>
                        <Tag
                          tone={Math.abs(report.energy - profile.energy) <= 15 ? 'mint' : 'coral'}
                        >
                          {Math.abs(report.energy - profile.energy) <= 15 ? 'on target' : 'drifting'}
                        </Tag>
                      </span>
                    }
                  />
                  <DetailRow
                    label="Jargon"
                    value={
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[13px]">{report.jargon}%</span>
                        <span className="text-ink-400">target {profile.jargon}%</span>
                      </span>
                    }
                  />
                  <DetailRow
                    label="Average sentence"
                    value={
                      <span className="font-mono text-[13px]">
                        {report.averageSentenceWords} words (max {profile.maxSentenceWords})
                      </span>
                    }
                  />
                  <DetailRow
                    label="Reading grade"
                    value={
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[13px]">{report.grade}</span>
                        <span className="text-ink-400">target {profile.targetGrade}</span>
                      </span>
                    }
                  />
                </div>
              </div>

              <div>
                <SubHead>Where it drifts</SubHead>
                {report.findings.length === 0 ? (
                  <p className="mt-1 text-sm text-ink-600">
                    Nothing flagged — the copy sits inside every setting you defined.
                  </p>
                ) : (
                  <ProblemList>
                    {report.findings.map((finding, index) => (
                      <ProblemRow key={`${finding.kind}-${index}`} tone={FINDING_TONE[finding.kind]}>
                        <span className="font-medium">{finding.message}</span>{' '}
                        <span className="text-ink-600">{finding.detail}</span>
                      </ProblemRow>
                    ))}
                  </ProblemList>
                )}
              </div>
            </>
          )}
        </div>
      }
    />
  )
}

/* -------------------------------------------------------------------------- */
/*  Short video script                                                           */
/* -------------------------------------------------------------------------- */

function VideoScriptTool() {
  const [hook, setHook] = useState('Three mistakes everyone makes when brewing espresso at home')
  const [beatsText, setBeatsText] = useState(
    'Start with the grind, not the machine\nWeigh the dose every single time\nLet it rest before you tamp',
  )
  const [duration, setDuration] = useState('45')
  const [wordsPerMinute, setWordsPerMinute] = useState('140')

  const beats = useMemo(
    () => beatsText.split('\n').map((line) => line.trim()).filter((line) => line !== ''),
    [beatsText],
  )

  const script = useMemo(
    () =>
      buildVideoScript({
        hook,
        beats,
        duration: Number(duration) || 45,
        wordsPerMinute: Number(wordsPerMinute) || 140,
      }),
    [hook, beats, duration, wordsPerMinute],
  )

  const scriptText = useMemo(
    () =>
      script.beats
        .map(
          (beat) =>
            `[${beat.seconds}s] ${beat.spoken}\nOn screen: ${beat.onScreen}\nShot: ${beat.shot}`,
        )
        .join('\n\n'),
    [script.beats],
  )

  const reset = () => {
    setHook('Three mistakes everyone makes when brewing espresso at home')
    setBeatsText(
      'Start with the grind, not the machine\nWeigh the dose every single time\nLet it rest before you tamp',
    )
    setDuration('45')
    setWordsPerMinute('140')
  }

  return (
    <ToolShell
      inputTitle="Your script"
      outputTitle="Timed script"
      inputAccent="coral"
      outputAccent="mint"
      input={
        <div className="flex flex-col gap-3">
          <TextAreaField
            id="soc-video-hook"
            label="Hook (the first thing you say)"
            value={hook}
            onChange={setHook}
            rows={2}
            hint="The hook gets about 15% of the runtime."
          />

          <TextAreaField
            id="soc-video-beats"
            label="Beats (one per line)"
            value={beatsText}
            onChange={setBeatsText}
            rows={5}
            hint="Each beat gets an equal share of the remaining time."
          />

          <NumberField
            id="soc-video-duration"
            label="Target duration (seconds)"
            value={duration}
            onChange={setDuration}
            min={5}
            max={300}
          />

          <NumberField
            id="soc-video-wpm"
            label="Speaking speed (words per minute)"
            value={wordsPerMinute}
            onChange={setWordsPerMinute}
            min={60}
            max={300}
            hint="Used to check the script against the runtime."
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={reset}>
              Reset
            </Button>
          </div>
        </div>
      }
      output={
        <div className="flex flex-col gap-3" aria-live="polite">
          <TemplateNotice>
            The timing, on-screen captions and shot suggestions are generated from templates — the
            spoken lines are yours. Rewrite the captions so they match how you actually speak.
          </TemplateNotice>

          {script.beats.length === 0 ? (
            <EmptyState
              icon={<Clapperboard className="h-6 w-6" aria-hidden />}
              title="No script yet"
              description="Add a hook and at least one beat."
            />
          ) : (
            <>
              <StatRow>
                <StatBox label="Beats" value={script.beats.length} tone="yellow" />
                <StatBox label="Runtime" value={`${script.totalSeconds}s`} tone="blue" />
                <StatBox label="Target" value={`${script.plannedSeconds}s`} tone="mint" />
                <StatBox
                  label="Words"
                  value={`${script.wordCount}/${script.wordBudget}`}
                  tone={script.wordCount > script.wordBudget ? 'coral' : 'mint'}
                  hint="spoken / budget"
                />
              </StatRow>

              {script.warning && (
                <div className="border-2 border-ink bg-accent-coral/30 px-3 py-2 text-sm">
                  <p className="font-display text-xs font-bold uppercase tracking-wide">
                    Timing warning
                  </p>
                  <p className="mt-1 text-ink-700">{script.warning}</p>
                </div>
              )}

              <ol className="flex flex-col gap-2">
                {script.beats.map((beat, index) => (
                  <li key={`${beat.label}-${index}`} className="border-2 border-ink bg-card p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-xs font-bold uppercase tracking-widest">
                        {beat.label}
                      </span>
                      <Tag tone="neutral">{beat.seconds}s</Tag>
                    </div>
                    <p className="mt-1 text-sm">{beat.spoken}</p>
                    <div className="mt-1">
                      <DetailRow label="On screen" value={<span className="text-sm">{beat.onScreen}</span>} />
                      <DetailRow label="Shot" value={<span className="text-sm">{beat.shot}</span>} />
                    </div>
                  </li>
                ))}
              </ol>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={scriptText} label="Copy script" size="sm" />
              </div>
            </>
          )}
        </div>
      }
    />
  )
}

import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { ListOrdered, PenTool } from 'lucide-react'
import type { ToolComponentProps } from '@/types/tool'
import {
  POST_TONES,
  buildLinkedinPost,
  buildThreadOutline,
  countPostCharacters,
  type PostTone,
} from './lib'
import {
  DetailRow,
  Meter,
  NumberField,
  SelectField,
  SubHead,
  Tag,
  TemplateNotice,
  TextAreaField,
  TextField,
} from './ui'

/**
 * The LinkedIn post and thread outline tools.
 *
 * One file serves two catalogue entries; each one branches on `tool.id`.
 */
export default function SocialPostTool({ tool }: ToolComponentProps) {
  switch (tool.id) {
    case 'soc-linkedin-post-generator':
      return <LinkedInPostTool />
    case 'soc-thread-outline-builder':
      return <ThreadOutlineTool />
    default:
      return (
        <EmptyState
          title="Unknown tool"
          description={`No social post tool is registered under the id "${tool.id}".`}
        />
      )
  }
}

/* -------------------------------------------------------------------------- */
/*  LinkedIn post                                                                */
/* -------------------------------------------------------------------------- */

function LinkedInPostTool() {
  const [topic, setTopic] = useState('remote onboarding')
  const [tone, setTone] = useState<PostTone>('conversational')
  const [pointsText, setPointsText] = useState(
    'Ship a welcome kit before day one\nBook a 15-minute call in week one\nGive one real task in week one',
  )
  const [hashtagsText, setHashtagsText] = useState('#remotework #onboarding #hiring')
  const [limit, setLimit] = useState('3000')

  const keyPoints = useMemo(
    () => pointsText.split('\n').map((line) => line.trim()).filter((line) => line !== ''),
    [pointsText],
  )

  const hashtags = useMemo(
    () => hashtagsText.split(/[\s,]+/).map((tag) => tag.trim()).filter((tag) => tag !== ''),
    [hashtagsText],
  )

  const post = useMemo(
    () =>
      buildLinkedinPost({
        topic,
        tone,
        keyPoints,
        hashtags,
        limit: Number(limit) || 3000,
      }),
    [topic, tone, keyPoints, hashtags, limit],
  )

  const reset = () => {
    setTopic('remote onboarding')
    setTone('conversational')
    setPointsText(
      'Ship a welcome kit before day one\nBook a 15-minute call in week one\nGive one real task in week one',
    )
    setHashtagsText('#remotework #onboarding #hiring')
    setLimit('3000')
  }

  return (
    <ToolShell
      inputTitle="Your material"
      outputTitle="Post"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <div className="flex flex-col gap-3">
          <TextField
            id="soc-li-topic"
            label="Topic"
            value={topic}
            onChange={setTopic}
            placeholder="remote onboarding"
          />

          <SelectField<PostTone>
            label="Tone"
            htmlFor="soc-li-tone"
            value={tone}
            onChange={setTone}
            options={POST_TONES.map((entry) => ({ value: entry.id, label: entry.label }))}
          />

          <TextAreaField
            id="soc-li-points"
            label="Key points (one per line)"
            value={pointsText}
            onChange={setPointsText}
            rows={5}
            hint="Each line becomes one bullet in the body."
          />

          <TextAreaField
            id="soc-li-tags"
            label="Hashtags"
            value={hashtagsText}
            onChange={setHashtagsText}
            rows={2}
          />

          <NumberField
            id="soc-li-limit"
            label="Character limit"
            value={limit}
            onChange={setLimit}
            min={280}
            max={3000}
            step={10}
            hint="LinkedIn allows 3,000 characters."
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
            The post is assembled from a hook template, your key points and a takeaway template.
            Rewrite the wording — it does not write original copy for you.
          </TemplateNotice>

          {post.full === '' ? (
            <EmptyState
              icon={<PenTool className="h-6 w-6" aria-hidden />}
              title="No post yet"
              description="Type a topic and add a few key points."
            />
          ) : (
            <>
              <StatRow>
                <StatBox label="Characters" value={post.characters} tone="yellow" />
                <StatBox label="Limit" value={post.limit} tone="blue" />
                <StatBox label="Left" value={Math.max(0, post.limit - post.characters)} tone="mint" />
                <StatBox
                  label="Status"
                  value={post.fits ? 'Fits' : `${post.overBy} over`}
                  tone={post.fits ? 'mint' : 'coral'}
                />
              </StatRow>

              <Meter label="Characters used" value={post.characters} max={post.limit} />

              {post.trimmed && (
                <div className="border-2 border-ink bg-accent-coral/30 px-3 py-2 text-sm">
                  <p className="font-display text-xs font-bold uppercase tracking-wide">Trimmed</p>
                  <p className="mt-1 text-ink-600">
                    The assembled post was longer than {post.limit} characters, so it was cut on a
                    word boundary.
                    {post.droppedHashtags && ' The hashtags were dropped to make it fit.'}
                  </p>
                </div>
              )}

              <div>
                <SubHead>Sections</SubHead>
                <div className="mt-1">
                  <DetailRow label="Hook" value={<span className="text-sm">{post.hook}</span>} />
                  <DetailRow label="Takeaway" value={<span className="text-sm">{post.takeaway}</span>} />
                  <DetailRow
                    label="Hashtags"
                    value={<span className="font-mono text-[13px]">{post.hashtags.join(' ')}</span>}
                  />
                </div>
              </div>

              <div>
                <SubHead>Full post</SubHead>
                <pre className="output-area mt-1 whitespace-pre-wrap break-words">{post.full}</pre>
              </div>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={post.full} label="Copy post" size="sm" />
              </div>
            </>
          )}
        </div>
      }
    />
  )
}

/* -------------------------------------------------------------------------- */
/*  Thread outline                                                               */
/* -------------------------------------------------------------------------- */

function ThreadOutlineTool() {
  const [topic, setTopic] = useState('remote onboarding')
  const [posts, setPosts] = useState('7')
  const [pointsText, setPointsText] = useState(
    'New hires wait three weeks for a login\nNobody owns the first week\nRemote hires get the least training',
  )
  const [limit, setLimit] = useState('280')

  const points = useMemo(
    () => pointsText.split('\n').map((line) => line.trim()).filter((line) => line !== ''),
    [pointsText],
  )

  const outline = useMemo(
    () =>
      buildThreadOutline({
        topic,
        posts: Number(posts) || 7,
        points,
        limit: Number(limit) || 280,
      }),
    [topic, posts, points, limit],
  )

  const longest = useMemo(
    () => outline.reduce((max, post) => Math.max(max, post.characters), 0),
    [outline],
  )

  const longestPreview = useMemo(() => {
    let best = ''
    for (const post of outline) {
      if (post.characters > best.length) best = post.preview
    }
    return best
  }, [outline])

  const threadText = useMemo(
    () => outline.map((post) => post.preview).join('\n\n'),
    [outline],
  )

  const reset = () => {
    setTopic('remote onboarding')
    setPosts('7')
    setPointsText(
      'New hires wait three weeks for a login\nNobody owns the first week\nRemote hires get the least training',
    )
    setLimit('280')
  }

  return (
    <ToolShell
      inputTitle="Your topic"
      outputTitle="Outline"
      inputAccent="coral"
      outputAccent="blue"
      input={
        <div className="flex flex-col gap-3">
          <TextField
            id="soc-thread-topic"
            label="Topic"
            value={topic}
            onChange={setTopic}
            placeholder="remote onboarding"
          />

          <NumberField
            id="soc-thread-posts"
            label="How many posts"
            value={posts}
            onChange={setPosts}
            min={1}
            max={20}
          />

          <TextAreaField
            id="soc-thread-points"
            label="Points to spread across the thread (one per line)"
            value={pointsText}
            onChange={setPointsText}
            rows={4}
            hint="Points are rotated through the outline in order."
          />

          <NumberField
            id="soc-thread-limit"
            label="Characters per post"
            value={limit}
            onChange={setLimit}
            min={100}
            max={1000}
            step={10}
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
            The outline is a structure, not finished writing — each preview is a scaffold you fill
            in yourself.
          </TemplateNotice>

          {outline.length === 0 ? (
            <EmptyState
              icon={<ListOrdered className="h-6 w-6" aria-hidden />}
              title="No outline yet"
              description="Type a topic and the numbered thread outline appears here."
            />
          ) : (
            <>
              <StatRow>
                <StatBox label="Posts" value={outline.length} tone="yellow" />
                <StatBox label="Longest" value={longest} tone="blue" hint="characters" />
                <StatBox label="Target" value={outline[0].lengthTarget} tone="mint" hint="per post" />
                <StatBox
                  label="Points used"
                  value={Math.min(points.length, outline.length)}
                  tone="coral"
                />
              </StatRow>

              <ol className="flex flex-col gap-2">
                {outline.map((post) => (
                  <li key={post.index} className="border-2 border-ink bg-card p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-xs font-bold uppercase tracking-widest">
                        Post {post.index}
                      </span>
                      <Tag tone="neutral">{post.angle}</Tag>
                      <Tag tone={post.characters <= post.lengthTarget ? 'mint' : 'coral'}>
                        {post.characters} / {post.lengthTarget}
                      </Tag>
                    </div>
                    <pre className="output-area mt-2 whitespace-pre-wrap break-words">
                      {post.preview}
                    </pre>
                    <div className="mt-2">
                      <CopyButton value={post.preview} label="Copy this post" size="sm" />
                    </div>
                  </li>
                ))}
              </ol>

              <div>
                <SubHead>Length check</SubHead>
                <div className="mt-1">
                  <DetailRow
                    label="Longest preview"
                    value={
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[13px]">{longest}</span>
                        <span className="text-ink-400">of {outline[0].lengthTarget}</span>
                        <Tag tone={longest <= outline[0].lengthTarget ? 'mint' : 'coral'}>
                          {longest <= outline[0].lengthTarget ? 'fits' : 'over'}
                        </Tag>
                      </span>
                    }
                  />
                  <DetailRow
                    label="Counted with URL rule"
                    value={
                      <span className="font-mono text-[13px]">
                        {countPostCharacters(longestPreview, 'x')} chars on X
                      </span>
                    }
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={threadText} label="Copy outline" size="sm" />
              </div>
            </>
          )}
        </div>
      }
    />
  )
}

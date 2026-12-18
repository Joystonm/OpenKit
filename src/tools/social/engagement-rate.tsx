import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolInput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { EmptyState } from '@/components/ui/EmptyState'
import { Percent } from 'lucide-react'
import type { ToolComponentProps } from '@/types/tool'
import { pct } from './shared'
import { OutputHeading, Tag } from './social-ui'

interface Benchmark {
  platform: string
  /** Typical reach-based engagement rate, as a percentage. */
  reachLow: number
  reachHigh: number
  /** Typical follower-based engagement rate, as a percentage. */
  followerLow: number
  followerHigh: number
}

const BENCHMARKS: Benchmark[] = [
  { platform: 'Instagram', reachLow: 1, reachHigh: 3, followerLow: 3, followerHigh: 6 },
  { platform: 'TikTok', reachLow: 3, reachHigh: 8, followerLow: 5, followerHigh: 12 },
  { platform: 'X', reachLow: 0.5, reachHigh: 2, followerLow: 1, followerHigh: 3 },
  { platform: 'LinkedIn', reachLow: 1, reachHigh: 3, followerLow: 2, followerHigh: 5 },
  { platform: 'Facebook', reachLow: 0.5, reachHigh: 2, followerLow: 1, followerHigh: 3 },
  { platform: 'YouTube', reachLow: 2, reachHigh: 5, followerLow: 2, followerHigh: 6 },
]

/** Parse a possibly-formatted number ("12,345" or "1.2k") into a number. */
export function parseCount(value: string): number {
  const cleaned = value.trim().toLowerCase().replace(/,/g, '')
  if (cleaned === '') return 0
  const kMatch = cleaned.match(/^([\d.]+)\s*k$/)
  if (kMatch) {
    const n = Number(kMatch[1])
    return Number.isFinite(n) ? n * 1000 : 0
  }
  const mMatch = cleaned.match(/^([\d.]+)\s*m$/)
  if (mMatch) {
    const n = Number(mMatch[1])
    return Number.isFinite(n) ? n * 1_000_000 : 0
  }
  const n = Number(cleaned)
  return Number.isFinite(n) ? n : 0
}

function verdict(
  value: number,
  low: number,
  high: number,
): { label: string; tone: 'coral' | 'mint' | 'yellow' } {
  if (value < low) return { label: 'Below typical', tone: 'coral' }
  if (value > high) return { label: 'Above typical', tone: 'mint' }
  return { label: 'In the typical range', tone: 'yellow' }
}

export default function EngagementRateCalculator({ tool }: ToolComponentProps) {
  const [platform, setPlatform] = useState('Instagram')
  const [followers, setFollowers] = useState('')
  const [likes, setLikes] = useState('')
  const [comments, setComments] = useState('')
  const [shares, setShares] = useState('')
  const [saves, setSaves] = useState('')
  const [reach, setReach] = useState('')
  const [impressions, setImpressions] = useState('')
  const [posts, setPosts] = useState('')

  const numbers = useMemo(
    () => ({
      followers: parseCount(followers),
      likes: parseCount(likes),
      comments: parseCount(comments),
      shares: parseCount(shares),
      saves: parseCount(saves),
      reach: parseCount(reach),
      impressions: parseCount(impressions),
      posts: parseCount(posts),
    }),
    [followers, likes, comments, shares, saves, reach, impressions, posts],
  )

  const totalEngagements =
    numbers.likes + numbers.comments + numbers.shares + numbers.saves

  const reachRate = numbers.reach > 0 ? (totalEngagements / numbers.reach) * 100 : 0
  const followerRate =
    numbers.followers > 0 ? (totalEngagements / numbers.followers) * 100 : 0
  const impressionRate =
    numbers.impressions > 0 ? (totalEngagements / numbers.impressions) * 100 : 0
  const averagePerPost =
    numbers.posts > 0 ? totalEngagements / numbers.posts : totalEngagements
  const averageReachPerPost =
    numbers.posts > 0 && numbers.reach > 0 ? numbers.reach / numbers.posts : numbers.reach
  const averageRatePerPost =
    averageReachPerPost > 0 ? (averagePerPost / averageReachPerPost) * 100 : 0

  const benchmark = BENCHMARKS.find((b) => b.platform === platform) ?? BENCHMARKS[0]
  const reachVerdict =
    numbers.reach > 0
      ? verdict(reachRate, benchmark.reachLow, benchmark.reachHigh)
      : null
  const followerVerdict =
    numbers.followers > 0
      ? verdict(followerRate, benchmark.followerLow, benchmark.followerHigh)
      : null

  const hasInput = totalEngagements > 0 || numbers.reach > 0 || numbers.followers > 0

  const summary = useMemo(
    () =>
      [
        `Platform: ${platform}`,
        `Followers: ${numbers.followers.toLocaleString()}`,
        `Likes: ${numbers.likes.toLocaleString()}`,
        `Comments: ${numbers.comments.toLocaleString()}`,
        `Shares: ${numbers.shares.toLocaleString()}`,
        `Saves: ${numbers.saves.toLocaleString()}`,
        `Reach: ${numbers.reach.toLocaleString()}`,
        `Impressions: ${numbers.impressions.toLocaleString()}`,
        `Total engagements: ${totalEngagements.toLocaleString()}`,
        '',
        `Reach-based engagement rate: (likes + comments + shares + saves) / reach x 100 = ${pct(reachRate)}`,
        `Follower-based engagement rate: (likes + comments + shares + saves) / followers x 100 = ${pct(followerRate)}`,
        `Per-impression rate: ${pct(impressionRate)}`,
        `Average engagements per post: ${averagePerPost.toLocaleString()}`,
        `Average reach per post: ${averageReachPerPost.toLocaleString()}`,
        `Average engagement rate per post: ${pct(averageRatePerPost)}`,
        '',
        `Benchmark for ${platform}: reach-based ${benchmark.reachLow}–${benchmark.reachHigh}%, follower-based ${benchmark.followerLow}–${benchmark.followerHigh}%`,
        reachVerdict ? `Reach-based verdict: ${reachVerdict.label}` : '',
        followerVerdict ? `Follower-based verdict: ${followerVerdict.label}` : '',
      ]
        .filter((line) => line !== '')
        .join('\n'),
    [
      platform,
      numbers,
      totalEngagements,
      reachRate,
      followerRate,
      impressionRate,
      averagePerPost,
      averageReachPerPost,
      averageRatePerPost,
      benchmark,
      reachVerdict,
      followerVerdict,
    ],
  )

  const reset = () => {
    setPlatform('Instagram')
    setFollowers('')
    setLikes('')
    setComments('')
    setShares('')
    setSaves('')
    setReach('')
    setImpressions('')
    setPosts('')
  }

  return (
    <ToolShell
      inputTitle="Your numbers"
      outputTitle="Engagement rate"
      inputAccent="mint"
      outputAccent="coral"
      input={
        <>
          <div>
            <label className="label" htmlFor="er-platform">
              Platform
            </label>
            <select
              id="er-platform"
              className="select"
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
            >
              {BENCHMARKS.map((b) => (
                <option key={b.platform} value={b.platform}>
                  {b.platform}
                </option>
              ))}
            </select>
            <p className="hint mt-1">Sets the benchmark ranges used for the verdict.</p>
          </div>

          <ToolInput
            id="er-followers"
            label="Followers"
            value={followers}
            onChange={setFollowers}
            type="text"
            placeholder="10000"
            hint="Accepts 10000, 10,000 or 10k."
          />
          <ToolInput
            id="er-likes"
            label="Likes"
            value={likes}
            onChange={setLikes}
            type="text"
            placeholder="420"
          />
          <ToolInput
            id="er-comments"
            label="Comments"
            value={comments}
            onChange={setComments}
            type="text"
            placeholder="38"
          />
          <ToolInput
            id="er-shares"
            label="Shares"
            value={shares}
            onChange={setShares}
            type="text"
            placeholder="12"
          />
          <ToolInput
            id="er-saves"
            label="Saves"
            value={saves}
            onChange={setSaves}
            type="text"
            placeholder="60"
          />
          <ToolInput
            id="er-reach"
            label="Reach"
            value={reach}
            onChange={setReach}
            type="text"
            placeholder="8500"
            hint="People who saw the post, including non-followers."
          />
          <ToolInput
            id="er-impressions"
            label="Impressions"
            value={impressions}
            onChange={setImpressions}
            type="text"
            placeholder="12000"
          />
          <ToolInput
            id="er-posts"
            label="Posts in this period (optional)"
            value={posts}
            onChange={setPosts}
            type="text"
            placeholder="10"
            hint="Used to work out the average per post."
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={reset}>
              Reset
            </Button>
          </div>
        </>
      }
      output={
        <>
          {!hasInput ? (
            <EmptyState
              icon={<Percent className="h-6 w-6" aria-hidden />}
              title="No numbers yet"
              description="Enter your likes, comments, shares and reach to calculate the rate."
            />
          ) : (
            <>
              <StatRow>
                <StatBox
                  label="Reach-based rate"
                  value={numbers.reach > 0 ? pct(reachRate) : '—'}
                  tone="yellow"
                  hint={
                    reachVerdict
                      ? `${reachVerdict.label} (${benchmark.reachLow}–${benchmark.reachHigh}%)`
                      : 'needs reach'
                  }
                />
                <StatBox
                  label="Follower-based rate"
                  value={numbers.followers > 0 ? pct(followerRate) : '—'}
                  tone="blue"
                  hint={
                    followerVerdict
                      ? `${followerVerdict.label} (${benchmark.followerLow}–${benchmark.followerHigh}%)`
                      : 'needs followers'
                  }
                />
                <StatBox
                  label="Per-impression rate"
                  value={numbers.impressions > 0 ? pct(impressionRate) : '—'}
                  tone="mint"
                />
                <StatBox
                  label="Avg per post"
                  value={averagePerPost.toLocaleString()}
                  tone="coral"
                  hint={numbers.posts > 0 ? 'engagements' : 'total engagements'}
                />
              </StatRow>

              <OutputHeading>Formulas</OutputHeading>
              <div className="flex flex-col gap-2 border-2 border-ink bg-card p-3 font-mono text-[12px]">
                <p>
                  reach-based = (likes + comments + shares + saves) / reach × 100 ={' '}
                  <span className="font-bold">
                    {numbers.reach > 0 ? pct(reachRate) : '—'}
                  </span>
                </p>
                <p>
                  follower-based = (likes + comments + shares + saves) / followers × 100 ={' '}
                  <span className="font-bold">
                    {numbers.followers > 0 ? pct(followerRate) : '—'}
                  </span>
                </p>
                <p>
                  per-impression = total engagements / impressions × 100 ={' '}
                  <span className="font-bold">
                    {numbers.impressions > 0 ? pct(impressionRate) : '—'}
                  </span>
                </p>
                <p>
                  average per post = total engagements / posts ={' '}
                  <span className="font-bold">{averagePerPost.toLocaleString()}</span>
                  {numbers.posts > 0 ? ` across ${numbers.posts} posts` : ' (no post count given)'}
                </p>
                <p>
                  average rate per post = avg engagements / avg reach × 100 ={' '}
                  <span className="font-bold">
                    {averageReachPerPost > 0 ? pct(averageRatePerPost) : '—'}
                  </span>
                </p>
              </div>

              <OutputHeading>Breakdown</OutputHeading>
              <table className="w-full border-collapse text-sm">
                <tbody>
                  {[
                    ['Likes', numbers.likes],
                    ['Comments', numbers.comments],
                    ['Shares', numbers.shares],
                    ['Saves', numbers.saves],
                    ['Total engagements', totalEngagements],
                    ['Reach', numbers.reach],
                    ['Impressions', numbers.impressions],
                    ['Followers', numbers.followers],
                  ].map(([label, value]) => (
                    <tr key={String(label)} className="border-b border-ink-200">
                      <th
                        scope="row"
                        className="py-1.5 pr-3 text-left font-display text-xs uppercase tracking-wide"
                      >
                        {label}
                      </th>
                      <td className="py-1.5 text-right font-mono font-bold">
                        {Number(value).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <OutputHeading>Typical ranges on {platform}</OutputHeading>
              <div className="flex flex-wrap gap-1">
                <Tag tone="yellow">
                  Reach-based {benchmark.reachLow}–{benchmark.reachHigh}%
                </Tag>
                <Tag tone="blue">
                  Follower-based {benchmark.followerLow}–{benchmark.followerHigh}%
                </Tag>
              </div>
              <p className="hint">
                {tool.name} uses widely reported ranges as guidance. Engagement depends on
                format, audience size and posting frequency.
              </p>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={summary} label="Copy summary" size="sm" />
              </div>
            </>
          )}
        </>
      }
    />
  )
}

/**
 * The sizes and text limits each social platform actually uses.
 *
 * The pixel sizes come from the platforms' own guidance; the text limits are
 * the ones the apps enforce. Nothing here is a guess, and nothing here is
 * fetched from the internet.
 */

export interface PostFormat {
  /** The platform this format belongs to. */
  platform: string
  /** The name shown in the dropdown. */
  label: string
  width: number
  height: number
  /** The largest caption the platform accepts. */
  captionLimit: number
  /** How many hashtags the platform tolerates before it stops counting. */
  hashtagLimit: number
  /** A note about how the format is used. */
  note: string
}

export const POST_FORMATS: PostFormat[] = [
  {
    platform: 'Instagram',
    label: 'Instagram post — 1080 × 1080 square',
    width: 1080,
    height: 1080,
    captionLimit: 2200,
    hashtagLimit: 30,
    note: 'A square fits the feed without any cropping.',
  },
  {
    platform: 'Instagram',
    label: 'Instagram portrait — 1080 × 1350',
    width: 1080,
    height: 1350,
    captionLimit: 2200,
    hashtagLimit: 30,
    note: 'The tallest image the feed shows in full.',
  },
  {
    platform: 'Instagram',
    label: 'Instagram story — 1080 × 1920',
    width: 1080,
    height: 1920,
    captionLimit: 2200,
    hashtagLimit: 30,
    note: 'Stories are vertical and always cover the whole screen.',
  },
  {
    platform: 'Facebook',
    label: 'Facebook link card — 1200 × 630',
    width: 1200,
    height: 630,
    captionLimit: 63206,
    hashtagLimit: 5,
    note: 'This is the size a shared link is cropped to.',
  },
  {
    platform: 'LinkedIn',
    label: 'LinkedIn post — 1200 × 627',
    width: 1200,
    height: 627,
    captionLimit: 3000,
    hashtagLimit: 10,
    note: 'LinkedIn crops anything wider than this.',
  },
  {
    platform: 'X',
    label: 'X post — 1600 × 900',
    width: 1600,
    height: 900,
    captionLimit: 280,
    hashtagLimit: 3,
    note: 'Images in a post are shown in a 16:9 frame.',
  },
  {
    platform: 'TikTok',
    label: 'TikTok cover — 1080 × 1920',
    width: 1080,
    height: 1920,
    captionLimit: 2200,
    hashtagLimit: 10,
    note: 'The cover frame is vertical; the safe area is the middle.',
  },
  {
    platform: 'Pinterest',
    label: 'Pinterest pin — 1000 × 1500',
    width: 1000,
    height: 1500,
    captionLimit: 500,
    hashtagLimit: 20,
    note: 'Pinterest pins are vertical, with a 2:3 ratio.',
  },
  {
    platform: 'YouTube',
    label: 'YouTube community post — 1280 × 720',
    width: 1280,
    height: 720,
    captionLimit: 5000,
    hashtagLimit: 15,
    note: 'The image above a YouTube community post.',
  },
]

/** How many characters a caption uses against a platform's limit. */
export function captionUsage(caption: string, limit: number): {
  used: number
  limit: number
  remaining: number
  over: boolean
} {
  const used = [...caption].length
  return {
    used,
    limit,
    remaining: limit - used,
    over: used > limit,
  }
}

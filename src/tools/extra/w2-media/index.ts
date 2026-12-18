import { defineTools } from '../../define'
import type { ToolMeta } from '@/types/tool'

/**
 * Wave-two media tools.
 *
 * Every entry here works entirely in the browser: files are read with the
 * File API, decoded with the Web Audio API or a `<video>` element, and
 * processed on a canvas or in plain JavaScript. Nothing is ever uploaded.
 */
export const w2MediaTools: ToolMeta[] = defineTools([
  {
    id: 'media-audio-metadata-viewer',
    name: 'Audio Metadata Viewer',
    slug: 'media-audio-metadata-viewer',
    description:
      "Read an audio file's tags and container details — artist, title, album, year, genre, bitrate and duration.",
    categoryId: 'audio',
    icon: 'FileAudio',
    keywords: ['metadata', 'ID3 tags', 'artist', 'album', 'bitrate', 'duration'],
    tags: ['audio', 'metadata'],
    aliases: [
      'what are the tags in my audio file',
      'read the id3 tags of this mp3',
      'show me the metadata of this song',
      'who recorded this track',
    ],
    featured: false,
    popular: false,
    load: () => import('./audio-metadata'),
  },
  {
    id: 'media-audio-bitrate-calculator',
    name: 'Audio Bitrate Calculator',
    slug: 'media-audio-bitrate-calculator',
    description:
      'Work out an audio file’s bitrate from its size and length, or the size a target bitrate would produce.',
    categoryId: 'audio',
    icon: 'Calculator',
    keywords: ['bitrate', 'kbps', 'CBR', 'VBR', 'sample rate', 'file size'],
    tags: ['audio', 'bitrate'],
    aliases: [
      'what bitrate is my audio',
      'calculate the bitrate of this mp3',
      'how big is a 320 kbps song',
      'convert kbps to file size',
    ],
    featured: false,
    popular: false,
    load: () => import('./bitrate-calculator'),
  },
  {
    id: 'media-audio-loop-builder',
    name: 'Audio Loop Builder',
    slug: 'media-audio-loop-builder',
    description:
      'Trim an audio file into a loop with adjustable fades and a repeat count, then export the clip as a WAV.',
    categoryId: 'audio',
    icon: 'Repeat',
    keywords: ['loop', 'trim', 'fade in', 'fade out', 'clip', 'repeat'],
    tags: ['audio', 'edit'],
    aliases: [
      'make a loop from this audio',
      'trim my song and fade the ends',
      'cut a clip out of this recording',
      'loop this audio with a fade',
    ],
    featured: false,
    popular: false,
    load: () => import('./audio-loop-builder'),
  },
  {
    id: 'media-audio-silence-detector',
    name: 'Audio Silence Detector',
    slug: 'media-audio-silence-detector',
    description:
      'Find the silent stretches in an audio file using a dBFS threshold, with the start and end time of each.',
    categoryId: 'audio',
    icon: 'Volume2',
    keywords: ['silence', 'quiet', 'dBFS', 'threshold', 'gaps', 'noise floor'],
    tags: ['audio', 'analysis'],
    aliases: [
      'find the silent parts of this recording',
      'where are the quiet gaps in my audio',
      'detect silence in this wav file',
      'show me the silent regions',
    ],
    featured: false,
    popular: false,
    load: () => import('./audio-silence-detector'),
  },
  {
    id: 'media-audio-level-meter',
    name: 'Audio Level Meter',
    slug: 'media-audio-level-meter',
    description:
      'Watch the level of a file as it plays, with a live dBFS meter, a peak hold and the RMS level of the whole recording.',
    categoryId: 'audio',
    icon: 'Gauge',
    keywords: ['level meter', 'dBFS', 'RMS', 'peak hold', 'meter', 'VU'],
    tags: ['audio', 'analysis', 'metering'],
    aliases: [
      'show me the level of this recording',
      'what is the rms level of this file',
      'live dB meter',
      'check the levels of my audio',
    ],
    featured: false,
    popular: false,
    load: () => import('./audio-level-meter'),
  },
  {
    id: 'media-video-frame-grabber',
    name: 'Video Frame Grabber',
    slug: 'media-video-frame-grabber',
    description:
      'Scrub a video and capture the current frame as a PNG or JPEG, with frame-by-frame stepping.',
    categoryId: 'video',
    icon: 'Camera',
    keywords: ['frame', 'screenshot', 'grab frame', 'PNG', 'JPEG', 'still'],
    tags: ['video', 'capture'],
    aliases: [
      'grab a frame from this video',
      'take a screenshot of a video',
      'save this frame as a png',
      'step through the frames of this video',
    ],
    featured: false,
    popular: true,
    load: () => import('./video-frame-grabber'),
  },
  {
    id: 'media-video-bitrate-calculator',
    name: 'Video Bitrate Calculator',
    slug: 'media-video-bitrate-calculator',
    description:
      'Work out a video’s bitrate from its size and length, and see what that means for the picture quality.',
    categoryId: 'video',
    icon: 'Activity',
    keywords: ['bitrate', 'kbps', 'Mbps', 'resolution', 'quality', 'file size'],
    tags: ['video', 'bitrate'],
    aliases: [
      'what bitrate is my video',
      'calculate the bitrate of this mp4',
      'how much bitrate do i need for 1080p',
      'work out video quality from file size',
    ],
    featured: false,
    popular: false,
    load: () => import('./bitrate-calculator'),
  },
  {
    id: 'media-video-aspect-ratio-cropper',
    name: 'Video Aspect Ratio Cropper',
    slug: 'media-video-aspect-ratio-cropper',
    description:
      'Crop a video frame to a target aspect ratio with a draggable crop rectangle, previewed on a canvas.',
    categoryId: 'video',
    icon: 'Crop',
    keywords: ['crop', 'aspect ratio', '16:9', '9:16', 'square', 'portrait'],
    tags: ['video', 'edit'],
    aliases: [
      'crop this video to 9:16',
      'change the aspect ratio of my video',
      'make this video square',
      'cut a vertical crop from this footage',
    ],
    featured: false,
    popular: false,
    load: () => import('./video-aspect-ratio-cropper'),
  },
  {
    id: 'media-video-metadata-viewer',
    name: 'Video Metadata Viewer',
    slug: 'media-video-metadata-viewer',
    description:
      'Show a video’s resolution, aspect ratio, frame rate, duration, codec hints and file size.',
    categoryId: 'video',
    icon: 'Clapperboard',
    keywords: ['metadata', 'resolution', 'frame rate', 'aspect ratio', 'codec', 'duration'],
    tags: ['video', 'metadata'],
    aliases: [
      'what resolution is this video',
      'show me the details of this mp4',
      'what is the frame rate of this clip',
      'check the codec of this video file',
    ],
    featured: false,
    popular: false,
    load: () => import('./video-metadata-viewer'),
  },
  {
    id: 'media-subtitle-generator',
    name: 'Subtitle Generator',
    slug: 'media-subtitle-generator',
    description:
      'Turn a timed transcript into a valid SRT or WebVTT subtitle file with start and end time codes.',
    categoryId: 'video',
    icon: 'Captions',
    keywords: ['subtitles', 'SRT', 'WebVTT', 'captions', 'transcript', 'timecode'],
    tags: ['video', 'subtitles'],
    aliases: [
      'make an srt file from my transcript',
      'turn this transcript into subtitles',
      'generate webvtt captions',
      'add time codes to my subtitles',
    ],
    featured: false,
    popular: true,
    load: () => import('./subtitle-generator'),
  },
])

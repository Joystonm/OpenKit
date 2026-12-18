import { useEffect, useMemo, useRef, useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatBytes, loadImage, safeFilename } from '@/utils/download'
import { createCanvas, drawImageFitted, getContext } from './lib/canvas'
import { decodeGif, encodeGif } from './lib/gif'
import type { GifFrameInput } from './lib/gif'
import { createZip } from './lib/zip'
import {
  ColorField,
  DownloadBlobButton,
  ImagePreview,
  NumberField,
  ResetButton,
  SliderField,
  useBlobUrl,
} from './lib/workspace'

/** Build, compress and explode GIF animations. */
export default function GifTool({ tool }: ToolComponentProps) {
  if (tool.id === 'gif-maker') return <GifMaker />
  if (tool.id === 'gif-compressor') return <GifCompressor />
  return <GifToFrames />
}

/* -------------------------------------------------------------------------- */
/*                                GIF maker                                   */
/* -------------------------------------------------------------------------- */

/** Build an animated GIF out of a series of pictures. */
function GifMaker() {
  const [files, setFiles] = useState<File[]>([])
  const [images, setImages] = useState<HTMLImageElement[]>([])
  const [width, setWidth] = useState(480)
  const [delay, setDelay] = useState(120)
  const [loop, setLoop] = useState(0)
  const [background, setBackground] = useState('#ffffff')
  const [blob, setBlob] = useState<Blob | null>(null)
  const [error, setError] = useState<string | null>(null)

  const previewUrl = useBlobUrl(blob)

  // The object URLs stay alive while the frames are in the list, because the
  // pictures are drawn again every time a setting changes.
  const urlsRef = useRef<string[]>([])
  useEffect(() => {
    return () => {
      for (const url of urlsRef.current) URL.revokeObjectURL(url)
      urlsRef.current = []
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    if (!files.length) {
      setImages([])
      setBlob(null)
      return
    }
    const run = async () => {
      const loaded: HTMLImageElement[] = []
      const urls: string[] = []
      for (const file of files) {
        const url = URL.createObjectURL(file)
        try {
          const img = await loadImage(url)
          if (cancelled) {
            URL.revokeObjectURL(url)
            return
          }
          loaded.push(img)
          urls.push(url)
        } catch {
          URL.revokeObjectURL(url)
          setError(`“${file.name}” could not be decoded and was skipped.`)
        }
      }
      if (cancelled) {
        for (const url of urls) URL.revokeObjectURL(url)
        return
      }
      for (const url of urlsRef.current) URL.revokeObjectURL(url)
      urlsRef.current = urls
      setImages(loaded)
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [files])

  useEffect(() => {
    let cancelled = false
    if (!images.length) {
      setBlob(null)
      return
    }

    const run = async () => {
      try {
        const targetWidth = Math.max(16, Math.min(1200, Math.round(width)))
        const aspect = images[0].naturalHeight / Math.max(1, images[0].naturalWidth)
        const targetHeight = Math.max(1, Math.round(targetWidth * aspect))

        const frames: GifFrameInput[] = []
        for (const img of images) {
          const canvas = createCanvas(targetWidth, targetHeight)
          const ctx = getContext(canvas)
          ctx.fillStyle = background
          ctx.fillRect(0, 0, targetWidth, targetHeight)
          drawImageFitted(ctx, img, 0, 0, targetWidth, targetHeight, 'cover')
          const data = ctx.getImageData(0, 0, targetWidth, targetHeight)
          frames.push({
            width: targetWidth,
            height: targetHeight,
            rgba: data.data,
            delayMs: delay,
          })
        }

        const bytes = encodeGif(frames, loop)
        const result = new Blob([bytes], { type: 'image/gif' })
        if (!cancelled) {
          setBlob(result)
          setError(null)
        }
      } catch (cause) {
        if (!cancelled) {
          setBlob(null)
          setError(cause instanceof Error ? cause.message : 'The GIF could not be built.')
        }
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [images, width, delay, loop, background])

  return (
    <ToolShell
      inputTitle="Frames"
      outputTitle="Animated GIF"
      inputAccent="coral"
      outputAccent="mint"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2">
          <NumberField
            label="Frame width"
            value={width}
            onChange={setWidth}
            min={16}
            max={1200}
            step={10}
            suffix="px"
            hint="Every frame is scaled to this width; the height follows the first picture."
          />
          <SliderField
            label="Frame duration"
            value={delay}
            onChange={setDelay}
            min={20}
            max={2000}
            step={10}
            format={(value) => `${value}ms`}
          />
          <NumberField
            label="Loops"
            value={loop}
            onChange={setLoop}
            min={0}
            max={100}
            hint="0 means play forever."
          />
          <ColorField label="Background" value={background} onChange={setBackground} />
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(next) => setFiles((current) => [...current, ...next])}
            accept="image/*"
            multiple
            label="Drop the frames in order"
            hint="The first picture decides the aspect ratio of the animation"
          />
          {files.length > 0 && (
            <>
              <ol className="flex flex-col gap-1 text-xs">
                {files.map((file, index) => (
                  <li key={`${file.name}-${index}`} className="truncate font-mono">
                    {index + 1}. {file.name}
                  </li>
                ))}
              </ol>
              <div className="flex justify-end">
                <ResetButton
                  onReset={() => {
                    for (const url of urlsRef.current) URL.revokeObjectURL(url)
                    urlsRef.current = []
                    setFiles([])
                    setImages([])
                    setBlob(null)
                    setError(null)
                  }}
                  label="Remove all frames"
                />
              </div>
            </>
          )}
          {error && <ErrorState message={error} />}
        </>
      }
      output={
        <>
          {blob && (
            <StatRow>
              <StatBox label="Frames" value={String(images.length)} tone="coral" />
              <StatBox
                label="Size"
                value={`${width} × ${Math.round((width * (images[0]?.naturalHeight ?? width)) / Math.max(1, images[0]?.naturalWidth ?? width))}`}
                tone="blue"
              />
              <StatBox label="Duration" value={`${Math.round((images.length * delay) / 1000)}s`} tone="yellow" />
              <StatBox label="File size" value={formatBytes(blob.size)} tone="mint" />
            </StatRow>
          )}
          {previewUrl && (
            <ImagePreview
              src={previewUrl}
              alt="Animated GIF preview"
              caption="The animation plays in the browser"
              className="max-h-[420px] max-w-full object-contain"
            />
          )}
          <DownloadBlobButton blob={blob} filename="animation.gif" label="Download GIF" />
        </>
      }
    />
  )
}

/* -------------------------------------------------------------------------- */
/*                              GIF compressor                                */
/* -------------------------------------------------------------------------- */

/** Re-encode a GIF with fewer colours, fewer frames or smaller dimensions. */
function GifCompressor() {
  const [file, setFile] = useState<File | null>(null)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [original, setOriginal] = useState<{ size: number; frames: number; width: number; height: number } | null>(null)
  const [colours, setColours] = useState(128)
  const [scale, setScale] = useState(100)
  const [every, setEvery] = useState(1)
  const [error, setError] = useState<string | null>(null)

  const previewUrl = useBlobUrl(blob)

  useEffect(() => {
    let cancelled = false
    if (!file) {
      setBlob(null)
      setOriginal(null)
      return
    }

    const run = async () => {
      try {
        const bytes = new Uint8Array(await file.arrayBuffer())
        const decoded = decodeGif(bytes)
        const factor = Math.max(0.1, Math.min(1, scale / 100))
        const targetWidth = Math.max(1, Math.round(decoded.width * factor))
        const targetHeight = Math.max(1, Math.round(decoded.height * factor))
        const stride = Math.max(1, Math.round(every))

        const frames: GifFrameInput[] = []
        decoded.frames.forEach((frame, index) => {
          if (index % stride !== 0) return
          if (targetWidth === decoded.width && targetHeight === decoded.height) {
            frames.push({
              width: decoded.width,
              height: decoded.height,
              rgba: frame.rgba,
              delayMs: frame.delayMs * stride,
            })
            return
          }
          const canvas = createCanvas(targetWidth, targetHeight)
          const ctx = getContext(canvas)
          const source = createCanvas(decoded.width, decoded.height)
          const sourceCtx = getContext(source)
          sourceCtx.putImageData(new ImageData(frame.rgba, decoded.width, decoded.height), 0, 0)
          ctx.imageSmoothingEnabled = true
          ctx.imageSmoothingQuality = 'high'
          ctx.drawImage(source, 0, 0, targetWidth, targetHeight)
          const data = ctx.getImageData(0, 0, targetWidth, targetHeight)
          frames.push({
            width: targetWidth,
            height: targetHeight,
            rgba: data.data,
            delayMs: frame.delayMs * stride,
          })
        })

        if (!frames.length) throw new Error('No frames were left after dropping frames.')

        const encoded = encodeGif(frames, decoded.loopCount, colours)
        const result = new Blob([encoded], { type: 'image/gif' })
        if (!cancelled) {
          setBlob(result)
          setOriginal({
            size: file.size,
            frames: decoded.frames.length,
            width: decoded.width,
            height: decoded.height,
          })
          setError(null)
        }
      } catch (cause) {
        if (!cancelled) {
          setBlob(null)
          setOriginal(null)
          setError(
            cause instanceof Error
              ? cause.message
              : 'That GIF could not be read or re-encoded.',
          )
        }
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [file, colours, scale, every])

  const saved = original && blob ? Math.round(((original.size - blob.size) / original.size) * 100) : 0

  return (
    <ToolShell
      inputTitle="GIF"
      outputTitle="Compressed GIF"
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2">
          <SliderField
            label="Colours"
            value={colours}
            onChange={setColours}
            min={2}
            max={256}
            step={2}
            format={(value) => `${value}`}
            hint="Fewer colours mean a smaller palette, which is where most of the saving comes from."
          />
          <SliderField
            label="Scale"
            value={scale}
            onChange={setScale}
            min={10}
            max={100}
            step={5}
            format={(value) => `${value}%`}
          />
          <NumberField
            label="Keep every Nth frame"
            value={every}
            onChange={setEvery}
            min={1}
            max={10}
            hint="2 keeps half the frames and doubles the delay of each one."
          />
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => setFile(files[0] ?? null)}
            accept="image/gif,.gif"
            label="Drop a GIF to compress"
            hint="The file is decoded and re-encoded in this tab"
          />
          {file && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="truncate font-mono">
                {file.name} · {formatBytes(file.size)}
              </span>
              <ResetButton
                onReset={() => {
                  setFile(null)
                  setBlob(null)
                  setError(null)
                }}
              />
            </div>
          )}
          {error && <ErrorState message={error} />}
        </>
      }
      output={
        <>
          {blob && original && (
            <StatRow>
              <StatBox label="Original" value={formatBytes(original.size)} />
              <StatBox label="Compressed" value={formatBytes(blob.size)} tone="mint" />
              <StatBox
                label="Saved"
                value={`${saved}%`}
                tone={saved > 0 ? 'mint' : 'coral'}
                hint={saved > 0 ? undefined : 'Try fewer colours or a smaller scale.'}
              />
              <StatBox
                label="Frames"
                value={`${original.frames} → ${Math.ceil(original.frames / Math.max(1, every))}`}
                tone="blue"
              />
              <StatBox
                label="Size"
                value={`${original.width} × ${original.height} → ${Math.round(original.width * scale / 100)} × ${Math.round(original.height * scale / 100)}`}
                tone="yellow"
              />
            </StatRow>
          )}
          {previewUrl && (
            <ImagePreview src={previewUrl} alt="Compressed GIF preview" caption="Compressed animation" />
          )}
          <DownloadBlobButton
            blob={blob}
            filename={file ? `${safeFilename(file.name.replace(/\.gif$/i, ''))}-compressed.gif` : 'compressed.gif'}
            label="Download compressed GIF"
          />
          <p className="hint">
            Reducing colours or frames changes how the animation looks. Compare the preview above
            with the original before you use it.
          </p>
        </>
      }
    />
  )
}

/* -------------------------------------------------------------------------- */
/*                              GIF to frames                                 */
/* -------------------------------------------------------------------------- */

/** Explode an animated GIF into individual PNG frames. */
function GifToFrames() {
  const [file, setFile] = useState<File | null>(null)
  const [frames, setFrames] = useState<Array<{ name: string; blob: Blob; delayMs: number }>>([])
  const [zip, setZip] = useState<Blob | null>(null)
  const [info, setInfo] = useState<{ width: number; height: number; loop: number; duration: number } | null>(null)
  const [error, setError] = useState<string | null>(null)

  const firstUrl = useBlobUrl(frames[0]?.blob ?? null)

  useEffect(() => {
    let cancelled = false
    if (!file) {
      setFrames([])
      setZip(null)
      setInfo(null)
      return
    }

    const run = async () => {
      try {
        const bytes = new Uint8Array(await file.arrayBuffer())
        const decoded = decodeGif(bytes)
        const base = safeFilename(file.name.replace(/\.gif$/i, ''))
        const results: Array<{ name: string; blob: Blob; delayMs: number }> = []

        for (const frame of decoded.frames) {
          const canvas = createCanvas(decoded.width, decoded.height)
          const ctx = getContext(canvas)
          ctx.putImageData(new ImageData(frame.rgba, decoded.width, decoded.height), 0, 0)
          const blob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob((b) => resolve(b), 'image/png'),
          )
          if (!blob) throw new Error('A frame could not be encoded as PNG.')
          results.push({
            name: `${base}-frame-${String(frame.index + 1).padStart(3, '0')}.png`,
            blob,
            delayMs: frame.delayMs,
          })
        }

        const archive = await createZip(results.map((frame) => ({ name: frame.name, data: frame.blob })))

        if (!cancelled) {
          setFrames(results)
          setZip(archive)
          setInfo({
            width: decoded.width,
            height: decoded.height,
            loop: decoded.loopCount,
            duration: decoded.frames.reduce((sum, frame) => sum + frame.delayMs, 0),
          })
          setError(null)
        }
      } catch (cause) {
        if (!cancelled) {
          setFrames([])
          setZip(null)
          setInfo(null)
          setError(
            cause instanceof Error ? cause.message : 'That GIF could not be read.',
          )
        }
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [file])

  const totalSize = useMemo(
    () => frames.reduce((sum, frame) => sum + frame.blob.size, 0),
    [frames],
  )

  return (
    <ToolShell
      inputTitle="GIF"
      outputTitle="Frames"
      inputAccent="blue"
      outputAccent="yellow"
      input={
        <>
          <FileDrop
            onFiles={(files) => setFile(files[0] ?? null)}
            accept="image/gif,.gif"
            label="Drop an animated GIF"
            hint="Every frame is written out as a PNG"
          />
          {file && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="truncate font-mono">
                {file.name} · {formatBytes(file.size)}
              </span>
              <ResetButton
                onReset={() => {
                  setFile(null)
                  setFrames([])
                  setError(null)
                }}
              />
            </div>
          )}
          {error && <ErrorState message={error} />}
        </>
      }
      output={
        <>
          {info && (
            <StatRow>
              <StatBox label="Frames" value={String(frames.length)} tone="blue" />
              <StatBox label="Size" value={`${info.width} × ${info.height}`} tone="yellow" />
              <StatBox label="Duration" value={`${(info.duration / 1000).toFixed(2)}s`} tone="coral" />
              <StatBox label="Loops" value={info.loop === 0 ? 'forever' : String(info.loop)} tone="mint" />
              <StatBox label="Total PNG size" value={formatBytes(totalSize)} />
            </StatRow>
          )}
          {firstUrl && (
            <ImagePreview src={firstUrl} alt="First frame" caption="The first frame of the GIF" />
          )}
          {frames.length > 0 && (
            <>
              <DownloadBlobButton
                blob={zip}
                filename={file ? `${safeFilename(file.name.replace(/\.gif$/i, ''))}-frames.zip` : 'frames.zip'}
                label="Download all frames (zip)"
                variant="primary"
              />
              <details className="card-brutal p-3">
                <summary className="cursor-pointer font-display text-sm font-bold">
                  Individual frames ({frames.length})
                </summary>
                <ul className="mt-3 flex flex-col gap-2">
                  {frames.map((frame) => (
                    <li
                      key={frame.name}
                      className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-200 pb-2"
                    >
                      <span className="min-w-0 truncate font-mono text-xs">{frame.name}</span>
                      <span className="font-mono text-[10px] text-ink-600">
                        {frame.delayMs}ms · {formatBytes(frame.blob.size)}
                      </span>
                      <DownloadBlobButton
                        blob={frame.blob}
                        filename={frame.name}
                        label="Download"
                        size="sm"
                        variant="secondary"
                      />
                    </li>
                  ))}
                </ul>
              </details>
            </>
          )}
        </>
      }
    />
  )
}

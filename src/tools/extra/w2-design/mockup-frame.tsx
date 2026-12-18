import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolOutput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { DEVICE_PRESETS, buildFrameCss, type DeviceId } from './lib'
import { ColorField, LiveRegion, NumberField, SelectField, SpecList } from './shared'

const DEVICE_OPTIONS = (Object.keys(DEVICE_PRESETS) as DeviceId[]).map((id) => ({
  value: id,
  label: DEVICE_PRESETS[id].label,
}))

/**
 * Device mockup frame generator.
 *
 * Builds the CSS for a phone, tablet or browser frame with the chosen
 * bezel, radius and shadow.
 */
export default function MockupFrameGenerator({ tool }: ToolComponentProps) {
  const [device, setDevice] = useState<DeviceId>('phone')
  const [frameColor, setFrameColor] = useState('#1C1C1E')
  const [radius, setRadius] = useState(56)
  const [bezel, setBezel] = useState(12)
  const [shadowX, setShadowX] = useState(0)
  const [shadowY, setShadowY] = useState(30)
  const [shadowBlur, setShadowBlur] = useState(60)
  const [shadowSpread, setShadowSpread] = useState(-12)
  const [shadowColor, setShadowColor] = useState('rgba(16, 24, 40, 0.35)')
  const [screenColor, setScreenColor] = useState('#FFFFFF')

  const preset = DEVICE_PRESETS[device]

  const frame = useMemo(
    () =>
      buildFrameCss({
        device,
        frameColor,
        radius,
        bezel,
        shadowOffsetX: shadowX,
        shadowOffsetY: shadowY,
        shadowBlur,
        shadowSpread,
        shadowColor,
        screenColor,
      }),
    [
      device,
      frameColor,
      radius,
      bezel,
      shadowX,
      shadowY,
      shadowBlur,
      shadowSpread,
      shadowColor,
      screenColor,
    ],
  )

  const previewScale = Math.min(0.5, 200 / preset.width)

  return (
    <ToolShell
      inputTitle="Frame"
      outputTitle={`${tool.name} output`}
      inputAccent="coral"
      outputAccent="yellow"
      settings={
        <div className="flex flex-wrap items-end gap-4">
          <SelectField
            id="frame-device"
            label="Device"
            value={device}
            options={DEVICE_OPTIONS}
            onChange={(value) => setDevice(value as DeviceId)}
          />
          <NumberField
            id="frame-radius"
            label="Corner radius (px)"
            value={radius}
            min={0}
            max={120}
            onChange={setRadius}
          />
          <NumberField
            id="frame-bezel"
            label="Bezel (px)"
            value={bezel}
            min={0}
            max={40}
            onChange={setBezel}
          />
          <Button
            variant="secondary"
            onClick={() => {
              setDevice('phone')
              setFrameColor('#1C1C1E')
              setRadius(56)
              setBezel(12)
              setShadowX(0)
              setShadowY(30)
              setShadowBlur(60)
              setShadowSpread(-12)
              setShadowColor('rgba(16, 24, 40, 0.35)')
              setScreenColor('#FFFFFF')
            }}
          >
            Reset
          </Button>
        </div>
      }
      input={
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-wrap items-end gap-4">
            <ColorField
              id="frame-color"
              label="Frame colour"
              value={frameColor}
              onChange={setFrameColor}
            />
            <ColorField
              id="frame-screen"
              label="Screen colour"
              value={screenColor}
              onChange={setScreenColor}
            />
          </div>
          <div className="flex flex-wrap items-end gap-4">
            <NumberField id="frame-shadow-x" label="Shadow X" value={shadowX} min={-80} max={80} onChange={setShadowX} />
            <NumberField id="frame-shadow-y" label="Shadow Y" value={shadowY} min={-80} max={160} onChange={setShadowY} />
            <NumberField id="frame-shadow-blur" label="Blur" value={shadowBlur} min={0} max={200} onChange={setShadowBlur} />
            <NumberField id="frame-shadow-spread" label="Spread" value={shadowSpread} min={-80} max={80} onChange={setShadowSpread} />
            <div className="min-w-0">
              <label className="label" htmlFor="frame-shadow-color">
                Shadow colour
              </label>
              <input
                id="frame-shadow-color"
                type="text"
                className="input w-52 font-mono"
                value={shadowColor}
                onChange={(event) => setShadowColor(event.target.value)}
                spellCheck={false}
              />
            </div>
          </div>
          <div className="border-2 border-ink bg-card p-3">
            <span className="font-display text-xs font-bold uppercase tracking-wider text-ink-600">
              Preview
            </span>
            <div
              className="mt-3 overflow-hidden"
              style={{ height: `${preset.height * previewScale}px` }}
            >
              <div
                style={{
                  width: `${preset.width}px`,
                  height: `${preset.height}px`,
                  padding: `${bezel}px`,
                  background: frameColor,
                  borderRadius: `${radius}px`,
                  boxShadow: `${shadowX}px ${shadowY}px ${shadowBlur}px ${shadowSpread}px ${shadowColor}`,
                  overflow: 'hidden',
                  boxSizing: 'border-box',
                  transform: `scale(${previewScale})`,
                  transformOrigin: 'top left',
                }}
              >
                {preset.hasChrome && (
                  <div
                    style={{
                      height: `${preset.chrome}px`,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '0 14px',
                      background: frameColor,
                      borderBottom: '1px solid rgba(255,255,255,0.12)',
                    }}
                  >
                    <span style={{ width: 10, height: 10, borderRadius: 999, background: 'rgba(255,255,255,0.28)' }} />
                    <span style={{ width: 10, height: 10, borderRadius: 999, background: 'rgba(255,255,255,0.28)' }} />
                    <span style={{ width: 10, height: 10, borderRadius: 999, background: 'rgba(255,255,255,0.28)' }} />
                  </div>
                )}
                <div
                  style={{
                    width: '100%',
                    height: `${frame.screenHeight}px`,
                    background: screenColor,
                    borderRadius: `${Math.max(0, radius - bezel)}px`,
                    overflow: 'hidden',
                    fontFamily: 'Inter, system-ui, sans-serif',
                    color: '#171717',
                  }}
                >
                  <div style={{ padding: '18px 16px' }}>
                    <p style={{ margin: 0, fontWeight: 700, fontSize: 16 }}>Screen</p>
                    <p style={{ margin: '6px 0 0', fontSize: 12, opacity: 0.6 }}>
                      {frame.screenWidth} × {frame.screenHeight}px
                    </p>
                  </div>
                </div>
              </div>
            </div>
            <p className="hint mt-2">
              Shown at {Math.round(previewScale * 100)}% — the CSS below uses the
              real {preset.width} × {preset.height}px size.
            </p>
          </div>
        </div>
      }
      output={
        <LiveRegion>
          <StatRow>
            <StatBox label="Frame" value={`${preset.width} × ${preset.height}`} tone="coral" />
            <StatBox
              label="Screen"
              value={`${frame.screenWidth} × ${frame.screenHeight}`}
              tone="blue"
            />
            <StatBox label="Bezel" value={`${bezel}px`} tone="mint" />
          </StatRow>
          <SpecList
            items={[
              { label: 'Device', value: preset.label },
              { label: 'Frame size', value: `${preset.width} × ${preset.height}px` },
              { label: 'Screen size', value: `${frame.screenWidth} × ${frame.screenHeight}px` },
              { label: 'Frame colour', value: frameColor },
              { label: 'Corner radius', value: `${radius}px` },
              { label: 'Bezel', value: `${bezel}px` },
              { label: 'Shadow', value: `${shadowX}px ${shadowY}px ${shadowBlur}px ${shadowSpread}px ${shadowColor}` },
            ]}
          />
          <ToolOutput
            value={frame.css}
            downloadName="device-frame.css"
            mime="text/css"
            emptyMessage="The CSS appears here."
          />
          <p className="hint">
            The screen is sized so the content area matches the device exactly.
            A browser frame keeps a 38px title bar above the screen.
          </p>
        </LiveRegion>
      }
    />
  )
}

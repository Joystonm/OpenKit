import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { calculateTiles, formatNumber, parseNumeric } from './lib'
import { Field, LiveRegion, Note, ResultTable } from './ui'

const DEFAULTS = {
  length: '3',
  width: '4',
  tileLength: '300',
  tileWidth: '300',
  grout: '3',
  waste: '10',
  perBox: '11',
  depth: '3',
}

/**
 * Tile calculator.
 *
 * Works out how many tiles a floor or wall needs. The layout count treats a
 * tile plus its grout joint as one module, which is what a tiler actually
 * measures out; the area count is the simpler "surface area divided by the
 * face of a tile" figure, shown alongside for comparison.
 */
export default function TileCalculator({ tool }: ToolComponentProps) {
  const [length, setLength] = useState(DEFAULTS.length)
  const [width, setWidth] = useState(DEFAULTS.width)
  const [tileLength, setTileLength] = useState(DEFAULTS.tileLength)
  const [tileWidth, setTileWidth] = useState(DEFAULTS.tileWidth)
  const [grout, setGrout] = useState(DEFAULTS.grout)
  const [waste, setWaste] = useState(DEFAULTS.waste)
  const [perBox, setPerBox] = useState(DEFAULTS.perBox)
  const [depth, setDepth] = useState(DEFAULTS.depth)

  const result = useMemo(() => {
    const lengthM = parseNumeric(length)
    const widthM = parseNumeric(width)
    const tileLengthMm = parseNumeric(tileLength)
    const tileWidthMm = parseNumeric(tileWidth)
    const groutMm = parseNumeric(grout)
    const wastePercent = parseNumeric(waste)
    const tilesPerBox = parseNumeric(perBox)
    const groutDepthMm = parseNumeric(depth)

    if (lengthM === null || lengthM <= 0) {
      return { ok: false as const, error: 'Enter a surface length greater than zero.' }
    }
    if (widthM === null || widthM <= 0) {
      return { ok: false as const, error: 'Enter a surface width greater than zero.' }
    }
    if (tileLengthMm === null || tileLengthMm <= 0) {
      return { ok: false as const, error: 'Enter a tile length greater than zero.' }
    }
    if (tileWidthMm === null || tileWidthMm <= 0) {
      return { ok: false as const, error: 'Enter a tile width greater than zero.' }
    }
    if (groutMm === null || groutMm < 0) {
      return { ok: false as const, error: 'Enter a grout width of zero or more.' }
    }
    if (wastePercent === null || wastePercent < 0) {
      return { ok: false as const, error: 'Enter a waste allowance of zero percent or more.' }
    }
    if (tilesPerBox === null || tilesPerBox <= 0) {
      return { ok: false as const, error: 'Enter how many tiles come in a box.' }
    }
    if (groutDepthMm === null || groutDepthMm < 0) {
      return { ok: false as const, error: 'Enter a grout depth of zero or more.' }
    }

    const tiles = calculateTiles({
      lengthM,
      widthM,
      tileLengthMm,
      tileWidthMm,
      groutMm,
      wastePercent,
      tilesPerBox,
      groutDepthMm,
    })

    const summary = [
      `Surface: ${formatNumber(tiles.floorAreaM2, 8)} m²`,
      `Tiles needed: ${tiles.tilesWithWaste} (including ${formatNumber(wastePercent)}% waste)`,
      `Boxes: ${tiles.boxesNeeded} of ${formatNumber(tilesPerBox)} tiles`,
      `Grout: ${formatNumber(tiles.groutLitres, 8)} litres`,
    ].join('\n')

    return { ok: true as const, error: null, tiles, summary, wastePercent, tilesPerBox }
  }, [length, width, tileLength, tileWidth, grout, waste, perBox, depth])

  const reset = () => {
    setLength(DEFAULTS.length)
    setWidth(DEFAULTS.width)
    setTileLength(DEFAULTS.tileLength)
    setTileWidth(DEFAULTS.tileWidth)
    setGrout(DEFAULTS.grout)
    setWaste(DEFAULTS.waste)
    setPerBox(DEFAULTS.perBox)
    setDepth(DEFAULTS.depth)
  }

  return (
    <ToolShell
      inputTitle="Surface and tiles"
      outputTitle={tool.name}
      input={
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field
              label="Surface length (m)"
              value={length}
              onChange={setLength}
              type="number"
              step="any"
              inputMode="decimal"
            />
            <Field
              label="Surface width (m)"
              value={width}
              onChange={setWidth}
              type="number"
              step="any"
              inputMode="decimal"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field
              label="Tile length (mm)"
              value={tileLength}
              onChange={setTileLength}
              type="number"
              step="any"
              inputMode="decimal"
            />
            <Field
              label="Tile width (mm)"
              value={tileWidth}
              onChange={setTileWidth}
              type="number"
              step="any"
              inputMode="decimal"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field
              label="Grout width (mm)"
              value={grout}
              onChange={setGrout}
              type="number"
              step="any"
              inputMode="decimal"
            />
            <Field
              label="Waste allowance (%)"
              value={waste}
              onChange={setWaste}
              type="number"
              step="any"
              inputMode="decimal"
              hint="For cuts, breakages and awkward corners."
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field
              label="Tiles per box"
              value={perBox}
              onChange={setPerBox}
              type="number"
              step="any"
              inputMode="decimal"
            />
            <Field
              label="Grout depth (mm)"
              value={depth}
              onChange={setDepth}
              type="number"
              step="any"
              inputMode="decimal"
              hint="Used to estimate how much grout you need."
            />
          </div>

          <Button variant="ghost" onClick={reset}>
            Reset
          </Button>
        </div>
      }
      output={
        <LiveRegion>
          {!result.ok ? (
            <ErrorState title="Check the inputs" message={result.error} onRetry={reset} />
          ) : (
            <>
              <StatRow>
                <StatBox
                  label="Tiles to buy"
                  tone="yellow"
                  value={result.tiles.tilesWithWaste}
                  hint={`${formatNumber(result.wastePercent)}% waste included`}
                />
                <StatBox
                  label="Boxes needed"
                  tone="blue"
                  value={result.tiles.boxesNeeded}
                  hint={`${formatNumber(result.tilesPerBox)} tiles per box`}
                />
                <StatBox
                  label="Surface area"
                  tone="mint"
                  value={`${formatNumber(result.tiles.floorAreaM2, 8)} m²`}
                  hint={`tile face ${formatNumber(result.tiles.tileAreaM2, 8)} m²`}
                />
                <StatBox
                  label="Grout needed"
                  tone="coral"
                  value={`${formatNumber(result.tiles.groutLitres, 8)} L`}
                  hint="estimate for the joints"
                />
              </StatRow>

              <div className="flex flex-wrap items-center gap-2">
                <CopyButton value={result.summary} label="Copy summary" size="sm" />
              </div>

              <div className="min-w-0">
                <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                  How the count was reached
                </h3>
                <ResultTable
                  head={['Measure', 'Value']}
                  rows={[
                    ['Surface area', `${formatNumber(result.tiles.floorAreaM2, 8)} m²`],
                    ['Tile plus joint', `${formatNumber(result.tiles.moduleLengthM, 8)} × ${formatNumber(result.tiles.moduleWidthM, 8)} m`],
                    ['By area only', `${formatNumber(result.tiles.tilesByArea, 8)} tiles`],
                    ['By layout', `${formatNumber(result.tiles.tilesByModule, 8)} tiles`],
                    ['Whole tiles needed', `${result.tiles.tilesNeeded}`],
                    ['With waste allowance', `${result.tiles.tilesWithWaste}`],
                    ['Area those tiles cover', `${formatNumber(result.tiles.areaCoveredM2, 8)} m²`],
                    ['Extra area bought', `${formatNumber(result.tiles.spareAreaM2, 8)} m²`],
                  ]}
                  align={['left', 'right']}
                />
              </div>

              <Note tone="blue">
                The layout count adds the grout joint to every tile before dividing, so
                it is the number to buy with. The area count ignores the joint and is
                always a little lower. Ten percent is a sensible waste allowance for a
                straightforward rectangular room; diagonal layouts and patterned tiles
                need more.
              </Note>
            </>
          )}
        </LiveRegion>
      }
    />
  )
}

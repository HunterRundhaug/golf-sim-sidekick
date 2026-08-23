import { useRef, useState, type ChangeEvent, type PointerEvent } from 'react'
import { angleBetween, distance } from '../math'
import { prepareImage } from '../storage'
import type { Hole, Point } from '../types'

type SetupStep = 'tee' | 'pin' | 'aim'

type Props = {
  initialHole?: Hole
  onCancel?: () => void
  onSave: (hole: Hole) => void
}

export default function SetupView({ initialHole, onCancel, onSave }: Props) {
  const svgRef = useRef<SVGSVGElement>(null)
  const [image, setImage] = useState<{ data: string; width: number; height: number } | null>(
    initialHole ? { data: initialHole.imageData, width: initialHole.imageWidth, height: initialHole.imageHeight } : null,
  )
  const [name, setName] = useState(initialHole?.name ?? 'My Golf Hole')
  const [holeNumber, setHoleNumber] = useState(initialHole?.holeNumber ?? 1)
  const [par, setPar] = useState(initialHole?.par ?? 4)
  const [distanceYards, setDistanceYards] = useState(initialHole?.distanceYards ?? 350)
  const [step, setStep] = useState<SetupStep>('tee')
  const [tee, setTee] = useState<Point | null>(initialHole?.teeImage ?? null)
  const [pin, setPin] = useState<Point | null>(initialHole?.pinImage ?? null)
  const [aimTarget, setAimTarget] = useState<Point | null>(() => {
    if (!initialHole) return null
    const lineLength = Math.max(50, distance(initialHole.teeImage, initialHole.pinImage) * 0.3)
    return {
      x: initialHole.teeImage.x + Math.cos(initialHole.teeAimAngle) * lineLength,
      y: initialHole.teeImage.y + Math.sin(initialHole.teeAimAngle) * lineLength,
    }
  })
  const [error, setError] = useState('')
  const [loadingImage, setLoadingImage] = useState(false)

  const loadImage = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    setError('')
    setLoadingImage(true)
    try {
      const prepared = await prepareImage(file)
      setImage(prepared)
      setTee(null)
      setPin(null)
      setAimTarget(null)
      setStep('tee')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The image could not be loaded.')
    } finally {
      setLoadingImage(false)
    }
  }

  const eventPoint = (event: PointerEvent<SVGSVGElement>): Point | null => {
    const svg = svgRef.current
    const matrix = svg?.getScreenCTM()
    if (!svg || !matrix) return null
    const point = svg.createSVGPoint()
    point.x = event.clientX
    point.y = event.clientY
    const transformed = point.matrixTransform(matrix.inverse())
    return { x: transformed.x, y: transformed.y }
  }

  const placeMarker = (event: PointerEvent<SVGSVGElement>) => {
    const point = eventPoint(event)
    if (!point) return
    if (step === 'tee') {
      setTee(point)
      setStep('pin')
    } else if (step === 'pin') {
      setPin(point)
      setStep('aim')
    } else {
      setAimTarget(point)
    }
  }

  const save = () => {
    if (!image || !tee || !pin || !aimTarget) {
      setError('Place the tee, pin, and tee-shot aim direction before saving.')
      return
    }
    const pixelDistance = distance(tee, pin)
    if (pixelDistance < 10 || distance(tee, aimTarget) < 10 || distanceYards <= 0) {
      setError('The markers need more separation and the hole distance must be positive.')
      return
    }
    const now = new Date().toISOString()
    onSave({
      id: initialHole?.id ?? crypto.randomUUID(),
      name: name.trim() || 'Untitled hole',
      holeNumber,
      par,
      imageData: image.data,
      imageWidth: image.width,
      imageHeight: image.height,
      teeImage: { x: tee.x, y: tee.y },
      pinImage: { x: pin.x, y: pin.y },
      distanceYards,
      yardsPerPixel: distanceYards / pixelDistance,
      teeAimAngle: angleBetween(tee, aimTarget),
      createdAt: initialHole?.createdAt ?? now,
      updatedAt: now,
    })
  }

  return (
    <main className="setup-page page-width">
      <div className="setup-heading">
        <div>
          <span className="eyebrow">{initialHole ? 'Hole settings' : 'Hole builder'}</span>
          <h1>{initialHole ? `Edit ${initialHole.name}` : 'Calibrate a new hole'}</h1>
          <p>{initialHole ? 'Update the hole details or select a marker step to adjust its calibration.' : 'Choose an overhead image, then mark three points to give it real-world scale and direction.'}</p>
        </div>
        {onCancel && <button className="button ghost" onClick={onCancel}>Cancel</button>}
      </div>

      <div className="setup-layout">
        <section className="panel setup-controls">
          <label className="upload-card">
            <span className="upload-icon">＋</span>
            <strong>{loadingImage ? 'Preparing image…' : image ? 'Choose a different image' : 'Choose hole image'}</strong>
            <small>JPG or PNG · resized locally for smooth play</small>
            <input type="file" accept="image/jpeg,image/png" onChange={loadImage} disabled={loadingImage} />
          </label>

          <div className="field-grid">
            <label className="field wide">
              <span>Hole name</span>
              <input value={name} onChange={(event) => setName(event.target.value)} />
            </label>
            <label className="field">
              <span>Hole</span>
              <input type="number" min="1" max="99" value={holeNumber} onChange={(event) => setHoleNumber(Number(event.target.value))} />
            </label>
            <label className="field">
              <span>Par</span>
              <select value={par} onChange={(event) => setPar(Number(event.target.value))}>
                <option value="3">3</option><option value="4">4</option><option value="5">5</option><option value="6">6</option>
              </select>
            </label>
            <label className="field wide">
              <span>Tee to pin distance</span>
              <div className="input-suffix"><input type="number" min="1" value={distanceYards} onChange={(event) => setDistanceYards(Number(event.target.value))} /><b>yd</b></div>
            </label>
          </div>

          <div className="placement-steps">
            <button className={step === 'tee' ? 'active' : ''} onClick={() => setStep('tee')}><i>1</i><span><strong>Place tee</strong><small>{tee ? 'Set · click to adjust' : 'Click the tee box'}</small></span></button>
            <button className={step === 'pin' ? 'active' : ''} onClick={() => setStep('pin')} disabled={!tee}><i>2</i><span><strong>Place pin</strong><small>{pin ? 'Set · click to adjust' : 'Click the flag'}</small></span></button>
            <button className={step === 'aim' ? 'active' : ''} onClick={() => setStep('aim')} disabled={!tee || !pin}><i>3</i><span><strong>Set tee aim</strong><small>{aimTarget ? 'Set · click to adjust' : 'Click down the intended line'}</small></span></button>
          </div>

          <button
            className="tee-aim-pin-button"
            type="button"
            disabled={!tee || !pin}
            onClick={() => {
              if (!tee || !pin) return
              setAimTarget(pin)
              setStep('aim')
              setError('')
            }}
          >
            <span className="target-icon">◎</span>
            <span><strong>Aim tee at pin</strong><small>Lock the default line directly onto the flag</small></span>
          </button>

          {initialHole && <p className="setup-warning"><strong>Existing rounds are preserved.</strong> Moving calibration markers or changing distance may shift their paths against the image.</p>}
          {error && <p className="error-message">{error}</p>}
          <button className="button primary full" onClick={save} disabled={!image}>{initialHole ? 'Save changes' : 'Save hole & start round'}</button>
        </section>

        <section className="setup-map panel">
          {image ? (
            <>
              <div className="instruction-chip">
                {step === 'tee' ? 'Click the center of the tee box' : step === 'pin' ? 'Click the pin location' : 'Click in the desired tee-shot direction'}
              </div>
              <svg ref={svgRef} viewBox={`0 0 ${image.width} ${image.height}`} onPointerDown={placeMarker}>
                <image href={image.data} width={image.width} height={image.height} />
                <rect width={image.width} height={image.height} className="image-shade" />
                {tee && <g className="setup-tee" transform={`translate(${tee.x} ${tee.y})`}><circle r="16" /><text y="1">T</text></g>}
                {tee && pin && <line x1={tee.x} y1={tee.y} x2={pin.x} y2={pin.y} className="calibration-line" />}
                {pin && <g className="setup-pin" transform={`translate(${pin.x} ${pin.y})`}><circle r="16" /><text y="1">P</text></g>}
                {tee && aimTarget && <line x1={tee.x} y1={tee.y} x2={aimTarget.x} y2={aimTarget.y} className="setup-aim-line" />}
                {aimTarget && <circle cx={aimTarget.x} cy={aimTarget.y} r="10" className="setup-aim-target" />}
              </svg>
            </>
          ) : (
            <div className="map-placeholder"><span>↥</span><strong>Your hole image will appear here</strong><p>Nothing is uploaded until you choose cloud sync in a future version.</p></div>
          )}
        </section>
      </div>
    </main>
  )
}

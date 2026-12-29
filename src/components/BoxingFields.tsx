import type { BoxingDetails, BoxingFocus } from '../types'
import { Card, Segmented } from './ui'

const FOCUS: BoxingFocus[] = ['Technique', 'Sparring', 'Conditioning', 'Combination']
const FEEL = ['', 'Very light', 'Very light', 'Light', 'Light', 'Moderate', 'Moderate', 'Hard', 'Hard', 'Very hard', 'All out']

export function BoxingFields({ value, onChange }: { value: BoxingDetails; onChange: (v: BoxingDetails) => void }) {
  return (
    <Card className="grid gap-4">
      <Segmented
        label="Style" value={value.style} onChange={(style) => onChange({ ...value, style })}
        options={[{ value: 'Boxing', label: 'Boxing' }, { value: 'Kickboxing', label: 'Kickboxing' }]}
      />
      <div role="group" aria-label="Session type" className="grid grid-cols-2 gap-2">
        {FOCUS.map((f) => (
          <button
            key={f} type="button" aria-pressed={f === value.focus} onClick={() => onChange({ ...value, focus: f })}
            className={`min-h-12 rounded-xl font-semibold transition ${f === value.focus ? 'bg-text text-bg' : 'bg-raised text-muted'}`}
          >
            {f}
          </button>
        ))}
      </div>
      <label className="block">
        <span className="flex justify-between"><span className="font-semibold">Intensity</span><span className="tabular-nums text-muted">{value.intensity}/10, {FEEL[value.intensity].toLowerCase()}</span></span>
        <input
          type="range" min={1} max={10} step={1} value={value.intensity} className="mt-3 h-8 w-full accent-(--c-accent)"
          onChange={(e) => onChange({ ...value, intensity: Number(e.target.value) })}
        />
      </label>
    </Card>
  )
}

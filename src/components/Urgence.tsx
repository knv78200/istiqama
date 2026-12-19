import { useState } from 'react'
import { addIncident, addUrgeWin, markRepented } from '../db/actions.ts'
import { CATEGORIES, TRIGGERS, type Category, type Trigger } from '../db/schema.ts'
import { CONTENT, ISTIADHA } from '../data/content.ts'
import { clockText, nowSeconds, useClock } from '../lib/clock.ts'
import { byRef } from '../lib/daily.ts'
import { localDate, localTime } from '../lib/date.ts'
import { buzz } from '../lib/haptics.ts'
import { label } from '../lib/labels.ts'
import { Breathing } from './Breathing.tsx'
import { TRIGGER_NAMES } from './IncidentForm.tsx'
import { Quote } from './Quote.tsx'
import { Sheet } from './Sheet.tsx'
import { Tawba } from './Tawba.tsx'

const MINUTES = 10
const HAWQALA = 33
const dhikr = (ref: string) => CONTENT.dhikr.find((d) => d.r.startsWith(ref))!

const Title = ({ icon, children }: { icon: string; children: string }) => (
  <>
    <p aria-hidden="true" className="text-center text-6xl">
      {icon}
    </p>
    <h3 className="text-center text-3xl font-extrabold">{children}</h3>
  </>
)

/** Dix minutes guidées quand l'envie monte, une étape à la fois. */
export function Urgence({ discreet, onClose }: { discreet: boolean; onClose: () => void }) {
  // Heure de fin absolue : le chrono reste juste si le téléphone se met en veille.
  const [end] = useState(() => nowSeconds() + MINUTES * 60)
  const [quote] = useState(() => {
    const list = CONTENT.textes.filter((t) => t.u)
    return list[Math.floor(Math.random() * list.length)]
  })
  const [step, setStep] = useState(0)
  const [count, setCount] = useState(0)
  const [breathing, setBreathing] = useState(false)
  const [triggers, setTriggers] = useState<Trigger[]>([])
  const [note, setNote] = useState('')
  const [outcome, setOutcome] = useState<'won' | 'category' | 'fell'>()
  const [saving, setSaving] = useState(false)
  const left = Math.max(0, end - Math.max(useClock(nowSeconds), nowSeconds()))
  const muqallib = dhikr('Tirmidhi 2140')
  const hawqala = dhikr('Bukhari 6384')

  async function held() {
    setSaving(true)
    const words = [triggers.map((t) => TRIGGER_NAMES[t]).join(', '), note.trim()].filter(Boolean).join(' — ')
    await addUrgeWin(localDate(), localTime(), words || undefined)
    buzz([30, 60, 30])
    setOutcome('won')
  }

  async function fell(category: Category) {
    setSaving(true)
    const id = await addIncident(localDate(), localTime(), category, triggers)
    await markRepented(id)
    setOutcome('fell')
  }

  const steps = [
    <>
      <Title icon="🌊">Stop. 10 minutes.</Title>
      <p className="text-center text-lg">L’envie monte comme une vague, puis elle redescend. Elle ne dure pas.</p>
      <p className="text-center text-muted">Suivez les étapes une par une, sans réfléchir.</p>
      {breathing ? (
        <Breathing onDone={() => setBreathing(false)} />
      ) : (
        <button type="button" className="btn" onClick={() => setBreathing(true)}>
          Respirer une minute
        </button>
      )}
    </>,
    <>
      <Title icon="🚶">Levez-vous.</Title>
      <p className="text-center text-lg">Quittez la pièce où vous êtes. Allez là où il y a du monde ou de la lumière. Gardez cette application ouverte, rien d’autre.</p>
      <div className="card">
        <p lang="ar" className="arabic">
          {ISTIADHA.ar}
        </p>
        <p className="text-muted">{ISTIADHA.fr} — dites-le maintenant.</p>
      </div>
    </>,
    <>
      <Title icon="💧">Ablutions à l’eau froide.</Title>
      <p className="text-center text-lg">Prenez votre temps. L’eau froide calme le corps.</p>
      <Quote q={byRef('Muslim 234')} />
    </>,
    <>
      <Title icon="🤲">Priez deux rakaat.</Title>
      <p className="text-center text-lg">Lentement. Dans la prosternation, demandez à Allah de vous protéger, avec vos propres mots.</p>
    </>,
    <>
      <Title icon="📿">Dhikr.</Title>
      <div className="card">
        <p lang="ar" className="arabic">
          {muqallib.ar}
        </p>
        <p className="text-muted">
          {muqallib.fr} ×{muqallib.n} — {muqallib.r}
        </p>
      </div>
      <div className="card flex flex-col gap-2 text-center">
        <p className="text-muted">Touchez à chaque « {hawqala.fr.split(' — ')[0]} »</p>
        <button
          type="button"
          className="btn btn-gold min-h-24 text-3xl"
          onClick={() => {
            buzz()
            setCount((c) => Math.min(HAWQALA, c + 1))
          }}
        >
          {count} / {HAWQALA}
          {count === HAWQALA && ' ✓'}
        </button>
      </div>
      <Quote q={quote} />
    </>,
    <>
      <h3 className="text-2xl font-extrabold">Qu’est-ce qui vous a poussé ?</h3>
      <div role="group" aria-label="Déclencheurs" className="flex flex-wrap gap-2">
        {TRIGGERS.map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={triggers.includes(t)}
            onClick={() => setTriggers((list) => (list.includes(t) ? list.filter((x) => x !== t) : [...list, t]))}
            className={`min-h-11 rounded-full border px-4 text-sm ${triggers.includes(t) ? 'btn-primary border-transparent' : 'border-line bg-surface2'}`}
          >
            {TRIGGER_NAMES[t]}
          </button>
        ))}
      </div>
      <textarea aria-label="Une phrase (facultatif)" placeholder="Une phrase (facultatif)" value={note} onChange={(e) => setNote(e.target.value)} rows={2} className="rounded-xl border border-line bg-surface2 p-3" />
      {outcome === 'category' ? (
        <div className="grid grid-cols-2 gap-2">
          {CATEGORIES.map((c) => (
            <button key={c} type="button" disabled={saving} className="btn min-h-14" onClick={() => void fell(c)}>
              {label(c, discreet)}
            </button>
          ))}
        </div>
      ) : (
        <>
          <button type="button" disabled={saving} className="btn btn-primary min-h-14 text-lg" onClick={() => void held()}>
            ✅ J’ai tenu, alhamdulillah
          </button>
          <button type="button" className="btn border-ecart bg-transparent text-ecart" onClick={() => setOutcome('category')}>
            {discreet ? 'Noter un écart' : 'J’ai chuté'}
          </button>
        </>
      )}
    </>,
  ]

  return (
    <Sheet title={label('sos', discreet)} full onClose={onClose}>
      {outcome === 'fell' ? (
        <Tawba onClose={onClose} />
      ) : outcome === 'won' ? (
        <>
          <Title icon="🌟">Alhamdulillah.</Title>
          <p className="text-center text-lg">Vous venez de gagner une bataille. Chaque fois que vous tenez, la suivante devient plus facile.</p>
          <Quote q={byRef('Ahmad')} />
          <button type="button" className="btn btn-gold min-h-14" onClick={onClose}>
            Fermer
          </button>
        </>
      ) : (
        <>
          <p role="timer" className="text-center text-5xl font-extrabold text-gold">
            {left ? clockText(left).slice(3) : '10 min ✓'}
          </p>
          <p aria-label={`Étape ${step + 1} sur ${steps.length}`} className="flex justify-center gap-1.5">
            {steps.map((_, i) => (
              <span key={i} className={`h-2 rounded-full ${i === step ? 'w-6 bg-gold' : 'w-2 bg-vide'}`} />
            ))}
          </p>
          {steps[step]}
          {step < steps.length - 1 && (
            <button type="button" className="btn btn-gold min-h-14 text-lg" onClick={() => setStep(step + 1)}>
              C’est fait →
            </button>
          )}
          {step > 0 && (
            <button type="button" className="min-h-11 text-sm text-muted underline" onClick={() => setStep(step - 1)}>
              Étape précédente
            </button>
          )}
        </>
      )}
    </Sheet>
  )
}

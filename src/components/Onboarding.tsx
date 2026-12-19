import { useState } from 'react'
import { saveSettings } from '../db/db.ts'
import { MINIMUM_PAGES } from '../engine/plan.ts'
import { label } from '../lib/labels.ts'
import { Sheet } from './Sheet.tsx'

/** Présentation affichée une seule fois. */
export function Onboarding({ discreet }: { discreet: boolean }) {
  const [i, setI] = useState(0)
  const done = () => void saveSettings({ welcomed: true })
  const slides = [
    ['🌙', 'Bienvenue', 'Istiqama vous accompagne chaque jour. Rien ne quitte votre téléphone.'],
    ['🎯', 'Tenue, puis réussie', `Le minimum (5 prières à l’heure, ${MINIMUM_PAGES} pages de Coran, les adhkar) fait une journée tenue. Les paliers du jour, qui montent avec votre régularité, la rendent réussie.`],
    ['🆘', 'Quand ça monte', `Le bouton rouge « ${label('sos', discreet)} » reste en bas de l’écran : il vous guide pendant 10 minutes.`],
  ]
  const [icon, title, text] = slides[i]
  return (
    <Sheet title={title} full onClose={done}>
      <p aria-hidden="true" className="mt-10 text-center text-6xl">
        {icon}
      </p>
      <p className="text-center text-lg">{text}</p>
      <button type="button" className="btn btn-gold mt-6 min-h-14" onClick={() => (i < slides.length - 1 ? setI(i + 1) : done())}>
        {i < slides.length - 1 ? 'Suivant' : 'Bismillah, on commence'}
      </button>
    </Sheet>
  )
}

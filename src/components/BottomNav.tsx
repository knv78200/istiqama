import { BookOpen, ChartColumn, Compass, Sun, UserRound } from 'lucide-react'

export const TABS = [
  { id: 'aujourdhui', label: 'Aujourd’hui', Icon: Sun },
  { id: 'plan', label: 'Mon plan', Icon: Compass },
  { id: 'progres', label: 'Progrès', Icon: ChartColumn },
  { id: 'hadiths', label: 'Hadiths', Icon: BookOpen },
  { id: 'profil', label: 'Profil', Icon: UserRound },
] as const

export type TabId = (typeof TABS)[number]['id']

export function BottomNav({ active }: { active: TabId }) {
  return (
    <nav aria-label="Navigation principale" className="fixed inset-x-0 bottom-0 z-10 mx-auto border-t border-line bg-surface1/90 backdrop-blur-xl sm:max-w-md sm:rounded-t-2xl sm:border-x pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto grid max-w-md grid-cols-5">
        {TABS.map(({ id, label, Icon }) => (
          <li key={id}>
            <a
              href={`#${id}`}
              aria-current={id === active ? 'page' : undefined}
              className={`flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] ${id === active ? 'text-emerald' : 'text-muted'}`}
            >
              <Icon aria-hidden="true" className="size-5" />
              {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}

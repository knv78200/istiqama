// L'événement d'installation n'est émis qu'une fois, avant l'ouverture de Profil : on le garde.
type InstallEvent = Event & { prompt: () => Promise<void> }
let install: InstallEvent | undefined

addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  install = e as InstallEvent
})

export const canInstall = () => !!install
export async function promptInstall() {
  await install?.prompt()
  install = undefined
}

import { LogoMark } from './Logo'

export function PageLoader() {
  return (
    <div className="flex h-full min-h-[50vh] w-full items-center justify-center" role="status" aria-label="Cargando">
      <div className="animate-pulse opacity-70">
        <LogoMark size={36} />
      </div>
    </div>
  )
}

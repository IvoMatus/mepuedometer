import { avisos, avisosActualizado, fechaLarga, type Noticia } from '#/lib/playas'

export function Bandera({ apta, className = 'size-5' }: { apta: boolean | null; className?: string }) {
  const color = apta === null ? 'fill-neutral-400' : apta ? 'fill-apta' : 'fill-no-apta'
  return (
    <svg viewBox="0 0 16 16" className={`shrink-0 ${className}`} aria-hidden="true">
      <path d="M3 1v14" className="stroke-mar" strokeWidth="1.500" strokeLinecap="round" />
      <path d="M3.750 2H14l-2.500 3.500L14 9H3.750z" className={color} />
    </svg>
  )
}

export function ListaNoticias({ items }: { items: Noticia[] }) {
  return (
    <ul className="divide-y divide-mar/15">
      {items.map((n) => (
        <li key={n.url} className="py-3">
          <a href={n.url} target="_blank" rel="noreferrer" className="font-semibold leading-snug hover:underline">
            {n.titulo}
          </a>
          <p className="mt-1 text-sm text-mar/75">
            {n.medio}, {fechaLarga(n.fecha)}
          </p>
        </li>
      ))}
    </ul>
  )
}

export function Marejadas() {
  if (avisos.length === 0) return null
  return (
    <section className="rounded-lg bg-aviso px-4 py-3">
      <h2 className="font-bold">Aviso de marejadas de la Armada</h2>
      <ul>
        {avisos.map((a) => (
          <li key={a.url} className="mt-1 text-sm">
            <a href={a.url} target="_blank" rel="noreferrer" className="underline">
              {a.zona}
            </a>{' '}
            (emitido el {a.fecha})
          </li>
        ))}
      </ul>
      <p className="mt-1 text-sm">Consultado el {fechaLarga(avisosActualizado)}. Revisa si incluye tu zona.</p>
    </section>
  )
}

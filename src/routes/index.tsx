import { useState } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { Bandera, ListaNoticias, Marejadas } from '#/components'
import {
  enTemporada, hoyEnChile, nombreRegion, normalizar, noticias, playas, regiones, sinRepetir,
} from '#/lib/playas'

export const Route = createFileRoute('/')({
  validateSearch: (s: Record<string, unknown>): { region?: string } =>
    regiones.some((r) => r.nombre === s.region) ? { region: s.region as string } : {},
  loader: () => ({ hoy: hoyEnChile() }),
  component: Inicio,
})

function Inicio() {
  const { hoy } = Route.useLoaderData()
  const { region } = Route.useSearch()
  const [texto, setTexto] = useState('')
  const [soloAptas, setSoloAptas] = useState(false)

  const q = normalizar(texto.trim())
  const visibles = playas.filter(
    (p) =>
      (!region || p.resolucion.region === region) &&
      (!soloAptas || p.apta) &&
      normalizar(`${p.nombre} ${p.comuna}`).includes(q),
  )
  const eligiendoRegion = !region && !q && !soloAptas
  const noticiasVisibles = sinRepetir(region ? noticias.filter((n) => n.region === region) : noticias)

  return (
    <main className="mx-auto max-w-5xl px-4 pt-12">
      <h1 className="text-5xl font-extrabold tracking-tight sm:text-7xl">¿Me puedo meter?</h1>
      <p className="mt-4 max-w-xl text-lg">
        Busca tu playa y revisa si es apta para el baño, según la resolución vigente de la Armada.
      </p>

      <div className="mt-8 flex flex-wrap items-center gap-4">
        <input
          type="search"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          aria-label="Buscar por playa o comuna"
          placeholder="Playa o comuna"
          className="w-full max-w-md rounded-lg border-2 border-mar bg-white px-4 py-3 text-lg"
        />
        <label className="flex items-center gap-2 py-2 font-semibold">
          <input
            type="checkbox"
            checked={soloAptas}
            onChange={(e) => setSoloAptas(e.target.checked)}
            className="size-5 accent-apta"
          />
          Solo aptas
        </label>
      </div>

      <div className="mt-10 grid gap-12 lg:grid-cols-[1fr_18rem]">
        <div>
          <p role="status" className="sr-only">
            {eligiendoRegion ? `${regiones.length} regiones` : `${visibles.length} playas`}
          </p>

          {region && (
            <div className="mb-8">
              <Link to="/" search={{}} className="inline-block py-2 font-semibold underline">
                Todas las regiones
              </Link>
              <h2 className="mt-2 text-3xl font-extrabold">{nombreRegion(region)}</h2>
            </div>
          )}

          {eligiendoRegion ? (
            <ul>
              {regiones.map((r) => (
                <li key={r.nombre} className="border-b border-mar/15">
                  <Link
                    to="/"
                    search={{ region: r.nombre }}
                    className="flex items-baseline justify-between gap-4 py-4 hover:underline"
                  >
                    <span className="text-xl font-bold">{r.nombre}</span>
                    <span className="shrink-0 text-sm">
                      {r.aptas === 0 ? 'Ninguna apta' : `${r.aptas} ${r.aptas === 1 ? 'apta' : 'aptas'}`} de {r.total}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : visibles.length === 0 ? (
            <p>
              No encontramos playas {soloAptas && 'aptas '}con esa búsqueda. Que una playa no aparezca no
              significa que sea apta: si no hay bandera verde, no te metas.
            </p>
          ) : (
            regiones.map((r) => {
              const suyas = visibles.filter((p) => p.resolucion.region === r.nombre)
              return [...new Set(suyas.map((p) => p.comuna))].map((comuna) => (
                <section key={comuna} className="mb-10">
                  <h3 className="text-2xl font-bold">{comuna}</h3>
                  {!region && <p className="text-sm">{nombreRegion(r.nombre)}</p>}
                  <ul className="mt-3 grid gap-x-8 sm:grid-cols-2">
                    {suyas
                      .filter((p) => p.comuna === comuna)
                      .map((p) => {
                        const vigente = enTemporada(p.resolucion, hoy)
                        return (
                          <li key={p.id} className="border-b border-mar/15">
                            <Link
                              to="/playa/$id"
                              params={{ id: p.id }}
                              className="flex items-center gap-3 py-3 hover:underline"
                            >
                              <Bandera apta={vigente ? p.apta : null} />
                              <span className="grow font-semibold">{p.nombre}</span>
                              <span className="shrink-0 text-sm">
                                {!vigente ? 'Sin vigencia' : p.apta ? 'Apta' : 'No apta'}
                              </span>
                            </Link>
                          </li>
                        )
                      })}
                  </ul>
                </section>
              ))
            })
          )}
        </div>

        <aside className="space-y-8">
          <Marejadas />
          <section>
            <h2 className="text-lg font-bold">Últimas noticias</h2>
            {noticiasVisibles.length > 0 ? (
              <ListaNoticias items={noticiasVisibles.slice(0, 5)} />
            ) : (
              <p className="mt-2 text-sm">No encontramos noticias recientes.</p>
            )}
          </section>
        </aside>
      </div>
    </main>
  )
}

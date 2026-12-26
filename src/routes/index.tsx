import { useState } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { Bandera, ListaNoticias, Marejadas } from '#/components'
import { enTemporada, hoyEnChile, normalizar, noticias, playas, sinRepetir } from '#/lib/playas'

export const Route = createFileRoute('/')({
  loader: () => ({ hoy: hoyEnChile() }),
  component: Inicio,
})

function Inicio() {
  const { hoy } = Route.useLoaderData()
  const [texto, setTexto] = useState('')
  const [soloAptas, setSoloAptas] = useState(false)

  const q = normalizar(texto.trim())
  const visibles = playas.filter(
    (p) => (!soloAptas || p.apta) && normalizar(`${p.nombre} ${p.comuna}`).includes(q),
  )
  const comunas = [...new Set(visibles.map((p) => p.comuna))]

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
            {visibles.length} playas
          </p>
          {visibles.length === 0 && (
            <p>
              No tenemos información de esa playa. Que no aparezca no significa que sea apta: por ahora solo
              cubrimos parte de las regiones de Coquimbo y Valparaíso.
            </p>
          )}
          {comunas.map((comuna) => (
            <section key={comuna} className="mb-10">
              <h2 className="text-2xl font-bold">{comuna}</h2>
              <p className="text-sm">Región de {visibles.find((p) => p.comuna === comuna)?.resolucion.region}</p>
              <ul className="mt-3 grid gap-x-8 sm:grid-cols-2">
                {visibles
                  .filter((p) => p.comuna === comuna)
                  .map((p) => {
                    const vigente = enTemporada(p.resolucion, hoy)
                    return (
                      <li key={p.id} className="border-b border-mar/15">
                        <Link to="/playa/$id" params={{ id: p.id }} className="flex items-center gap-3 py-3 hover:underline">
                          <Bandera apta={vigente ? p.apta : null} />
                          <span className="grow font-semibold">{p.nombre}</span>
                          <span className="text-sm">{!vigente ? 'Sin vigencia' : p.apta ? 'Apta' : 'No apta'}</span>
                        </Link>
                      </li>
                    )
                  })}
              </ul>
            </section>
          ))}
        </div>

        <aside className="space-y-8">
          <Marejadas />
          <section>
            <h2 className="text-lg font-bold">Últimas noticias</h2>
            <ListaNoticias items={sinRepetir(noticias).slice(0, 5)} />
          </section>
        </aside>
      </div>
    </main>
  )
}

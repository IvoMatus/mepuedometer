import { Link, createFileRoute, notFound } from '@tanstack/react-router'
import { Bandera, ListaNoticias, Marejadas } from '#/components'
import { enTemporada, fechaLarga, hoyEnChile, nombreRegion, noticiasDe, playas, posiblesCierres } from '#/lib/playas'

export const Route = createFileRoute('/playa/$id')({
  loader: ({ params }) => {
    const playa = playas.find((p) => p.id === params.id)
    if (!playa) throw notFound()
    return { playa, hoy: hoyEnChile() }
  },
  head: ({ loaderData }) => ({
    meta: loaderData && [
      { title: `¿Me puedo meter en ${loaderData.playa.nombre}, ${loaderData.playa.comuna}?` },
    ],
  }),
  component: Ficha,
})

function Ficha() {
  const { playa, hoy } = Route.useLoaderData()
  const { resolucion } = playa
  const vigente = enTemporada(resolucion, hoy)
  const cierres = posiblesCierres(playa, hoy)
  const { propias, zona } = noticiasDe(playa)

  const [titulo, detalle, fondo] = !vigente
    ? ['Sin información vigente', 'La resolución de esta playa no rige hoy. Sin salvavidas ni bandera verde, no te metas.', 'bg-neutral-200']
    : !playa.apta
      ? ['No te metas', 'Esta playa no es apta para el baño.', 'bg-no-apta text-white']
      : cierres.length > 0
        ? ['Es apta, pero revisa antes', 'Hay noticias recientes de cierres o contaminación en la zona.', 'bg-aviso']
        : ['Es apta para el baño', 'Métete solo si hay bandera verde y salvavidas.', 'bg-apta text-white']

  return (
    <main className="mx-auto max-w-5xl px-4 pt-8">
      <Link to="/" className="inline-block py-2 font-semibold underline">
        Todas las playas
      </Link>
      <h1 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">{playa.nombre}</h1>
      <p className="mt-1 text-lg">
        {playa.comuna},{' '}
        <Link to="/" search={{ region: resolucion.region }} className="underline">
          {nombreRegion(resolucion.region)}
        </Link>
      </p>

      <div className="mt-8 grid gap-12 lg:grid-cols-[1fr_18rem]">
        <div className="space-y-6">
          <section className={`rounded-lg p-6 sm:p-8 ${fondo}`}>
            <p className="text-3xl font-extrabold sm:text-5xl">{titulo}</p>
            <p className="mt-3 text-lg">{detalle}</p>
          </section>

          {cierres.length > 0 && (
            <section className="rounded-lg border-2 border-mar px-4 pt-3">
              <h2 className="font-bold">Posibles cierres o contaminación en la zona</h2>
              <ListaNoticias items={cierres.slice(0, 5)} />
            </section>
          )}
          {!resolucion.lago && <Marejadas />}

          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-sm">Clasificación de temporada</dt>
              <dd className="flex items-center gap-2 font-bold">
                <Bandera apta={playa.apta} /> {playa.apta ? 'Apta' : 'No apta'}
              </dd>
            </div>
            <div>
              <dt className="text-sm">Salvavidas según la resolución</dt>
              <dd className="font-bold">{playa.salvavidas === null ? 'No lo indica' : playa.salvavidas || 'Ninguno'}</dd>
            </div>
            <div>
              <dt className="text-sm">Vigencia</dt>
              <dd className="font-bold">
                {fechaLarga(resolucion.desde)} al {fechaLarga(resolucion.hasta)}
              </dd>
            </div>
            <div>
              <dt className="text-sm">Fuente</dt>
              <dd className="font-bold">
                <a href={resolucion.url} target="_blank" rel="noreferrer" className="underline">
                  {resolucion.numero}
                </a>
                , {fechaLarga(resolucion.fecha)}
              </dd>
            </div>
          </dl>
          {resolucion.nota && <p className="text-sm">{resolucion.nota}</p>}
        </div>

        <aside>
          <h2 className="text-lg font-bold">Noticias de esta playa</h2>
          {propias.length > 0 ? <ListaNoticias items={propias.slice(0, 5)} /> : <p className="mt-2 text-sm">No encontramos noticias recientes.</p>}
          {zona.length > 0 && (
            <>
              <h2 className="mt-8 text-lg font-bold">Noticias de la zona</h2>
              <ListaNoticias items={zona.slice(0, 5)} />
            </>
          )}
        </aside>
      </div>
    </main>
  )
}

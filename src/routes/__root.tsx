import { HeadContent, Link, Scripts, createRootRoute } from '@tanstack/react-router'
import { hayDatosSinRevisar } from '#/lib/playas'
import appCss from '../styles.css?url'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: '¿Me puedo meter? Playas aptas para el baño en Chile' },
      {
        name: 'description',
        content: 'Revisa si tu playa es apta para el baño, según las resoluciones de la Armada de Chile.',
      },
    ],
    links: [
      {
        rel: 'icon',
        href: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='M3 1v14' stroke='%230b2f3a' stroke-width='2'/%3E%3Cpath d='M4 2h10l-3 3.500 3 3.500H4z' fill='%2312805c'/%3E%3C/svg%3E",
      },
      { rel: 'stylesheet', href: appCss },
    ],
  }),
  shellComponent: RootDocument,
  notFoundComponent: () => (
    <main className="mx-auto max-w-5xl px-4 py-16">
      <h1 className="text-3xl font-extrabold">No tenemos información de esta playa</h1>
      <p className="mt-3">Que no aparezca no significa que sea apta. Si no hay bandera verde, no te metas.</p>
      <Link to="/" className="mt-6 inline-block font-semibold underline">
        Buscar otra playa
      </Link>
    </main>
  ),
})

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-CL">
      <head>
        <HeadContent />
      </head>
      <body className="bg-espuma text-mar antialiased">
        {hayDatosSinRevisar && (
          <p className="bg-mar px-4 py-2 text-center text-sm text-white">
            Versión de prueba: los datos aún no tienen revisión final. No la uses para decidir si bañarte.
          </p>
        )}
        {children}
        <footer className="mx-auto max-w-5xl px-4 py-10 text-sm text-mar/75">
          <p>
            La condición del mar cambia durante el día: siempre manda la bandera de la playa. Emergencias en
            el mar:{' '}
            <a href="tel:137" className="font-bold underline">
              137
            </a>
            .
          </p>
          <p className="mt-2">Sitio independiente, sin relación con la Armada de Chile ni con Directemar.</p>
        </footer>
        <Scripts />
      </body>
    </html>
  )
}

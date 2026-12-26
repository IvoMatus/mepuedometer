import resoluciones from '../../data/playas.json'
import noticiasJson from '../../data/noticias.json'
import avisosJson from '../../data/avisos.json'

export type Playa = {
  id: string
  nombre: string
  comuna: string
  apta: boolean
  salvavidas: number | null
}
export type Noticia = {
  titulo: string
  medio: string
  url: string
  fecha: string
  comuna: string | null
  region: string
  playas: string[]
  cierre: boolean
}
export type Aviso = { titulo: string; zona: string; fecha: string; url: string }

export const noticias = noticiasJson.items as Noticia[]
export const avisos = avisosJson.items as Aviso[]
export const avisosActualizado = avisosJson.actualizado

type Resolucion = {
  numero: string
  capitania: string
  fecha: string
  desde: string
  hasta: string
  region: string
  revisado: boolean
  url: string
  /** Lo que la resolución no dice y tuvimos que deducir. Se muestra en la ficha. */
  nota?: string
  /** Número con que la publica Directemar, cuando no calza con el del PDF. */
  numeroListado?: string
  /** Jurisdicción solo de lagos: no le afectan fragatas portuguesas ni marejadas. */
  lago?: boolean
  playas: Playa[]
}
export const playas = (resoluciones as Resolucion[]).flatMap(({ playas, ...resolucion }) =>
  playas.map((p) => ({ ...p, resolucion })),
)
export const hayDatosSinRevisar = resoluciones.some((r) => !r.revisado)

/** De norte a sur. */
const ORDEN = [
  'Arica y Parinacota', 'Tarapacá', 'Antofagasta', 'Atacama', 'Coquimbo', 'Valparaíso', "O'Higgins",
  'Maule', 'Biobío', 'La Araucanía', 'Los Ríos', 'Los Lagos', 'Aysén', 'Magallanes',
]
export const regiones = ORDEN.map((nombre) => {
  const suyas = playas.filter((p) => p.resolucion.region === nombre)
  return { nombre, total: suyas.length, aptas: suyas.filter((p) => p.apta).length }
})
export const nombreRegion = (r: string) => `Región ${r === 'Biobío' || r === 'Maule' ? 'del' : 'de'} ${r}`

export const hoyEnChile = () =>
  new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Santiago' })

export const enTemporada = (r: { desde: string; hasta: string }, hoy: string) =>
  hoy >= r.desde && hoy <= r.hasta

export const normalizar = (s: string) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export const fechaLarga = (iso: string) =>
  new Date(iso.length === 10 ? iso + 'T12:00:00Z' : iso).toLocaleDateString('es-CL', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'America/Santiago',
  })

/** Un titular que nombra dos comunas viene una vez por cada una. */
export const sinRepetir = (items: Noticia[]) => [...new Map(items.map((n) => [n.titulo, n])).values()]

/** Noticias de la playa primero; luego las de su comuna y región. */
export function noticiasDe(p: (typeof playas)[number]) {
  const propias = noticias.filter((n) => n.playas.includes(p.id))
  const zona = noticias.filter(
    (n) =>
      n.playas.length === 0 &&
      (n.comuna === p.comuna || (n.comuna === null && n.region === p.resolucion.region)),
  )
  return { propias, zona }
}

const DIAS_ALERTA = 14

/**
 * Titulares recientes que hablan de cierre o contaminación. Alerta, no veredicto.
 * Abarca todas las comunas de la misma Capitanía: la contaminación no respeta límites comunales.
 */
export function posiblesCierres(p: (typeof playas)[number], hoy: string) {
  const limite = Date.parse(hoy) - DIAS_ALERTA * 864e5
  const comunas = new Set(
    playas.filter((x) => x.resolucion.url === p.resolucion.url).map((x) => x.comuna),
  )
  return sinRepetir(
    noticias.filter(
      (n) =>
        n.cierre &&
        !(p.resolucion.lago && /fragata|marejada/i.test(n.titulo)) &&
        Date.parse(n.fecha) >= limite &&
        (n.comuna === null ? n.region === p.resolucion.region : comunas.has(n.comuna)),
    ),
  ).sort((x, y) => Number(y.playas.includes(p.id)) - Number(x.playas.includes(p.id)))
}

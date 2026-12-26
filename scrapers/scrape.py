#!/usr/bin/env python3
"""Actualiza data/*.json. Solo librería estándar.

  python3 scrapers/scrape.py                 noticias + avisos (cada hora)
  python3 scrapers/scrape.py resoluciones    busca resoluciones de playas (1 vez al día)
  python3 scrapers/scrape.py test            autoverificación, sin red

NUNCA modifica data/playas.json: la aptitud de una playa la cambia una persona
después de leer la resolución.
"""
import html, json, re, sys, unicodedata
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from urllib.parse import urlencode, urljoin, urlparse
from urllib.request import Request, urlopen

DATA = Path(__file__).resolve().parent.parent / "data"
DIRECTEMAR = "https://www.directemar.cl"
METEO = "https://meteoarmada.directemar.cl/"

# Hay otra Cartagena (Colombia, España), otro Santo Domingo y otro San Antonio.
EXTRANJERO = re.compile(r"\b(colombia|indias|espana|murcia|dominicana|caribe|texas|ecuador|cuba|peru|mexico)\b")
TEMA = re.compile(r"\b(playas?|banistas?|balnearios?|marejadas?|fragatas?|salvavidas|ahogad\w+|inmersion)\b")
CIERRE = re.compile(r"\b(prohib\w+|cierr\w+|cerrad\w+|fragatas?|coliformes|contaminacion|no (estaran )?aptas?)\b")
# Un titular puede cerrar una playa y reabrir otra: si hay cierre explícito, manda el cierre.
CIERRE_ACTIVO = re.compile(r"\b(prohiben?|prohibido|prohibiran|cierran?|amplian?|suman?|suben|mantienen?|decretan?)\b")
# Prohibiciones que no son de baño
OTRA_COSA = re.compile(r"\b(vehiculos?|autos?|comercio|cocheros|carpas)\b")
REAPERTURA = re.compile(r"\b(alzan?|levantan?|reabren?|habilitan?|rehabilitan?)\b")

# Localidades que los titulares nombran en vez de la comuna.
ALIAS = {
    "Viña del Mar": ["Viña", "Reñaca"],
    "Valparaíso": ["Laguna Verde"],
    "Casablanca": ["Quintay"],
    "Coquimbo": ["Tongoy", "Guanaqueros", "Totoralillo"],
    "La Higuera": ["Punta de Choros"],
    "Isla de Pascua": ["Rapa Nui", "Hanga Roa"],
    "Navidad": ["Matanzas", "comuna de Navidad"],
    "Caldera": ["Bahía Inglesa"],
    "Paredones": ["Bucalemu"],
    "Licantén": ["Iloca"],
    "Pelluhue": ["Curanipe"],
    "Arauco": ["Laraquete"],
    "Pucón": ["Caburgua"],
    "Valdivia": ["Niebla"],
    "Mariquina": ["Mehuín"],
    "San Juan de la Costa": ["Maicolpué", "Pucatrihue", "Bahía Mansa"],
    "Saavedra": ["Puerto Saavedra"],
}
# Palabras corrientes: solo cuentan sus alias ("Navidad en la playa" no es la comuna)
AMBIGUAS = {"Navidad"}


def norm(s):
    s = unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode().lower()
    return " ".join(re.sub(r"[^a-z0-9]+", " ", s).split())


def get(url):
    with urlopen(Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=40) as r:
        return r.read().decode("utf-8", "replace")


def guardar(nombre, items):
    out = {"actualizado": datetime.now(timezone.utc).isoformat(timespec="seconds"), "items": items}
    tmp = DATA / (nombre + ".tmp")
    tmp.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n")
    tmp.replace(DATA / nombre)  # atómico: la web nunca lee un archivo a medias
    print(f"{nombre}: {len(items)}")


def playas():
    return [{**p, "region": r["region"]} for r in json.loads((DATA / "playas.json").read_text()) for p in r["playas"]]


def nombres_de(comuna):
    return ([] if comuna in AMBIGUAS else [comuna]) + ALIAS.get(comuna, [])


def region_re(region, comunas):
    """Los titulares dicen "playas del Biobío", pero "Valparaíso" a secas es la comuna."""
    r = re.sub("^la ", "", norm(region))
    prefijo = r"region del? (la )?" if region in comunas or region == "Arica y Parinacota" else ""
    return rf"\b{prefijo}{r}\b" + (r"|\blitoral central\b" if region == "Valparaíso" else "")


def es_cierre(t):
    if OTRA_COSA.search(t) and not re.search(r"\bbano\b|\bfragata", t):
        return False
    return bool(CIERRE.search(t) and (CIERRE_ACTIVO.search(t) or not REAPERTURA.search(t)))


def clasificar(titulo, url_medio, comuna, region, lista):
    """None si no es relevante; si no, a qué playas/comuna corresponde."""
    t = norm(titulo).replace("playa ancha", "")  # es un cerro de Valparaíso, no una playa
    if not (urlparse(url_medio).hostname or "").endswith(".cl"):
        return None
    if EXTRANJERO.search(t) or not TEMA.search(t):
        return None
    if comuna:
        # "Región de Valparaíso" no es la comuna de Valparaíso
        sin_region = re.sub(rf"\bregion del? {norm(region)}\b", "", t)
        if not any(re.search(rf"\b{norm(c)}\b", sin_region) for c in nombres_de(comuna)):
            return None
    if not comuna and not re.search(region_re(region, {p["comuna"] for p in lista}), t):
        return None
    ids = []
    for p in lista:
        if comuna and p["comuna"] == comuna:
            # "Reñaca (sector 1)" -> "renaca"; "Arturo Prat / Del Deporte" -> dos nombres
            partes = re.sub(r"\(.*?\)", "", p["nombre"]).split("/")
            nombres = "|".join(re.sub(r"^(playas?|el|la|los|las|del) ", "", norm(x)) for x in partes)
            if re.search(rf"\bplayas? (de |del )?(el |la |los |las )?({nombres})\b", t):
                ids.append(p["id"])
    return {"comuna": comuna, "region": region, "playas": ids, "cierre": es_cierre(t)}


def noticias():
    lista = playas()
    zonas = sorted({(p["comuna"], p["region"]) for p in lista})
    busquedas = [("playa (" + " OR ".join(f'"{x}"' for x in nombres_de(c)) + ") when:30d", c, r) for c, r in zonas]
    busquedas += [(f'playas prohibición baño "{r}" when:14d', None, r) for r in sorted({r for _, r in zonas})]
    out = {}
    def bajar(b):
        return get("https://news.google.com/rss/search?" + urlencode(
            {"q": b[0], "hl": "es-419", "gl": "CL", "ceid": "CL:es-419"}))
    with ThreadPoolExecutor(4) as pool:
        xmls = list(pool.map(bajar, busquedas))
    for (_, comuna, region), xml in zip(busquedas, xmls):
        for it in ET.fromstring(xml).findall(".//item"):
            fuente = it.find("source")
            if fuente is None:
                continue
            medio = fuente.text or ""
            titulo = (it.findtext("title") or "").removesuffix(" - " + medio).strip()
            c = clasificar(titulo, fuente.get("url", ""), comuna, region, lista)
            link = it.findtext("link") or ""
            if c and link.startswith("https://"):
                fecha = parsedate_to_datetime(it.findtext("pubDate")).astimezone(timezone.utc)
                out[(norm(titulo), comuna)] = {"titulo": titulo, "medio": medio, "url": link,
                                              "fecha": fecha.isoformat(), **c}
    guardar("noticias.json", sorted(out.values(), key=lambda n: n["fecha"], reverse=True))


def leer_avisos(pagina):
    out = {}
    for bloque in re.findall(r'<div class="alert__info">(.*?)</div>', pagina, re.S):
        def campo(clase):
            m = re.search(rf'class="{clase}">(.*?)</', bloque, re.S)
            return html.unescape(m[1]).strip() if m else ""
        url = re.search(r'href="([^"]+)"', bloque)
        titulo = campo("alert__description")
        if url and "MAREJADA" in titulo.upper():
            u = urljoin(METEO, url[1])
            out[u] = {"titulo": titulo, "zona": campo("alert__subtitle"), "fecha": campo("alert__date"), "url": u}
    return list(out.values())


def avisos():
    pagina = get(METEO)
    # Sin esto, un rediseño del sitio se vería igual que "no hay marejadas".
    if "alert__info" not in pagina:
        raise RuntimeError("MeteoArmada cambió su HTML: revisar leer_avisos()")
    guardar("avisos.json", leer_avisos(pagina))


def leer_resoluciones(pagina):
    out = []
    for li in re.findall(r'<li class="list-group-item">(.*?)</li>', pagina, re.S):
        pdf = re.search(r'href="([^"]+\.pdf)"', li)
        fecha = re.search(r'class="epigrafe">(\d\d)/(\d\d)/(\d{4})<', li)
        titulo = re.search(r'alt="([^"]*Vrs[^"]*)"', li)
        if pdf and fecha and titulo and re.search(r"playas|balneario", titulo[1], re.I):
            d, m, a = fecha.groups()
            out.append({"fecha": f"{a}-{m}-{d}", "titulo": html.unescape(titulo[1]), "url": urljoin(DIRECTEMAR, pdf[1])})
    return out


def clave(url, texto):
    """URL + número: Directemar reemplaza el PDF dejando la misma URL."""
    return url, re.findall(r"\d+/\d+", texto.replace(".", ""))[0]


def resoluciones():
    cargadas = {clave(r["url"], r.get("numeroListado", r["numero"])) for r in json.loads((DATA / "playas.json").read_text())}
    base = DIRECTEMAR + "/directemar/site/tax/port/fid_adjunto/taxport_34___%d.html"
    primera = get(base % 1)
    total = max(map(int, re.findall(r"taxport_34___(\d+)\.html", primera)), default=1)
    out = {}
    with ThreadPoolExecutor(4) as pool:  # 4 a la vez: rápido sin recargar el sitio
        paginas = [primera, *pool.map(lambda n: get(base % n), range(2, total + 1))]
    for pagina in paginas:
        for r in leer_resoluciones(pagina):
            if r["fecha"] >= "2026-07-01":  # ponytail: temporada fija, actualizar cada julio
                out[r["url"]] = {**r, "cargada": clave(r["url"], r["titulo"]) in cargadas}
    guardar("resoluciones.json", sorted(out.values(), key=lambda r: r["fecha"], reverse=True))


def test():
    L = [{"id": "tabo-chepica", "nombre": "Chépica", "comuna": "El Tabo"},
         {"id": "cart-chica", "nombre": "Playa Chica", "comuna": "Cartagena"}]
    V = "Valparaíso"
    cl = "https://www.t13.cl"
    assert clasificar("Rescate en playa Chépica de El Tabo", cl, "El Tabo", V, L)["playas"] == ["tabo-chepica"]
    assert clasificar("Prohíben el baño en Playa Chica de Cartagena", cl, "Cartagena", V, L) == {
        "comuna": "Cartagena", "region": V, "playas": ["cart-chica"], "cierre": True}
    assert clasificar("Playas de Cartagena de Indias", cl, "Cartagena", V, L) is None
    assert clasificar("Ahogado en playa de Cartagena", "https://www.semana.com", "Cartagena", V, L) is None
    assert clasificar("Navidad en Cartagena", cl, "Cartagena", V, L) is None
    assert clasificar("Prohíben baño en playas de la Región de Valparaíso", cl, None, V, L)["cierre"]
    assert not clasificar("Seremi alza prohibición de baño en playa de El Tabo", cl, "El Tabo", V, L)["cierre"]
    assert clasificar("Prohíben baño en playas del Biobío", cl, None, V, L) is None
    assert es_cierre(norm("Prohíben el baño en La Herradura y levantan restricción en Totoralillo"))
    assert es_cierre(norm("Playas de La Serena no estarán aptas para el baño"))
    assert not es_cierre(norm("Tongoy: prohibirán comercio y vehículos en las playas"))
    assert clasificar("Balean a hombre en Playa Ancha de Valparaíso", cl, "Valparaíso", V, L) is None
    B = [{"id": "x", "nombre": "Lenga", "comuna": "Hualpén"}]
    assert clasificar("Fragata portuguesa: ocho comunas del Biobío con prohibición de baño", cl, None, "Biobío", B)["cierre"]
    assert clasificar("Playas llenas en Navidad", cl, "Navidad", "O'Higgins", B) is None
    assert clasificar("Rescate en playa de Matanzas", cl, "Navidad", "O'Higgins", B)
    R = [{"id": "r1", "nombre": "Reñaca (sector 1)", "comuna": "Viña del Mar"},
         {"id": "ap", "nombre": "Arturo Prat / Del Deporte", "comuna": "Viña del Mar"}]
    assert clasificar("Cierran playa de Reñaca", cl, "Viña del Mar", V, R)["playas"] == ["r1"]
    assert clasificar("Rescate en playa del Deporte de Viña", cl, "Viña del Mar", V, R)["playas"] == ["ap"]
    assert clasificar("Prohíben baño en playas de la Región de Valparaíso", cl, "Valparaíso", V, R) is None
    assert clave("u", "C.P.S.A. Ord. N° 12.250/8") == clave("u", "56. C.P. S.A. Ord. N° 12250/8 Vrs.: x 2026/2027")
    a = leer_avisos('<div class="alert__info"><h3 class="alert__subtitle">ARICA</h3><p class="alert__description">'
                    'AVISO DE MAREJADAS</p><p class="alert__date">21/12/2026 10:42</p><a href="/x">v</a></div>')
    assert a == [{"titulo": "AVISO DE MAREJADAS", "zona": "ARICA", "fecha": "21/12/2026 10:42", "url": METEO + "x"}]
    r = leer_resoluciones('<li class="list-group-item"><a href="/a.pdf"><img alt="1. Ord. 1 Vrs.: clasificación de playas">'
                          '<span class="epigrafe">06/10/2026</span></a></li>')
    assert r[0]["fecha"] == "2026-10-06" and r[0]["url"].endswith("/a.pdf")
    print("ok")


def main():
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    tareas = {"": [noticias, avisos], "resoluciones": [resoluciones], "test": [test]}.get(cmd)
    if not tareas:
        sys.exit(__doc__)
    fallos = 0
    for t in tareas:
        try:
            t()
        except AssertionError:
            raise
        except Exception as e:  # una fuente caída no detiene a la otra; se conserva el JSON anterior
            fallos += 1
            print(f"ERROR en {t.__name__}: {e}", file=sys.stderr)
    sys.exit(bool(fallos))


if __name__ == "__main__":
    main()

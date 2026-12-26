# ¿Me puedo meter?

Playas aptas para el baño en Chile. TanStack Start + Tailwind; datos en `data/*.json`.

    pnpm dev                                  # http://localhost:3000
    python3 scrapers/scrape.py                # noticias y marejadas (cada hora)
    python3 scrapers/scrape.py resoluciones   # resoluciones nuevas (1 vez al día)
    python3 scrapers/scrape.py test

- `data/playas.json` se edita **a mano**, leyendo el PDF de cada resolución. Al revisarla, pasar `revisado` a `true`.
- `data/resoluciones.json` lista las resoluciones encontradas; `cargada: false` = falta pasarla a `playas.json`.
- Los JSON se incluyen en el build: después de correr el scraper en producción hay que volver a desplegar.

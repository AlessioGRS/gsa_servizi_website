"""Prepara le immagini del sito a partire dagli originali.

Uso (dalla cartella del progetto):
    python tools/immagini.py

Legge ogni foto in tools/originali/ e scrive in assets/img/ una versione WebP
e una JPG per ciascuna larghezza indicata in LARGHEZZE (mai più larga dell'originale).
Per sostituire una foto: mettere il nuovo file in tools/originali/ con lo stesso nome
e rilanciare lo script. Serve Pillow (pip install pillow).

Gli originali restano fuori da assets/ e non vanno pubblicati.
"""

import base64
import io
from pathlib import Path

from PIL import Image, ImageOps

RADICE = Path(__file__).resolve().parent.parent
ORIGINALI = RADICE / "tools" / "originali"
USCITA = RADICE / "assets" / "img"

# Larghezze generate per ogni foto (in pixel). Le foto non elencate usano PREDEFINITE.
PREDEFINITE = [640, 1024, 1600]
LARGHEZZE = {
    "hero-impianto": [960, 1600, 2400],
    "contatti-macerata": [960, 1600, 2400],
    "numeri-struttura": [640, 1024, 1600, 2000],
}

# Ritaglio opzionale: rapporto larghezza/altezza e punto da tenere al centro (0-1).
RITAGLI = {
    "servizio-realizzazione": (4 / 5, (0.5, 0.45)),
    "servizio-manutenzione": (3 / 2, (0.45, 0.5)),
    "servizio-trattamento": (1, (0.6, 0.5)),
    "servizio-energia": (3 / 2, (0.5, 0.5)),
    "progetto-1": (3 / 2, (0.5, 0.5)),
    "progetto-2": (3 / 2, (0.5, 0.5)),
    "progetto-3": (3 / 2, (0.55, 0.6)),
    "progetto-4": (3 / 2, (0.5, 0.5)),
    "progetto-5": (3 / 2, (0.5, 0.5)),
    "numeri-struttura": (1, (0.5, 0.55)),
    "chi-siamo-macerata": (16 / 10, (0.5, 0.5)),
}


def ritaglia(img, rapporto, centro):
    w, h = img.size
    if w / h > rapporto:
        nw, nh = round(h * rapporto), h
    else:
        nw, nh = w, round(w / rapporto)
    cx, cy = centro
    x = min(max(round(cx * w - nw / 2), 0), w - nw)
    y = min(max(round(cy * h - nh / 2), 0), h - nh)
    return img.crop((x, y, x + nw, y + nh))


def foto():
    USCITA.mkdir(parents=True, exist_ok=True)
    for sorgente in sorted(ORIGINALI.glob("*.jpg")):
        nome = sorgente.stem
        img = ImageOps.exif_transpose(Image.open(sorgente)).convert("RGB")
        if nome in RITAGLI:
            img = ritaglia(img, *RITAGLI[nome])
        larghezze = [l for l in LARGHEZZE.get(nome, PREDEFINITE) if l <= img.width] or [img.width]
        for larghezza in larghezze:
            altezza = round(img.height * larghezza / img.width)
            piccola = img.resize((larghezza, altezza), Image.LANCZOS)
            piccola.save(USCITA / f"{nome}-{larghezza}.webp", quality=76, method=6)
            piccola.save(USCITA / f"{nome}-{larghezza}.jpg", quality=80, optimize=True, progressive=True)
        print(f"{nome}: {img.width}x{img.height} -> {larghezze}")


def logo():
    """Ritaglia il simbolo dal logo completo (segnaposto finché non arriva il file vettoriale)."""
    sorgente = ORIGINALI / "logo-gsa.png"
    if not sorgente.exists():
        return
    img = Image.open(sorgente).convert("RGBA")
    simbolo = img.crop((0, 0, img.width, round(img.height * 0.53)))
    simbolo = simbolo.crop(simbolo.getchannel("A").point(lambda a: 255 if a > 24 else 0).getbbox())
    for altezza in (96, 192):
        larghezza = round(simbolo.width * altezza / simbolo.height)
        piccolo = simbolo.resize((larghezza, altezza), Image.LANCZOS)
        piccolo.save(USCITA / f"logo-simbolo-{altezza}.webp", quality=90, method=6)
        piccolo.save(USCITA / f"logo-simbolo-{altezza}.png", optimize=True)
    # Favicon: SVG che contiene il simbolo come PNG (da rifare in vettoriale con il logo originale).
    lato = 64
    quadrato = Image.new("RGBA", (lato, lato), (0, 0, 0, 0))
    s = simbolo.copy()
    s.thumbnail((lato, lato), Image.LANCZOS)
    quadrato.paste(s, ((lato - s.width) // 2, (lato - s.height) // 2), s)
    buffer = io.BytesIO()
    quadrato.save(buffer, "PNG", optimize=True)
    dati = base64.b64encode(buffer.getvalue()).decode()
    (RADICE / "favicon.svg").write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {lato} {lato}">'
        f'<image width="{lato}" height="{lato}" href="data:image/png;base64,{dati}"/></svg>\n',
        encoding="utf-8",
    )
    print(f"logo: simbolo {simbolo.width}x{simbolo.height}, favicon.svg")


if __name__ == "__main__":
    foto()
    logo()

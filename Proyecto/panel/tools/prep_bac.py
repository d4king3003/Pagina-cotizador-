"""Prepara los documentos del crédito BAC (MotoBAC) para el panel.

Uso: python3 prep_bac.py <carpeta con solicitud-bac.pdf y caracteristicas-bac.docx>

- Solicitud BAC (PDF escaneado de 6 hojas en blanco): cada hoja queda como JPG de fondo (assets/bac/solicitud-N.jpg).
- Características de entrega (Word): los datos del ejemplo se cambian por marcas {{…}} (assets/bac/caracteristicas.json)
  y el logo del encabezado queda aparte para el PDF (assets/bac/caracteristicas-logo.png).
Los datos del cliente del ejemplo se leen por su posición (después de «CLIENTE :», «MOTOR :», etc.): no se escriben aquí.
"""
import base64, io, json, re, subprocess, sys, tempfile, zipfile
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'assets/bac'
W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'


def solicitud(pdf):
    with tempfile.TemporaryDirectory() as t:
        subprocess.run(['pdfimages', '-j', str(pdf), f'{t}/p'], check=True)
        pages = sorted(Path(t).glob('p-*.jpg'))
        assert len(pages) == 6, f'La solicitud debería tener 6 hojas y tiene {len(pages)}'
        for i, p in enumerate(pages, 1):
            im = Image.open(p).convert('L')
            im = im.resize((round(im.width * .75), round(im.height * .75)), Image.LANCZOS)  # 200 → 150 ppp
            im.save(OUT / f'solicitud-{i}.jpg', quality=60, optimize=True)


def caracteristicas(docx):
    from lxml import etree
    with zipfile.ZipFile(docx) as z:
        entries = {i.filename: z.read(i.filename) for i in z.infolist()}
    root = etree.fromstring(entries['word/document.xml'])
    paras = [p for p in root.iter(W + 'p')]
    texts = [''.join(t.text or '' for t in p.iter(W + 't')) for p in paras]

    def set_runs(p, value):
        ts = [t for t in p.iter(W + 't')]
        ts[0].text = value
        for t in ts[1:]:
            t.text = ''

    def set_after_colon(p, value):
        # «CLIENTE : (nombre)»: se cambia el texto que sigue a los dos puntos
        ts = [t for t in p.iter(W + 't')]
        k = next(i for i, t in enumerate(ts) if ':' in (t.text or ''))
        rest = [t for t in ts[k + 1:]]
        k2 = next(i for i, t in enumerate(rest) if (t.text or '').strip())
        rest[k2].text = value
        for t in rest[k2 + 1:]:
            t.text = ''
    done = {}
    for i, txt in enumerate(texts):
        s = txt.strip()
        for label, key in (('CLIENTE', 'name'), ('SOLICITUD', 'solicitud'), ('FECHA', 'fecha')):
            if re.match(label + r'\b', s) and ':' in s and 'POLIZA' not in s and key not in done:
                set_after_colon(paras[i], '{{%s}}' % key); done[key] = 1
    # Tabla de la moto: «MODELO», «:», valor (tres párrafos seguidos)
    for label, key in (('MODELO', 'model'), ('TIPO', 'motoType'), ('MOTOR', 'motor'), ('CHASIS', 'chasis'), ('COLOR', 'color'), ('AÑO', 'year'), ('CAPACIDAD', 'capacidad')):
        i = texts.index(label)
        assert texts[i + 1].strip() == ':', label
        set_runs(paras[i + 2], '{{%s}}' % key); done[key] = 1
    # Póliza y fecha de póliza: dos etiquetas, dos «:» y los dos valores
    i = texts.index('POLIZA')
    assert texts[i + 1] == 'FECHA POLIZA' and texts[i + 2] == ':' and texts[i + 3] == ':'
    set_runs(paras[i + 4], '{{poliza}}'); set_runs(paras[i + 5], '{{polizaDate}}'); done['poliza'] = done['polizaDate'] = 1
    assert len(done) == 12, done
    xml = etree.tostring(root, xml_declaration=True, encoding='UTF-8', standalone=True)
    entries['word/document.xml'] = xml
    # Sin nombres de personas en las propiedades del archivo
    core = entries['docProps/core.xml'].decode()
    core = re.sub(r'(<dc:creator>)[^<]*', r'\1', core)
    core = re.sub(r'(<cp:lastModifiedBy>)[^<]*', r'\1', core)
    entries['docProps/core.xml'] = core.encode()
    # Comprobación: ningún dato del ejemplo queda en el documento
    with zipfile.ZipFile(docx) as z:
        orig = etree.fromstring(z.read('word/document.xml'))
    otexts = [''.join(t.text or '' for t in p.iter(W + 't')).strip() for p in orig.iter(W + 'p')]
    sample = [otexts[otexts.index(l) + 2] for l in ('MOTOR', 'CHASIS')]
    sample.append(re.split(r':\s*', next(t for t in otexts if t.startswith('CLIENTE')), maxsplit=1)[1].strip())
    flat = re.sub(r'<[^>]+>', '', xml.decode())
    for s in sample:
        assert s and s not in flat, 'Quedó un dato del ejemplo en la plantilla'
    import zlib
    out = []
    for k, v in entries.items():
        if k.endswith('.xml') and b'{{' in v:
            out.append([k, base64.b64encode(v).decode()])
        else:
            co = zlib.compressobj(9, zlib.DEFLATED, -15)
            out.append([k, base64.b64encode(co.compress(v) + co.flush()).decode(), zlib.crc32(v) & 0xffffffff, len(v)])
    (OUT / 'caracteristicas.json').write_text(json.dumps({'entries': out}))
    # Logo del encabezado (las imágenes del encabezado, ya compuestas): se recorta de la hoja convertida a PDF
    with tempfile.TemporaryDirectory() as t:
        blank = Path(t) / 'blank.docx'
        with zipfile.ZipFile(blank, 'w', zipfile.ZIP_DEFLATED) as z:
            for k, v in entries.items():
                z.writestr(k, re.sub(rb'\{\{\w+\}\}', b'', v) if k.endswith('.xml') else v)
        subprocess.run(['soffice', '--headless', '--convert-to', 'pdf', '--outdir', t, str(blank)], check=True, capture_output=True)
        subprocess.run(['pdftoppm', '-r', '300', '-png', '-f', '1', '-l', '1', f'{t}/blank.pdf', f'{t}/pg'], check=True)
        pg = Image.open(next(Path(t).glob('pg*.png'))).convert('RGB')
        s = 300 / 72
        logo = pg.crop((0, 0, round(150 * s), round(80 * s)))
        # Se recorta al contenido (lo que no es blanco)
        bbox = Image.eval(logo.convert('L'), lambda v: 255 if v < 245 else 0).getbbox()
        logo = logo.crop(bbox)
        logo.save(OUT / 'caracteristicas-logo.png', optimize=True)
        print('logo', bbox, [round(v / s, 1) for v in bbox])


if __name__ == '__main__':
    src = Path(sys.argv[1])
    OUT.mkdir(parents=True, exist_ok=True)
    solicitud(src / 'solicitud-bac.pdf')
    caracteristicas(src / 'caracteristicas-bac.docx')
    print('listo', sorted(p.name for p in OUT.iterdir()))

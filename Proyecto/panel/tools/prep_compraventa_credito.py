"""Compraventa a plazos de MotoPremium (venta a crédito), formato nuevo (dic. 2026).

El Word que se recibió viene convertido desde PDF: cada renglón cortado y cada hoja en su propia sección.
Aquí se vuelve a armar en dos párrafos continuos (contrato y acta notarial) con las firmas, en Century Gothic 10,5,
y los datos del cliente pasan a ser marcas {{campo}} que llena el panel.

Uso: lo llama tools/prep_delivery_templates.py cuando la carpeta trae compraventa-credito.docx.
"""
import copy, re, zipfile
from lxml import etree

W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
Q = '{%s}' % W

# Párrafos del Word convertido que forman cada parte (índices dentro de <w:body>)
CONTRATO = [0, 1, 3, 4, 5, 6, 7, 9]
ACTA = [21, 23, 24, 25, 26, 27, 29, 30, 31, 33]
FIRMAS = 15

# Los datos del cliente del ejemplo se leen por su lugar en el contrato (no se guardan aquí) y pasan a ser marcas.
CAPTURE = {
    'name': r'"LA SOCIEDAD VENDEDORA", y (.+?), de ',
    'persona': r'"LA SOCIEDAD VENDEDORA", y .+?, (de .+? años de edad, .+?, del domicilio .+?), con Documento',
    'dui': r'Homologado (.+?), quien',
    'poliza': r'póliza número (.+?) es actual',
    'year': r'Año: ([A-Z ]+?), Clase',
    'tipo': r'Tipo: ([A-Z]+)',
    'modelo': r'Modelo, (.+?), Motor',
    'motor': r'Motor Número: (.+?), Chasis',
    'chasis': r'Chasis Número: (.+?), Color',
    'color': r'Color: (.+?), Capacidad',
    'last': r'vencerá el día (.+?), y el precio',
    'price': r'precio total de venta es de (.+?) DOLARES',
    'fee': r'por medio de (gasto de formalizaci.+?, y )una prima de',
    'prima': r'una prima de (.+?) DOLARES',
    'cuotas': r'y; (.+? CUOTAS de .+?) DOLARES',
    'rate': r'INTERES DEL (.+?) POR CIENTO ANUAL',
    'first': r'la primera el día (.+?) y así sucesivamente los días (.+?) de cada',
    'date': r'horas y cero minutos del (.+?)\.',
}


def replacements(contrato, acta):
    c = {}
    for k, rx in CAPTURE.items():
        m = re.search(rx, contrato)
        assert m, ('No se encontró en el contrato', k)
        c[k] = m.groups() if len(m.groups()) > 1 else m.group(1)
    fee_acta = re.search(r'por medio de (gastos de formalizaci.+?, y )una prima de', acta).group(1)
    age = re.match(r'de (.+?) años de edad', c['persona']).group(1)
    return c, [
        ('Estudiante, Salvadoreño,', 'Estudiante, Salvadoreña,', 1),
        (c['name'], '{{name}}', 2),
        (c['persona'], 'de {{ageWordsLower}} años de edad, {{occupationLower}}, del domicilio {{domicilio}}', 2),
        (c['dui'], '{{duiWordsLower}}', 2),
        (c['poliza'], '{{polizaWords}}', 2),
        ('Año: ' + c['year'], 'Año: {{motoYearWords}}', 1),
        ('Año: ' + c['year'].lower(), 'Año: {{motoYearWordsLower}}', 1),
        ('Tipo: ' + c['tipo'], 'Tipo: {{motoType}}', 2),
        ('Modelo, ' + c['modelo'], 'Modelo: {{modelSpelled}}', 1),
        ('Modelo: ' + c['modelo'], 'Modelo: {{modelSpelled}}', 1),
        (c['motor'], '{{motorWords}}', 2),
        (c['chasis'], '{{chasisWords}}', 2),
        ('Color: ' + c['color'], 'Color: {{color}}', 2),
        ('el día ' + c['last'], 'el día {{lastPaymentDel}}', 1),
        (c['price'], '{{priceContract}}', 2),
        ('por medio de ' + c['fee'], 'por medio de {{feeClause}}', 1),
        ('por medio de ' + fee_acta, 'por medio de {{feeClauseActa}}', 1),
        ('una prima de ' + c['prima'] + ' DOLARES', 'una prima de {{primaContract}} DOLARES', 2),
        (c['cuotas'], '{{monthsWords}} CUOTAS de {{paymentContract}}', 2),
        # En el acta el ejemplo repetía «POR CIENTO ANUAL»
        (c['rate'] + ' POR CIENTO ANUAL POR CIENTO ANUAL', '{{rateWords}} POR CIENTO ANUAL', 1),
        (c['rate'] + ' POR CIENTO ANUAL', '{{rateWords}} POR CIENTO ANUAL', 1),
        ('el día %s y así sucesivamente los días %s de cada' % c['first'], 'el día {{firstPaymentDel}} y así sucesivamente los días {{payDayLower}} de cada', 2),
        ('a los ocho horas y cero minutos del %s.' % c['date'], 'a las ocho horas y cero minutos del {{contractDateDel}}.', 1),
        ('en el Distrito de San Salvador y Capital de la República, Municipio de San Salvador Centro, Departamento de San Salvador, a las ocho horas y cero minutos del día', 'En el Distrito de San Salvador y Capital de la República, Municipio de San Salvador Centro, Departamento de San Salvador, a las ocho horas y cero minutos del día', 1),
        ('del día %ss.' % c['date'], 'del día {{contractDateDel}}.', 1),
    ], [c['name'], c['dui'], c['motor'], c['chasis'], c['poliza'], c['price'], age]


def text_of(p):
    return ''.join(t.text or '' for t in p.iter(Q + 't'))


def replace_all(root, old, new, count):
    """Reemplaza cada aparición, esté en una corrida o repartida en varias: el texto nuevo queda en la corrida donde empieza."""
    n = 0
    for p in root.iter(Q + 'p'):
        while old in text_of(p):
            ts = [t for t in p.iter(Q + 't') if t.text]
            full = ''.join(t.text for t in ts)
            start = full.index(old)
            end = start + len(old)
            pos = 0
            for t in ts:
                a, b = pos, pos + len(t.text)
                pos = b
                if b <= start or a >= end:
                    continue
                t.text = t.text[:max(0, start - a)] + (new if a <= start < b else '') + (t.text[end - a:] if end < b else '')
                t.set('{http://www.w3.org/XML/1998/namespace}space', 'preserve')
            n += 1
    assert n == count, (old, n, count)


def run(text, rpr=None):
    r = etree.Element(Q + 'r')
    if rpr is not None:
        r.append(copy.deepcopy(rpr))
    t = etree.SubElement(r, Q + 't')
    t.text = text
    t.set('{http://www.w3.org/XML/1998/namespace}space', 'preserve')
    return r


def set_size(el, half_points=21):
    for rpr in el.iter(Q + 'rPr'):
        for tag in ('sz', 'szCs'):
            s = rpr.find(Q + tag)
            if s is None:
                s = etree.SubElement(rpr, Q + tag)
            s.set(Q + 'val', str(half_points))


def merged(ps, idxs):
    """Un párrafo con el formato del primero y las corridas de todos, separadas por un espacio."""
    first = ps[idxs[0]]
    p = etree.Element(Q + 'p')
    ppr = copy.deepcopy(first.find(Q + 'pPr'))
    for s in ppr.findall(Q + 'sectPr'):
        ppr.remove(s)
    ppr.find(Q + 'spacing').set(Q + 'before', '0')
    p.append(ppr)
    for n, i in enumerate(idxs):
        runs = [r for r in ps[i] if r.tag == Q + 'r' and r.find('.//' + Q + 'drawing') is None]
        if n and runs:
            prev = p.findall(Q + 'r')[-1]
            if not (text_of(prev).endswith(' ') or text_of(runs[0]).startswith(' ')):
                p.append(run(' ', prev.find(Q + 'rPr')))
        for r in runs:
            p.append(copy.deepcopy(r))
    return p


def blank(size=21):
    p = etree.Element(Q + 'p')
    ppr = etree.SubElement(p, Q + 'pPr')
    etree.SubElement(etree.SubElement(ppr, Q + 'rPr'), Q + 'sz').set(Q + 'val', str(size))
    return p


def signatures(ps):
    """Rayas para firmar y debajo «VENDEDORA  COMPRADOR» (el Word traía las rayas como dibujos)."""
    labels = copy.deepcopy(ps[FIRMAS])
    lines = copy.deepcopy(labels)
    rpr = lines.find('.//' + Q + 'rPr')
    for r in lines.findall(Q + 'r'):
        lines.remove(r)
    lines.append(run('________________________', rpr))
    tab = etree.SubElement(etree.SubElement(lines, Q + 'r'), Q + 'tab')
    lines.append(run('________________________', rpr))
    return [lines, labels]


def build(src, replace_text):
    with zipfile.ZipFile(src) as z:
        entries = {i.filename: z.read(i.filename) for i in z.infolist()}
    root = etree.fromstring(entries['word/document.xml'])
    body = root.find(Q + 'body')
    ps = [p for p in body if p.tag == Q + 'p']
    assert len(ps) == 45 and text_of(ps[0]).startswith('NOSOTROS') and text_of(ps[21]).startswith('en el Distrito'), 'El Word no es el esperado'
    contrato, acta = merged(ps, CONTRATO), merged(ps, ACTA)
    sect = copy.deepcopy(ps[8].find('.//' + Q + 'sectPr'))
    for el in list(sect):
        if el.tag == Q + 'type':
            sect.remove(el)
    sect.find(Q + 'pgMar').set(Q + 'bottom', '1700')
    for el in list(body):
        body.remove(el)
    for el in [contrato, blank(), blank(), blank(), *signatures(ps), blank(), blank(), acta, blank(), blank(), blank(), *signatures(ps)]:
        body.append(el)
    body.append(sect)
    set_size(body)
    caps, rules, sensitive = replacements(text_of(contrato), text_of(acta))
    for old, new, count in rules:
        replace_all(root, old, new, count)
    left = text_of(root)
    bad = [k for k, w in enumerate(sensitive) if w in left]
    assert not bad, ('Quedaron datos del ejemplo', bad)
    entries['word/document.xml'] = etree.tostring(root, xml_declaration=True, encoding='UTF-8', standalone=True)
    return entries

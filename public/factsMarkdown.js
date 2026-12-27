// Small, deliberately limited Markdown dialect for hechos/{es,en}.md.
// Titles and link labels are plain text. Only intro, lead and body contain HTML.
const routes = {
  movilidad: 'mobility', contratos: 'transitions', pobreza: 'poverty', edad: 'ageProfiles',
  subempleo: 'underemployment', ingresos: 'mobility', temporales: 'transitions',
  tamano: 'tendencias', creacion: 'payroll', pensiones: 'pensions', retorno: 'workers'
};

export function inline(text) {
  const escaped = text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
  return escaped.replace(/\*\*([^*\n]+)\*\*|\*([^*\n]+)\*/g, (_, bold, italic) =>
    bold ? '<strong>' + bold + '</strong>' : '<em>' + italic + '</em>');
}

function table(block, id) {
  const lines = block.split('\n');
  const invalid = () => new Error('Revisa las columnas y la fila separadora de la tabla de «' + id + '».');
  if (lines.length < 3 || lines.some(line => !/^\|.*\|$/.test(line))) throw invalid();
  const [headers, format, ...rows] = lines.map(line => line.slice(1, -1).split('|').map(cell => cell.trim()));
  if (format.length !== headers.length || format.some(cell => !/^:?-{3,}:?$/.test(cell)) ||
      rows.some(row => row.length !== headers.length)) throw invalid();
  const head = headers.map(cell => '<th scope="col">' + inline(cell) + '</th>').join('');
  const body = rows.map(([label, ...values]) => '<tr><th scope="row">' + inline(label) + '</th>' +
    values.map(value => '<td>' + inline(value) + '</td>').join('') + '</tr>').join('');
  return '<div class="factTable" tabindex="0"><table><thead><tr>' + head +
    '</tr></thead><tbody>' + body + '</tbody></table></div>';
}

function linksFrom(line, id) {
  return line.split('·').map(part => {
    const link = part.trim().match(/^\[([^\[\]<>]+)\]\((#[a-zA-Z]+(?:\/[\w,:-]+)*)\)$/);
    if (!link || !link[1].trim() || link[2].split('/')[0] !== '#' + routes[id]) {
      throw new Error('Termina «' + id + '» con un enlace [texto](#' + routes[id] +
        '/…) al gráfico. Separa los enlaces con ·');
    }
    return {href: link[2], label: link[1].trim()};
  });
}

function section(text, id) {
  const lines = text.trim().split('\n');
  const marker = id ? '## ' : '# ';
  const heading = lines.shift();
  const name = id || 'introducción';
  if (!heading.startsWith(marker) || !heading.slice(marker.length).trim() || /[<>]/.test(heading)) {
    throw new Error('Escribe el título de «' + name + '» como ' + marker + 'Título.');
  }
  const title = heading.slice(marker.length).trim();
  if (lines.some(line => /^#{1,6}\s|^<!--/.test(line))) {
    throw new Error('Revisa el encabezado o la clave que sigue al título de «' + name + '».');
  }
  const links = id ? linksFrom(lines.pop() || '', id) : [];
  const blocks = lines.join('\n').trim().split(/\n{2,}/);
  if (!blocks[0] || blocks[0].startsWith('|')) {
    throw new Error('Añade un primer párrafo a «' + name + '».');
  }
  const html = blocks.map(block => block.startsWith('|') ? table(block, id) :
    '<p>' + inline(block.replaceAll('\n', ' ')) + '</p>');
  if (!id) return {title, intro: html.join('')};
  return {id, title, lead: html[0], body: html.slice(1).join(''), links};
}

export function parseFacts(text) {
  const source = text.split(/\r\n?|\n/).map(line => line.trim()).join('\n');
  const [intro, ...parts] = source.split(/^<!--[ \t]*([\w-]+)[ \t]*-->$/gm);
  const page = section(intro);
  const missing = new Set(Object.keys(routes));
  const facts = [];
  for (let i = 0; i < parts.length; i += 2) {
    const id = parts[i];
    if (!Object.hasOwn(routes, id)) throw new Error('Clave de hecho desconocida «' + id + '».');
    if (!missing.delete(id)) throw new Error('Se repite la clave «' + id + '».');
    facts.push(section(parts[i + 1], id));
  }
  if (missing.size) throw new Error('Faltan secciones en el Markdown (' + [...missing].join(', ') + ').');
  return {...page, facts};
}

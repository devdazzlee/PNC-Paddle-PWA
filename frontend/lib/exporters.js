// Excel and PDF downloads for the admin portal. Every list tab hands over the same thing: a title,
// the filters in use, column definitions and the rows on screen.
//
//   columns: [{ key, label, type: 'text' | 'number' | 'money' | 'date' | 'datetime', width, value(row) }]
//
// Excel is written here (a small XLSX: SpreadsheetML in a stored ZIP), so it needs no library.
// PDF uses jsPDF and jspdf-autotable, loaded only when someone clicks "PDF".

const KARACHI_OFFSET_MS = 5 * 3600_000;

const DATE_FMT = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Karachi' });
const DATETIME_FMT = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Karachi',
});

function cellValue(column, row) {
  const value = column.value ? column.value(row) : row[column.key];
  return value === undefined ? null : value;
}

function asDate(value) {
  if (value === null || value === '') return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** How a cell reads in the PDF (and in the Excel file for text columns). */
export function displayValue(column, value) {
  if (value === null || value === undefined || value === '') return '';
  switch (column.type) {
    case 'money': return `PKR ${Number(value).toLocaleString('en-US')}`;
    case 'number': return Number(value).toLocaleString('en-US');
    case 'date': { const d = asDate(value); return d ? DATE_FMT.format(d) : String(value); }
    case 'datetime': { const d = asDate(value); return d ? DATETIME_FMT.format(d) : String(value); }
    default: return Array.isArray(value) ? value.join(', ') : String(value);
  }
}

export function exportFileName(base, ext) {
  const day = new Date(Date.now() + KARACHI_OFFSET_MS).toISOString().slice(0, 10);
  const slug = String(base || 'export').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `pnc-padel-${slug}-${day}.${ext}`;
}

function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

// ---- XLSX ----

const encoder = new TextEncoder();

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/** A ZIP with every file stored (no compression): all an XLSX reader needs. */
function zip(files) {
  const parts = [];
  const central = [];
  let offset = 0;
  const now = new Date();
  const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | Math.floor(now.getSeconds() / 2);
  const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  for (const file of files) {
    const name = encoder.encode(file.name);
    const data = typeof file.data === 'string' ? encoder.encode(file.data) : file.data;
    const crc = crc32(data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true); // names are UTF-8
    local.setUint16(8, 0, true); // stored
    local.setUint16(10, dosTime, true);
    local.setUint16(12, dosDate, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, data.length, true);
    local.setUint32(22, data.length, true);
    local.setUint16(26, name.length, true);
    local.setUint16(28, 0, true);
    parts.push(new Uint8Array(local.buffer), name, data);

    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(4, 20, true);
    entry.setUint16(6, 20, true);
    entry.setUint16(8, 0x0800, true);
    entry.setUint16(10, 0, true);
    entry.setUint16(12, dosTime, true);
    entry.setUint16(14, dosDate, true);
    entry.setUint32(16, crc, true);
    entry.setUint32(20, data.length, true);
    entry.setUint32(24, data.length, true);
    entry.setUint16(28, name.length, true);
    entry.setUint32(42, offset, true);
    central.push(new Uint8Array(entry.buffer), name);
    offset += 30 + name.length + data.length;
  }
  const centralSize = central.reduce((sum, part) => sum + part.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, new Uint8Array(end.buffer)], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

const xml = (value) => String(value)
  // Characters XML 1.0 does not allow at all.
  // eslint-disable-next-line no-control-regex
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function columnName(index) {
  let name = '';
  let n = index + 1;
  while (n > 0) {
    const rem = (n - 1) % 26;
    name = String.fromCharCode(65 + rem) + name;
    n = Math.floor((n - 1) / 26);
  }
  return name;
}

// Styles: 0 normal · 1 title · 2 header · 3 money · 4 date · 5 date-time · 6 number · 7 muted note · 8 total label · 9 total money
const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="3"><numFmt numFmtId="164" formatCode="&quot;PKR &quot;#,##0"/><numFmt numFmtId="165" formatCode="d mmm yyyy"/><numFmt numFmtId="166" formatCode="d mmm yyyy h:mm AM/PM"/></numFmts>
<fonts count="5"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="15"/><color rgb="FF0B1636"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><i/><sz val="10"/><color rgb="FF5B6785"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>
<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0B1636"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEEF3D2"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color rgb="FFD5DAE6"/></bottom><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="10">
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"><alignment vertical="top" wrapText="1"/></xf>
<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="2" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"><alignment vertical="center"/></xf>
<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"><alignment vertical="top"/></xf>
<xf numFmtId="165" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"><alignment horizontal="left" vertical="top"/></xf>
<xf numFmtId="166" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"><alignment horizontal="left" vertical="top"/></xf>
<xf numFmtId="3" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"><alignment vertical="top"/></xf>
<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="4" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
<xf numFmtId="164" fontId="4" fillId="3" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"/>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

/** Excel date serial for a timestamp, in Karachi time. */
function excelSerial(date) {
  return (date.getTime() + KARACHI_OFFSET_MS) / 86400000 + 25569;
}

function sheetXml({ title, meta, columns, rows, totals }) {
  const out = [];
  let r = 0;
  const textCell = (ref, text, style) => `<c r="${ref}" t="inlineStr" s="${style}"><is><t xml:space="preserve">${xml(text)}</t></is></c>`;
  const numCell = (ref, number, style) => `<c r="${ref}" s="${style}"><v>${number}</v></c>`;
  const row = (cells, height) => {
    r += 1;
    out.push(`<row r="${r}"${height ? ` ht="${height}" customHeight="1"` : ''}>${cells(r).join('')}</row>`);
  };

  row((n) => [textCell(`A${n}`, title, 1)], 22);
  for (const line of meta) row((n) => [textCell(`A${n}`, line, 7)]);
  row(() => []);
  const headerRow = r + 1;
  row((n) => columns.map((column, i) => textCell(`${columnName(i)}${n}`, column.label, 2)), 20);
  for (const item of rows) {
    row((n) => columns.map((column, i) => {
      const ref = `${columnName(i)}${n}`;
      const value = cellValue(column, item);
      if (value === null || value === '') return `<c r="${ref}" s="0"/>`;
      if (column.type === 'money' || column.type === 'number') {
        const number = Number(value);
        return Number.isFinite(number) ? numCell(ref, number, column.type === 'money' ? 3 : 6) : textCell(ref, value, 0);
      }
      if (column.type === 'date' || column.type === 'datetime') {
        const date = asDate(value);
        return date ? numCell(ref, excelSerial(date), column.type === 'date' ? 4 : 5) : textCell(ref, value, 0);
      }
      return textCell(ref, displayValue(column, value), 0);
    }));
  }
  const lastDataRow = r;
  if (totals && rows.length) {
    row((n) => columns.map((column, i) => {
      const ref = `${columnName(i)}${n}`;
      if (i === 0) return textCell(ref, totals.label || 'Total', 8);
      if (totals.keys?.includes(column.key)) {
        const letter = columnName(i);
        return `<c r="${ref}" s="${column.type === 'money' ? 9 : 8}"><f>SUM(${letter}${headerRow + 1}:${letter}${lastDataRow})</f></c>`;
      }
      return `<c r="${ref}" s="8"/>`;
    }));
  }

  const widths = columns.map((column, i) => {
    const longest = Math.max(
      column.label.length,
      ...rows.slice(0, 300).map((item) => displayValue(column, cellValue(column, item)).length),
    );
    const width = column.width || Math.min(48, Math.max(10, longest + 2));
    return `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"/>`;
  }).join('');
  const lastCol = columnName(columns.length - 1);
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
<sheetViews><sheetView workbookViewId="0"><pane ySplit="${headerRow}" topLeftCell="A${headerRow + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<sheetFormatPr defaultRowHeight="15"/>
<cols>${widths}</cols>
<sheetData>${out.join('')}</sheetData>
${rows.length ? `<autoFilter ref="A${headerRow}:${lastCol}${lastDataRow}"/>` : ''}
<pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/>
</worksheet>`;
}

/** Builds the .xlsx file (a Blob). Exported for tests. */
export function buildXlsx({ title, sheet = 'Data', meta = [], columns, rows, totals = null }) {
  const sheetName = xml(String(sheet).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31) || 'Data');
  return zip([
    {
      name: '[Content_Types].xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`,
    },
    {
      name: '_rels/.rels',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`,
    },
    {
      name: 'docProps/core.xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${xml(title)}</dc:title><dc:creator>PNC Padel</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().slice(0, 19)}Z</dcterms:created></cp:coreProperties>`,
    },
    {
      name: 'xl/workbook.xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${sheetName}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    },
    { name: 'xl/styles.xml', data: STYLES },
    { name: 'xl/worksheets/sheet1.xml', data: sheetXml({ title, meta, columns, rows, totals }) },
  ]);
}

function metaLines({ filters = [], count }) {
  const lines = [`Exported ${DATETIME_FMT.format(new Date())} (Karachi time) · ${count} ${count === 1 ? 'row' : 'rows'}`];
  const active = filters.filter((item) => item && item.value);
  if (active.length) lines.push(`Filters: ${active.map((item) => `${item.label}: ${item.value}`).join(' · ')}`);
  return lines;
}

export function exportExcel({ name, title, filters, columns, rows, totals }) {
  const blob = buildXlsx({ title, sheet: name, meta: metaLines({ filters, count: rows.length }), columns, rows, totals });
  download(blob, exportFileName(name, 'xlsx'));
}

// ---- PDF ----

const NAVY = [11, 22, 54];
const BALL = [228, 240, 74];
const INK = [24, 30, 48];
const MUTED = [91, 103, 133];

export async function exportPdf({ name, title, filters, columns, rows, totals, summary = [] }) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const wide = columns.length > 5;
  const doc = new jsPDF({ orientation: wide ? 'landscape' : 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 36;
  const meta = metaLines({ filters, count: rows.length });

  // Brand band, title, when it was exported and the filters in use.
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pageWidth, 64, 'F');
  doc.setFillColor(...BALL);
  doc.circle(margin + 9, 32, 9, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('PNC PADEL', margin + 26, 37);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(200, 210, 235);
  doc.text('Admin report', pageWidth - margin, 37, { align: 'right' });

  doc.setTextColor(...INK);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text(title, margin, 94);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  let y = 112;
  for (const line of meta) {
    const wrapped = doc.splitTextToSize(line, pageWidth - margin * 2);
    doc.text(wrapped, margin, y);
    y += wrapped.length * 12;
  }

  // Key figures, if the tab has any (e.g. money received).
  if (summary.length) {
    y += 6;
    const gap = 10;
    const boxWidth = (pageWidth - margin * 2 - gap * (summary.length - 1)) / summary.length;
    summary.forEach((item, i) => {
      const x = margin + i * (boxWidth + gap);
      doc.setDrawColor(213, 218, 230);
      doc.setFillColor(246, 248, 252);
      doc.roundedRect(x, y, boxWidth, 44, 4, 4, 'FD');
      doc.setFontSize(8);
      doc.setTextColor(...MUTED);
      doc.text(String(item.label).toUpperCase(), x + 10, y + 16);
      doc.setFontSize(13);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...INK);
      doc.text(String(item.value), x + 10, y + 34);
      doc.setFont('helvetica', 'normal');
    });
    y += 56;
  }

  const body = rows.map((row) => columns.map((column) => displayValue(column, cellValue(column, row))));
  const foot = totals && rows.length
    ? [columns.map((column, i) => {
      if (i === 0) return totals.label || 'Total';
      if (!totals.keys?.includes(column.key)) return '';
      const sum = rows.reduce((total, row) => total + (Number(cellValue(column, row)) || 0), 0);
      return displayValue(column, sum);
    })]
    : undefined;

  autoTable(doc, {
    startY: y + 4,
    margin: { left: margin, right: margin, bottom: 40 },
    head: [columns.map((column) => column.label)],
    body: body.length ? body : [[{ content: 'No rows match these filters.', colSpan: columns.length, styles: { halign: 'center', textColor: MUTED } }]],
    foot,
    showFoot: 'lastPage',
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 5, textColor: INK, lineColor: [221, 225, 235], lineWidth: 0.5, overflow: 'linebreak', valign: 'top' },
    headStyles: { fillColor: NAVY, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8.5 },
    footStyles: { fillColor: [238, 243, 210], textColor: INK, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [247, 249, 253] },
    columnStyles: Object.fromEntries(columns.map((column, i) => [i, (column.type === 'money' || column.type === 'number') ? { halign: 'right' } : {}])),
  });

  // Page numbers on every page.
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page);
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(`PNC Padel · ${title}`, margin, pageHeight - 20);
    doc.text(`Page ${page} of ${pages}`, pageWidth - margin, pageHeight - 20, { align: 'right' });
  }

  doc.save(exportFileName(name, 'pdf'));
}

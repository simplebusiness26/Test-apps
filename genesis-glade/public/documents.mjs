// Text only. No linked objects, macros, external references or spreadsheet formulas.
import { zipSync, strToU8 } from 'three/addons/libs/fflate.module.js'
const xml = (x) =>
  String(x)
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
const office =
  'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const sheet = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const rel = (path, type) =>
  `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${office}/${type}" Target="${path}"/></Relationships>`
export function documentBytes(content, table = false) {
  const path = table ? 'xl/workbook.xml' : 'word/document.xml'
  const parts = { '_rels/.rels': rel(path, 'officeDocument') }
  const mime = 'application/vnd.openxmlformats-officedocument.'
  const files = {
    [path]: table
      ? 'spreadsheetml.sheet.main'
      : 'wordprocessingml.document.main',
  }
  const lines = content.split(/\r?\n/)
  if (table) {
    files['xl/worksheets/sheet1.xml'] = 'spreadsheetml.worksheet'
    parts[path] =
      `<workbook xmlns="${sheet}" xmlns:r="${office}"><sheets><sheet name="Delivery" sheetId="1" r:id="rId1"/></sheets></workbook>`
    parts['xl/_rels/workbook.xml.rels'] = rel(
      'worksheets/sheet1.xml',
      'worksheet',
    )
    parts['xl/worksheets/sheet1.xml'] =
      `<worksheet xmlns="${sheet}"><sheetData>${lines
        .map(
          (line) =>
            '<row>' +
            line
              .split('\t')
              .map(
                (c) =>
                  '<c t="inlineStr"><is><t xml:space="preserve">' +
                  xml(c) +
                  '</t></is></c>',
              )
              .join('') +
            '</row>',
        )
        .join('')}</sheetData></worksheet>`
  } else
    parts[path] =
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
      lines
        .map(
          (line) =>
            '<w:p><w:r><w:t xml:space="preserve">' +
            xml(line) +
            '</w:t></w:r></w:p>',
        )
        .join('') +
      '</w:body></w:document>'
  parts['[Content_Types].xml'] =
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
    Object.entries(files)
      .map(
        ([filename, m]) =>
          `<Override PartName="/${filename}" ContentType="${mime + m}+xml"/>`,
      )
      .join('') +
    '</Types>'
  return zipSync(
    Object.fromEntries(Object.entries(parts).map(([k, s]) => [k, strToU8(s)])),
    { level: 0 },
  )
}

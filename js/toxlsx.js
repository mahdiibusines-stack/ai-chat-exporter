/* © Mahdi Ramazanian — AI Chat Exporter Pro v2.0.0 */
/* Native Office Open XML (.xlsx) & UTF-8 BOM (.csv) table exporter — Zero dependencies */
(function (G) {
  'use strict';
  const MDW = (G.MDW = G.MDW || {});

  const ARABIC = /[\u0600-\u06FF]/;
  const BAD = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;
  const esc = (s) => String(s || '').replace(BAD, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  function colLetter(idx) {
    let s = '';
    let n = idx + 1;
    while (n > 0) {
      const r = (n - 1) % 26;
      s = String.fromCharCode(65 + r) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  }

  function cellText(c) {
    const inl = Array.isArray(c) ? c : (c && c.inl) ? c.inl : [];
    return (MDW.inlineToPlain ? MDW.inlineToPlain(inl) : inl.map((x) => x.s || x.tex || '').join('')).trim();
  }

  function expandTableToMatrix(tb) {
    const out = [];
    const pushRow = (r) => {
      const row = [];
      for (const c of r || []) {
        row.push(cellText(c));
        const span = (c && c.colspan) ? c.colspan : 1;
        for (let k = 1; k < span; k++) row.push('');
      }
      out.push(row);
    };
    if (tb.head) pushRow(tb.head);
    (tb.rows || []).forEach(pushRow);
    return out;
  }

  MDW.tableToCsv = function (tb) {
    const mat = expandTableToMatrix(tb);
    const csvEsc = (v) => {
      const s = String(v == null ? '' : v);
      return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    return '\uFEFF' + mat.map((r) => r.map(csvEsc).join(',')).join('\r\n') + '\r\n';
  };

  MDW.tableToXlsxAsync = async function (tb, opts) {
    opts = opts || {};
    const mat = expandTableToMatrix(tb);
    const hasHeader = !!tb.head;
    const ncols = Math.max(1, ...mat.map((r) => r.length));
    const allText = mat.map((r) => r.join(' ')).join(' ');
    const isRtl = opts.direction === 'rtl' || (opts.direction !== 'ltr' && ARABIC.test(allText));
    const th = (MDW.THEMES && MDW.THEMES[opts.theme]) || { headerFill: 'D9E2F3', headerText: '1F3864', border: 'BFBFBF' };

    // Calculate auto column widths
    const widths = Array.from({ length: ncols }, (_, c) => {
      let mx = 10;
      for (const r of mat) mx = Math.max(mx, Math.min(48, String(r[c] || '').length + 4));
      return mx;
    });

    const colsXml = '<cols>' + widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('') + '</cols>';

    let rowsXml = '';
    mat.forEach((row, ri) => {
      const rNum = ri + 1;
      const isH = hasHeader && ri === 0;
      const styleIdx = isH ? 1 : (ri % 2 === 0 ? 3 : 2);
      rowsXml += `<row r="${rNum}"${isH ? ' ht="24" customHeight="1"' : ''}>`;
      for (let ci = 0; ci < ncols; ci++) {
        const ref = colLetter(ci) + rNum;
        const val = row[ci] != null ? String(row[ci]) : '';
        const isNum = !isH && /^-?\d+(?:\.\d+)?$/.test(val.replace(/,/g, '')) && val.length <= 15 && !/^0\d/.test(val);
        if (isNum) {
          rowsXml += `<c r="${ref}" s="${styleIdx}" t="n"><v>${val.replace(/,/g, '')}</v></c>`;
        } else {
          rowsXml += `<c r="${ref}" s="${styleIdx}" t="inlineStr"><is><t xml:space="preserve">${esc(val)}</t></is></c>`;
        }
      }
      rowsXml += '</row>';
    });

    const sheetXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
      `<sheetViews><sheetView workbookViewId="0"${isRtl ? ' rightToLeft="1"' : ''}><pane ySplit="${hasHeader ? 1 : 0}" topLeftCell="A${hasHeader ? 2 : 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
      `<sheetFormatPr defaultRowHeight="20"/>${colsXml}<sheetData>${rowsXml}</sheetData>` +
      `<autoFilter ref="A1:${colLetter(ncols - 1)}${Math.max(1, mat.length)}"/>` +
      `</worksheet>`;

    const stylesXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
      `<fonts count="2">` +
      `<font><sz val="11"/><name val="Tahoma"/></font>` +
      `<font><b/><sz val="11"/><color rgb="FF${th.headerText}"/><name val="Tahoma"/></font>` +
      `</fonts>` +
      `<fills count="4">` +
      `<fill><patternFill patternType="none"/></fill>` +
      `<fill><patternFill patternType="gray125"/></fill>` +
      `<fill><patternFill patternType="solid"><fgColor rgb="FF${th.headerFill}"/></patternFill></fill>` +
      `<fill><patternFill patternType="solid"><fgColor rgb="FF${th.zebraFill || 'F8FAFC'}"/></patternFill></fill>` +
      `</fills>` +
      `<borders count="2">` +
      `<border><left/><right/><top/><bottom/><diagonal/></border>` +
      `<border><left style="thin"><color rgb="FF${th.border}"/></left><right style="thin"><color rgb="FF${th.border}"/></right><top style="thin"><color rgb="FF${th.border}"/></top><bottom style="thin"><color rgb="FF${th.border}"/></bottom></border>` +
      `</borders>` +
      `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
      `<cellXfs count="4">` +
      `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
      `<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>` +
      `<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>` +
      `<xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>` +
      `</cellXfs></styleSheet>`;

    const workbookXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
      `<sheets><sheet name="Table" sheetId="1" r:id="rId1"/></sheets></workbook>`;

    const wbRels =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>` +
      `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;

    const rootRels =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`;

    const ctXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
      `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
      `<Default Extension="xml" ContentType="application/xml"/>` +
      `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
      `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
      `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`;

    const files = [
      { name: '[Content_Types].xml', data: ctXml },
      { name: '_rels/.rels', data: rootRels },
      { name: 'xl/workbook.xml', data: workbookXml },
      { name: 'xl/_rels/workbook.xml.rels', data: wbRels },
      { name: 'xl/styles.xml', data: stylesXml },
      { name: 'xl/worksheets/sheet1.xml', data: sheetXml },
    ];
    return MDW.zipAsync ? await MDW.zipAsync(files, opts.compressZip !== false) : MDW.zip(files);
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);

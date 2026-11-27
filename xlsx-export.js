(() => {
  "use strict";

  // Precompute CRC-32 lookup table for standard ZIP (STORE method)
  const CRC_TABLE = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    CRC_TABLE[i] = c >>> 0;
  }

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
      crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function escapeXml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  function colLetter(index) {
    let letter = "";
    let n = index;
    while (n >= 0) {
      letter = String.fromCharCode((n % 26) + 65) + letter;
      n = Math.floor(n / 26) - 1;
    }
    return letter;
  }

  /**
   * Builds a single worksheet XML string.
   * Each cell can be:
   * - primitive string/number
   * - object { v, t?: 's'|'n'|'f', s?: styleId }
   */
  function buildSheetXml(rows, colWidths = []) {
    const colsXml = colWidths.length
      ? `<cols>${colWidths
          .map((w, idx) => `<col min="${idx + 1}" max="${idx + 1}" width="${w}" customWidth="1"/>`)
          .join("")}</cols>`
      : "";

    const rowsXml = rows
      .map((row, rIdx) => {
        const rowNum = rIdx + 1;
        const cellsXml = row
          .map((cell, cIdx) => {
            if (cell === null || cell === undefined || cell === "") return "";
            const ref = `${colLetter(cIdx)}${rowNum}`;
            const spec = typeof cell === "object" ? cell : { v: cell };
            const styleAttr = spec.s ? ` s="${spec.s}"` : "";

            if (spec.t === "f") {
              return `<c r="${ref}"${styleAttr}><f>${escapeXml(spec.v)}</f></c>`;
            }
            if (spec.t === "n" || (typeof spec.v === "number" && Number.isFinite(spec.v))) {
              return `<c r="${ref}"${styleAttr}><v>${Number(spec.v)}</v></c>`;
            }
            return `<c r="${ref}" t="inlineStr"${styleAttr}><is><t>${escapeXml(spec.v)}</t></is></c>`;
          })
          .join("");
        return `<row r="${rowNum}">${cellsXml}</row>`;
      })
      .join("");

    return (
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
      colsXml +
      `<sheetData>${rowsXml}</sheetData>` +
      `</worksheet>`
    );
  }

  function createZip(entries) {
    const encoder = new TextEncoder();
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    for (const entry of entries) {
      const nameBytes = encoder.encode(entry.name);
      const dataBytes = encoder.encode(entry.content);
      const crc = crc32(dataBytes);
      const size = dataBytes.length;

      // Local file header (30 bytes + filename)
      const localHeader = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(localHeader.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true); // version needed
      lv.setUint16(6, 0x0800, true); // UTF-8 flag
      lv.setUint16(8, 0, true); // compression: STORE
      lv.setUint16(10, 0, true);
      lv.setUint16(12, 0, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, size, true);
      lv.setUint32(22, size, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      localHeader.set(nameBytes, 30);

      localParts.push(localHeader, dataBytes);

      // Central directory header (46 bytes + filename)
      const centralHeader = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(centralHeader.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, 0, true);
      cv.setUint16(14, 0, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, size, true);
      cv.setUint32(24, size, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      centralHeader.set(nameBytes, 46);

      centralParts.push(centralHeader);
      offset += localHeader.length + size;
    }

    const centralOffset = offset;
    let centralSize = 0;
    for (const part of centralParts) centralSize += part.length;

    const endRecord = new Uint8Array(22);
    const ev = new DataView(endRecord.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, centralOffset, true);
    ev.setUint16(20, 0, true);

    return new Blob([...localParts, ...centralParts, endRecord], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    });
  }

  /**
   * Generates a valid multi-sheet .xlsx Blob from coop state and summary totals.
   * Styles:
   * 0 = normal
   * 1 = bold title
   * 2 = table header (bold, light green fill)
   * 3 = Rupiah currency ("Rp "#,##0)
   * 4 = Rupiah bold ("Rp "#,##0, bold, soft fill)
   * 5 = bold label
   */
  function createFinanceWorkbookBlob(coopName, financeRecords, summary) {
    const printDate = new Date().toLocaleDateString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric"
    });

    // Sheet 1: Pemasukan & Pengeluaran
    const sorted = [...financeRecords].sort((a, b) => (a.date || "").localeCompare(b.date || ""));
    const financeRows = [
      [{ v: `Laporan Pemasukan & Pengeluaran - ${coopName}`, s: 1 }],
      [{ v: `Tanggal Cetak: ${printDate}`, s: 0 }],
      [],
      [
        { v: "No", s: 2 },
        { v: "Tanggal", s: 2 },
        { v: "Jenis", s: 2 },
        { v: "Keterangan", s: 2 },
        { v: "Pemasukan (Rp)", s: 2 },
        { v: "Pengeluaran (Rp)", s: 2 },
        { v: "Catatan", s: 2 }
      ]
    ];

    const startDataRow = 5;
    sorted.forEach((r, idx) => {
      const isIncome = r.category === "income";
      const amount = Number(r.amount) || 0;
      financeRows.push([
        { v: idx + 1, t: "n" },
        { v: r.date || "" },
        { v: isIncome ? "Pemasukan" : "Pengeluaran" },
        { v: r.title || (isIncome ? "Pemasukan" : "Pengeluaran") },
        { v: isIncome ? amount : 0, t: "n", s: 3 },
        { v: !isIncome ? amount : 0, t: "n", s: 3 },
        { v: r.note || "" }
      ]);
    });

    const endDataRow = startDataRow + sorted.length - 1;
    const totalRowNum = endDataRow + 1;
    if (sorted.length > 0) {
      financeRows.push([
        { v: "", s: 5 },
        { v: "", s: 5 },
        { v: "", s: 5 },
        { v: "Total", s: 5 },
        { v: `SUM(E${startDataRow}:E${endDataRow})`, t: "f", s: 4 },
        { v: `SUM(F${startDataRow}:F${endDataRow})`, t: "f", s: 4 },
        { v: "", s: 5 }
      ]);
      financeRows.push([
        { v: "" },
        { v: "" },
        { v: "" },
        { v: "Saldo Bersih (Untung / Rugi)", s: 5 },
        { v: `E${totalRowNum}-F${totalRowNum}`, t: "f", s: 4 },
        { v: "" },
        { v: "" }
      ]);
    }

    // Sheet 2: Rekap Bulanan
    const byMonth = new Map();
    for (const r of sorted) {
      if (!r.date || r.date.length < 7) continue;
      const ym = r.date.slice(0, 7);
      if (!byMonth.has(ym)) byMonth.set(ym, { income: 0, expense: 0, count: 0 });
      const b = byMonth.get(ym);
      const amt = Number(r.amount) || 0;
      if (r.category === "income") b.income += amt;
      else b.expense += amt;
      b.count += 1;
    }

    const monthlyRows = [
      [{ v: `Rekap Laporan Bulanan - ${coopName}`, s: 1 }],
      [{ v: `Tanggal Cetak: ${printDate}`, s: 0 }],
      [],
      [
        { v: "Bulan", s: 2 },
        { v: "Jumlah Transaksi", s: 2 },
        { v: "Total Pemasukan (Rp)", s: 2 },
        { v: "Total Pengeluaran (Rp)", s: 2 },
        { v: "Untung / Rugi Bersih (Rp)", s: 2 }
      ]
    ];

    const monthStartRow = 5;
    const monthKeys = Array.from(byMonth.keys()).sort();
    monthKeys.forEach((ym) => {
      const stats = byMonth.get(ym);
      const [y, m] = ym.split("-");
      const monthLabel = new Date(Number(y), Number(m) - 1, 1).toLocaleDateString("id-ID", {
        month: "long",
        year: "numeric"
      });
      const rNum = monthlyRows.length + 1;
      monthlyRows.push([
        { v: monthLabel },
        { v: stats.count, t: "n" },
        { v: stats.income, t: "n", s: 3 },
        { v: stats.expense, t: "n", s: 3 },
        { v: `C${rNum}-D${rNum}`, t: "f", s: 4 }
      ]);
    });

    const monthEndRow = monthStartRow + monthKeys.length - 1;
    if (monthKeys.length > 0) {
      monthlyRows.push([
        { v: "Total Keseluruhan", s: 5 },
        { v: `SUM(B${monthStartRow}:B${monthEndRow})`, t: "f", s: 5 },
        { v: `SUM(C${monthStartRow}:C${monthEndRow})`, t: "f", s: 4 },
        { v: `SUM(D${monthStartRow}:D${monthEndRow})`, t: "f", s: 4 },
        { v: `SUM(E${monthStartRow}:E${monthEndRow})`, t: "f", s: 4 }
      ]);
    }

    // Sheet 3: Ringkasan Kandang
    const summaryRows = [
      [{ v: `Ringkasan Kondisi Kandang - ${coopName}`, s: 1 }],
      [{ v: `Tanggal Cetak: ${printDate}`, s: 0 }],
      [],
      [
        { v: "Data Kandang", s: 2 },
        { v: "Nilai", s: 2 }
      ],
      [{ v: "Stok Pakan Saat Ini (kg)", s: 5 }, { v: summary.feedKg, t: "n" }],
      [{ v: "Jumlah Ayam Aktif (ekor)", s: 5 }, { v: summary.chickenCount, t: "n" }],
      [{ v: "Telur Hari Ini (butir)", s: 5 }, { v: summary.eggTodayButir, t: "n" }],
      [{ v: "Telur Bulan Ini (butir)", s: 5 }, { v: summary.eggMonthButir, t: "n" }],
      [{ v: "Total Pemasukan Semua Waktu", s: 5 }, { v: summary.allIncome, t: "n", s: 3 }],
      [{ v: "Total Pengeluaran Semua Waktu", s: 5 }, { v: summary.allExpense, t: "n", s: 3 }],
      [{ v: "Saldo Bersih Semua Waktu", s: 5 }, { v: summary.allIncome - summary.allExpense, t: "n", s: 4 }]
    ];

    const stylesXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
      `<numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;Rp &quot;#,##0"/></numFmts>` +
      `<fonts count="3">` +
      `<font><sz val="11"/><name val="Calibri"/></font>` +
      `<font><b/><sz val="13"/><name val="Calibri"/></font>` +
      `<font><b/><sz val="11"/><name val="Calibri"/></font>` +
      `</fonts>` +
      `<fills count="4">` +
      `<fill><patternFill patternType="none"/></fill>` +
      `<fill><patternFill patternType="gray125"/></fill>` +
      `<fill><patternFill patternType="solid"><fgColor rgb="FFE8F5EE"/></patternFill></fill>` +
      `<fill><patternFill patternType="solid"><fgColor rgb="FFF6F5F0"/></patternFill></fill>` +
      `</fills>` +
      `<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>` +
      `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
      `<cellXfs count="6">` +
      `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
      `<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>` +
      `<xf numFmtId="0" fontId="2" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>` +
      `<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>` +
      `<xf numFmtId="164" fontId="2" fillId="3" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"/>` +
      `<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>` +
      `</cellXfs>` +
      `</styleSheet>`;

    const sheet1Xml = buildSheetXml(financeRows, [6, 14, 15, 28, 18, 18, 28]);
    const sheet2Xml = buildSheetXml(monthlyRows, [20, 18, 22, 22, 24]);
    const sheet3Xml = buildSheetXml(summaryRows, [32, 22]);

    const contentTypesXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
      `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
      `<Default Extension="xml" ContentType="application/xml"/>` +
      `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
      `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
      `<Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
      `<Override PartName="/xl/worksheets/sheet3.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
      `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
      `</Types>`;

    const rootRelsXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
      `</Relationships>`;

    const workbookXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
      `<sheets>` +
      `<sheet name="Harian (Masuk &amp; Keluar)" sheetId="1" r:id="rId1"/>` +
      `<sheet name="Rekap Bulanan" sheetId="2" r:id="rId2"/>` +
      `<sheet name="Ringkasan Kandang" sheetId="3" r:id="rId3"/>` +
      `</sheets>` +
      `</workbook>`;

    const workbookRelsXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>` +
      `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>` +
      `<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet3.xml"/>` +
      `<Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
      `</Relationships>`;

    return createZip([
      { name: "[Content_Types].xml", content: contentTypesXml },
      { name: "_rels/.rels", content: rootRelsXml },
      { name: "xl/workbook.xml", content: workbookXml },
      { name: "xl/_rels/workbook.xml.rels", content: workbookRelsXml },
      { name: "xl/styles.xml", content: stylesXml },
      { name: "xl/worksheets/sheet1.xml", content: sheet1Xml },
      { name: "xl/worksheets/sheet2.xml", content: sheet2Xml },
      { name: "xl/worksheets/sheet3.xml", content: sheet3Xml }
    ]);
  }

  window.KandangExcel = {
    createFinanceWorkbookBlob
  };
})();

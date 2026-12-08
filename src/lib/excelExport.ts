import ExcelJS from 'exceljs';

export interface ExcelColumn {
  header: string;
  key: string;
  minWidth?: number;
  maxWidth?: number;
  align?: 'left' | 'center' | 'right';
  numFmt?: string;
  wrapText?: boolean;
  isStatusBadge?: boolean;
}

export interface ExcelSheetConfig {
  sheetName: string;
  title: string;
  subtitle?: string;
  columns: ExcelColumn[];
  rows: Record<string, any>[];
  summaryRow?: Record<string, any>;
}

function getStatusColors(val: string): { fill: string; font: string } | null {
  const upper = val.trim().toUpperCase();
  if (
    upper.startsWith('LUNAS') ||
    upper === 'SEMPURNA' ||
    upper === 'LANCAR' ||
    upper === 'HAFAL' ||
    upper === 'LULUS' ||
    upper === 'HADIR' ||
    upper === 'BERSAUDARA'
  ) {
    return { fill: 'FFD1FADF', font: 'FF254F1A' };
  }
  if (upper === 'BELUM BAYAR' || upper === 'ALPA') {
    return { fill: 'FFFEE4E2', font: 'FFB42318' };
  }
  if (upper === 'IZIN') {
    return { fill: 'FFE0F2FE', font: 'FF0369A1' };
  }
  if (upper === 'SAKIT' || upper === 'BELUM LANCAR') {
    return { fill: 'FFFEF3C7', font: 'FF92400E' };
  }
  if (upper === 'BELUM' || upper === 'BELUM DIISI' || upper === 'MANDIRI') {
    return { fill: 'FFF3F3F1', font: 'FF676B5F' };
  }
  return null;
}

export async function downloadStyledExcel(
  fileName: string,
  sheets: ExcelSheetConfig[]
) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'TPQ Darul Ikhlas';
  workbook.created = new Date();

  const exportTimestamp = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());

  for (const config of sheets) {
    const safeName = config.sheetName.replace(/[\\/?*[\]:]/g, '').slice(0, 31) || 'Sheet1';
    const ws = workbook.addWorksheet(safeName, {
      views: [{ state: 'frozen', ySplit: 5 }],
    });

    const colCount = config.columns.length;
    const lastColLetter = ws.getColumn(colCount).letter;

    // Row 1: Main Title Banner
    ws.mergeCells(`A1:${lastColLetter}1`);
    const titleCell = ws.getCell('A1');
    titleCell.value = config.title;
    titleCell.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FFD2E823' } };
    titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF254F1A' } };
    titleCell.alignment = { vertical: 'middle', horizontal: 'center' };
    ws.getRow(1).height = 30;

    // Row 2: Subtitle
    ws.mergeCells(`A2:${lastColLetter}2`);
    const subCell = ws.getCell('A2');
    subCell.value = config.subtitle || 'Sistem Manajemen TPQ Darul Ikhlas';
    subCell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF1E2330' } };
    subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF3F3F1' } };
    subCell.alignment = { vertical: 'middle', horizontal: 'center' };
    ws.getRow(2).height = 22;

    // Row 3: Export Timestamp
    ws.mergeCells(`A3:${lastColLetter}3`);
    const timeCell = ws.getCell('A3');
    timeCell.value = `Tanggal Unduh: ${exportTimestamp}`;
    timeCell.font = { name: 'Calibri', size: 9.5, italic: true, color: { argb: 'FF676B5F' } };
    timeCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFFFF' } };
    timeCell.alignment = { vertical: 'middle', horizontal: 'center' };
    ws.getRow(3).height = 18;

    // Row 4: Blank spacer
    ws.getRow(4).height = 8;

    // Row 5: Table Headers
    const headerRow = ws.getRow(5);
    headerRow.height = 26;
    config.columns.forEach((col, idx) => {
      const cell = headerRow.getCell(idx + 1);
      cell.value = col.header;
      cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E2330' } };
      cell.alignment = {
        vertical: 'middle',
        horizontal: col.align || 'left',
        wrapText: true,
      };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FF1E2330' } },
        bottom: { style: 'medium', color: { argb: 'FF254F1A' } },
        left: { style: 'thin', color: { argb: 'FF33394A' } },
        right: { style: 'thin', color: { argb: 'FF33394A' } },
      };
    });

    // Track widths ONLY from table headers and table data (not merged banners!)
    const widths = config.columns.map((col) =>
      Math.max(col.minWidth ?? 6, col.header.length + 3)
    );

    // Data Rows (starting at row 6)
    if (config.rows.length === 0) {
      ws.mergeCells(`A6:${lastColLetter}6`);
      const emptyCell = ws.getCell('A6');
      emptyCell.value = 'Belum ada data.';
      emptyCell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF676B5F' } };
      emptyCell.alignment = { vertical: 'middle', horizontal: 'center' };
      ws.getRow(6).height = 24;
    } else {
      config.rows.forEach((rowData, rIdx) => {
        const excelRow = ws.getRow(6 + rIdx);
        const isEven = rIdx % 2 === 1;
        let maxLines = 1;

        config.columns.forEach((col, cIdx) => {
          const cell = excelRow.getCell(cIdx + 1);
          const rawVal = rowData[col.key];
          cell.value = rawVal === undefined || rawVal === null || rawVal === '' ? '-' : rawVal;

          const baseBg = isEven ? 'FFF7F7F5' : 'FFFFFFFF';
          let fontColor = 'FF1E2330';
          let isBold = col.key === 'studentName' || col.key === 'name' || col.key === 'waliName';
          let bgColor = baseBg;

          if (col.isStatusBadge && typeof rawVal === 'string') {
            const badge = getStatusColors(rawVal);
            if (badge) {
              bgColor = badge.fill;
              fontColor = badge.font;
              isBold = true;
            }
          }

          cell.font = { name: 'Calibri', size: 10, bold: isBold, color: { argb: fontColor } };
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgColor } };
          cell.alignment = {
            vertical: 'middle',
            horizontal: col.align || 'left',
            wrapText: !!col.wrapText,
          };
          if (col.numFmt && typeof rawVal === 'number') {
            cell.numFmt = col.numFmt;
          }
          cell.border = {
            top: { style: 'thin', color: { argb: 'FFE0E2D9' } },
            bottom: { style: 'thin', color: { argb: 'FFE0E2D9' } },
            left: { style: 'thin', color: { argb: 'FFE0E2D9' } },
            right: { style: 'thin', color: { argb: 'FFE0E2D9' } },
          };

          // Measure display width
          let displayLen = String(cell.value ?? '').length;
          if (col.numFmt && typeof rawVal === 'number') {
            displayLen = `Rp ${rawVal.toLocaleString('id-ID')}`.length;
          }
          const maxW = col.maxWidth ?? 42;
          const clamped = Math.min(maxW, Math.max(widths[cIdx], displayLen + 3));
          widths[cIdx] = clamped;

          if (col.wrapText && displayLen > maxW - 3) {
            const lines = Math.ceil(displayLen / Math.max(12, maxW - 4));
            if (lines > maxLines) maxLines = lines;
          }
        });

        excelRow.height = Math.max(22, Math.min(90, maxLines * 15 + 7));
      });
    }

    // Optional Summary Footer Row
    if (config.summaryRow) {
      const footerIdx = 6 + Math.max(1, config.rows.length);
      const footerRow = ws.getRow(footerIdx);
      footerRow.height = 25;

      config.columns.forEach((col, cIdx) => {
        const cell = footerRow.getCell(cIdx + 1);
        const val = config.summaryRow![col.key];
        cell.value = val !== undefined ? val : '';
        cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FF1E2330' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD2E823' } };
        cell.alignment = {
          vertical: 'middle',
          horizontal: col.align || 'left',
          wrapText: true,
        };
        if (col.numFmt && typeof val === 'number') {
          cell.numFmt = col.numFmt;
          const formattedLen = `Rp ${val.toLocaleString('id-ID')}`.length + 3;
          widths[cIdx] = Math.min(col.maxWidth ?? 42, Math.max(widths[cIdx], formattedLen));
        }
        cell.border = {
          top: { style: 'medium', color: { argb: 'FF1E2330' } },
          bottom: { style: 'medium', color: { argb: 'FF1E2330' } },
          left: { style: 'thin', color: { argb: 'FF1E2330' } },
          right: { style: 'thin', color: { argb: 'FF1E2330' } },
        };
      });
    }

    // Apply calculated column widths
    config.columns.forEach((col, idx) => {
      ws.getColumn(idx + 1).width = widths[idx];
    });
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

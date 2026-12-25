import JsBarcode from 'jsbarcode';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import ExcelJS from 'exceljs';
import type { CollegeSettings, DigitalRegisterData, StudentRecord } from '../types';

export const COLLEGE_CREST_URL = '/src/assets/images/college_crest_logo_1798174860598.jpg';

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function renderBarcodeDataUrl(
  value: string,
  options?: { width?: number; height?: number; displayValue?: boolean },
): string {
  const canvas = document.createElement('canvas');
  JsBarcode(canvas, value, {
    format: 'CODE128',
    lineColor: '#0F2342',
    background: '#FFFFFF',
    width: options?.width ?? 2.2,
    height: options?.height ?? 68,
    displayValue: options?.displayValue ?? true,
    font: 'JetBrains Mono, monospace',
    fontSize: 14,
    margin: 10,
  });
  return canvas.toDataURL('image/png');
}

export function downloadBarcodePNG(value: string, filenameBase: string) {
  const dataUrl = renderBarcodeDataUrl(value, { width: 3, height: 90, displayValue: true });
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = `${filenameBase}_barcode.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export function downloadBarcodeSVG(value: string, filenameBase: string) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  JsBarcode(svg, value, {
    format: 'CODE128',
    lineColor: '#0F2342',
    background: '#FFFFFF',
    width: 2.5,
    height: 80,
    displayValue: true,
    font: 'JetBrains Mono, monospace',
    fontSize: 14,
    margin: 12,
  });
  const serializer = new XMLSerializer();
  const str = serializer.serializeToString(svg);
  const blob = new Blob([str], { type: 'image/svg+xml;charset=utf-8' });
  downloadBlob(blob, `${filenameBase}_barcode.svg`);
}

async function loadImageAsDataUrl(src: string): Promise<string | null> {
  if (!src) return null;
  if (src.startsWith('data:image/')) return src;
  try {
    const res = await fetch(src);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function downloadStudentIdCardPDF(
  student: StudentRecord,
  settings: CollegeSettings,
) {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: [86, 54],
  });

  // Navy header band
  doc.setFillColor(15, 35, 66);
  doc.rect(0, 0, 86, 13.5, 'F');

  // Crest
  const crestData = await loadImageAsDataUrl(COLLEGE_CREST_URL);
  if (crestData) {
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(3, 2, 9.5, 9.5, 1.5, 1.5, 'F');
    try {
      doc.addImage(crestData, 'JPEG', 3.4, 2.4, 8.7, 8.7);
    } catch {
      // ignore invalid image
    }
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.4);
  doc.text(settings.collegeName.toUpperCase().slice(0, 42), 14.5, 6.2);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.4);
  doc.text('STUDENT IDENTITY CARD', 14.5, 9.8);

  // Subtle border
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.rect(0.15, 0.15, 85.7, 53.7);

  // Photo box
  doc.setFillColor(241, 245, 249);
  doc.rect(4, 16.5, 18, 21, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.rect(4, 16.5, 18, 21, 'S');
  if (student.photoUrl) {
    const pData = await loadImageAsDataUrl(student.photoUrl);
    if (pData) {
      try {
        const format = pData.includes('image/png') ? 'PNG' : 'JPEG';
        doc.addImage(pData, format, 4.4, 16.9, 17.2, 20.2);
      } catch {
        // fallback text below
      }
    }
  } else {
    doc.setTextColor(71, 85, 105);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    const initials = student.fullName
      .split(' ')
      .map((w) => w[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();
    doc.text(initials, 13, 28.5, { align: 'center' });
  }

  // Details
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(student.fullName.slice(0, 28), 25, 20.2);

  doc.setFontSize(6.2);
  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'normal');
  const details: Array<[string, string]> = [
    ['Roll No', student.rollNumber],
    ['Student ID', student.studentId],
    ['Branch', `${student.departmentCode} · ${student.year}`],
    ['Section', `${student.section} · ${student.semester}`],
  ];
  let y = 24.4;
  for (const [k, v] of details) {
    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'normal');
    doc.text(`${k}:`, 25, y);
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.text(String(v).slice(0, 28), 39.5, y);
    y += 3.6;
  }

  // Barcode footer
  if (student.barcodeValue) {
    const bcUrl = renderBarcodeDataUrl(student.barcodeValue, {
      width: 2.2,
      height: 46,
      displayValue: true,
    });
    doc.setDrawColor(226, 232, 240);
    doc.line(4, 39.5, 82, 39.5);
    doc.addImage(bcUrl, 'PNG', 11, 40.5, 64, 12);
  }

  doc.save(`${student.rollNumber}_ID_Card.pdf`);
}

export async function exportRegisterPDF(
  register: DigitalRegisterData,
  settings: CollegeSettings,
) {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  // Dark blue title banner
  doc.setFillColor(15, 35, 66);
  doc.rect(10, 8, 277, 21, 'F');

  const crestData = await loadImageAsDataUrl(COLLEGE_CREST_URL);
  if (crestData) {
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(14, 11.5, 14, 14, 1.5, 1.5, 'F');
    try {
      doc.addImage(crestData, 'JPEG', 14.5, 12, 13, 13);
    } catch {
      // skip
    }
  }

  doc.setTextColor(219, 234, 254);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(`College Record & Planner  ·  ${settings.collegeName}`, 32, 14.5);

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text('COLLEGE ATTENDANCE REGISTER', 32, 22.8);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(`Academic Year: ${register.academicYearLabel}`, 283, 15, { align: 'right' });
  doc.text(`Session: ${register.sessionLabel}`, 283, 21.5, { align: 'right' });

  // Student info section
  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(248, 250, 252);
  doc.rect(10, 32, 277, 16, 'FD');

  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'bold');
  doc.text('STUDENT NAME:', 14, 38.5);
  doc.text('YEAR:', 14, 44.5);
  doc.text('BRANCH:', 145, 38.5);
  doc.text('ROLL NUMBER:', 145, 44.5);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'normal');
  doc.text(register.student.fullName, 45, 38.5);
  doc.text(`${register.student.year} · Section ${register.student.section}`, 45, 44.5);
  doc.text(`${register.student.branch} (${register.student.branchCode})`, 175, 38.5);
  doc.text(`${register.student.rollNumber}  (${register.student.studentId})`, 175, 44.5);

  // Table headers
  const head = [
    ['MONTH', ...Array.from({ length: 31 }, (_, i) => String(i + 1)), 'TOTAL P', 'TOTAL A', '%'],
  ];

  const body = register.months.map((m) => [
    m.monthName,
    ...m.days.map((d) => (d === 'NA' ? '' : d)),
    String(m.totalP),
    String(m.totalA),
    `${m.percentage.toFixed(1)}%`,
  ]);

  body.push([
    'Total / Annual Summary',
    ...Array.from({ length: 31 }, () => ''),
    String(register.annualSummary.totalP),
    String(register.annualSummary.totalA),
    `${register.annualSummary.percentage.toFixed(1)}%`,
  ]);

  autoTable(doc, {
    startY: 52,
    margin: { left: 10, right: 10 },
    head,
    body,
    theme: 'grid',
    styles: {
      fontSize: 6.8,
      cellPadding: 1.4,
      halign: 'center',
      valign: 'middle',
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
      textColor: [30, 41, 59],
    },
    headStyles: {
      fillColor: [226, 232, 240],
      textColor: [15, 35, 66],
      fontStyle: 'bold',
      fontSize: 6.4,
    },
    columnStyles: {
      0: { halign: 'left', cellWidth: 27, fontStyle: 'bold' },
      32: { cellWidth: 14, fontStyle: 'bold' },
      33: { cellWidth: 14, fontStyle: 'bold' },
      34: { cellWidth: 13, fontStyle: 'bold' },
    },
    didParseCell: (data) => {
      if (data.section !== 'body') return;
      const isSummaryRow = data.row.index === 12;
      if (isSummaryRow) {
        data.cell.styles.fillColor = [241, 245, 249];
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.textColor = [15, 35, 66];
        return;
      }
      if (data.column.index >= 1 && data.column.index <= 31) {
        const val = data.cell.raw;
        if (val === 'P') {
          data.cell.styles.textColor = [21, 128, 61];
          data.cell.styles.fillColor = [240, 253, 244];
          data.cell.styles.fontStyle = 'bold';
        } else if (val === 'A') {
          data.cell.styles.textColor = [185, 28, 28];
          data.cell.styles.fillColor = [254, 242, 242];
          data.cell.styles.fontStyle = 'bold';
        } else if (register.months[data.row.index]?.days[data.column.index - 1] === 'NA') {
          data.cell.styles.fillColor = [248, 250, 252];
        }
      }
    },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 155;
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('Generated: ' + register.generatedAtDate + ' (Asia/Kolkata)', 10, finalY + 8);
  doc.text('P = Present   |   A = Absent', 287, finalY + 8, {
    align: 'right',
  });

  doc.save(`${register.student.rollNumber}_Attendance_Register_${register.academicYearLabel}.pdf`);
}

export async function exportRegisterExcel(
  register: DigitalRegisterData,
  settings: CollegeSettings,
) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(`Register ${register.academicYearLabel}`, {
    views: [{ showGridLines: true }],
  });

  // Title banner
  ws.mergeCells('A1:AI1');
  const titleCell = ws.getCell('A1');
  titleCell.value = `COLLEGE ATTENDANCE REGISTER — ${settings.collegeName.toUpperCase()}`;
  titleCell.font = { bold: true, size: 14, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F2342' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(1).height = 30;

  ws.mergeCells('A2:R2');
  ws.getCell('A2').value = `STUDENT NAME: ${register.student.fullName}`;
  ws.getCell('A2').font = { bold: true, size: 10 };
  ws.mergeCells('S2:AI2');
  ws.getCell('S2').value = `BRANCH: ${register.student.branch} (${register.student.branchCode})`;
  ws.getCell('S2').font = { bold: true, size: 10 };

  ws.mergeCells('A3:R3');
  ws.getCell('A3').value = `YEAR: ${register.student.year} · Section ${register.student.section}`;
  ws.getCell('A3').font = { bold: true, size: 10 };
  ws.mergeCells('S3:AI3');
  ws.getCell('S3').value = `ROLL NUMBER: ${register.student.rollNumber}  |  Academic Year: ${register.academicYearLabel}`;
  ws.getCell('S3').font = { bold: true, size: 10 };

  const headerValues = [
    'MONTH',
    ...Array.from({ length: 31 }, (_, i) => i + 1),
    'TOTAL P',
    'TOTAL A',
    '%',
  ];
  const headerRow = ws.getRow(5);
  headerRow.values = headerValues;
  headerRow.height = 22;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, size: 9, color: { argb: 'FF0F2342' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };
  });

  register.months.forEach((m, idx) => {
    const r = ws.getRow(6 + idx);
    r.values = [
      m.monthName,
      ...m.days.map((d) => (d === 'NA' ? '' : d)),
      m.totalP,
      m.totalA,
      `${m.percentage.toFixed(1)}%`,
    ];
    r.height = 20;
    r.eachCell((cell, colNum) => {
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      };
      cell.alignment = { horizontal: colNum === 1 ? 'left' : 'center', vertical: 'middle' };
      cell.font = { size: 9, bold: colNum === 1 || colNum >= 33 };
      if (colNum >= 2 && colNum <= 32) {
        const val = cell.value;
        if (val === 'P') {
          cell.font = { size: 9, bold: true, color: { argb: 'FF15803D' } };
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF0FDF4' } };
        } else if (val === 'A') {
          cell.font = { size: 9, bold: true, color: { argb: 'FFB91C1C' } };
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF2F2' } };
        }
      }
    });
  });

  // Annual summary row
  const sumRow = ws.getRow(18);
  sumRow.values = [
    'Total / Annual Summary',
    ...Array.from({ length: 31 }, () => ''),
    register.annualSummary.totalP,
    register.annualSummary.totalA,
    `${register.annualSummary.percentage.toFixed(1)}%`,
  ];
  sumRow.height = 24;
  sumRow.eachCell((cell, colNum) => {
    cell.font = { bold: true, size: 10, color: { argb: 'FF0F2342' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
    cell.alignment = { horizontal: colNum === 1 ? 'left' : 'center', vertical: 'middle' };
    cell.border = {
      top: { style: 'medium', color: { argb: 'FF0F2342' } },
      bottom: { style: 'medium', color: { argb: 'FF0F2342' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };
  });

  ws.getCell('A20').value = 'P = Present | A = Absent';
  ws.getCell('A20').font = { italic: true, size: 9, color: { argb: 'FF64748B' } };

  ws.getColumn(1).width = 24;
  for (let i = 2; i <= 32; i++) ws.getColumn(i).width = 4.2;
  ws.getColumn(33).width = 10;
  ws.getColumn(34).width = 10;
  ws.getColumn(35).width = 10;

  const buf = await wb.xlsx.writeBuffer();
  downloadBlob(
    new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    `${register.student.rollNumber}_Attendance_Register_${register.academicYearLabel}.xlsx`,
  );
}

export async function exportStudentsReportExcel(
  title: string,
  rows: Array<{
    studentId: string;
    fullName: string;
    rollNumber: string;
    departmentCode: string;
    year: string;
    section: string;
    totalPresent: number;
    totalAbsent: number;
    percentage: number;
  }>,
  filename: string,
) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Attendance Report');
  ws.mergeCells('A1:I1');
  ws.getCell('A1').value = title;
  ws.getCell('A1').font = { bold: true, size: 13, color: { argb: 'FFFFFFFF' } };
  ws.getCell('A1').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F2342' } };
  ws.getRow(1).height = 26;

  ws.getRow(3).values = [
    'Student ID',
    'Full Name',
    'Roll Number',
    'Department',
    'Year',
    'Section',
    'Present',
    'Absent',
    'Attendance %',
  ];
  ws.getRow(3).eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FF0F2342' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
  });

  rows.forEach((r, idx) => {
    ws.getRow(4 + idx).values = [
      r.studentId,
      r.fullName,
      r.rollNumber,
      r.departmentCode,
      r.year,
      r.section,
      r.totalPresent,
      r.totalAbsent,
      `${r.percentage.toFixed(1)}%`,
    ];
  });

  [16, 26, 16, 14, 12, 10, 10, 10, 14].forEach((w, i) => {
    ws.getColumn(i + 1).width = w;
  });

  const buf = await wb.xlsx.writeBuffer();
  downloadBlob(
    new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    `${filename}.xlsx`,
  );
}

export function exportStudentsReportPDF(
  title: string,
  rows: Array<{
    studentId: string;
    fullName: string;
    rollNumber: string;
    departmentCode: string;
    year: string;
    section: string;
    totalPresent: number;
    totalAbsent: number;
    percentage: number;
  }>,
  filename: string,
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  doc.setFillColor(15, 35, 66);
  doc.rect(0, 0, 210, 22, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(title, 14, 14);

  autoTable(doc, {
    startY: 28,
    head: [['Student ID', 'Name', 'Roll No', 'Dept', 'Year', 'Sec', 'P', 'A', '%']],
    body: rows.map((r) => [
      r.studentId,
      r.fullName,
      r.rollNumber,
      r.departmentCode,
      r.year,
      r.section,
      String(r.totalPresent),
      String(r.totalAbsent),
      `${r.percentage.toFixed(1)}%`,
    ]),
    styles: { fontSize: 8 },
    headStyles: { fillColor: [15, 35, 66] },
  });

  doc.save(`${filename}.pdf`);
}

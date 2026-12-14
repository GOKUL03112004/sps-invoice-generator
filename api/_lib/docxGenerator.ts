import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeightRule,
  ImageRun,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  UnderlineType,
  VerticalAlign,
  VerticalMergeType,
  WidthType,
} from 'docx';
import {
  formatIndianCurrency,
  formatQuantity,
  formatRatePercent,
  formatSignedRoundOff,
} from './calc.js';
import type { InvoiceDetailDto, MasterTemplateRecord } from './types.js';

const GRID_WIDTHS = [789, 4785, 790, 197, 1430, 1875]; // sum = 9866 dxa
const BLACK_BORDER = { style: BorderStyle.SINGLE, size: 8, color: '000000' };
const NO_BORDER = { style: BorderStyle.NONE, size: 0, color: 'auto' };

function loadStampPng(): Buffer | null {
  const candidates = [
    fileURLToPath(new URL('../_assets/sps-stamp.png', import.meta.url)),
    path.join(process.cwd(), 'api', '_assets', 'sps-stamp.png'),
    path.join(process.cwd(), '_assets', 'sps-stamp.png'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return fs.readFileSync(p);
  }
  return null;
}

function makeRun(
  text: string,
  opts: {
    font?: string;
    sizeHalfPts?: number;
    bold?: boolean;
    underline?: boolean;
    color?: string;
  } = {}
) {
  return new TextRun({
    text,
    font: opts.font ?? 'Times New Roman',
    size: opts.sizeHalfPts ?? 21,
    bold: opts.bold ?? false,
    color: opts.color,
    underline: opts.underline ? { type: UnderlineType.SINGLE } : undefined,
  });
}

function makeParagraph(
  text: string,
  opts: {
    font?: string;
    sizeHalfPts?: number;
    bold?: boolean;
    underline?: boolean;
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    spaceAfter?: number;
  } = {}
) {
  return new Paragraph({
    alignment: opts.align,
    spacing: { before: 0, after: opts.spaceAfter ?? 0 },
    children: [makeRun(text, opts)],
  });
}

function buildSimpleCell(
  columnSpan: number,
  text: string,
  opts: {
    bold?: boolean;
    sizeHalfPts?: number;
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    topPad?: number;
    bottomPad?: number;
    verticalMerge?: (typeof VerticalMergeType)[keyof typeof VerticalMergeType];
  } = {}
) {
  return new TableCell({
    columnSpan,
    verticalMerge: opts.verticalMerge,
    margins: {
      left: 110,
      right: 110,
      top: opts.topPad ?? 80,
      bottom: opts.bottomPad ?? 80,
    },
    children: [
      makeParagraph(text, {
        bold: opts.bold,
        sizeHalfPts: opts.sizeHalfPts,
        align: opts.align,
      }),
    ],
  });
}

function buildVContinueCell(columnSpan: number) {
  return new TableCell({
    columnSpan,
    verticalMerge: VerticalMergeType.CONTINUE,
    children: [new Paragraph({ spacing: { before: 0, after: 0 } })],
  });
}

function buildItemBodyCell(
  columnSpan: number,
  text: string,
  align: (typeof AlignmentType)[keyof typeof AlignmentType],
  opts: {
    bold?: boolean;
    underline?: boolean;
    topPad?: number;
    bottomPad?: number;
    isBottomEdge?: boolean;
  } = {}
) {
  const lines = text ? text.replace(/\r\n/g, '\n').split('\n') : [''];
  return new TableCell({
    columnSpan,
    borders: {
      top: NO_BORDER,
      bottom: opts.isBottomEdge ? BLACK_BORDER : NO_BORDER,
    },
    margins: {
      left: 100,
      right: 100,
      top: opts.topPad ?? 70,
      bottom: opts.bottomPad ?? 70,
    },
    children: lines.map((line, i) =>
      makeParagraph(line, {
        sizeHalfPts: 21,
        bold: opts.bold,
        underline: opts.underline,
        align,
        spaceAfter: i === lines.length - 1 ? 0 : 30,
      })
    ),
  });
}

export async function generateInvoiceDocxBuffer(
  invoice: InvoiceDetailDto,
  template: MasterTemplateRecord
): Promise<Buffer> {
  const stampBuffer = loadStampPng();

  // Header left cell nested borderless table for E Mail + Mobile | SPS Stamp
  const innerHeaderTable = new Table({
    width: { size: 6080, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths: [4480, 1600],
    borders: {
      top: NO_BORDER,
      bottom: NO_BORDER,
      left: NO_BORDER,
      right: NO_BORDER,
      insideHorizontal: NO_BORDER,
      insideVertical: NO_BORDER,
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 4480, type: WidthType.DXA },
            verticalAlign: VerticalAlign.CENTER,
            margins: { left: 0, right: 40, top: 20, bottom: 20 },
            children: [
              new Paragraph({
                spacing: { before: 0, after: 70 },
                children: [
                  makeRun('E Mail: ', { sizeHalfPts: 18 }),
                  makeRun(template.companyEmail, {
                    sizeHalfPts: 18,
                    color: '1D4ED8',
                    underline: true,
                  }),
                ],
              }),
              makeParagraph(`Mobile: ${template.companyMobile}`, {
                sizeHalfPts: 18,
                spaceAfter: 20,
              }),
            ],
          }),
          new TableCell({
            width: { size: 1600, type: WidthType.DXA },
            verticalAlign: VerticalAlign.CENTER,
            margins: { left: 0, right: 0, top: 0, bottom: 0 },
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                spacing: { before: 0, after: 0 },
                children: stampBuffer
                  ? [
                      new ImageRun({
                        type: 'png',
                        data: stampBuffer,
                        transformation: { width: 92, height: 50 },
                      }),
                    ]
                  : [],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  const headerLeftCell = new TableCell({
    columnSpan: 3,
    verticalMerge: VerticalMergeType.RESTART,
    margins: { left: 140, right: 120, top: 120, bottom: 100 },
    children: [
      makeParagraph(template.companyName, {
        font: 'Algerian',
        sizeHalfPts: 54,
        bold: false,
        spaceAfter: 160,
      }),
      makeParagraph(template.companyAddress, { sizeHalfPts: 18, spaceAfter: 60 }),
      innerHeaderTable,
      new Paragraph({
        spacing: { before: 60, after: 20 },
        children: [
          makeRun(`GSTIN No: ${template.companyGstin}`, { sizeHalfPts: 18, bold: true }),
          makeRun(`   State Name: ${template.stateName}`, { sizeHalfPts: 18 }),
        ],
      }),
    ],
  });

  const customerParagraphs: Paragraph[] = [
    makeParagraph('To', { sizeHalfPts: 21, bold: true, spaceAfter: 50 }),
  ];
  if (invoice.customerName.trim()) {
    customerParagraphs.push(
      makeParagraph(invoice.customerName, { sizeHalfPts: 21, bold: true, spaceAfter: 40 })
    );
  }
  if (invoice.customerAddress.trim()) {
    for (const line of invoice.customerAddress.replace(/\r\n/g, '\n').split('\n')) {
      customerParagraphs.push(makeParagraph(line, { sizeHalfPts: 20, spaceAfter: 40 }));
    }
  }
  if (invoice.customerPhone.trim()) {
    customerParagraphs.push(
      makeParagraph(`Ph. No: ${invoice.customerPhone}`, { sizeHalfPts: 20, spaceAfter: 40 })
    );
  }
  if (invoice.customerEmail.trim()) {
    customerParagraphs.push(
      makeParagraph(`Email: ${invoice.customerEmail}`, { sizeHalfPts: 20, spaceAfter: 40 })
    );
  }
  if (invoice.customerGstin.trim()) {
    customerParagraphs.push(
      makeParagraph(`GSTIN NO: ${invoice.customerGstin}`, {
        sizeHalfPts: 20,
        bold: true,
        spaceAfter: 20,
      })
    );
  }

  const customerCell = new TableCell({
    columnSpan: 3,
    verticalMerge: VerticalMergeType.RESTART,
    margins: { left: 140, right: 120, top: 90, bottom: 90 },
    children: customerParagraphs,
  });

  const sortedItems = [...invoice.items].sort((a, b) => a.sortOrder - b.sortOrder);
  const itemRows: TableRow[] = [];

  if (invoice.particularsHeading.trim()) {
    itemRows.push(
      new TableRow({
        children: [
          buildItemBodyCell(1, '', AlignmentType.CENTER, { topPad: 80, bottomPad: 40 }),
          buildItemBodyCell(1, invoice.particularsHeading.trim(), AlignmentType.LEFT, {
            bold: true,
            underline: true,
            topPad: 80,
            bottomPad: 40,
          }),
          buildItemBodyCell(2, '', AlignmentType.CENTER, { topPad: 80, bottomPad: 40 }),
          buildItemBodyCell(1, '', AlignmentType.CENTER, { topPad: 80, bottomPad: 40 }),
          buildItemBodyCell(1, '', AlignmentType.RIGHT, { topPad: 80, bottomPad: 40 }),
        ],
      })
    );
  }

  for (const item of sortedItems) {
    itemRows.push(
      new TableRow({
        children: [
          buildItemBodyCell(1, item.serialNumber, AlignmentType.CENTER),
          buildItemBodyCell(1, item.particulars, AlignmentType.LEFT),
          buildItemBodyCell(2, formatQuantity(item.quantity, item.unit), AlignmentType.CENTER),
          buildItemBodyCell(1, formatIndianCurrency(item.rate), AlignmentType.CENTER),
          buildItemBodyCell(1, formatIndianCurrency(item.amount), AlignmentType.RIGHT),
        ],
      })
    );
  }

  const totalLines =
    sortedItems.reduce((acc, it) => acc + Math.max(1, it.particulars.split('\n').length), 0) +
    (invoice.particularsHeading.trim() ? 2 : 0);
  const spacerTwips = Math.max(400, 4400 - totalLines * 300);

  itemRows.push(
    new TableRow({
      height: { value: spacerTwips, rule: HeightRule.ATLEAST },
      children: [
        buildItemBodyCell(1, '', AlignmentType.CENTER, { isBottomEdge: true }),
        buildItemBodyCell(1, '', AlignmentType.LEFT, { isBottomEdge: true }),
        buildItemBodyCell(2, '', AlignmentType.CENTER, { isBottomEdge: true }),
        buildItemBodyCell(1, '', AlignmentType.CENTER, { isBottomEdge: true }),
        buildItemBodyCell(1, '', AlignmentType.RIGHT, { isBottomEdge: true }),
      ],
    })
  );

  const isIgst = invoice.taxType === 'IGST';

  const rupeesCell = new TableCell({
    columnSpan: 2,
    verticalMerge: VerticalMergeType.RESTART,
    margins: { left: 140, right: 120, top: 120, bottom: 120 },
    children: [
      makeParagraph('RUPEES:', { sizeHalfPts: 21, bold: true, spaceAfter: 140 }),
      makeParagraph(invoice.amountInWords, { sizeHalfPts: 21, bold: true, spaceAfter: 20 }),
    ],
  });

  const taxRows: TableRow[] = [
    new TableRow({
      children: [
        rupeesCell,
        buildSimpleCell(3, 'Total', {
          bold: true,
          sizeHalfPts: 21,
          align: AlignmentType.RIGHT,
          topPad: 70,
          bottomPad: 70,
        }),
        buildSimpleCell(1, formatIndianCurrency(invoice.subtotal), {
          bold: true,
          sizeHalfPts: 21,
          align: AlignmentType.RIGHT,
          topPad: 70,
          bottomPad: 70,
        }),
      ],
    }),
  ];

  if (isIgst) {
    taxRows.push(
      new TableRow({
        children: [
          buildVContinueCell(2),
          buildSimpleCell(3, `IGST ${formatRatePercent(invoice.igstRate)}%`, {
            bold: true,
            sizeHalfPts: 21,
            align: AlignmentType.RIGHT,
            topPad: 70,
            bottomPad: 70,
          }),
          buildSimpleCell(1, formatIndianCurrency(invoice.igstAmount), {
            bold: true,
            sizeHalfPts: 21,
            align: AlignmentType.RIGHT,
            topPad: 70,
            bottomPad: 70,
          }),
        ],
      })
    );
  } else {
    taxRows.push(
      new TableRow({
        children: [
          buildVContinueCell(2),
          buildSimpleCell(3, `SGST ${formatRatePercent(invoice.sgstRate)}%`, {
            bold: true,
            sizeHalfPts: 21,
            align: AlignmentType.RIGHT,
            topPad: 70,
            bottomPad: 70,
          }),
          buildSimpleCell(1, formatIndianCurrency(invoice.sgstAmount), {
            bold: true,
            sizeHalfPts: 21,
            align: AlignmentType.RIGHT,
            topPad: 70,
            bottomPad: 70,
          }),
        ],
      }),
      new TableRow({
        children: [
          buildVContinueCell(2),
          buildSimpleCell(3, `CGST ${formatRatePercent(invoice.cgstRate)}%`, {
            bold: true,
            sizeHalfPts: 21,
            align: AlignmentType.RIGHT,
            topPad: 70,
            bottomPad: 70,
          }),
          buildSimpleCell(1, formatIndianCurrency(invoice.cgstAmount), {
            bold: true,
            sizeHalfPts: 21,
            align: AlignmentType.RIGHT,
            topPad: 70,
            bottomPad: 70,
          }),
        ],
      })
    );
  }

  taxRows.push(
    new TableRow({
      children: [
        buildVContinueCell(2),
        buildSimpleCell(3, 'Round off', {
          bold: true,
          sizeHalfPts: 21,
          align: AlignmentType.RIGHT,
          topPad: 70,
          bottomPad: 70,
        }),
        buildSimpleCell(1, formatSignedRoundOff(invoice.roundOff), {
          bold: true,
          sizeHalfPts: 21,
          align: AlignmentType.RIGHT,
          topPad: 70,
          bottomPad: 70,
        }),
      ],
    }),
    new TableRow({
      children: [
        buildVContinueCell(2),
        buildSimpleCell(3, 'Total Amount', {
          bold: true,
          sizeHalfPts: 21,
          align: AlignmentType.RIGHT,
          topPad: 70,
          bottomPad: 70,
        }),
        buildSimpleCell(1, formatIndianCurrency(invoice.totalAmount), {
          bold: true,
          sizeHalfPts: 21,
          align: AlignmentType.RIGHT,
          topPad: 70,
          bottomPad: 70,
        }),
      ],
    })
  );

  const bankCell = new TableCell({
    columnSpan: 2,
    margins: { left: 120, right: 120, top: 110, bottom: 110 },
    children: [
      makeParagraph('Bank Details:-', { bold: true, sizeHalfPts: 20, spaceAfter: 50 }),
      makeParagraph(template.bankName, { bold: true, sizeHalfPts: 20, spaceAfter: 50 }),
      makeParagraph(`Account No. ${template.bankAccountNo}`, {
        bold: true,
        sizeHalfPts: 20,
        spaceAfter: 50,
      }),
      makeParagraph(`IFSC: ${template.bankIfsc}`, { bold: true, sizeHalfPts: 20, spaceAfter: 50 }),
      makeParagraph(`Branch: ${template.bankBranch}`, {
        bold: true,
        sizeHalfPts: 20,
        spaceAfter: 50,
      }),
      makeParagraph(template.bankCity, { bold: true, sizeHalfPts: 20, spaceAfter: 0 }),
    ],
  });

  const signCell = buildSimpleCell(4, template.signatureLabel, {
    bold: true,
    sizeHalfPts: 22,
    align: AlignmentType.CENTER,
    topPad: 140,
    bottomPad: 500,
  });

  const masterTable = new Table({
    width: { size: 9866, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths: GRID_WIDTHS,
    borders: {
      top: BLACK_BORDER,
      bottom: BLACK_BORDER,
      left: BLACK_BORDER,
      right: BLACK_BORDER,
      insideHorizontal: BLACK_BORDER,
      insideVertical: BLACK_BORDER,
    },
    rows: [
      new TableRow({
        children: [
          headerLeftCell,
          buildSimpleCell(3, `Invoice: ${invoice.invoiceNumber}`, {
            bold: true,
            sizeHalfPts: 22,
            topPad: 150,
            bottomPad: 150,
          }),
        ],
      }),
      new TableRow({
        children: [
          buildVContinueCell(3),
          buildSimpleCell(3, `Invoice Date: ${invoice.invoiceDate}`, {
            bold: true,
            sizeHalfPts: 22,
            topPad: 150,
            bottomPad: 150,
          }),
        ],
      }),
      new TableRow({
        children: [
          buildVContinueCell(3),
          buildSimpleCell(3, `P.O.No: ${invoice.poNumber}`, {
            bold: true,
            sizeHalfPts: 22,
            topPad: 150,
            bottomPad: 150,
          }),
        ],
      }),
      new TableRow({
        children: [
          customerCell,
          buildSimpleCell(3, `P.O. DATE: ${invoice.poDate}`, {
            bold: true,
            sizeHalfPts: 21,
            topPad: 90,
            bottomPad: 90,
          }),
        ],
      }),
      new TableRow({
        children: [
          buildVContinueCell(3),
          new TableCell({
            columnSpan: 3,
            margins: { left: 120, right: 120, top: 90, bottom: 90 },
            children: [
              makeParagraph(`DC NO: ${invoice.dcNumber}`, {
                bold: true,
                sizeHalfPts: 21,
                spaceAfter: 20,
              }),
              makeParagraph(`DC Date: ${invoice.dcDate}`, {
                bold: true,
                sizeHalfPts: 21,
                spaceAfter: 0,
              }),
            ],
          }),
        ],
      }),
      new TableRow({
        children: [
          buildVContinueCell(3),
          buildSimpleCell(3, `HSN Code : ${invoice.hsnCode}`, {
            bold: true,
            sizeHalfPts: 21,
            topPad: 90,
            bottomPad: 90,
          }),
        ],
      }),
      new TableRow({
        children: [
          buildVContinueCell(3),
          buildSimpleCell(3, `Vehicle No: ${invoice.vehicleNumber}`, {
            bold: true,
            sizeHalfPts: 21,
            topPad: 90,
            bottomPad: 90,
          }),
        ],
      }),
      new TableRow({
        children: [
          buildSimpleCell(1, 'S.No.', {
            bold: true,
            sizeHalfPts: 22,
            align: AlignmentType.CENTER,
            topPad: 90,
            bottomPad: 90,
          }),
          buildSimpleCell(1, 'Particulars', {
            bold: true,
            sizeHalfPts: 22,
            align: AlignmentType.CENTER,
            topPad: 90,
            bottomPad: 90,
          }),
          buildSimpleCell(2, 'Qty', {
            bold: true,
            sizeHalfPts: 22,
            align: AlignmentType.CENTER,
            topPad: 90,
            bottomPad: 90,
          }),
          buildSimpleCell(1, 'Rate', {
            bold: true,
            sizeHalfPts: 22,
            align: AlignmentType.CENTER,
            topPad: 90,
            bottomPad: 90,
          }),
          buildSimpleCell(1, 'Amount', {
            bold: true,
            sizeHalfPts: 22,
            align: AlignmentType.CENTER,
            topPad: 90,
            bottomPad: 90,
          }),
        ],
      }),
      ...itemRows,
      ...taxRows,
      new TableRow({
        children: [bankCell, signCell],
      }),
    ],
  });

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            margin: { top: 1080, bottom: 960, left: 1020, right: 1020 },
          },
        },
        children: [masterTable],
      },
    ],
  });

  return Packer.toBuffer(doc);
}

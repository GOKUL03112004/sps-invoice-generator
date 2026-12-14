import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import PDFDocument from 'pdfkit';
import {
  formatIndianCurrency,
  formatQuantity,
  formatRatePercent,
  formatSignedRoundOff,
} from './calc.js';
import type { InvoiceDetailDto, MasterTemplateRecord } from './types.js';

function resolveAssetPath(fileName: string): string {
  const candidates = [
    fileURLToPath(new URL(`../_assets/${fileName}`, import.meta.url)),
    path.join(process.cwd(), 'api', '_assets', fileName),
    path.join(process.cwd(), '_assets', fileName),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return candidates[0];
}

export async function generateInvoicePdfBuffer(
  invoice: InvoiceDetailDto,
  template: MasterTemplateRecord
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 0,
      info: {
        Title: `S P S ENTERPRISES Invoice ${invoice.invoiceNumber}`,
        Author: template.companyName,
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // A4 in points = 595.28 x 841.89
    const pageW = 595.28;
    const pageH = 841.89;
    const marginX = 51; // ~18mm
    const marginTop = 54; // ~19mm
    const marginBottom = 48; // ~17mm
    const boxW = pageW - marginX * 2; // 493.28pt
    const boxBottomY = pageH - marginBottom;

    // Exact proportions matching S P S ENTERPRISES Invoice 706.pdf
    const topSplitX = marginX + boxW * 0.645;
    const tableSplitX = marginX + boxW * 0.565;
    const colSnoW = boxW * 0.08;
    const colPartW = boxW * 0.485;
    const colQtyW = boxW * 0.1;
    const colRateW = boxW * 0.145;
    const colAmtW = boxW * 0.19;

    const colPartX = marginX + colSnoW;
    const colQtyX = tableSplitX;
    const colRateX = colQtyX + colQtyW;
    const colAmtX = colRateX + colRateW;
    const boxRightX = marginX + boxW;

    doc.lineWidth(1).strokeColor('#000000').fillColor('#000000');

    // 1. TOP HEADER SECTION
    const topY = marginTop;
    const topRightRowH = 40;
    const topH = topRightRowH * 3; // 120pt

    // Top-left company block
    const wordmarkPath = resolveAssetPath('sps-wordmark.png');
    if (fs.existsSync(wordmarkPath)) {
      doc.image(wordmarkPath, marginX + 10, topY + 10, { width: 252 });
    } else {
      doc.font('Times-Bold').fontSize(22).text(template.companyName, marginX + 10, topY + 12);
    }

    doc.font('Times-Roman').fontSize(8.5)
      .text(template.companyAddress, marginX + 10, topY + 52, { width: topSplitX - marginX - 18 });

    doc.font('Times-Roman').fontSize(9).fillColor('#000000')
      .text('E Mail: ', marginX + 10, topY + 69, { continued: true })
      .fillColor('#1d4ed8')
      .text(template.companyEmail, { underline: true });

    doc.fillColor('#000000').font('Times-Roman').fontSize(9)
      .text(`Mobile: ${template.companyMobile}`, marginX + 10, topY + 84);

    // SPS Tilted Oval Stamp on right side of company block
    doc.save();
    const stampCx = topSplitX - 46;
    const stampCy = topY + 80;
    doc.translate(stampCx, stampCy).rotate(-12);
    doc.lineWidth(1.6).ellipse(0, 0, 32, 14).stroke('#111111');
    doc.font('Helvetica-BoldOblique').fontSize(14).fillColor('#111111')
      .text('SPS', -24, -6.5, { width: 48, align: 'center', characterSpacing: 1.5 });
    doc.restore();
    doc.lineWidth(1).fillColor('#000000').strokeColor('#000000');

    doc.font('Times-Bold').fontSize(9)
      .text(`GSTIN No: ${template.companyGstin}`, marginX + 10, topY + 102, { continued: true });
    doc.font('Times-Roman').fontSize(9)
      .text(`   State Name: ${template.stateName}`);

    // Top-right 3 stacked boxes
    doc.font('Times-Bold').fontSize(10.5);
    doc.text(`Invoice: ${invoice.invoiceNumber}`, topSplitX + 8, topY + 14, { width: boxRightX - topSplitX - 16 });
    doc.moveTo(topSplitX, topY + topRightRowH).lineTo(boxRightX, topY + topRightRowH).stroke();

    doc.text(`Invoice Date: ${invoice.invoiceDate}`, topSplitX + 8, topY + topRightRowH + 14, { width: boxRightX - topSplitX - 16 });
    doc.moveTo(topSplitX, topY + topRightRowH * 2).lineTo(boxRightX, topY + topRightRowH * 2).stroke();

    doc.text(`P.O.No: ${invoice.poNumber}`, topSplitX + 8, topY + topRightRowH * 2 + 14, { width: boxRightX - topSplitX - 16 });

    // Top section vertical + bottom divider
    const midY = topY + topH;
    doc.moveTo(topSplitX, topY).lineTo(topSplitX, midY).stroke();
    doc.moveTo(marginX, midY).lineTo(boxRightX, midY).stroke();

    // 2. CUSTOMER & RIGHT METADATA SECTION
    const custWidth = topSplitX - marginX - 20;
    let custCursorY = midY + 7;
    doc.font('Times-Bold').fontSize(10.5).text('To', marginX + 10, custCursorY, { width: custWidth });
    custCursorY = doc.y + 2;

    if (invoice.customerName.trim()) {
      doc.font('Times-Bold').fontSize(10.5).text(invoice.customerName, marginX + 10, custCursorY, { width: custWidth });
      custCursorY = doc.y + 2;
    }
    if (invoice.customerAddress.trim()) {
      doc.font('Times-Roman').fontSize(10).text(invoice.customerAddress, marginX + 10, custCursorY, { width: custWidth, lineGap: 2 });
      custCursorY = doc.y + 3;
    }
    if (invoice.customerPhone.trim()) {
      doc.font('Times-Roman').fontSize(10).text(`Ph. No: ${invoice.customerPhone}`, marginX + 10, custCursorY, { width: custWidth });
      custCursorY = doc.y + 2;
    }
    if (invoice.customerEmail.trim()) {
      doc.font('Times-Roman').fontSize(10).text(`Email: ${invoice.customerEmail}`, marginX + 10, custCursorY, { width: custWidth });
      custCursorY = doc.y + 3;
    }
    if (invoice.customerGstin.trim()) {
      doc.font('Times-Bold').fontSize(10).text(`GSTIN NO: ${invoice.customerGstin}`, marginX + 10, custCursorY, { width: custWidth });
      custCursorY = doc.y + 6;
    }

    const rRow1H = 26;
    const rRow2H = 38;
    const rRow3H = 26;
    const rRow4H = 26;
    const rightMetaTotalH = rRow1H + rRow2H + rRow3H + rRow4H;
    const midH = Math.max(rightMetaTotalH, custCursorY - midY + 6);
    const itemsTopY = midY + midH;

    // Right metadata rows
    const metaW = boxRightX - topSplitX - 16;
    doc.font('Times-Bold').fontSize(10.5);
    doc.text(`P.O. DATE: ${invoice.poDate}`, topSplitX + 8, midY + 8, { width: metaW });
    doc.moveTo(topSplitX, midY + rRow1H).lineTo(boxRightX, midY + rRow1H).stroke();

    doc.text(`DC NO: ${invoice.dcNumber}`, topSplitX + 8, midY + rRow1H + 7, { width: metaW });
    doc.text(`DC Date: ${invoice.dcDate}`, topSplitX + 8, midY + rRow1H + 20, { width: metaW });
    doc.moveTo(topSplitX, midY + rRow1H + rRow2H).lineTo(boxRightX, midY + rRow1H + rRow2H).stroke();

    doc.text(`HSN Code : ${invoice.hsnCode}`, topSplitX + 8, midY + rRow1H + rRow2H + 8, { width: metaW });
    doc.moveTo(topSplitX, midY + rRow1H + rRow2H + rRow3H).lineTo(boxRightX, midY + rRow1H + rRow2H + rRow3H).stroke();

    doc.text(`Vehicle No: ${invoice.vehicleNumber}`, topSplitX + 8, midY + rRow1H + rRow2H + rRow3H + 8, { width: metaW });

    doc.moveTo(topSplitX, midY).lineTo(topSplitX, itemsTopY).stroke();
    doc.moveTo(marginX, itemsTopY).lineTo(boxRightX, itemsTopY).stroke();

    // 3. ITEMS TABLE HEADER
    const headerH = 24;
    const itemsBodyStartY = itemsTopY + headerH;

    doc.font('Times-Bold').fontSize(11);
    doc.text('S.No.', marginX + 2, itemsTopY + 7, { width: colSnoW - 4, align: 'center' });
    doc.text('Particulars', colPartX + 4, itemsTopY + 7, { width: colPartW - 8, align: 'center' });
    doc.text('Qty', colQtyX + 2, itemsTopY + 7, { width: colQtyW - 4, align: 'center' });
    doc.text('Rate', colRateX + 2, itemsTopY + 7, { width: colRateW - 4, align: 'center' });
    doc.text('Amount', colAmtX + 2, itemsTopY + 7, { width: colAmtW - 4, align: 'center' });
    doc.moveTo(marginX, itemsBodyStartY).lineTo(boxRightX, itemsBodyStartY).stroke();

    // Calculate footer + totals heights from bottom up so page fills cleanly
    const isIgst = invoice.taxType === 'IGST';
    const taxRowCount = isIgst ? 4 : 5;
    const totRowH = 22;
    const totalsH = taxRowCount * totRowH;
    const footerH = 102;
    const totalsTopY = boxBottomY - footerH - totalsH;

    // Render items inside items area
    let itemY = itemsBodyStartY + 8;
    if (invoice.particularsHeading.trim()) {
      doc.font('Times-Bold').fontSize(10.5)
        .text(invoice.particularsHeading.trim(), colPartX + 10, itemY, {
          width: colPartW - 20,
          underline: true,
        });
      itemY = doc.y + 6;
    }

    const sortedItems = [...invoice.items].sort((a, b) => a.sortOrder - b.sortOrder);
    for (const item of sortedItems) {
      doc.font('Times-Roman').fontSize(10.5);
      const partH = doc.heightOfString(item.particulars || ' ', {
        width: colPartW - 20,
        lineGap: 2,
      });
      const rowH = Math.max(18, partH + 8);

      // If items overflow totals area, wrap cleanly onto a new A4 page
      if (itemY + rowH > totalsTopY - 8) {
        drawItemColumnLines(doc, itemsTopY, boxBottomY, marginX, colPartX, colQtyX, colRateX, colAmtX, boxRightX);
        doc.rect(marginX, marginTop, boxW, boxBottomY - marginTop).stroke();

        doc.addPage({ size: 'A4', margin: 0 });
        doc.lineWidth(1).strokeColor('#000000').fillColor('#000000');
        itemY = marginTop + 14;
      }

      doc.text(item.serialNumber, marginX + 3, itemY, { width: colSnoW - 6, align: 'center' });
      doc.text(item.particulars || ' ', colPartX + 10, itemY, {
        width: colPartW - 20,
        lineGap: 2,
      });
      doc.text(formatQuantity(item.quantity, item.unit), colQtyX + 3, itemY, {
        width: colQtyW - 6,
        align: 'center',
      });
      doc.text(formatIndianCurrency(item.rate), colRateX + 4, itemY, {
        width: colRateW - 8,
        align: 'center',
      });
      doc.text(formatIndianCurrency(item.amount), colAmtX + 4, itemY, {
        width: colAmtW - 12,
        align: 'right',
      });

      itemY += rowH;
    }

    // Draw continuous vertical column lines down to totalsTopY
    drawItemColumnLines(doc, itemsTopY, totalsTopY, marginX, colPartX, colQtyX, colRateX, colAmtX, boxRightX);
    doc.moveTo(marginX, totalsTopY).lineTo(boxRightX, totalsTopY).stroke();

    // 4. RUPEES & TOTALS SECTION
    const footerTopY = totalsTopY + totalsH;
    doc.font('Times-Bold').fontSize(10.5)
      .text('RUPEES:', marginX + 10, totalsTopY + 10);
    doc.font('Times-Bold').fontSize(10.5)
      .text(invoice.amountInWords, marginX + 10, totalsTopY + 30, {
        width: tableSplitX - marginX - 20,
        lineGap: 2,
      });

    const summaryRows: Array<[string, string]> = [
      ['Total', formatIndianCurrency(invoice.subtotal)],
      ...(isIgst
        ? [[`IGST ${formatRatePercent(invoice.igstRate)}%`, formatIndianCurrency(invoice.igstAmount)] as [string, string]]
        : [
            [`SGST ${formatRatePercent(invoice.sgstRate)}%`, formatIndianCurrency(invoice.sgstAmount)] as [string, string],
            [`CGST ${formatRatePercent(invoice.cgstRate)}%`, formatIndianCurrency(invoice.cgstAmount)] as [string, string],
          ]),
      ['Round off', formatSignedRoundOff(invoice.roundOff)],
      ['Total Amount', formatIndianCurrency(invoice.totalAmount)],
    ];

    summaryRows.forEach(([label, val], idx) => {
      const y = totalsTopY + idx * totRowH;
      if (idx > 0) {
        doc.moveTo(tableSplitX, y).lineTo(boxRightX, y).stroke();
      }
      doc.font('Times-Bold').fontSize(10.5);
      doc.text(label, tableSplitX + 6, y + 6, { width: colAmtX - tableSplitX - 14, align: 'right' });
      doc.text(val, colAmtX + 6, y + 6, { width: boxRightX - colAmtX - 14, align: 'right' });
    });

    doc.moveTo(tableSplitX, totalsTopY).lineTo(tableSplitX, boxBottomY).stroke();
    doc.moveTo(colAmtX, totalsTopY).lineTo(colAmtX, footerTopY).stroke();
    doc.moveTo(marginX, footerTopY).lineTo(boxRightX, footerTopY).stroke();

    // 5. BANK DETAILS & SIGNATURE FOOTER
    doc.font('Times-Bold').fontSize(10);
    const bankLines = [
      'Bank Details:-',
      template.bankName,
      `Account No. ${template.bankAccountNo}`,
      `IFSC: ${template.bankIfsc}`,
      `Branch: ${template.bankBranch}`,
      template.bankCity,
    ];
    bankLines.forEach((line, idx) => {
      doc.text(line, marginX + 10, footerTopY + 10 + idx * 14, {
        width: tableSplitX - marginX - 20,
      });
    });

    doc.font('Times-Bold').fontSize(11)
      .text(template.signatureLabel, tableSplitX + 10, footerTopY + 12, {
        width: boxRightX - tableSplitX - 20,
        align: 'center',
      });

    // Outer invoice border
    doc.rect(marginX, marginTop, boxW, boxBottomY - marginTop).stroke();

    doc.end();
  });
}

function drawItemColumnLines(
  doc: PDFKit.PDFDocument,
  topY: number,
  bottomY: number,
  _marginX: number,
  colPartX: number,
  colQtyX: number,
  colRateX: number,
  colAmtX: number,
  _boxRightX: number
) {
  for (const x of [colPartX, colQtyX, colRateX, colAmtX]) {
    doc.moveTo(x, topY).lineTo(x, bottomY).stroke();
  }
}

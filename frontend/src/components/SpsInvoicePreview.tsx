import { useEffect, useMemo, useRef, useState } from 'react';
import type { InvoiceFormState, MasterTemplate } from '../types';
import {
  calculateInvoiceTotals,
  formatIndianCurrency,
  formatQuantity,
  formatRatePercent,
  formatSignedRoundOff,
} from '../utils/invoiceMath';

interface SpsInvoicePreviewProps {
  form: InvoiceFormState;
  template: MasterTemplate;
  zoom?: 'fit' | number;
}

const A4_WIDTH_PX = 794;
const A4_MIN_HEIGHT_PX = 1123;

export function SpsInvoicePreview({ form, template, zoom = 'fit' }: SpsInvoicePreviewProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState<number>(680);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const update = () => {
      const w = el.clientWidth;
      if (w > 0) setContainerWidth(w);
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const scale = useMemo(() => {
    if (zoom === 'fit') {
      return Math.min(1, Math.max(0.32, (containerWidth - 16) / A4_WIDTH_PX));
    }
    return zoom;
  }, [zoom, containerWidth]);

  const totals = useMemo(
    () =>
      calculateInvoiceTotals(
        form.items,
        form.taxType,
        form.sgstRate,
        form.cgstRate,
        form.igstRate
      ),
    [form.items, form.taxType, form.sgstRate, form.cgstRate, form.igstRate]
  );

  return (
    <div ref={wrapperRef} className="w-full overflow-x-auto py-2 flex justify-center">
      <div
        style={{
          width: `${A4_WIDTH_PX * scale}px`,
          minHeight: `${A4_MIN_HEIGHT_PX * scale}px`,
        }}
        className="relative shrink-0"
      >
        <div
          style={{
            width: `${A4_WIDTH_PX}px`,
            minHeight: `${A4_MIN_HEIGHT_PX}px`,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            padding: '54px 52px 48px 52px',
          }}
          className="sps-invoice-sheet shadow-lg border border-slate-300 box-border flex flex-col"
        >
          {/* Outer Invoice Box */}
          <div className="border border-black flex-1 flex flex-col">
            {/* 1. TOP HEADER ROW */}
            <div className="grid grid-cols-[64.5%_35.5%] border-b border-black">
              {/* Left Company Header */}
              <div className="border-r border-black px-3.5 py-2.5 flex flex-col justify-between">
                <div className="sps-brand-title text-[31px] leading-tight text-black select-none">
                  {template.companyName}
                </div>

                <div className="mt-5 text-[11.5px] leading-[1.42] text-black">
                  <div>{template.companyAddress}</div>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <div className="space-y-1">
                      <div>
                        <span>E Mail: </span>
                        <span className="text-blue-700 underline">{template.companyEmail}</span>
                      </div>
                      <div>Mobile: {template.companyMobile}</div>
                    </div>

                    {/* SPS Tilted Oval Stamp */}
                    <div className="shrink-0 mr-2">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 140 76"
                        className="w-[100px] h-[54px]"
                        aria-label="SPS Stamp"
                      >
                        <g transform="rotate(-12 70 38)">
                          <ellipse
                            cx="70"
                            cy="38"
                            rx="60"
                            ry="26"
                            fill="none"
                            stroke="#111111"
                            strokeWidth="2.6"
                          />
                          <text
                            x="70"
                            y="47"
                            textAnchor="middle"
                            fontFamily="Arial, Helvetica, sans-serif"
                            fontSize="28"
                            fontWeight="700"
                            fontStyle="italic"
                            letterSpacing="3"
                            fill="#111111"
                          >
                            SPS
                          </text>
                        </g>
                      </svg>
                    </div>
                  </div>
                  <div className="mt-1">
                    <span className="font-bold">GSTIN No: {template.companyGstin}</span>
                    <span className="ml-3">State Name: {template.stateName}</span>
                  </div>
                </div>
              </div>

              {/* Right Header Stack */}
              <div className="flex flex-col text-[14px] font-bold">
                <div className="border-b border-black px-2.5 py-3.5 flex-1 flex items-center">
                  <span>Invoice: {form.invoiceNumber}</span>
                </div>
                <div className="border-b border-black px-2.5 py-3.5 flex-1 flex items-center">
                  <span>Invoice Date: {form.invoiceDate}</span>
                </div>
                <div className="px-2.5 py-3.5 flex-1 flex items-center">
                  <span>P.O.No: {form.poNumber}</span>
                </div>
              </div>
            </div>

            {/* 2. CUSTOMER & RIGHT METADATA ROW */}
            <div className="grid grid-cols-[64.5%_35.5%] border-b border-black">
              {/* Left Customer Details */}
              <div className="border-r border-black px-3.5 py-2 text-[13.5px] leading-[1.42]">
                <div className="font-bold">To</div>
                {form.customerName.trim() && (
                  <div className="font-bold mt-0.5">{form.customerName}</div>
                )}
                {form.customerAddress.trim() && (
                  <div className="whitespace-pre-line mt-0.5">{form.customerAddress}</div>
                )}
                {form.customerPhone.trim() && (
                  <div className="mt-1">Ph. No: {form.customerPhone}</div>
                )}
                {form.customerEmail.trim() && (
                  <div className="mt-1">Email: {form.customerEmail}</div>
                )}
                {form.customerGstin.trim() && (
                  <div className="font-bold mt-1">GSTIN NO: {form.customerGstin}</div>
                )}
              </div>

              {/* Right Metadata Stack */}
              <div className="flex flex-col text-[14px] font-bold">
                <div className="border-b border-black px-2.5 py-2">
                  P.O. DATE: {form.poDate}
                </div>
                <div className="border-b border-black px-2.5 py-2 leading-snug">
                  <div>DC NO: {form.dcNumber}</div>
                  <div>DC Date: {form.dcDate}</div>
                </div>
                <div className="border-b border-black px-2.5 py-2">
                  HSN Code : {form.hsnCode}
                </div>
                <div className="px-2.5 py-2">
                  Vehicle No: {form.vehicleNumber}
                </div>
              </div>
            </div>

            {/* 3. ITEMS TABLE */}
            <div className="flex-1 flex flex-col border-b border-black">
              {/* Table Header */}
              <div className="grid grid-cols-[8%_48.5%_10%_14.5%_19%] border-b border-black text-[14.5px] font-bold text-center">
                <div className="border-r border-black py-2 px-1">S.No.</div>
                <div className="border-r border-black py-2 px-2">Particulars</div>
                <div className="border-r border-black py-2 px-1">Qty</div>
                <div className="border-r border-black py-2 px-1">Rate</div>
                <div className="py-2 px-2">Amount</div>
              </div>

              {/* Table Body (Stretches to fill remaining height with continuous vertical borders) */}
              <div className="grid grid-cols-[8%_48.5%_10%_14.5%_19%] flex-1 min-h-[260px] text-[14px]">
                {/* Col 1: S.No */}
                <div className="border-r border-black px-1 py-2">
                  {form.particularsHeading.trim() && <div className="h-[26px]" />}
                  {form.items.map((item) => (
                    <div key={item.localId} className="text-center py-1.5 min-h-[30px]">
                      {item.serialNumber}
                    </div>
                  ))}
                </div>

                {/* Col 2: Particulars */}
                <div className="border-r border-black px-3 py-2">
                  {form.particularsHeading.trim() && (
                    <div className="font-bold underline mb-1.5">{form.particularsHeading}</div>
                  )}
                  {form.items.map((item) => (
                    <div
                      key={item.localId}
                      className="whitespace-pre-line py-1.5 min-h-[30px] leading-[1.38]"
                    >
                      {item.particulars || '\u00A0'}
                    </div>
                  ))}
                </div>

                {/* Col 3: Qty */}
                <div className="border-r border-black px-1 py-2">
                  {form.particularsHeading.trim() && <div className="h-[26px]" />}
                  {form.items.map((item) => (
                    <div key={item.localId} className="text-center py-1.5 min-h-[30px]">
                      {formatQuantity(item.quantity, item.unit)}
                    </div>
                  ))}
                </div>

                {/* Col 4: Rate */}
                <div className="border-r border-black px-2 py-2">
                  {form.particularsHeading.trim() && <div className="h-[26px]" />}
                  {form.items.map((item) => (
                    <div key={item.localId} className="text-center py-1.5 min-h-[30px]">
                      {formatIndianCurrency(Number(item.rate) || 0)}
                    </div>
                  ))}
                </div>

                {/* Col 5: Amount */}
                <div className="px-2.5 py-2">
                  {form.particularsHeading.trim() && <div className="h-[26px]" />}
                  {form.items.map((item, idx) => (
                    <div key={item.localId} className="text-right py-1.5 min-h-[30px]">
                      {formatIndianCurrency(totals.itemAmounts[idx] ?? 0)}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* 4. RUPEES & TOTALS ROW */}
            <div className="grid grid-cols-[56.5%_43.5%] border-b border-black">
              {/* Left RUPEES */}
              <div className="border-r border-black px-3.5 py-3 text-[14px] font-bold">
                <div>RUPEES:</div>
                <div className="mt-3.5 leading-snug">{totals.amountInWords}</div>
              </div>

              {/* Right Totals Grid (24.5 : 19 ratio matches Qty+Rate : Amount) */}
              <div className="text-[14px] font-bold">
                <div className="grid grid-cols-[56.32%_43.68%] border-b border-black">
                  <div className="border-r border-black px-2.5 py-1.5 text-right">Total</div>
                  <div className="px-2.5 py-1.5 text-right">
                    {formatIndianCurrency(totals.subtotal)}
                  </div>
                </div>
                {totals.taxType === 'IGST' ? (
                  <div className="grid grid-cols-[56.32%_43.68%] border-b border-black">
                    <div className="border-r border-black px-2.5 py-1.5 text-right">
                      IGST {formatRatePercent(totals.igstRate)}%
                    </div>
                    <div className="px-2.5 py-1.5 text-right">
                      {formatIndianCurrency(totals.igstAmount)}
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-[56.32%_43.68%] border-b border-black">
                      <div className="border-r border-black px-2.5 py-1.5 text-right">
                        SGST {formatRatePercent(totals.sgstRate)}%
                      </div>
                      <div className="px-2.5 py-1.5 text-right">
                        {formatIndianCurrency(totals.sgstAmount)}
                      </div>
                    </div>
                    <div className="grid grid-cols-[56.32%_43.68%] border-b border-black">
                      <div className="border-r border-black px-2.5 py-1.5 text-right">
                        CGST {formatRatePercent(totals.cgstRate)}%
                      </div>
                      <div className="px-2.5 py-1.5 text-right">
                        {formatIndianCurrency(totals.cgstAmount)}
                      </div>
                    </div>
                  </>
                )}
                <div className="grid grid-cols-[56.32%_43.68%] border-b border-black">
                  <div className="border-r border-black px-2.5 py-1.5 text-right">Round off</div>
                  <div className="px-2.5 py-1.5 text-right">
                    {formatSignedRoundOff(totals.roundOff)}
                  </div>
                </div>
                <div className="grid grid-cols-[56.32%_43.68%]">
                  <div className="border-r border-black px-2.5 py-1.5 text-right">Total Amount</div>
                  <div className="px-2.5 py-1.5 text-right">
                    {formatIndianCurrency(totals.totalAmount)}
                  </div>
                </div>
              </div>
            </div>

            {/* 5. BANK DETAILS & SIGNATURE FOOTER */}
            <div className="grid grid-cols-[56.5%_43.5%]">
              <div className="border-r border-black px-3.5 py-2.5 text-[13.5px] font-bold leading-[1.52]">
                <div>Bank Details:-</div>
                <div>{template.bankName}</div>
                <div>Account No. {template.bankAccountNo}</div>
                <div>IFSC: {template.bankIfsc}</div>
                <div>Branch: {template.bankBranch}</div>
                <div>{template.bankCity}</div>
              </div>

              <div className="px-3.5 pt-3 pb-14 text-center text-[14.5px] font-bold">
                {template.signatureLabel}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

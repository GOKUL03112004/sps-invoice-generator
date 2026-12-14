using QuestPDF.Drawing;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;
using SpsInvoice.Api.Models;

namespace SpsInvoice.Api.Services;

public class SpsPdfGeneratorService
{
    private static bool _fontsRegistered;
    private static readonly object FontLock = new();

    private const string BorderColor = "#000000";
    private const float BorderWidth = 1.0f;

    public SpsPdfGeneratorService()
    {
        EnsureFontsRegistered();
    }

    private static void EnsureFontsRegistered()
    {
        if (_fontsRegistered) return;
        lock (FontLock)
        {
            if (_fontsRegistered) return;
            QuestPDF.Settings.License = LicenseType.Community;

            var fontsDir = Environment.GetFolderPath(Environment.SpecialFolder.Fonts);
            TryRegisterFont(Path.Combine(fontsDir, "ALGER.TTF"));
            TryRegisterFont(Path.Combine(fontsDir, "times.ttf"));
            TryRegisterFont(Path.Combine(fontsDir, "timesbd.ttf"));
            TryRegisterFont(Path.Combine(fontsDir, "timesi.ttf"));
            TryRegisterFont(Path.Combine(fontsDir, "timesbi.ttf"));

            _fontsRegistered = true;
        }
    }

    private static void TryRegisterFont(string path)
    {
        if (!File.Exists(path)) return;
        try
        {
            using var stream = File.OpenRead(path);
            FontManager.RegisterFont(stream);
        }
        catch
        {
            // Fall back to system font discovery if registration fails
        }
    }

    public byte[] GeneratePdf(Invoice invoice, MasterTemplate template)
    {
        var items = invoice.Items.OrderBy(i => i.SortOrder).ToList();
        var bodyFont = "Times New Roman";
        var brandFont = File.Exists(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Fonts), "ALGER.TTF"))
            ? "Algerian"
            : "Times New Roman";

        // Dynamically calculate remaining A4 page height so single-page invoices fill the page
        // down to the bottom margin cleanly, matching the live preview and Invoice 706.pdf.
        var customerLines = 2
            + (string.IsNullOrWhiteSpace(invoice.CustomerAddress) ? 0 : invoice.CustomerAddress.Replace("\r\n", "\n").Split('\n').Length)
            + (string.IsNullOrWhiteSpace(invoice.CustomerPhone) ? 0 : 1)
            + (string.IsNullOrWhiteSpace(invoice.CustomerEmail) ? 0 : 1)
            + (string.IsNullOrWhiteSpace(invoice.CustomerGstin) ? 0 : 1);
        var estCustomerHeight = Math.Max(118f, customerLines * 15f + 22f);

        var totalItemLines = items.Sum(i => Math.Max(1, i.Particulars.Replace("\r\n", "\n").Split('\n').Length));
        var estItemsHeight = (string.IsNullOrWhiteSpace(invoice.ParticularsHeading) ? 0f : 24f)
            + items.Count * 12f
            + totalItemLines * 14f;

        var isIgst = string.Equals(invoice.TaxType, InvoiceCalculationService.TaxTypeIgst, StringComparison.OrdinalIgnoreCase);
        var estTotalsHeight = isIgst ? 96f : 118f;

        const float pageUsableHeight = 739.84f; // A4 (841.89pt) - margins (19mm + 17mm = 102.05pt)
        const float estHeaderHeight = 122f;
        const float estTableHeaderHeight = 26f;
        const float estFooterHeight = 104f;

        var remainingHeight = pageUsableHeight
            - (estHeaderHeight + estCustomerHeight + estTableHeaderHeight + estItemsHeight + estTotalsHeight + estFooterHeight)
            - 4f;

        var spacerMinHeight = remainingHeight > 20f ? remainingHeight : 16f;

        var document = Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.A4);
                page.MarginLeft(18, Unit.Millimetre);
                page.MarginRight(18, Unit.Millimetre);
                page.MarginTop(19, Unit.Millimetre);
                page.MarginBottom(17, Unit.Millimetre);
                page.PageColor(Colors.White);
                page.DefaultTextStyle(t => t.FontFamily(bodyFont).FontSize(10).FontColor(Colors.Black));

                page.Content().AlignTop().Border(BorderWidth).BorderColor(BorderColor).Column(root =>
                {
                    // 1. TOP HEADER ROW (Company Header + Invoice/Invoice Date/P.O.No)
                    root.Item().BorderBottom(BorderWidth).BorderColor(BorderColor).Row(topRow =>
                    {
                        topRow.RelativeItem(64.5f).BorderRight(BorderWidth).BorderColor(BorderColor)
                            .PaddingHorizontal(10).PaddingVertical(8).Column(comp =>
                            {
                                comp.Item().Text(template.CompanyName)
                                    .FontFamily(brandFont).FontSize(25);

                                comp.Item().PaddingTop(14).Text(template.CompanyAddress).FontSize(8.7f);

                                comp.Item().PaddingTop(2).Row(infoRow =>
                                {
                                    infoRow.RelativeItem(1f).PaddingTop(2).Column(addr =>
                                    {
                                        addr.Item().Text(t =>
                                        {
                                            t.Span("E Mail: ").FontSize(9f);
                                            t.Span(template.CompanyEmail).FontSize(9f).FontColor("#1d4ed8").Underline();
                                        });

                                        addr.Item().PaddingTop(4).Text($"Mobile: {template.CompanyMobile}").FontSize(9f);
                                    });

                                    infoRow.ConstantItem(88).AlignBottom().PaddingLeft(4)
                                        .Svg(SpsStampHelper.SpsStampSvg);
                                });

                                comp.Item().PaddingTop(4).Text(t =>
                                {
                                    t.Span($"GSTIN No: {template.CompanyGstin}").FontSize(9f).Bold();
                                    t.Span($"   State Name: {template.StateName}").FontSize(9f);
                                });
                            });

                        topRow.RelativeItem(35.5f).Column(rightCol =>
                        {
                            AddRightBoxRow(rightCol, $"Invoice: {invoice.InvoiceNumber}", isLast: false, verticalPad: 11);
                            AddRightBoxRow(rightCol, $"Invoice Date: {invoice.InvoiceDate}", isLast: false, verticalPad: 11);
                            AddRightBoxRow(rightCol, $"P.O.No: {invoice.PoNumber}", isLast: true, verticalPad: 11);
                        });
                    });

                    // 2. CUSTOMER & RIGHT METADATA ROW
                    root.Item().BorderBottom(BorderWidth).BorderColor(BorderColor).Row(midRow =>
                    {
                        midRow.RelativeItem(64.5f).BorderRight(BorderWidth).BorderColor(BorderColor)
                            .PaddingHorizontal(10).PaddingVertical(7).Column(cust =>
                            {
                                cust.Item().Text("To").FontSize(10.5f).Bold();

                                if (!string.IsNullOrWhiteSpace(invoice.CustomerName))
                                    cust.Item().PaddingTop(3).Text(invoice.CustomerName).FontSize(10.5f).Bold();

                                if (!string.IsNullOrWhiteSpace(invoice.CustomerAddress))
                                    cust.Item().PaddingTop(2).Text(invoice.CustomerAddress).FontSize(10).LineHeight(1.32f);

                                if (!string.IsNullOrWhiteSpace(invoice.CustomerPhone))
                                    cust.Item().PaddingTop(3).Text($"Ph. No: {invoice.CustomerPhone}").FontSize(10);

                                if (!string.IsNullOrWhiteSpace(invoice.CustomerEmail))
                                    cust.Item().PaddingTop(3).Text($"Email: {invoice.CustomerEmail}").FontSize(10);

                                if (!string.IsNullOrWhiteSpace(invoice.CustomerGstin))
                                    cust.Item().PaddingTop(4).Text($"GSTIN NO: {invoice.CustomerGstin}").FontSize(10).Bold();
                            });

                        midRow.RelativeItem(35.5f).Column(metaCol =>
                        {
                            AddRightBoxRow(metaCol, $"P.O. DATE: {invoice.PoDate}", isLast: false, verticalPad: 7);

                            metaCol.Item().BorderBottom(BorderWidth).BorderColor(BorderColor)
                                .PaddingHorizontal(8).PaddingVertical(7).Column(dc =>
                                {
                                    dc.Item().Text($"DC NO: {invoice.DcNumber}").FontSize(10.5f).Bold();
                                    dc.Item().Text($"DC Date: {invoice.DcDate}").FontSize(10.5f).Bold();
                                });

                            AddRightBoxRow(metaCol, $"HSN Code : {invoice.HsnCode}", isLast: false, verticalPad: 7);
                            AddRightBoxRow(metaCol, $"Vehicle No: {invoice.VehicleNumber}", isLast: true, verticalPad: 7);
                        });
                    });

                    // 3. ITEMS TABLE
                    root.Item().BorderBottom(BorderWidth).BorderColor(BorderColor).Table(table =>
                    {
                        table.ColumnsDefinition(cols =>
                        {
                            cols.RelativeColumn(8.0f);   // S.No.
                            cols.RelativeColumn(48.5f);  // Particulars
                            cols.RelativeColumn(10.0f);  // Qty
                            cols.RelativeColumn(14.5f);  // Rate
                            cols.RelativeColumn(19.0f);  // Amount
                        });

                        table.Header(header =>
                        {
                            AddTableHeaderCell(header, "S.No.", hasRightBorder: true);
                            AddTableHeaderCell(header, "Particulars", hasRightBorder: true);
                            AddTableHeaderCell(header, "Qty", hasRightBorder: true);
                            AddTableHeaderCell(header, "Rate", hasRightBorder: true);
                            AddTableHeaderCell(header, "Amount", hasRightBorder: false);
                        });

                        if (!string.IsNullOrWhiteSpace(invoice.ParticularsHeading))
                        {
                            table.Cell().BorderRight(BorderWidth).BorderColor(BorderColor).Padding(4);
                            table.Cell().BorderRight(BorderWidth).BorderColor(BorderColor)
                                .PaddingHorizontal(10).PaddingTop(6).PaddingBottom(4)
                                .Text(invoice.ParticularsHeading.Trim()).FontSize(10.5f).Bold().Underline();
                            table.Cell().BorderRight(BorderWidth).BorderColor(BorderColor).Padding(4);
                            table.Cell().BorderRight(BorderWidth).BorderColor(BorderColor).Padding(4);
                            table.Cell().Padding(4);
                        }

                        foreach (var item in items)
                        {
                            table.Cell().BorderRight(BorderWidth).BorderColor(BorderColor)
                                .PaddingHorizontal(4).PaddingVertical(6)
                                .AlignCenter().Text(item.SerialNumber).FontSize(10.5f);

                            table.Cell().BorderRight(BorderWidth).BorderColor(BorderColor)
                                .PaddingHorizontal(10).PaddingVertical(6)
                                .Text(item.Particulars).FontSize(10.5f).LineHeight(1.35f);

                            table.Cell().BorderRight(BorderWidth).BorderColor(BorderColor)
                                .PaddingHorizontal(4).PaddingVertical(6)
                                .AlignCenter().Text(IndianFormatHelper.FormatQuantity(item.Quantity, item.Unit)).FontSize(10.5f);

                            table.Cell().BorderRight(BorderWidth).BorderColor(BorderColor)
                                .PaddingHorizontal(6).PaddingVertical(6)
                                .AlignCenter().Text(IndianFormatHelper.FormatIndianCurrency(item.Rate)).FontSize(10.5f);

                            table.Cell()
                                .PaddingHorizontal(8).PaddingVertical(6)
                                .AlignRight().Text(IndianFormatHelper.FormatIndianCurrency(item.Amount)).FontSize(10.5f);
                        }

                        // Trailing spacer row to maintain continuous vertical borders down to totals
                        table.Cell().BorderRight(BorderWidth).BorderColor(BorderColor).MinHeight(spacerMinHeight);
                        table.Cell().BorderRight(BorderWidth).BorderColor(BorderColor).MinHeight(spacerMinHeight);
                        table.Cell().BorderRight(BorderWidth).BorderColor(BorderColor).MinHeight(spacerMinHeight);
                        table.Cell().BorderRight(BorderWidth).BorderColor(BorderColor).MinHeight(spacerMinHeight);
                        table.Cell().MinHeight(spacerMinHeight);
                    });

                    // 4. RUPEES & TOTALS ROW
                    root.Item().BorderBottom(BorderWidth).BorderColor(BorderColor).Row(totRow =>
                    {
                        totRow.RelativeItem(56.5f).BorderRight(BorderWidth).BorderColor(BorderColor)
                            .PaddingHorizontal(10).PaddingVertical(10).Column(wordsCol =>
                            {
                                wordsCol.Item().Text("RUPEES:").FontSize(10.5f).Bold();
                                wordsCol.Item().PaddingTop(12).Text(invoice.AmountInWords)
                                    .FontSize(10.5f).Bold().LineHeight(1.35f);
                            });

                        totRow.RelativeItem(43.5f).Column(summaryCol =>
                        {
                            AddTotalRow(summaryCol, "Total", IndianFormatHelper.FormatIndianCurrency(invoice.Subtotal), isLast: false);
                            if (string.Equals(invoice.TaxType, InvoiceCalculationService.TaxTypeIgst, StringComparison.OrdinalIgnoreCase))
                            {
                                AddTotalRow(summaryCol, $"IGST {IndianFormatHelper.FormatRatePercent(invoice.IgstRate)}%", IndianFormatHelper.FormatIndianCurrency(invoice.IgstAmount), isLast: false);
                            }
                            else
                            {
                                AddTotalRow(summaryCol, $"SGST {IndianFormatHelper.FormatRatePercent(invoice.SgstRate)}%", IndianFormatHelper.FormatIndianCurrency(invoice.SgstAmount), isLast: false);
                                AddTotalRow(summaryCol, $"CGST {IndianFormatHelper.FormatRatePercent(invoice.CgstRate)}%", IndianFormatHelper.FormatIndianCurrency(invoice.CgstAmount), isLast: false);
                            }
                            AddTotalRow(summaryCol, "Round off", IndianFormatHelper.FormatSignedRoundOff(invoice.RoundOff), isLast: false);
                            AddTotalRow(summaryCol, "Total Amount", IndianFormatHelper.FormatIndianCurrency(invoice.TotalAmount), isLast: true);
                        });
                    });

                    // 5. BANK DETAILS & SIGNATURE FOOTER
                    root.Item().Row(footRow =>
                    {
                        footRow.RelativeItem(56.5f).BorderRight(BorderWidth).BorderColor(BorderColor)
                            .PaddingHorizontal(10).PaddingVertical(8).Column(bank =>
                            {
                                bank.Item().Text("Bank Details:-").FontSize(10).Bold();
                                bank.Item().PaddingTop(3).Text(template.BankName).FontSize(10).Bold();
                                bank.Item().PaddingTop(3).Text($"Account No. {template.BankAccountNo}").FontSize(10).Bold();
                                bank.Item().PaddingTop(3).Text($"IFSC: {template.BankIfsc}").FontSize(10).Bold();
                                bank.Item().PaddingTop(3).Text($"Branch: {template.BankBranch}").FontSize(10).Bold();
                                bank.Item().PaddingTop(3).Text(template.BankCity).FontSize(10).Bold();
                            });

                        footRow.RelativeItem(43.5f).PaddingHorizontal(10).PaddingTop(10).PaddingBottom(30)
                            .AlignCenter().Text(template.SignatureLabel).FontSize(11).Bold();
                    });
                });
            });
        });

        return document.GeneratePdf();
    }

    private static void AddRightBoxRow(ColumnDescriptor col, string text, bool isLast, float verticalPad)
    {
        var item = col.Item();
        if (!isLast)
            item = item.BorderBottom(BorderWidth).BorderColor(BorderColor);

        item.PaddingHorizontal(8).PaddingVertical(verticalPad)
            .Text(text).FontSize(10.5f).Bold();
    }

    private static void AddTableHeaderCell(TableCellDescriptor header, string title, bool hasRightBorder)
    {
        var cell = header.Cell().BorderBottom(BorderWidth).BorderColor(BorderColor);
        if (hasRightBorder)
            cell = cell.BorderRight(BorderWidth).BorderColor(BorderColor);

        cell.PaddingHorizontal(4).PaddingVertical(6)
            .AlignCenter().Text(title).FontSize(11).Bold();
    }

    private static void AddTotalRow(ColumnDescriptor col, string label, string value, bool isLast)
    {
        var container = col.Item();
        if (!isLast)
            container = container.BorderBottom(BorderWidth).BorderColor(BorderColor);

        container.Row(r =>
        {
            r.RelativeItem(24.5f).BorderRight(BorderWidth).BorderColor(BorderColor)
                .PaddingHorizontal(8).PaddingVertical(4.5f)
                .AlignRight().Text(label).FontSize(10.5f).Bold();

            r.RelativeItem(19.0f)
                .PaddingHorizontal(8).PaddingVertical(4.5f)
                .AlignRight().Text(value).FontSize(10.5f).Bold();
        });
    }
}

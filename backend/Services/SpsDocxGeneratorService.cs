using DocumentFormat.OpenXml;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Wordprocessing;
using SpsInvoice.Api.Models;
using A = DocumentFormat.OpenXml.Drawing;
using DW = DocumentFormat.OpenXml.Drawing.Wordprocessing;
using PIC = DocumentFormat.OpenXml.Drawing.Pictures;

namespace SpsInvoice.Api.Services;

public class SpsDocxGeneratorService
{
    private readonly IWebHostEnvironment _env;

    // A4 = 11906 x 16838 twips. Margins = 1020 twips L/R (~18mm), 1080 T, 960 B.
    // Total table width = 9866 twips divided into 6 exact grid columns:
    // 0: 789 (8.0% S.No)
    // 1: 4785 (48.5% Particulars)      -> 0+1 = 5574 (56.5%)
    // 2: 790 (8.0% top/mid boundary)  -> 0+1+2 = 6364 (64.5%)
    // 3: 197 (2.0% Qty remainder)     -> 2+3 = 987 (10.0% Qty)
    // 4: 1430 (14.5% Rate)            -> 2+3+4 = 2417 (24.5% Total labels)
    // 5: 1875 (19.0% Amount)          -> 9866 total
    private static readonly int[] GridWidths = { 789, 4785, 790, 197, 1430, 1875 };

    public SpsDocxGeneratorService(IWebHostEnvironment env)
    {
        _env = env;
    }

    public byte[] GenerateDocx(Invoice invoice, MasterTemplate template)
    {
        using var ms = new MemoryStream();
        using (var doc = WordprocessingDocument.Create(ms, WordprocessingDocumentType.Document, true))
        {
            var mainPart = doc.AddMainDocumentPart();
            mainPart.Document = new Document(new Body());
            var body = mainPart.Document.Body!;

            // Declare Algerian and Times New Roman explicitly in fontTable.xml
            var fontTablePart = mainPart.AddNewPart<FontTablePart>();
            fontTablePart.Fonts = new Fonts(
                new Font { Name = "Algerian" },
                new Font { Name = "Times New Roman" }
            );

            string? stampRelId = null;
            var stampBytes = SpsStampHelper.LoadStampPngBytes(_env.ContentRootPath);
            if (stampBytes != null)
            {
                var imagePart = mainPart.AddImagePart(ImagePartType.Png);
                using (var imgStream = new MemoryStream(stampBytes))
                    imagePart.FeedData(imgStream);
                stampRelId = mainPart.GetIdOfPart(imagePart);
            }

            var table = new Table();
            table.Append(BuildTableProperties());
            table.Append(BuildTableGrid());

            // 1. TOP HEADER (3 rows on right, left cell vertically merged across all 3)
            var topLeftRow1 = BuildHeaderLeftCell(template, stampRelId, MergedCellValues.Restart);
            var topRightRow1 = BuildMergedCell(3, $"Invoice: {invoice.InvoiceNumber}", bold: true, fontSizeHalfPts: 22, topPad: 150, bottomPad: 150);
            table.Append(new TableRow(topLeftRow1, topRightRow1));

            table.Append(new TableRow(
                BuildVContinueCell(3),
                BuildMergedCell(3, $"Invoice Date: {invoice.InvoiceDate}", bold: true, fontSizeHalfPts: 22, topPad: 150, bottomPad: 150)
            ));

            table.Append(new TableRow(
                BuildVContinueCell(3),
                BuildMergedCell(3, $"P.O.No: {invoice.PoNumber}", bold: true, fontSizeHalfPts: 22, topPad: 150, bottomPad: 150)
            ));

            // 2. CUSTOMER & RIGHT METADATA (4 rows on right, left cell vertically merged across all 4)
            var custCell = BuildCustomerCell(invoice);
            var poDateCell = BuildMergedCell(3, $"P.O. DATE: {invoice.PoDate}", bold: true, fontSizeHalfPts: 21, topPad: 90, bottomPad: 90);
            table.Append(new TableRow(custCell, poDateCell));

            var dcCell = BuildMultiLineCell(3, new[]
            {
                ($"DC NO: {invoice.DcNumber}", true, 21),
                ($"DC Date: {invoice.DcDate}", true, 21)
            }, topPad: 90, bottomPad: 90);
            table.Append(new TableRow(BuildVContinueCell(3), dcCell));

            table.Append(new TableRow(
                BuildVContinueCell(3),
                BuildMergedCell(3, $"HSN Code : {invoice.HsnCode}", bold: true, fontSizeHalfPts: 21, topPad: 90, bottomPad: 90)
            ));

            table.Append(new TableRow(
                BuildVContinueCell(3),
                BuildMergedCell(3, $"Vehicle No: {invoice.VehicleNumber}", bold: true, fontSizeHalfPts: 21, topPad: 90, bottomPad: 90)
            ));

            // 3. ITEMS TABLE HEADER
            table.Append(new TableRow(
                BuildSimpleCell(1, "S.No.", bold: true, fontSizeHalfPts: 22, align: JustificationValues.Center, topPad: 90, bottomPad: 90),
                BuildSimpleCell(1, "Particulars", bold: true, fontSizeHalfPts: 22, align: JustificationValues.Center, topPad: 90, bottomPad: 90),
                BuildSimpleCell(2, "Qty", bold: true, fontSizeHalfPts: 22, align: JustificationValues.Center, topPad: 90, bottomPad: 90),
                BuildSimpleCell(1, "Rate", bold: true, fontSizeHalfPts: 22, align: JustificationValues.Center, topPad: 90, bottomPad: 90),
                BuildSimpleCell(1, "Amount", bold: true, fontSizeHalfPts: 22, align: JustificationValues.Center, topPad: 90, bottomPad: 90)
            ));

            var items = invoice.Items.OrderBy(i => i.SortOrder).ToList();
            if (!string.IsNullOrWhiteSpace(invoice.ParticularsHeading))
            {
                table.Append(new TableRow(
                    BuildItemBodyCell(1, string.Empty, JustificationValues.Center, topPad: 80, bottomPad: 40),
                    BuildItemBodyCell(1, invoice.ParticularsHeading.Trim(), JustificationValues.Left, bold: true, underline: true, topPad: 80, bottomPad: 40),
                    BuildItemBodyCell(2, string.Empty, JustificationValues.Center, topPad: 80, bottomPad: 40),
                    BuildItemBodyCell(1, string.Empty, JustificationValues.Center, topPad: 80, bottomPad: 40),
                    BuildItemBodyCell(1, string.Empty, JustificationValues.Right, topPad: 80, bottomPad: 40)
                ));
            }

            foreach (var item in items)
            {
                table.Append(new TableRow(
                    BuildItemBodyCell(1, item.SerialNumber, JustificationValues.Center),
                    BuildItemBodyCell(1, item.Particulars, JustificationValues.Left),
                    BuildItemBodyCell(2, IndianFormatHelper.FormatQuantity(item.Quantity, item.Unit), JustificationValues.Center),
                    BuildItemBodyCell(1, IndianFormatHelper.FormatIndianCurrency(item.Rate), JustificationValues.Center),
                    BuildItemBodyCell(1, IndianFormatHelper.FormatIndianCurrency(item.Amount), JustificationValues.Right)
                ));
            }

            // Spacer row so vertical borders extend to fill page cleanly
            var totalLines = items.Sum(i => Math.Max(1, i.Particulars.Split('\n').Length))
                             + (string.IsNullOrWhiteSpace(invoice.ParticularsHeading) ? 0 : 2);
            var spacerTwips = (uint)Math.Max(400, 4400 - totalLines * 300);
            var spacerRow = new TableRow(
                BuildItemBodyCell(1, string.Empty, JustificationValues.Center, isBottomEdge: true),
                BuildItemBodyCell(1, string.Empty, JustificationValues.Left, isBottomEdge: true),
                BuildItemBodyCell(2, string.Empty, JustificationValues.Center, isBottomEdge: true),
                BuildItemBodyCell(1, string.Empty, JustificationValues.Center, isBottomEdge: true),
                BuildItemBodyCell(1, string.Empty, JustificationValues.Right, isBottomEdge: true)
            );
            spacerRow.Append(new TableRowProperties(new TableRowHeight { Val = spacerTwips, HeightType = HeightRuleValues.AtLeast }));
            table.Append(spacerRow);

            // 4. RUPEES & TOTALS SECTION (left cell vertically merged across total rows)
            var rupeesCell = BuildRupeesCell(invoice.AmountInWords);
            table.Append(new TableRow(
                rupeesCell,
                BuildSimpleCell(3, "Total", bold: true, fontSizeHalfPts: 21, align: JustificationValues.Right, topPad: 70, bottomPad: 70),
                BuildSimpleCell(1, IndianFormatHelper.FormatIndianCurrency(invoice.Subtotal), bold: true, fontSizeHalfPts: 21, align: JustificationValues.Right, topPad: 70, bottomPad: 70)
            ));

            if (string.Equals(invoice.TaxType, InvoiceCalculationService.TaxTypeIgst, StringComparison.OrdinalIgnoreCase))
            {
                table.Append(new TableRow(
                    BuildVContinueCell(2),
                    BuildSimpleCell(3, $"IGST {IndianFormatHelper.FormatRatePercent(invoice.IgstRate)}%", bold: true, fontSizeHalfPts: 21, align: JustificationValues.Right, topPad: 70, bottomPad: 70),
                    BuildSimpleCell(1, IndianFormatHelper.FormatIndianCurrency(invoice.IgstAmount), bold: true, fontSizeHalfPts: 21, align: JustificationValues.Right, topPad: 70, bottomPad: 70)
                ));
            }
            else
            {
                table.Append(new TableRow(
                    BuildVContinueCell(2),
                    BuildSimpleCell(3, $"SGST {IndianFormatHelper.FormatRatePercent(invoice.SgstRate)}%", bold: true, fontSizeHalfPts: 21, align: JustificationValues.Right, topPad: 70, bottomPad: 70),
                    BuildSimpleCell(1, IndianFormatHelper.FormatIndianCurrency(invoice.SgstAmount), bold: true, fontSizeHalfPts: 21, align: JustificationValues.Right, topPad: 70, bottomPad: 70)
                ));

                table.Append(new TableRow(
                    BuildVContinueCell(2),
                    BuildSimpleCell(3, $"CGST {IndianFormatHelper.FormatRatePercent(invoice.CgstRate)}%", bold: true, fontSizeHalfPts: 21, align: JustificationValues.Right, topPad: 70, bottomPad: 70),
                    BuildSimpleCell(1, IndianFormatHelper.FormatIndianCurrency(invoice.CgstAmount), bold: true, fontSizeHalfPts: 21, align: JustificationValues.Right, topPad: 70, bottomPad: 70)
                ));
            }

            table.Append(new TableRow(
                BuildVContinueCell(2),
                BuildSimpleCell(3, "Round off", bold: true, fontSizeHalfPts: 21, align: JustificationValues.Right, topPad: 70, bottomPad: 70),
                BuildSimpleCell(1, IndianFormatHelper.FormatSignedRoundOff(invoice.RoundOff), bold: true, fontSizeHalfPts: 21, align: JustificationValues.Right, topPad: 70, bottomPad: 70)
            ));

            table.Append(new TableRow(
                BuildVContinueCell(2),
                BuildSimpleCell(3, "Total Amount", bold: true, fontSizeHalfPts: 21, align: JustificationValues.Right, topPad: 70, bottomPad: 70),
                BuildSimpleCell(1, IndianFormatHelper.FormatIndianCurrency(invoice.TotalAmount), bold: true, fontSizeHalfPts: 21, align: JustificationValues.Right, topPad: 70, bottomPad: 70)
            ));

            // 5. BANK DETAILS & SIGNATURE FOOTER
            var bankCell = BuildMultiLineCell(2, new[]
            {
                ("Bank Details:-", true, 20),
                (template.BankName, true, 20),
                ($"Account No. {template.BankAccountNo}", true, 20),
                ($"IFSC: {template.BankIfsc}", true, 20),
                ($"Branch: {template.BankBranch}", true, 20),
                (template.BankCity, true, 20)
            }, topPad: 110, bottomPad: 110, lineSpacingAfter: 50);

            var signCell = BuildSimpleCell(4, template.SignatureLabel, bold: true, fontSizeHalfPts: 22, align: JustificationValues.Center, topPad: 140, bottomPad: 500);
            table.Append(new TableRow(bankCell, signCell));

            body.Append(table);
            body.Append(new SectionProperties(
                new PageSize { Width = 11906U, Height = 16838U },
                new PageMargin { Top = 1080, Bottom = 960, Left = 1020U, Right = 1020U, Header = 500U, Footer = 500U, Gutter = 0U }
            ));

            mainPart.Document.Save();
        }

        return ms.ToArray();
    }

    private static TableProperties BuildTableProperties()
    {
        return new TableProperties(
            new TableWidth { Width = "9866", Type = TableWidthUnitValues.Dxa },
            new TableLayout { Type = TableLayoutValues.Fixed },
            new TableBorders(
                new TopBorder { Val = BorderValues.Single, Size = 8, Color = "000000" },
                new BottomBorder { Val = BorderValues.Single, Size = 8, Color = "000000" },
                new LeftBorder { Val = BorderValues.Single, Size = 8, Color = "000000" },
                new RightBorder { Val = BorderValues.Single, Size = 8, Color = "000000" },
                new InsideHorizontalBorder { Val = BorderValues.Single, Size = 8, Color = "000000" },
                new InsideVerticalBorder { Val = BorderValues.Single, Size = 8, Color = "000000" }
            )
        );
    }

    private static TableGrid BuildTableGrid()
    {
        var grid = new TableGrid();
        foreach (var w in GridWidths)
            grid.Append(new GridColumn { Width = w.ToString() });
        return grid;
    }

    private static TableCell BuildHeaderLeftCell(MasterTemplate template, string? stampRelId, MergedCellValues vMerge)
    {
        var cell = new TableCell();
        cell.Append(new TableCellProperties(
            new GridSpan { Val = 3 },
            new VerticalMerge { Val = vMerge },
            new TableCellMargin
            {
                LeftMargin = new LeftMargin { Width = "140", Type = TableWidthUnitValues.Dxa },
                RightMargin = new RightMargin { Width = "120", Type = TableWidthUnitValues.Dxa },
                TopMargin = new TopMargin { Width = "120", Type = TableWidthUnitValues.Dxa },
                BottomMargin = new BottomMargin { Width = "100", Type = TableWidthUnitValues.Dxa }
            }
        ));

        // Company Name in Algerian
        cell.Append(CreateParagraph(template.CompanyName, fontName: "Algerian", fontSizeHalfPts: 54, bold: false, spaceAfter: 160));

        // Address line
        cell.Append(CreateParagraph(template.CompanyAddress, fontSizeHalfPts: 18, spaceAfter: 60));

        // Borderless 2-column nested table: Left = E Mail + Mobile, Right = SPS Stamp
        var innerTable = new Table(
            new TableProperties(
                new TableWidth { Width = "6080", Type = TableWidthUnitValues.Dxa },
                new TableLayout { Type = TableLayoutValues.Fixed },
                new TableBorders(
                    new TopBorder { Val = BorderValues.None },
                    new BottomBorder { Val = BorderValues.None },
                    new LeftBorder { Val = BorderValues.None },
                    new RightBorder { Val = BorderValues.None },
                    new InsideHorizontalBorder { Val = BorderValues.None },
                    new InsideVerticalBorder { Val = BorderValues.None }
                )
            ),
            new TableGrid(
                new GridColumn { Width = "4480" },
                new GridColumn { Width = "1600" }
            )
        );

        var leftInfoCell = new TableCell(
            new TableCellProperties(
                new TableCellWidth { Width = "4480", Type = TableWidthUnitValues.Dxa },
                new TableCellVerticalAlignment { Val = TableVerticalAlignmentValues.Center },
                new TableCellMargin
                {
                    LeftMargin = new LeftMargin { Width = "0", Type = TableWidthUnitValues.Dxa },
                    RightMargin = new RightMargin { Width = "40", Type = TableWidthUnitValues.Dxa },
                    TopMargin = new TopMargin { Width = "20", Type = TableWidthUnitValues.Dxa },
                    BottomMargin = new BottomMargin { Width = "20", Type = TableWidthUnitValues.Dxa }
                }
            )
        );

        var emailPara = new Paragraph(new ParagraphProperties(new SpacingBetweenLines { Before = "0", After = "70" }));
        emailPara.Append(CreateRun("E Mail: ", fontSizeHalfPts: 18));
        emailPara.Append(CreateRun(template.CompanyEmail, fontSizeHalfPts: 18, colorHex: "1D4ED8", underline: true));
        leftInfoCell.Append(emailPara);
        leftInfoCell.Append(CreateParagraph($"Mobile: {template.CompanyMobile}", fontSizeHalfPts: 18, spaceAfter: 20));

        var rightStampCell = new TableCell(
            new TableCellProperties(
                new TableCellWidth { Width = "1600", Type = TableWidthUnitValues.Dxa },
                new TableCellVerticalAlignment { Val = TableVerticalAlignmentValues.Center },
                new TableCellMargin
                {
                    LeftMargin = new LeftMargin { Width = "0", Type = TableWidthUnitValues.Dxa },
                    RightMargin = new RightMargin { Width = "0", Type = TableWidthUnitValues.Dxa },
                    TopMargin = new TopMargin { Width = "0", Type = TableWidthUnitValues.Dxa },
                    BottomMargin = new BottomMargin { Width = "0", Type = TableWidthUnitValues.Dxa }
                }
            )
        );

        if (!string.IsNullOrEmpty(stampRelId))
        {
            rightStampCell.Append(new Paragraph(
                new ParagraphProperties(
                    new SpacingBetweenLines { Before = "0", After = "0" },
                    new Justification { Val = JustificationValues.Right }
                ),
                new Run(BuildStampDrawing(stampRelId))
            ));
        }
        else
        {
            rightStampCell.Append(new Paragraph(new ParagraphProperties(new SpacingBetweenLines { Before = "0", After = "0" })));
        }

        innerTable.Append(new TableRow(leftInfoCell, rightStampCell));
        cell.Append(innerTable);

        var gstinPara = new Paragraph(new ParagraphProperties(new SpacingBetweenLines { Before = "60", After = "20" }));
        gstinPara.Append(CreateRun($"GSTIN No: {template.CompanyGstin}", fontSizeHalfPts: 18, bold: true));
        gstinPara.Append(CreateRun($"   State Name: {template.StateName}", fontSizeHalfPts: 18));
        cell.Append(gstinPara);

        return cell;
    }

    private static TableCell BuildCustomerCell(Invoice invoice)
    {
        var cell = new TableCell();
        cell.Append(new TableCellProperties(
            new GridSpan { Val = 3 },
            new VerticalMerge { Val = MergedCellValues.Restart },
            new TableCellMargin
            {
                LeftMargin = new LeftMargin { Width = "140", Type = TableWidthUnitValues.Dxa },
                RightMargin = new RightMargin { Width = "120", Type = TableWidthUnitValues.Dxa },
                TopMargin = new TopMargin { Width = "90", Type = TableWidthUnitValues.Dxa },
                BottomMargin = new BottomMargin { Width = "90", Type = TableWidthUnitValues.Dxa }
            }
        ));

        cell.Append(CreateParagraph("To", fontSizeHalfPts: 21, bold: true, spaceAfter: 50));
        if (!string.IsNullOrWhiteSpace(invoice.CustomerName))
            cell.Append(CreateParagraph(invoice.CustomerName, fontSizeHalfPts: 21, bold: true, spaceAfter: 40));

        if (!string.IsNullOrWhiteSpace(invoice.CustomerAddress))
        {
            foreach (var line in invoice.CustomerAddress.Replace("\r\n", "\n").Split('\n'))
                cell.Append(CreateParagraph(line, fontSizeHalfPts: 20, spaceAfter: 40));
        }

        if (!string.IsNullOrWhiteSpace(invoice.CustomerPhone))
            cell.Append(CreateParagraph($"Ph. No: {invoice.CustomerPhone}", fontSizeHalfPts: 20, spaceAfter: 40));

        if (!string.IsNullOrWhiteSpace(invoice.CustomerEmail))
            cell.Append(CreateParagraph($"Email: {invoice.CustomerEmail}", fontSizeHalfPts: 20, spaceAfter: 40));

        if (!string.IsNullOrWhiteSpace(invoice.CustomerGstin))
            cell.Append(CreateParagraph($"GSTIN NO: {invoice.CustomerGstin}", fontSizeHalfPts: 20, bold: true, spaceAfter: 20));

        return cell;
    }

    private static TableCell BuildRupeesCell(string amountInWords)
    {
        var cell = new TableCell();
        cell.Append(new TableCellProperties(
            new GridSpan { Val = 2 },
            new VerticalMerge { Val = MergedCellValues.Restart },
            new TableCellMargin
            {
                LeftMargin = new LeftMargin { Width = "140", Type = TableWidthUnitValues.Dxa },
                RightMargin = new RightMargin { Width = "120", Type = TableWidthUnitValues.Dxa },
                TopMargin = new TopMargin { Width = "120", Type = TableWidthUnitValues.Dxa },
                BottomMargin = new BottomMargin { Width = "120", Type = TableWidthUnitValues.Dxa }
            }
        ));

        cell.Append(CreateParagraph("RUPEES:", fontSizeHalfPts: 21, bold: true, spaceAfter: 140));
        cell.Append(CreateParagraph(amountInWords, fontSizeHalfPts: 21, bold: true, spaceAfter: 20));
        return cell;
    }

    private static TableCell BuildVContinueCell(int gridSpan)
    {
        return new TableCell(
            new TableCellProperties(
                new GridSpan { Val = gridSpan },
                new VerticalMerge { Val = MergedCellValues.Continue }
            ),
            new Paragraph(new ParagraphProperties(new SpacingBetweenLines { After = "0", Before = "0" }))
        );
    }

    private static TableCell BuildMergedCell(int gridSpan, string text, bool bold = false, int fontSizeHalfPts = 21, int topPad = 80, int bottomPad = 80)
    {
        return BuildSimpleCell(gridSpan, text, bold, fontSizeHalfPts, JustificationValues.Left, topPad, bottomPad);
    }

    private static TableCell BuildSimpleCell(
        int gridSpan,
        string text,
        bool bold = false,
        int fontSizeHalfPts = 21,
        JustificationValues? align = null,
        int topPad = 80,
        int bottomPad = 80)
    {
        var cell = new TableCell();
        cell.Append(new TableCellProperties(
            new GridSpan { Val = gridSpan },
            new TableCellMargin
            {
                LeftMargin = new LeftMargin { Width = "110", Type = TableWidthUnitValues.Dxa },
                RightMargin = new RightMargin { Width = "110", Type = TableWidthUnitValues.Dxa },
                TopMargin = new TopMargin { Width = topPad.ToString(), Type = TableWidthUnitValues.Dxa },
                BottomMargin = new BottomMargin { Width = bottomPad.ToString(), Type = TableWidthUnitValues.Dxa }
            }
        ));

        cell.Append(CreateParagraph(text, fontSizeHalfPts: fontSizeHalfPts, bold: bold, align: align, spaceAfter: 0));
        return cell;
    }

    private static TableCell BuildMultiLineCell(
        int gridSpan,
        (string Text, bool Bold, int FontSizeHalfPts)[] lines,
        int topPad = 80,
        int bottomPad = 80,
        int lineSpacingAfter = 20)
    {
        var cell = new TableCell();
        cell.Append(new TableCellProperties(
            new GridSpan { Val = gridSpan },
            new TableCellMargin
            {
                LeftMargin = new LeftMargin { Width = "120", Type = TableWidthUnitValues.Dxa },
                RightMargin = new RightMargin { Width = "120", Type = TableWidthUnitValues.Dxa },
                TopMargin = new TopMargin { Width = topPad.ToString(), Type = TableWidthUnitValues.Dxa },
                BottomMargin = new BottomMargin { Width = bottomPad.ToString(), Type = TableWidthUnitValues.Dxa }
            }
        ));

        for (int i = 0; i < lines.Length; i++)
        {
            var (text, bold, sz) = lines[i];
            var after = i == lines.Length - 1 ? 0 : lineSpacingAfter;
            cell.Append(CreateParagraph(text, fontSizeHalfPts: sz, bold: bold, spaceAfter: after));
        }

        return cell;
    }

    private static TableCell BuildItemBodyCell(
        int gridSpan,
        string text,
        JustificationValues align,
        bool bold = false,
        bool underline = false,
        int topPad = 70,
        int bottomPad = 70,
        bool isBottomEdge = false)
    {
        var cell = new TableCell();
        cell.Append(new TableCellProperties(
            new GridSpan { Val = gridSpan },
            new TableCellBorders(
                new TopBorder { Val = BorderValues.None },
                new BottomBorder { Val = isBottomEdge ? BorderValues.Single : BorderValues.None, Size = 8, Color = "000000" }
            ),
            new TableCellMargin
            {
                LeftMargin = new LeftMargin { Width = "100", Type = TableWidthUnitValues.Dxa },
                RightMargin = new RightMargin { Width = "100", Type = TableWidthUnitValues.Dxa },
                TopMargin = new TopMargin { Width = topPad.ToString(), Type = TableWidthUnitValues.Dxa },
                BottomMargin = new BottomMargin { Width = bottomPad.ToString(), Type = TableWidthUnitValues.Dxa }
            }
        ));

        var lines = string.IsNullOrEmpty(text)
            ? new[] { string.Empty }
            : text.Replace("\r\n", "\n").Split('\n');

        for (int i = 0; i < lines.Length; i++)
        {
            cell.Append(CreateParagraph(
                lines[i],
                fontSizeHalfPts: 21,
                bold: bold,
                underline: underline,
                align: align,
                spaceAfter: i == lines.Length - 1 ? 0 : 30));
        }

        return cell;
    }

    private static Paragraph CreateParagraph(
        string text,
        string fontName = "Times New Roman",
        int fontSizeHalfPts = 21,
        bool bold = false,
        bool underline = false,
        JustificationValues? align = null,
        int spaceAfter = 0)
    {
        var pPr = new ParagraphProperties(
            new SpacingBetweenLines { Before = "0", After = spaceAfter.ToString() }
        );
        if (align != null)
            pPr.Append(new Justification { Val = align.Value });

        var run = CreateRun(text, fontName, fontSizeHalfPts, bold, underline);
        return new Paragraph(pPr, run);
    }

    private static Run CreateRun(
        string text,
        string fontName = "Times New Roman",
        int fontSizeHalfPts = 21,
        bool bold = false,
        bool underline = false,
        string? colorHex = null)
    {
        var rPr = new RunProperties(
            new RunFonts { Ascii = fontName, HighAnsi = fontName, ComplexScript = fontName },
            new FontSize { Val = fontSizeHalfPts.ToString() },
            new FontSizeComplexScript { Val = fontSizeHalfPts.ToString() }
        );

        if (bold)
            rPr.Append(new Bold());
        if (underline)
            rPr.Append(new Underline { Val = UnderlineValues.Single });
        if (!string.IsNullOrEmpty(colorHex))
            rPr.Append(new Color { Val = colorHex });

        return new Run(rPr, new Text(text) { Space = SpaceProcessingModeValues.Preserve });
    }

    private static Drawing BuildStampDrawing(string relId)
    {
        // ~0.95in x 0.52in in EMUs (914400 EMU = 1 inch)
        const long cx = 860000L;
        const long cy = 470000L;

        return new Drawing(
            new DW.Inline(
                new DW.Extent { Cx = cx, Cy = cy },
                new DW.EffectExtent { LeftEdge = 0L, TopEdge = 0L, RightEdge = 0L, BottomEdge = 0L },
                new DW.DocProperties { Id = 1U, Name = "SPS Stamp" },
                new DW.NonVisualGraphicFrameDrawingProperties(new A.GraphicFrameLocks { NoChangeAspect = true }),
                new A.Graphic(
                    new A.GraphicData(
                        new PIC.Picture(
                            new PIC.NonVisualPictureProperties(
                                new PIC.NonVisualDrawingProperties { Id = 0U, Name = "sps-stamp.png" },
                                new PIC.NonVisualPictureDrawingProperties()
                            ),
                            new PIC.BlipFill(
                                new A.Blip { Embed = relId },
                                new A.Stretch(new A.FillRectangle())
                            ),
                            new PIC.ShapeProperties(
                                new A.Transform2D(
                                    new A.Offset { X = 0L, Y = 0L },
                                    new A.Extents { Cx = cx, Cy = cy }
                                ),
                                new A.PresetGeometry(new A.AdjustValueList()) { Preset = A.ShapeTypeValues.Rectangle }
                            )
                        )
                    )
                    { Uri = "http://schemas.openxmlformats.org/drawingml/2006/picture" }
                )
            )
            { DistanceFromTop = 0U, DistanceFromBottom = 0U, DistanceFromLeft = 0U, DistanceFromRight = 0U }
        );
    }
}

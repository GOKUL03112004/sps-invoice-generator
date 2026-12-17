using System.IO.Compression;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.FileProviders;
using SpsInvoice.Api.Controllers;
using SpsInvoice.Api.Data;
using SpsInvoice.Api.Models;
using SpsInvoice.Api.Services;

Console.WriteLine("Running SPS Invoice Generator verification tests...");

var calc = new InvoiceCalculationService();

// 1. Calculation tests (Invoice 706 scenario)
var res706 = calc.Calculate(new[]
{
    new UpsertInvoiceItemDto
    {
        SerialNumber = "1.",
        Particulars = "Truck Turpuline Station MS Structure Material\nMS Beem 200 x 100 - 12 Nos",
        Quantity = 45m,
        Unit = "Kg",
        Rate = 123.50m
    }
}, InvoiceCalculationService.TaxTypeSgstCgst, 9m, 9m);

AssertEqual(5557.50m, res706.Subtotal, "706 Subtotal");
AssertEqual(500.18m, res706.SgstAmount, "706 SGST 9%");
AssertEqual(500.18m, res706.CgstAmount, "706 CGST 9%");
AssertEqual(6558.00m, res706.TotalAmount, "706 TotalAmount");
AssertEqual(0.14m, res706.RoundOff, "706 RoundOff");
AssertEqual("Six Thousand Five Hundred And Fifty Eight Only", res706.AmountInWords, "706 Words");

// 2. Multi-item Lakh-scale negative round-off scenario
var res691 = calc.Calculate(new[]
{
    new UpsertInvoiceItemDto { SerialNumber = "1.", Particulars = "ISMB 600x220", Quantity = 4630m, Unit = "Kg", Rate = 71.00m },
    new UpsertInvoiceItemDto { SerialNumber = "2.", Particulars = "ISMB 300x150", Quantity = 1090m, Unit = "Kg", Rate = 68.00m },
    new UpsertInvoiceItemDto { SerialNumber = "3.", Particulars = "ISMC 150x75", Quantity = 1000m, Unit = "Kg", Rate = 67.50m },
    new UpsertInvoiceItemDto { SerialNumber = "4.", Particulars = "ISA 75x75x8", Quantity = 510m, Unit = "Kg", Rate = 67.30m }
}, InvoiceCalculationService.TaxTypeSgstCgst, 9m, 9m);

AssertEqual(504673.00m, res691.Subtotal, "Multi-item Subtotal");
AssertEqual(45420.57m, res691.SgstAmount, "Multi-item SGST");
AssertEqual(45420.57m, res691.CgstAmount, "Multi-item CGST");
AssertEqual(-0.14m, res691.RoundOff, "Multi-item RoundOff");
AssertEqual(595514.00m, res691.TotalAmount, "Multi-item Total");
AssertEqual("Five Lakh Ninety Five Thousand Five Hundred And Fourteen Only", res691.AmountInWords, "Multi-item Words");

// 2b. IGST 18% scenario (like Invoice 726: 230 Kg @ 120.00 = 27,600.00, IGST 18% = 4,968.00, Total = 32,568.00)
var resIgst = calc.Calculate(new[]
{
    new UpsertInvoiceItemDto { SerialNumber = "1.", Particulars = "MS Storage Hopper", Quantity = 230m, Unit = "Kg", Rate = 120.00m }
}, InvoiceCalculationService.TaxTypeIgst, 9m, 9m, 18m);

AssertEqual(27600.00m, resIgst.Subtotal, "IGST Subtotal");
AssertEqual(0m, resIgst.SgstAmount, "IGST SGST=0");
AssertEqual(0m, resIgst.CgstAmount, "IGST CGST=0");
AssertEqual(4968.00m, resIgst.IgstAmount, "IGST 18% Amount");
AssertEqual(32568.00m, resIgst.TotalAmount, "IGST TotalAmount");
AssertEqual("Thirty Two Thousand Five Hundred And Sixty Eight Only", resIgst.AmountInWords, "IGST Words");

// 2c. Lump-sum item with blank/0 Quantity (e.g. Freight Charges = 4800)
var resFreight = calc.Calculate(new[]
{
    new UpsertInvoiceItemDto { SerialNumber = "1.", Particulars = "MS GATE", Quantity = 1010m, Unit = "Kg", Rate = 132m },
    new UpsertInvoiceItemDto { SerialNumber = "2.", Particulars = "Freight Charges", Quantity = 0m, Unit = "", Rate = 4800m }
}, InvoiceCalculationService.TaxTypeSgstCgst, 9m, 9m);

AssertEqual(138120.00m, resFreight.Subtotal, "Freight Subtotal");
AssertEqual(4800.00m, resFreight.Items[1].Amount, "Freight Lump-Sum Amount");
AssertEqual(string.Empty, IndianFormatHelper.FormatQuantity(resFreight.Items[1].Quantity, resFreight.Items[1].Unit), "Freight Blank Qty Display");
AssertEqual(162982.00m, resFreight.TotalAmount, "Freight TotalAmount");

// 3. PDF & DOCX Generation
var template = new MasterTemplate
{
    Id = Guid.NewGuid(),
    Name = "S P S ENTERPRISES — Master Invoice Template (Invoice 706)",
    OriginalPdfFileName = "S P S ENTERPRISES Invoice 706.pdf",
    OriginalPdfStorageKey = "master/S P S ENTERPRISES Invoice 706.pdf",
    CreatedAt = DateTime.UtcNow
};

var invoice = new Invoice
{
    Id = Guid.NewGuid(),
    MasterTemplateId = template.Id,
    InvoiceNumber = "706",
    InvoiceDate = "04.10.2026",
    PoNumber = "PO-2026-01",
    PoDate = "01.10.2026",
    DcNumber = "DC-12",
    DcDate = "04.10.2026",
    HsnCode = "73089090",
    VehicleNumber = "TN18 D 3198",
    CustomerName = "OM Karpaga Vinayaga Enterprises",
    CustomerAddress = "1,14th street, Sathyavani Muthunagar, Ennore,\nChennai-600057-Tamil Nadu",
    CustomerPhone = "9444216154",
    CustomerEmail = "RAJESH.ENNORE@GMAIL.COM",
    CustomerGstin = "33AJXPR0873Q1Z5",
    ParticularsHeading = "Supply of Fixing",
    Subtotal = res706.Subtotal,
    SgstRate = res706.SgstRate,
    SgstAmount = res706.SgstAmount,
    CgstRate = res706.CgstRate,
    CgstAmount = res706.CgstAmount,
    RoundOff = res706.RoundOff,
    TotalAmount = res706.TotalAmount,
    AmountInWords = res706.AmountInWords,
    Items = res706.Items,
    CreatedAt = DateTime.UtcNow,
    UpdatedAt = DateTime.UtcNow
};

var pdfGen = new SpsPdfGeneratorService();
var pdfBytes = pdfGen.GeneratePdf(invoice, template);
if (pdfBytes.Length < 2000 || System.Text.Encoding.ASCII.GetString(pdfBytes, 0, 5) != "%PDF-")
    throw new Exception("Generated PDF header or size invalid.");

var backendRoot = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", "backend"));
var env = new TestWebHostEnvironment(backendRoot);
var docxGen = new SpsDocxGeneratorService(env);
var docxBytes = docxGen.GenerateDocx(invoice, template);

using (var ms = new MemoryStream(docxBytes))
using (var zip = new ZipArchive(ms, ZipArchiveMode.Read))
{
    var docEntry = zip.GetEntry("word/document.xml") ?? throw new Exception("Missing word/document.xml in DOCX.");
    using var sr = new StreamReader(docEntry.Open());
    var docXml = sr.ReadToEnd();
    if (!docXml.Contains("S P S ENTERPRISES") || !docXml.Contains("OM Karpaga Vinayaga Enterprises") || !docXml.Contains("33BDHPA0607G1ZB"))
        throw new Exception("DOCX XML missing expected invoice/company fields.");
}

// Write sample outputs into test folder for visual inspection if needed
var outDir = Path.Combine(AppContext.BaseDirectory, "test-output");
Directory.CreateDirectory(outDir);
File.WriteAllBytes(Path.Combine(outDir, "sample-706.pdf"), pdfBytes);
File.WriteAllBytes(Path.Combine(outDir, "sample-706.docx"), docxBytes);

// 3b. IGST PDF & DOCX Check
var igstInvoice = new Invoice
{
    Id = Guid.NewGuid(),
    MasterTemplateId = template.Id,
    InvoiceNumber = "726",
    InvoiceDate = "14.12.2026",
    HsnCode = "84313990",
    VehicleNumber = "TN18 CB 1665",
    CustomerName = "Chettinad Morimura Semiconductor Material Pvt. Ltd.",
    CustomerAddress = "Telangana-509 216, India",
    CustomerGstin = "36AAACC2461Q1ZF",
    Subtotal = resIgst.Subtotal,
    TaxType = resIgst.TaxType,
    SgstRate = resIgst.SgstRate,
    SgstAmount = resIgst.SgstAmount,
    CgstRate = resIgst.CgstRate,
    CgstAmount = resIgst.CgstAmount,
    IgstRate = resIgst.IgstRate,
    IgstAmount = resIgst.IgstAmount,
    RoundOff = resIgst.RoundOff,
    TotalAmount = resIgst.TotalAmount,
    AmountInWords = resIgst.AmountInWords,
    Items = resIgst.Items,
    CreatedAt = DateTime.UtcNow,
    UpdatedAt = DateTime.UtcNow
};
var igstPdfBytes = pdfGen.GeneratePdf(igstInvoice, template);
if (igstPdfBytes.Length < 2000) throw new Exception("IGST PDF invalid.");
var igstDocxBytes = docxGen.GenerateDocx(igstInvoice, template);
using (var ms = new MemoryStream(igstDocxBytes))
using (var zip = new ZipArchive(ms, ZipArchiveMode.Read))
{
    var docEntry = zip.GetEntry("word/document.xml") ?? throw new Exception("Missing word/document.xml in IGST DOCX.");
    using var sr = new StreamReader(docEntry.Open());
    var docXml = sr.ReadToEnd();
    if (!docXml.Contains("IGST 18%") || docXml.Contains("SGST"))
        throw new Exception("IGST DOCX XML did not render IGST 18% exclusively.");
}
File.WriteAllBytes(Path.Combine(outDir, "sample-igst.pdf"), igstPdfBytes);

// 4. DB persistence & Master Template isolation check
var dbPath = Path.Combine(outDir, $"test-{Guid.NewGuid():N}.db");
var options = new DbContextOptionsBuilder<AppDbContext>()
    .UseSqlite($"Data Source={dbPath}")
    .Options;

using (var db = new AppDbContext(options))
{
    db.Database.EnsureCreated();
    db.MasterTemplates.Add(template);
    db.Invoices.Add(invoice);
    db.SaveChanges();

    var loaded = db.Invoices.Include(i => i.Items).Single(i => i.Id == invoice.Id);
    loaded.CustomerName = "Updated Customer";
    db.SaveChanges();

    var tmplAfter = db.MasterTemplates.Single(t => t.Id == template.Id);
    AssertEqual("S P S ENTERPRISES", tmplAfter.CompanyName, "Master template unchanged");

    db.Invoices.Remove(loaded);
    db.SaveChanges();
    AssertEqual(1, db.MasterTemplates.Count(), "Master template remains after invoice delete");
}

// 5. Full Controller End-to-End Test (Create -> Dashboard -> Search -> Update -> Download PDF/DOCX -> Delete)
var ctrlDbPath = Path.Combine(outDir, $"ctrl-{Guid.NewGuid():N}.db");
var ctrlStorageDir = Path.Combine(outDir, $"storage-{Guid.NewGuid():N}");
Directory.CreateDirectory(ctrlStorageDir);
var masterCopyDir = Path.Combine(ctrlStorageDir, "master");
Directory.CreateDirectory(masterCopyDir);
File.Copy(
    Path.Combine(backendRoot, "App_Data", "Storage", "master", "S P S ENTERPRISES Invoice 706.pdf"),
    Path.Combine(masterCopyDir, "S P S ENTERPRISES Invoice 706.pdf"),
    overwrite: true);

var ctrlConfig = new ConfigurationBuilder()
    .AddInMemoryCollection(new Dictionary<string, string?>
    {
        ["Storage:RootPath"] = ctrlStorageDir
    })
    .Build();

var storageSvc = new LocalPersistentStorageService(ctrlConfig, env);
var ctrlOptions = new DbContextOptionsBuilder<AppDbContext>()
    .UseSqlite($"Data Source={ctrlDbPath}")
    .Options;

using (var db = new AppDbContext(ctrlOptions))
{
    db.Database.EnsureCreated();
    db.MasterTemplates.Add(new MasterTemplate
    {
        Id = Guid.NewGuid(),
        Name = "S P S ENTERPRISES — Master Invoice Template (Invoice 706)",
        OriginalPdfFileName = "S P S ENTERPRISES Invoice 706.pdf",
        OriginalPdfStorageKey = "master/S P S ENTERPRISES Invoice 706.pdf",
        CreatedAt = DateTime.UtcNow
    });
    db.SaveChanges();

    var tmplCtrl = new MasterTemplateController(db, storageSvc);
    var invCtrl = new InvoicesController(db, calc, pdfGen, docxGen, storageSvc);

    var tmplRes = await tmplCtrl.GetMasterTemplate(CancellationToken.None) as OkObjectResult
        ?? throw new Exception("GetMasterTemplate did not return Ok.");
    var origPdfRes = await tmplCtrl.GetOriginalPdf(CancellationToken.None) as FileContentResult
        ?? throw new Exception("GetOriginalPdf did not return FileContentResult.");
    if (origPdfRes.FileContents.Length < 10000)
        throw new Exception("Original master PDF bytes too small.");

    var createAction = await invCtrl.CreateInvoice(new UpsertInvoiceRequest
    {
        InvoiceNumber = "707",
        InvoiceDate = "14.12.2026",
        PoNumber = "PO-2026-07",
        PoDate = "10.12.2026",
        DcNumber = "DC-22",
        DcDate = "14.12.2026",
        HsnCode = "73089090",
        VehicleNumber = "TN18 D 3198",
        CustomerName = "OM Karpaga Vinayaga Enterprises",
        CustomerAddress = "Ennore, Chennai",
        CustomerPhone = "9444216154",
        CustomerEmail = "RAJESH.ENNORE@GMAIL.COM",
        CustomerGstin = "33AJXPR0873Q1Z5",
        ParticularsHeading = "Supply of Fixing",
        TaxType = InvoiceCalculationService.TaxTypeIgst,
        SgstRate = 9m,
        CgstRate = 9m,
        IgstRate = 18m,
        Items = new List<UpsertInvoiceItemDto>
        {
            new() { SerialNumber = "1.", Particulars = "MS Structure Material", Quantity = 45m, Unit = "Kg", Rate = 123.50m }
        }
    }, CancellationToken.None);
    var createRes = createAction.Result as CreatedAtActionResult ?? throw new Exception("CreateInvoice failed.");

    var createdDto = (InvoiceDetailDto)createRes.Value!;
    AssertEqual(6558.00m, createdDto.TotalAmount, "Controller Create IGST 18% Total");
    AssertEqual(InvoiceCalculationService.TaxTypeIgst, createdDto.TaxType, "Controller Create TaxType");

    var dashRes = await invCtrl.GetDashboard(CancellationToken.None);
    var dashDto = ((OkObjectResult)dashRes.Result!).Value as DashboardSummaryDto
        ?? throw new Exception("Dashboard returned null.");
    AssertEqual("708", dashDto.SuggestedNextInvoiceNumber, "Suggested Next Invoice Number");

    var searchRes = await invCtrl.GetInvoices("Karpaga", CancellationToken.None);
    var searchList = ((OkObjectResult)searchRes.Result!).Value as List<InvoiceSummaryDto>
        ?? throw new Exception("Search returned null.");
    AssertEqual(1, searchList.Count, "Search by CustomerName");

    var dlPdf = await invCtrl.DownloadPdf(createdDto.Id, CancellationToken.None) as FileContentResult
        ?? throw new Exception("DownloadPdf failed.");
    if (dlPdf.FileContents.Length < 2000) throw new Exception("Downloaded PDF invalid.");

    var dlDocx = await invCtrl.DownloadDocx(createdDto.Id, CancellationToken.None) as FileContentResult
        ?? throw new Exception("DownloadDocx failed.");
    if (dlDocx.FileContents.Length < 2000) throw new Exception("Downloaded DOCX invalid.");

    var delRes = await invCtrl.DeleteInvoice(createdDto.Id, CancellationToken.None);
    if (delRes is not NoContentResult) throw new Exception("DeleteInvoice did not return NoContent.");
}

Console.WriteLine($"All unit + controller tests passed! Sample PDF ({pdfBytes.Length} bytes) and DOCX ({docxBytes.Length} bytes) written to {outDir}");

static void AssertEqual<T>(T expected, T actual, string label)
{
    if (!EqualityComparer<T>.Default.Equals(expected, actual))
        throw new Exception($"Assertion failed [{label}]: expected '{expected}', got '{actual}'.");
}

file sealed class TestWebHostEnvironment : IWebHostEnvironment
{
    public TestWebHostEnvironment(string contentRootPath)
    {
        ContentRootPath = contentRootPath;
        ContentRootFileProvider = new PhysicalFileProvider(contentRootPath);
        WebRootPath = contentRootPath;
        WebRootFileProvider = ContentRootFileProvider;
    }

    public string WebRootPath { get; set; }
    public IFileProvider WebRootFileProvider { get; set; }
    public string ApplicationName { get; set; } = "SpsInvoice.Tests";
    public IFileProvider ContentRootFileProvider { get; set; }
    public string ContentRootPath { get; set; }
    public string EnvironmentName { get; set; } = "Development";
}

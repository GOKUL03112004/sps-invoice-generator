using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SpsInvoice.Api.Data;
using SpsInvoice.Api.Models;
using SpsInvoice.Api.Services;

namespace SpsInvoice.Api.Controllers;

[ApiController]
[Route("api/invoices")]
public class InvoicesController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly InvoiceCalculationService _calc;
    private readonly SpsPdfGeneratorService _pdfGenerator;
    private readonly SpsDocxGeneratorService _docxGenerator;
    private readonly IFileStorageService _storage;

    public InvoicesController(
        AppDbContext db,
        InvoiceCalculationService calc,
        SpsPdfGeneratorService pdfGenerator,
        SpsDocxGeneratorService docxGenerator,
        IFileStorageService storage)
    {
        _db = db;
        _calc = calc;
        _pdfGenerator = pdfGenerator;
        _docxGenerator = docxGenerator;
        _storage = storage;
    }

    [HttpGet("dashboard")]
    public async Task<ActionResult<DashboardSummaryDto>> GetDashboard(CancellationToken ct)
    {
        var template = await _db.MasterTemplates.AsNoTracking().FirstOrDefaultAsync(ct);
        if (template == null)
            return NotFound(new { message = "Master template is not initialized." });

        var totalInvoices = await _db.Invoices.CountAsync(ct);
        var totalBilled = totalInvoices > 0
            ? await _db.Invoices.SumAsync(i => i.TotalAmount, ct)
            : 0m;

        var recentEntities = await _db.Invoices
            .AsNoTracking()
            .Include(i => i.Items)
            .OrderByDescending(i => i.UpdatedAt)
            .ThenByDescending(i => i.CreatedAt)
            .Take(6)
            .ToListAsync(ct);

        var latest = recentEntities.FirstOrDefault()?.InvoiceNumber;
        var suggestedNext = ComputeNextInvoiceNumber(latest);

        var recentDtos = recentEntities.Select(ToSummaryDto).ToList();

        return Ok(new DashboardSummaryDto(
            totalInvoices,
            totalBilled,
            latest,
            suggestedNext,
            template,
            recentDtos
        ));
    }

    [HttpGet]
    public async Task<ActionResult<List<InvoiceSummaryDto>>> GetInvoices([FromQuery] string? search, CancellationToken ct)
    {
        var query = _db.Invoices
            .AsNoTracking()
            .Include(i => i.Items)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(i =>
                i.InvoiceNumber.Contains(term) ||
                i.CustomerName.Contains(term));
        }

        var list = await query
            .OrderByDescending(i => i.UpdatedAt)
            .ThenByDescending(i => i.CreatedAt)
            .ToListAsync(ct);

        return Ok(list.Select(ToSummaryDto).ToList());
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<InvoiceDetailDto>> GetInvoice(Guid id, CancellationToken ct)
    {
        var invoice = await _db.Invoices
            .AsNoTracking()
            .Include(i => i.Items.OrderBy(item => item.SortOrder))
            .FirstOrDefaultAsync(i => i.Id == id, ct);

        if (invoice == null)
            return NotFound(new { message = "Invoice not found." });

        return Ok(ToDetailDto(invoice));
    }

    [HttpPost]
    public async Task<ActionResult<InvoiceDetailDto>> CreateInvoice([FromBody] UpsertInvoiceRequest request, CancellationToken ct)
    {
        if (request.Items == null || request.Items.Count == 0)
            return BadRequest(new { message = "At least one item row is required." });

        var template = await _db.MasterTemplates.FirstOrDefaultAsync(ct);
        if (template == null)
            return StatusCode(500, new { message = "Master template is missing." });

        var calculated = _calc.Calculate(
            request.Items,
            request.TaxType,
            request.SgstRate,
            request.CgstRate,
            request.IgstRate);
        var now = DateTime.UtcNow;

        var invoice = new Invoice
        {
            Id = Guid.NewGuid(),
            MasterTemplateId = template.Id,
            InvoiceNumber = request.InvoiceNumber.Trim(),
            InvoiceDate = request.InvoiceDate.Trim(),
            PoNumber = request.PoNumber?.Trim() ?? string.Empty,
            PoDate = request.PoDate?.Trim() ?? string.Empty,
            DcNumber = request.DcNumber?.Trim() ?? string.Empty,
            DcDate = request.DcDate?.Trim() ?? string.Empty,
            HsnCode = request.HsnCode?.Trim() ?? string.Empty,
            VehicleNumber = request.VehicleNumber?.Trim() ?? string.Empty,
            CustomerName = request.CustomerName.Trim(),
            CustomerAddress = request.CustomerAddress?.Trim() ?? string.Empty,
            CustomerPhone = request.CustomerPhone?.Trim() ?? string.Empty,
            CustomerEmail = request.CustomerEmail?.Trim() ?? string.Empty,
            CustomerGstin = request.CustomerGstin?.Trim() ?? string.Empty,
            ParticularsHeading = request.ParticularsHeading?.Trim() ?? string.Empty,
            Subtotal = calculated.Subtotal,
            TaxType = calculated.TaxType,
            SgstRate = calculated.SgstRate,
            SgstAmount = calculated.SgstAmount,
            CgstRate = calculated.CgstRate,
            CgstAmount = calculated.CgstAmount,
            IgstRate = calculated.IgstRate,
            IgstAmount = calculated.IgstAmount,
            RoundOff = calculated.RoundOff,
            TotalAmount = calculated.TotalAmount,
            AmountInWords = calculated.AmountInWords,
            CreatedAt = now,
            UpdatedAt = now,
            Items = calculated.Items
        };

        await GenerateAndStoreFilesAsync(invoice, template, ct);

        _db.Invoices.Add(invoice);
        await _db.SaveChangesAsync(ct);

        return CreatedAtAction(nameof(GetInvoice), new { id = invoice.Id }, ToDetailDto(invoice));
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<InvoiceDetailDto>> UpdateInvoice(Guid id, [FromBody] UpsertInvoiceRequest request, CancellationToken ct)
    {
        if (request.Items == null || request.Items.Count == 0)
            return BadRequest(new { message = "At least one item row is required." });

        var invoice = await _db.Invoices
            .Include(i => i.Items)
            .FirstOrDefaultAsync(i => i.Id == id, ct);

        if (invoice == null)
            return NotFound(new { message = "Invoice not found." });

        var template = await _db.MasterTemplates.AsNoTracking()
            .FirstOrDefaultAsync(t => t.Id == invoice.MasterTemplateId, ct)
            ?? await _db.MasterTemplates.AsNoTracking().FirstAsync(ct);

        var calculated = _calc.Calculate(
            request.Items,
            request.TaxType,
            request.SgstRate,
            request.CgstRate,
            request.IgstRate);

        // Remove old items explicitly
        _db.InvoiceItems.RemoveRange(invoice.Items);
        invoice.Items.Clear();

        invoice.InvoiceNumber = request.InvoiceNumber.Trim();
        invoice.InvoiceDate = request.InvoiceDate.Trim();
        invoice.PoNumber = request.PoNumber?.Trim() ?? string.Empty;
        invoice.PoDate = request.PoDate?.Trim() ?? string.Empty;
        invoice.DcNumber = request.DcNumber?.Trim() ?? string.Empty;
        invoice.DcDate = request.DcDate?.Trim() ?? string.Empty;
        invoice.HsnCode = request.HsnCode?.Trim() ?? string.Empty;
        invoice.VehicleNumber = request.VehicleNumber?.Trim() ?? string.Empty;
        invoice.CustomerName = request.CustomerName.Trim();
        invoice.CustomerAddress = request.CustomerAddress?.Trim() ?? string.Empty;
        invoice.CustomerPhone = request.CustomerPhone?.Trim() ?? string.Empty;
        invoice.CustomerEmail = request.CustomerEmail?.Trim() ?? string.Empty;
        invoice.CustomerGstin = request.CustomerGstin?.Trim() ?? string.Empty;
        invoice.ParticularsHeading = request.ParticularsHeading?.Trim() ?? string.Empty;
        invoice.Subtotal = calculated.Subtotal;
        invoice.TaxType = calculated.TaxType;
        invoice.SgstRate = calculated.SgstRate;
        invoice.SgstAmount = calculated.SgstAmount;
        invoice.CgstRate = calculated.CgstRate;
        invoice.CgstAmount = calculated.CgstAmount;
        invoice.IgstRate = calculated.IgstRate;
        invoice.IgstAmount = calculated.IgstAmount;
        invoice.RoundOff = calculated.RoundOff;
        invoice.TotalAmount = calculated.TotalAmount;
        invoice.AmountInWords = calculated.AmountInWords;
        invoice.UpdatedAt = DateTime.UtcNow;

        foreach (var item in calculated.Items)
        {
            item.InvoiceId = invoice.Id;
            invoice.Items.Add(item);
            _db.InvoiceItems.Add(item);
        }

        await GenerateAndStoreFilesAsync(invoice, template, ct);
        await _db.SaveChangesAsync(ct);

        return Ok(ToDetailDto(invoice));
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> DeleteInvoice(Guid id, CancellationToken ct)
    {
        var invoice = await _db.Invoices.FirstOrDefaultAsync(i => i.Id == id, ct);
        if (invoice == null)
            return NotFound(new { message = "Invoice not found." });

        await _storage.DeleteAsync(invoice.PdfStorageKey, ct);
        await _storage.DeleteAsync(invoice.DocxStorageKey, ct);

        _db.Invoices.Remove(invoice);
        await _db.SaveChangesAsync(ct);

        return NoContent();
    }

    [HttpGet("{id:guid}/pdf")]
    public async Task<IActionResult> DownloadPdf(Guid id, CancellationToken ct)
    {
        var invoice = await _db.Invoices
            .Include(i => i.Items.OrderBy(item => item.SortOrder))
            .FirstOrDefaultAsync(i => i.Id == id, ct);

        if (invoice == null)
            return NotFound(new { message = "Invoice not found." });

        var template = await _db.MasterTemplates.AsNoTracking()
            .FirstOrDefaultAsync(t => t.Id == invoice.MasterTemplateId, ct)
            ?? await _db.MasterTemplates.AsNoTracking().FirstAsync(ct);

        byte[]? pdfBytes = null;
        if (!string.IsNullOrEmpty(invoice.PdfStorageKey))
            pdfBytes = await _storage.ReadBytesAsync(invoice.PdfStorageKey, ct);

        if (pdfBytes == null)
        {
            pdfBytes = _pdfGenerator.GeneratePdf(invoice, template);
            var key = BuildStorageKey(invoice.Id, invoice.InvoiceNumber, "pdf");
            invoice.PdfStorageKey = await _storage.SaveBytesAsync(key, pdfBytes, ct);
            await _db.SaveChangesAsync(ct);
        }

        var downloadName = BuildDownloadFileName(invoice.InvoiceNumber, "pdf");
        return File(pdfBytes, "application/pdf", downloadName);
    }

    [HttpGet("{id:guid}/docx")]
    public async Task<IActionResult> DownloadDocx(Guid id, CancellationToken ct)
    {
        var invoice = await _db.Invoices
            .Include(i => i.Items.OrderBy(item => item.SortOrder))
            .FirstOrDefaultAsync(i => i.Id == id, ct);

        if (invoice == null)
            return NotFound(new { message = "Invoice not found." });

        var template = await _db.MasterTemplates.AsNoTracking()
            .FirstOrDefaultAsync(t => t.Id == invoice.MasterTemplateId, ct)
            ?? await _db.MasterTemplates.AsNoTracking().FirstAsync(ct);

        byte[]? docxBytes = null;
        if (!string.IsNullOrEmpty(invoice.DocxStorageKey))
            docxBytes = await _storage.ReadBytesAsync(invoice.DocxStorageKey, ct);

        if (docxBytes == null)
        {
            docxBytes = _docxGenerator.GenerateDocx(invoice, template);
            var key = BuildStorageKey(invoice.Id, invoice.InvoiceNumber, "docx");
            invoice.DocxStorageKey = await _storage.SaveBytesAsync(key, docxBytes, ct);
            await _db.SaveChangesAsync(ct);
        }

        var downloadName = BuildDownloadFileName(invoice.InvoiceNumber, "docx");
        return File(
            docxBytes,
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            downloadName);
    }

    private async Task GenerateAndStoreFilesAsync(Invoice invoice, MasterTemplate template, CancellationToken ct)
    {
        var pdfBytes = _pdfGenerator.GeneratePdf(invoice, template);
        var docxBytes = _docxGenerator.GenerateDocx(invoice, template);

        var pdfKey = BuildStorageKey(invoice.Id, invoice.InvoiceNumber, "pdf");
        var docxKey = BuildStorageKey(invoice.Id, invoice.InvoiceNumber, "docx");

        invoice.PdfStorageKey = await _storage.SaveBytesAsync(pdfKey, pdfBytes, ct);
        invoice.DocxStorageKey = await _storage.SaveBytesAsync(docxKey, docxBytes, ct);
    }

    private static string BuildStorageKey(Guid invoiceId, string invoiceNumber, string ext)
    {
        var safeNum = SanitizeFileName(invoiceNumber);
        return $"invoices/{invoiceId:N}/S_P_S_ENTERPRISES_Invoice_{safeNum}.{ext}";
    }

    private static string BuildDownloadFileName(string invoiceNumber, string ext)
    {
        var safeNum = SanitizeFileName(invoiceNumber);
        return $"S P S ENTERPRISES Invoice {safeNum}.{ext}";
    }

    private static string SanitizeFileName(string input)
    {
        var invalid = Path.GetInvalidFileNameChars();
        var cleaned = new string(input.Select(c => invalid.Contains(c) ? '_' : c).ToArray()).Trim();
        return string.IsNullOrWhiteSpace(cleaned) ? "Draft" : cleaned;
    }

    private static string ComputeNextInvoiceNumber(string? latest)
    {
        if (!string.IsNullOrWhiteSpace(latest) && int.TryParse(latest.Trim(), out var parsed))
            return (parsed + 1).ToString();

        return "707";
    }

    private static InvoiceSummaryDto ToSummaryDto(Invoice i) => new(
        i.Id,
        i.InvoiceNumber,
        i.InvoiceDate,
        i.CustomerName,
        i.CustomerGstin,
        i.TaxType,
        i.Subtotal,
        i.SgstAmount,
        i.CgstAmount,
        i.IgstAmount,
        i.TotalAmount,
        i.Items.Count,
        i.CreatedAt,
        i.UpdatedAt
    );

    private static InvoiceDetailDto ToDetailDto(Invoice i) => new(
        i.Id,
        i.MasterTemplateId,
        i.InvoiceNumber,
        i.InvoiceDate,
        i.PoNumber,
        i.PoDate,
        i.DcNumber,
        i.DcDate,
        i.HsnCode,
        i.VehicleNumber,
        i.CustomerName,
        i.CustomerAddress,
        i.CustomerPhone,
        i.CustomerEmail,
        i.CustomerGstin,
        i.ParticularsHeading,
        i.Subtotal,
        i.TaxType,
        i.SgstRate,
        i.SgstAmount,
        i.CgstRate,
        i.CgstAmount,
        i.IgstRate,
        i.IgstAmount,
        i.RoundOff,
        i.TotalAmount,
        i.AmountInWords,
        i.CreatedAt,
        i.UpdatedAt,
        i.Items.OrderBy(item => item.SortOrder)
            .Select(item => new InvoiceItemDto(
                item.Id,
                item.SortOrder,
                item.SerialNumber,
                item.Particulars,
                item.Quantity,
                item.Unit,
                item.Rate,
                item.Amount))
            .ToList()
    );
}

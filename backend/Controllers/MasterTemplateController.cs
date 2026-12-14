using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SpsInvoice.Api.Data;
using SpsInvoice.Api.Services;

namespace SpsInvoice.Api.Controllers;

[ApiController]
[Route("api/template")]
public class MasterTemplateController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly IFileStorageService _storage;

    public MasterTemplateController(AppDbContext db, IFileStorageService storage)
    {
        _db = db;
        _storage = storage;
    }

    [HttpGet]
    public async Task<IActionResult> GetMasterTemplate(CancellationToken ct)
    {
        var template = await _db.MasterTemplates.AsNoTracking().FirstOrDefaultAsync(ct);
        if (template == null)
            return NotFound(new { message = "Master template is not initialized." });

        return Ok(template);
    }

    [HttpGet("original-pdf")]
    public async Task<IActionResult> GetOriginalPdf(CancellationToken ct)
    {
        var template = await _db.MasterTemplates.AsNoTracking().FirstOrDefaultAsync(ct);
        if (template == null)
            return NotFound();

        var bytes = await _storage.ReadBytesAsync(template.OriginalPdfStorageKey, ct);
        if (bytes == null)
            return NotFound(new { message = "Master PDF file was not found in persistent storage." });

        return File(bytes, "application/pdf", template.OriginalPdfFileName);
    }
}

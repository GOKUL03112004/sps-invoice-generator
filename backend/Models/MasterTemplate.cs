using System.ComponentModel.DataAnnotations;

namespace SpsInvoice.Api.Models;

/// <summary>
/// Locked master invoice template representing S P S ENTERPRISES Invoice 706.pdf.
/// Fixed company and bank fields are stored permanently and never mutated by invoice operations.
/// </summary>
public class MasterTemplate
{
    public Guid Id { get; set; }

    [MaxLength(160)]
    public string Name { get; set; } = string.Empty;

    [MaxLength(400)]
    public string Description { get; set; } = string.Empty;

    [MaxLength(200)]
    public string CompanyName { get; set; } = "S P S ENTERPRISES";

    [MaxLength(400)]
    public string CompanyAddress { get; set; } =
        "No.26/10A, 4th street, Manali Express Road, Thiruvottriyur, Chennai-600 019.";

    [MaxLength(160)]
    public string CompanyEmail { get; set; } = "spsenterprises.a@gmail.com";

    [MaxLength(120)]
    public string CompanyMobile { get; set; } = "9941393505 / 8608400802";

    [MaxLength(40)]
    public string CompanyGstin { get; set; } = "33BDHPA0607G1ZB";

    [MaxLength(80)]
    public string StateName { get; set; } = "Tamil Nadu";

    [MaxLength(160)]
    public string BankName { get; set; } = "HDFC BANK LTD.,";

    [MaxLength(80)]
    public string BankAccountNo { get; set; } = "50200025383618";

    [MaxLength(40)]
    public string BankIfsc { get; set; } = "HDFC0001299";

    [MaxLength(160)]
    public string BankBranch { get; set; } = "Thiruvottriyur";

    [MaxLength(160)]
    public string BankCity { get; set; } = "Chennai-600 019.";

    [MaxLength(120)]
    public string SignatureLabel { get; set; } = "For SPS Enterprises";

    [MaxLength(260)]
    public string OriginalPdfFileName { get; set; } = "S P S ENTERPRISES Invoice 706.pdf";

    [MaxLength(500)]
    public string OriginalPdfStorageKey { get; set; } = string.Empty;

    public bool IsLocked { get; set; } = true;

    public DateTime CreatedAt { get; set; }
}

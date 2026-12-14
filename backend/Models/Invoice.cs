using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace SpsInvoice.Api.Models;

public class Invoice
{
    public Guid Id { get; set; }

    public Guid MasterTemplateId { get; set; }
    public MasterTemplate? MasterTemplate { get; set; }

    [MaxLength(60)]
    public string InvoiceNumber { get; set; } = string.Empty;

    [MaxLength(40)]
    public string InvoiceDate { get; set; } = string.Empty;

    [MaxLength(120)]
    public string PoNumber { get; set; } = string.Empty;

    [MaxLength(40)]
    public string PoDate { get; set; } = string.Empty;

    [MaxLength(80)]
    public string DcNumber { get; set; } = string.Empty;

    [MaxLength(40)]
    public string DcDate { get; set; } = string.Empty;

    [MaxLength(40)]
    public string HsnCode { get; set; } = string.Empty;

    [MaxLength(60)]
    public string VehicleNumber { get; set; } = string.Empty;

    [MaxLength(220)]
    public string CustomerName { get; set; } = string.Empty;

    [MaxLength(600)]
    public string CustomerAddress { get; set; } = string.Empty;

    [MaxLength(60)]
    public string CustomerPhone { get; set; } = string.Empty;

    [MaxLength(160)]
    public string CustomerEmail { get; set; } = string.Empty;

    [MaxLength(40)]
    public string CustomerGstin { get; set; } = string.Empty;

    [MaxLength(200)]
    public string ParticularsHeading { get; set; } = string.Empty;

    [Column(TypeName = "decimal(18,2)")]
    public decimal Subtotal { get; set; }

    [MaxLength(20)]
    public string TaxType { get; set; } = "SGST_CGST";

    [Column(TypeName = "decimal(6,2)")]
    public decimal SgstRate { get; set; } = 9m;

    [Column(TypeName = "decimal(18,2)")]
    public decimal SgstAmount { get; set; }

    [Column(TypeName = "decimal(6,2)")]
    public decimal CgstRate { get; set; } = 9m;

    [Column(TypeName = "decimal(18,2)")]
    public decimal CgstAmount { get; set; }

    [Column(TypeName = "decimal(6,2)")]
    public decimal IgstRate { get; set; } = 18m;

    [Column(TypeName = "decimal(18,2)")]
    public decimal IgstAmount { get; set; }

    [Column(TypeName = "decimal(18,2)")]
    public decimal RoundOff { get; set; }

    [Column(TypeName = "decimal(18,2)")]
    public decimal TotalAmount { get; set; }

    [MaxLength(500)]
    public string AmountInWords { get; set; } = string.Empty;

    [MaxLength(500)]
    public string? PdfStorageKey { get; set; }

    [MaxLength(500)]
    public string? DocxStorageKey { get; set; }

    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    public List<InvoiceItem> Items { get; set; } = new();
}

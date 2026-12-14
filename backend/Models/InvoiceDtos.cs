using System.ComponentModel.DataAnnotations;

namespace SpsInvoice.Api.Models;

public class UpsertInvoiceRequest
{
    [Required, MaxLength(60)]
    public string InvoiceNumber { get; set; } = string.Empty;

    [Required, MaxLength(40)]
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

    [Required, MaxLength(220)]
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

    [MaxLength(20)]
    public string TaxType { get; set; } = "SGST_CGST";

    public decimal SgstRate { get; set; } = 9m;
    public decimal CgstRate { get; set; } = 9m;
    public decimal IgstRate { get; set; } = 18m;

    public List<UpsertInvoiceItemDto> Items { get; set; } = new();
}

public class UpsertInvoiceItemDto
{
    [MaxLength(24)]
    public string SerialNumber { get; set; } = string.Empty;

    [MaxLength(2000)]
    public string Particulars { get; set; } = string.Empty;

    public decimal Quantity { get; set; }

    [MaxLength(32)]
    public string Unit { get; set; } = string.Empty;

    public decimal Rate { get; set; }
}

public record DashboardSummaryDto(
    int TotalInvoices,
    decimal TotalBilledAmount,
    string? LatestInvoiceNumber,
    string SuggestedNextInvoiceNumber,
    MasterTemplate MasterTemplate,
    List<InvoiceSummaryDto> RecentInvoices
);

public record InvoiceSummaryDto(
    Guid Id,
    string InvoiceNumber,
    string InvoiceDate,
    string CustomerName,
    string CustomerGstin,
    string TaxType,
    decimal Subtotal,
    decimal SgstAmount,
    decimal CgstAmount,
    decimal IgstAmount,
    decimal TotalAmount,
    int ItemCount,
    DateTime CreatedAt,
    DateTime UpdatedAt
);

public record InvoiceDetailDto(
    Guid Id,
    Guid MasterTemplateId,
    string InvoiceNumber,
    string InvoiceDate,
    string PoNumber,
    string PoDate,
    string DcNumber,
    string DcDate,
    string HsnCode,
    string VehicleNumber,
    string CustomerName,
    string CustomerAddress,
    string CustomerPhone,
    string CustomerEmail,
    string CustomerGstin,
    string ParticularsHeading,
    decimal Subtotal,
    string TaxType,
    decimal SgstRate,
    decimal SgstAmount,
    decimal CgstRate,
    decimal CgstAmount,
    decimal IgstRate,
    decimal IgstAmount,
    decimal RoundOff,
    decimal TotalAmount,
    string AmountInWords,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    List<InvoiceItemDto> Items
);

public record InvoiceItemDto(
    Guid Id,
    int SortOrder,
    string SerialNumber,
    string Particulars,
    decimal Quantity,
    string Unit,
    decimal Rate,
    decimal Amount
);

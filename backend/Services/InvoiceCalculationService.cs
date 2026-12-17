using SpsInvoice.Api.Models;

namespace SpsInvoice.Api.Services;

public class InvoiceCalculationService
{
    public const string TaxTypeSgstCgst = "SGST_CGST";
    public const string TaxTypeIgst = "IGST";

    public static string NormalizeTaxType(string? taxType)
    {
        return string.Equals(taxType?.Trim(), TaxTypeIgst, StringComparison.OrdinalIgnoreCase)
            ? TaxTypeIgst
            : TaxTypeSgstCgst;
    }

    public CalculatedInvoiceResult Calculate(
        IEnumerable<UpsertInvoiceItemDto> rawItems,
        string? taxType,
        decimal sgstRate,
        decimal cgstRate,
        decimal igstRate = 18m)
    {
        var normalizedTaxType = NormalizeTaxType(taxType);
        var safeSgstRate = Math.Clamp(Math.Round(sgstRate, 2, MidpointRounding.AwayFromZero), 0m, 100m);
        var safeCgstRate = Math.Clamp(Math.Round(cgstRate, 2, MidpointRounding.AwayFromZero), 0m, 100m);
        var safeIgstRate = Math.Clamp(Math.Round(igstRate, 2, MidpointRounding.AwayFromZero), 0m, 100m);

        var items = new List<InvoiceItem>();
        int index = 1;
        decimal subtotal = 0m;

        foreach (var raw in rawItems)
        {
            var qty = Math.Max(0m, Math.Round(raw.Quantity, 3, MidpointRounding.AwayFromZero));
            var rate = Math.Max(0m, Math.Round(raw.Rate, 2, MidpointRounding.AwayFromZero));
            var effectiveQty = qty > 0m ? qty : 1m;
            var amount = Math.Round(effectiveQty * rate, 2, MidpointRounding.AwayFromZero);

            var serial = string.IsNullOrWhiteSpace(raw.SerialNumber)
                ? $"{index}."
                : raw.SerialNumber.Trim();

            items.Add(new InvoiceItem
            {
                Id = Guid.NewGuid(),
                SortOrder = index,
                SerialNumber = serial,
                Particulars = raw.Particulars?.TrimEnd() ?? string.Empty,
                Quantity = qty,
                Unit = raw.Unit?.Trim() ?? string.Empty,
                Rate = rate,
                Amount = amount
            });

            subtotal += amount;
            index++;
        }

        subtotal = Math.Round(subtotal, 2, MidpointRounding.AwayFromZero);

        decimal sgstAmount = 0m;
        decimal cgstAmount = 0m;
        decimal igstAmount = 0m;

        if (normalizedTaxType == TaxTypeIgst)
        {
            igstAmount = Math.Round(subtotal * safeIgstRate / 100m, 2, MidpointRounding.AwayFromZero);
        }
        else
        {
            sgstAmount = Math.Round(subtotal * safeSgstRate / 100m, 2, MidpointRounding.AwayFromZero);
            cgstAmount = Math.Round(subtotal * safeCgstRate / 100m, 2, MidpointRounding.AwayFromZero);
        }

        var rawTotal = subtotal + sgstAmount + cgstAmount + igstAmount;
        var totalAmount = Math.Round(rawTotal, 0, MidpointRounding.AwayFromZero);
        var roundOff = Math.Round(totalAmount - rawTotal, 2, MidpointRounding.AwayFromZero);
        var amountInWords = IndianFormatHelper.AmountToWords(totalAmount);

        return new CalculatedInvoiceResult(
            items,
            subtotal,
            normalizedTaxType,
            safeSgstRate,
            sgstAmount,
            safeCgstRate,
            cgstAmount,
            safeIgstRate,
            igstAmount,
            roundOff,
            totalAmount,
            amountInWords
        );
    }
}

public record CalculatedInvoiceResult(
    List<InvoiceItem> Items,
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
    string AmountInWords
);

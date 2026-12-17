using System.Globalization;

namespace SpsInvoice.Api.Services;

public static class IndianFormatHelper
{
    private static readonly CultureInfo IndianCulture = CultureInfo.GetCultureInfo("en-IN");

    private static readonly string[] Ones =
    {
        "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
        "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
        "Seventeen", "Eighteen", "Nineteen"
    };

    private static readonly string[] Tens =
    {
        "", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"
    };

    public static string FormatIndianCurrency(decimal value)
    {
        return value.ToString("#,##0.00", IndianCulture);
    }

    public static string FormatQuantity(decimal qty, string? unit)
    {
        if (qty <= 0m)
            return string.Empty;

        var qtyStr = qty == Math.Truncate(qty)
            ? qty.ToString("0", CultureInfo.InvariantCulture)
            : qty.ToString("0.###", CultureInfo.InvariantCulture);

        return string.IsNullOrWhiteSpace(unit) ? qtyStr : $"{qtyStr} {unit.Trim()}";
    }

    public static string FormatSignedRoundOff(decimal roundOff)
    {
        if (roundOff > 0)
            return $"+{roundOff.ToString("0.00", CultureInfo.InvariantCulture)}";
        if (roundOff < 0)
            return roundOff.ToString("0.00", CultureInfo.InvariantCulture);
        return "0.00";
    }

    public static string FormatRatePercent(decimal rate)
    {
        return rate == Math.Truncate(rate)
            ? rate.ToString("0", CultureInfo.InvariantCulture)
            : rate.ToString("0.##", CultureInfo.InvariantCulture);
    }

    /// <summary>
    /// Converts a rupee amount into Indian numbering words matching the SPS Enterprises format,
    /// e.g. 6558 -> "Six Thousand Five Hundred And Fifty Eight Only".
    /// </summary>
    public static string AmountToWords(decimal amount)
    {
        if (amount <= 0)
            return "Zero Only";

        var rounded = Math.Round(amount, 2, MidpointRounding.AwayFromZero);
        var rupees = (long)Math.Floor(rounded);
        var paise = (int)Math.Round((rounded - rupees) * 100m, 0, MidpointRounding.AwayFromZero);

        var words = rupees > 0 ? ConvertWholeNumber(rupees) : "Zero";
        if (paise > 0)
        {
            var paiseWords = ConvertTwoDigits(paise);
            return $"{words} And Paise {paiseWords} Only";
        }

        return $"{words} Only";
    }

    private static string ConvertWholeNumber(long number)
    {
        if (number == 0)
            return string.Empty;

        var parts = new List<string>();

        var crore = number / 10_000_000;
        number %= 10_000_000;
        if (crore > 0)
            parts.Add($"{ConvertWholeNumber(crore)} Crore");

        var lakh = number / 100_000;
        number %= 100_000;
        if (lakh > 0)
            parts.Add($"{ConvertTwoDigits((int)lakh)} Lakh");

        var thousand = number / 1_000;
        number %= 1_000;
        if (thousand > 0)
            parts.Add($"{ConvertTwoDigits((int)thousand)} Thousand");

        var hundred = number / 100;
        number %= 100;
        if (hundred > 0)
            parts.Add($"{Ones[hundred]} Hundred");

        if (number > 0)
        {
            if (parts.Count > 0)
                parts.Add("And");
            parts.Add(ConvertTwoDigits((int)number));
        }

        return string.Join(" ", parts);
    }

    private static string ConvertTwoDigits(int num)
    {
        if (num < 20)
            return Ones[num];

        var ten = Tens[num / 10];
        var one = Ones[num % 10];
        return string.IsNullOrEmpty(one) ? ten : $"{ten} {one}";
    }
}

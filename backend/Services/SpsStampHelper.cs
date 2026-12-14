namespace SpsInvoice.Api.Services;

public static class SpsStampHelper
{
    /// <summary>
    /// Crisp vector SVG of the tilted SPS oval stamp matching S P S ENTERPRISES Invoice 706.pdf.
    /// </summary>
    public const string SpsStampSvg = """
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 76" width="140" height="76">
          <g transform="rotate(-12 70 38)">
            <ellipse cx="70" cy="38" rx="60" ry="26" fill="none" stroke="#111111" stroke-width="2.6" />
            <text x="70" y="47" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="28" font-weight="700" font-style="italic" letter-spacing="3" fill="#111111">SPS</text>
          </g>
        </svg>
        """;

    public static byte[]? LoadStampPngBytes(string contentRootPath)
    {
        var path = Path.Combine(contentRootPath, "Assets", "sps-stamp.png");
        if (File.Exists(path))
            return File.ReadAllBytes(path);
        return null;
    }
}

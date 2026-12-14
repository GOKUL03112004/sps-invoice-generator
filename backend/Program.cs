using Microsoft.EntityFrameworkCore;
using SpsInvoice.Api.Data;
using SpsInvoice.Api.Models;
using SpsInvoice.Api.Services;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddOpenApi();

var dbProvider = builder.Configuration["Database:Provider"] ?? "SqlServer";
if (dbProvider.Equals("Sqlite", StringComparison.OrdinalIgnoreCase))
{
    var sqliteConn = builder.Configuration.GetConnectionString("SqliteFallback") ?? "Data Source=App_Data/SpsInvoiceGenerator.db";
    Directory.CreateDirectory(Path.Combine(builder.Environment.ContentRootPath, "App_Data"));
    builder.Services.AddDbContext<AppDbContext>(options => options.UseSqlite(sqliteConn));
}
else
{
    var sqlConn = builder.Configuration.GetConnectionString("DefaultConnection")
        ?? throw new InvalidOperationException("ConnectionStrings:DefaultConnection is required for SQL Server.");
    builder.Services.AddDbContext<AppDbContext>(options =>
        options.UseSqlServer(sqlConn, sql => sql.EnableRetryOnFailure(3)));
}

builder.Services.AddSingleton<IFileStorageService, LocalPersistentStorageService>();
builder.Services.AddSingleton<InvoiceCalculationService>();
builder.Services.AddSingleton<SpsPdfGeneratorService>();
builder.Services.AddScoped<SpsDocxGeneratorService>();

builder.Services.AddCors(options =>
{
    options.AddPolicy("FrontendPolicy", policy =>
    {
        policy.AllowAnyOrigin()
              .AllowAnyHeader()
              .AllowAnyMethod()
              .WithExposedHeaders("Content-Disposition");
    });
});

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    db.Database.EnsureCreated();

    // Idempotent schema upgrade for existing databases created prior to IGST support
    if (db.Database.IsSqlServer())
    {
        db.Database.ExecuteSqlRaw("""
            IF COL_LENGTH('Invoices', 'TaxType') IS NULL
                ALTER TABLE Invoices ADD TaxType nvarchar(20) NOT NULL DEFAULT 'SGST_CGST';
            IF COL_LENGTH('Invoices', 'IgstRate') IS NULL
                ALTER TABLE Invoices ADD IgstRate decimal(6,2) NOT NULL DEFAULT 18;
            IF COL_LENGTH('Invoices', 'IgstAmount') IS NULL
                ALTER TABLE Invoices ADD IgstAmount decimal(18,2) NOT NULL DEFAULT 0;
            """);
    }
    else
    {
        var conn = db.Database.GetDbConnection();
        conn.Open();
        bool HasColumn(string table, string col)
        {
            using var cmd = conn.CreateCommand();
            cmd.CommandText = $"PRAGMA table_info({table});";
            using var reader = cmd.ExecuteReader();
            while (reader.Read())
            {
                if (string.Equals(reader["name"]?.ToString(), col, StringComparison.OrdinalIgnoreCase))
                    return true;
            }
            return false;
        }
        if (!HasColumn("Invoices", "TaxType"))
            db.Database.ExecuteSqlRaw("ALTER TABLE Invoices ADD COLUMN TaxType TEXT NOT NULL DEFAULT 'SGST_CGST';");
        if (!HasColumn("Invoices", "IgstRate"))
            db.Database.ExecuteSqlRaw("ALTER TABLE Invoices ADD COLUMN IgstRate decimal(6,2) NOT NULL DEFAULT 18;");
        if (!HasColumn("Invoices", "IgstAmount"))
            db.Database.ExecuteSqlRaw("ALTER TABLE Invoices ADD COLUMN IgstAmount decimal(18,2) NOT NULL DEFAULT 0;");
    }

    if (!db.MasterTemplates.Any())
    {
        db.MasterTemplates.Add(new MasterTemplate
        {
            Id = Guid.NewGuid(),
            Name = "S P S ENTERPRISES — Master Invoice Template (Invoice 706)",
            Description = "Locked master A4 GST invoice layout derived from S P S ENTERPRISES Invoice 706.pdf.",
            CompanyName = "S P S ENTERPRISES",
            CompanyAddress = "No.26/10A, 4th street, Manali Express Road, Thiruvottriyur, Chennai-600 019.",
            CompanyEmail = "spsenterprises.a@gmail.com",
            CompanyMobile = "9941393505 / 8608400802",
            CompanyGstin = "33BDHPA0607G1ZB",
            StateName = "Tamil Nadu",
            BankName = "HDFC BANK LTD.,",
            BankAccountNo = "50200025383618",
            BankIfsc = "HDFC0001299",
            BankBranch = "Thiruvottriyur",
            BankCity = "Chennai-600 019.",
            SignatureLabel = "For SPS Enterprises",
            OriginalPdfFileName = "S P S ENTERPRISES Invoice 706.pdf",
            OriginalPdfStorageKey = "master/S P S ENTERPRISES Invoice 706.pdf",
            IsLocked = true,
            CreatedAt = DateTime.UtcNow
        });
        db.SaveChanges();
    }
}

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseCors("FrontendPolicy");
app.MapControllers();

app.Run();

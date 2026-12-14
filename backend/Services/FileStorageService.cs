namespace SpsInvoice.Api.Services;

public interface IFileStorageService
{
    string GetAbsolutePath(string relativeKey);
    Task<string> SaveBytesAsync(string relativeKey, byte[] content, CancellationToken ct = default);
    Task<byte[]?> ReadBytesAsync(string relativeKey, CancellationToken ct = default);
    Task DeleteAsync(string? relativeKey, CancellationToken ct = default);
    bool Exists(string? relativeKey);
}

public class LocalPersistentStorageService : IFileStorageService
{
    private readonly string _rootPath;

    public LocalPersistentStorageService(IConfiguration configuration, IWebHostEnvironment env)
    {
        var configured = configuration["Storage:RootPath"] ?? "App_Data/Storage";
        _rootPath = Path.IsPathRooted(configured)
            ? configured
            : Path.GetFullPath(Path.Combine(env.ContentRootPath, configured));
        Directory.CreateDirectory(_rootPath);
    }

    public string GetAbsolutePath(string relativeKey)
    {
        var normalized = relativeKey.Replace('/', Path.DirectorySeparatorChar).TrimStart(Path.DirectorySeparatorChar);
        var full = Path.GetFullPath(Path.Combine(_rootPath, normalized));
        if (!full.StartsWith(_rootPath, StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("Invalid storage key.");
        return full;
    }

    public async Task<string> SaveBytesAsync(string relativeKey, byte[] content, CancellationToken ct = default)
    {
        var path = GetAbsolutePath(relativeKey);
        var dir = Path.GetDirectoryName(path);
        if (!string.IsNullOrEmpty(dir))
            Directory.CreateDirectory(dir);

        await File.WriteAllBytesAsync(path, content, ct);
        return relativeKey.Replace('\\', '/');
    }

    public async Task<byte[]?> ReadBytesAsync(string relativeKey, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(relativeKey))
            return null;

        var path = GetAbsolutePath(relativeKey);
        if (!File.Exists(path))
            return null;

        return await File.ReadAllBytesAsync(path, ct);
    }

    public Task DeleteAsync(string? relativeKey, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(relativeKey))
            return Task.CompletedTask;

        var path = GetAbsolutePath(relativeKey);
        if (File.Exists(path))
            File.Delete(path);

        return Task.CompletedTask;
    }

    public bool Exists(string? relativeKey)
    {
        if (string.IsNullOrWhiteSpace(relativeKey))
            return false;
        return File.Exists(GetAbsolutePath(relativeKey));
    }
}

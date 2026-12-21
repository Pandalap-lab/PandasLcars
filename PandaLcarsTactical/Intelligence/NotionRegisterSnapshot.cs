#if LCARS_NOTION_PRODUCTION
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace PandaLcarsTactical.Intelligence;

internal static class NotionRegisterSnapshot
{
    private const int MaxSnapshotBytes = 1024 * 1024;
    private const int MaxProjects = 250;
    private static readonly byte[] Scope = Encoding.UTF8.GetBytes("PANDAs LCARS Notion project register / local snapshot / v1");
    private static readonly int[] TextLimits = [120, 120, 120, 120, 250];

    internal static (string State, JsonElement? Data) Read()
    {
        var local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        if (string.IsNullOrEmpty(local)) return ("not_configured", null);
        var path = Path.Combine(local, "PandaLcarsIntelligenceProduction", "register-snapshot.dpapi");

        try
        {
            using var file = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read | FileShare.Delete);
            var length = file.Length;
            if (length is <= 0 or > MaxSnapshotBytes) return ("invalid_response", null);
            var cipher = new byte[(int)length];
            file.ReadExactly(cipher);
            if (file.ReadByte() != -1) return ("invalid_response", null);

            var clear = ProtectedData.Unprotect(cipher, Scope, DataProtectionScope.CurrentUser);
            try
            {
                return Parse(clear, DateTimeOffset.UtcNow);
            }
            finally
            {
                CryptographicOperations.ZeroMemory(clear);
            }
        }
        catch (Exception ex) when (ex is FileNotFoundException or DirectoryNotFoundException)
        {
            return ("not_configured", null);
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or CryptographicException)
        {
            return ("unavailable", null);
        }
    }

    internal static (string State, JsonElement? Data) Parse(ReadOnlyMemory<byte> clear, DateTimeOffset now)
    {
        if (clear.Length is <= 0 or > MaxSnapshotBytes) return ("invalid_response", null);
        try
        {
            using var doc = JsonDocument.Parse(clear, new JsonDocumentOptions { MaxDepth = 8 });
            var value = doc.RootElement;
            if (value.ValueKind != JsonValueKind.Object) return ("invalid_response", null);
            var hasEditUrl = value.TryGetProperty("editUrl", out var edit);
            if (value.EnumerateObject().Count() != (hasEditUrl ? 4 : 3) ||
                (hasEditUrl && !IsNotionLink(edit)) ||
                !value.TryGetProperty("source", out var source) || source.ValueKind != JsonValueKind.String ||
                source.GetString() != "snapshot" || !value.TryGetProperty("asOf", out var time) ||
                time.ValueKind != JsonValueKind.String || !time.TryGetDateTimeOffset(out var asOf) ||
                !Regex.IsMatch(time.GetString()!, @"(?:Z|[+-][0-9]{2}:[0-9]{2})\z") || asOf > now ||
                !value.TryGetProperty("projects", out var projects) || projects.ValueKind != JsonValueKind.Array ||
                projects.GetArrayLength() > MaxProjects || !ValidRows(projects))
                return ("invalid_response", null);

            var editUrl = hasEditUrl ? edit.GetString() : null;
            return ("ok", JsonSerializer.SerializeToElement(new { source = "snapshot", asOf, projects, editUrl }));
        }
        catch (Exception ex) when (ex is JsonException or InvalidOperationException)
        {
            return ("invalid_response", null);
        }
    }

    private static bool ValidRows(JsonElement projects)
    {
        var names = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var row in projects.EnumerateArray())
        {
            if (row.ValueKind != JsonValueKind.Array || row.GetArrayLength() != 6) return false;
            for (var index = 0; index < TextLimits.Length; index++)
            {
                var cell = row[index];
                if (cell.ValueKind != JsonValueKind.String || cell.GetString() is not { } text ||
                    text.Length > TextLimits[index] || (index < 2 && string.IsNullOrWhiteSpace(text)) ||
                    (index == 0 && !names.Add(text)))
                    return false;
            }

            var link = row[5];
            if (link.ValueKind != JsonValueKind.Null && !IsNotionLink(link)) return false;
        }
        return true;
    }

    private static bool IsNotionLink(JsonElement link) => link.ValueKind == JsonValueKind.String &&
        Regex.IsMatch(link.GetString()!, @"\Ahttps://app\.notion\.com/p/[a-fA-F0-9]{32}\z");
}
#endif

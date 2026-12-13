#if LCARS_NOTION_PRODUCTION
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;

namespace PandaLcarsTactical.Intelligence;

internal static class ProductionNotionCredential
{
    private static readonly byte[] Scope = Encoding.UTF8.GetBytes("PANDAs LCARS Notion project read / production / v1");
    private const int MaxProtectedBytes = 8192;

    internal static string? Read()
    {
        if (string.Equals(Environment.UserName, "LCARS-Test", StringComparison.OrdinalIgnoreCase)) return null;
        var local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        if (string.IsNullOrEmpty(local)) return null;
        var path = Path.Combine(local, "PandaLcarsIntelligenceProduction", "project-read.dpapi");
        if (!File.Exists(path)) return null;

        // Open once and bound the read. No probing or migration of staging/other credentials.
        using var file = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read | FileShare.Delete);
        var length = file.Length;
        if (length <= 0 || length > MaxProtectedBytes) return null;
        var encrypted = new byte[(int)length];
        try
        {
            file.ReadExactly(encrypted);
            if (file.ReadByte() != -1) return null;
            var bytes = ProtectedData.Unprotect(encrypted, Scope, DataProtectionScope.CurrentUser);
            try
            {
                if (bytes.Length != 43) return null;
                var token = Encoding.ASCII.GetString(bytes);
                return Regex.IsMatch(token, @"\A[A-Za-z0-9_-]{43}\z") ? token : null;
            }
            finally { CryptographicOperations.ZeroMemory(bytes); }
        }
        finally { CryptographicOperations.ZeroMemory(encrypted); }
    }
}
#endif

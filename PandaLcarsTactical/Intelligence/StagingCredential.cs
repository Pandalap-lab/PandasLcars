using System.Security.Cryptography;
using System.Text;

namespace PandaLcarsTactical.Intelligence;

// Test-only credential file, not the weather credential and not a WebView setting.
// Do not provision in Panda's normal profile; operator must create an isolated Windows profile first.
internal static class StagingCredential
{
    public static string? Read()
    {
        if(!string.Equals(Environment.UserName,"LCARS-Test",StringComparison.OrdinalIgnoreCase) || Environment.GetEnvironmentVariable("PANDAS_LCARS_ISOLATED_NOTION_TEST")!="1")return null;
        var local=Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        var path=Path.Combine(local,"PandaLcarsIntelligenceStaging","project-read.dpapi");
        if(!File.Exists(path)||new FileInfo(path).Length>8192)return null;
        byte[] bytes=ProtectedData.Unprotect(File.ReadAllBytes(path),null,DataProtectionScope.CurrentUser);
        try {return Encoding.UTF8.GetString(bytes);} finally {CryptographicOperations.ZeroMemory(bytes);}
    }
}

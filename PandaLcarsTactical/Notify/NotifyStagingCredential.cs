#if LCARS_NOTIFY_STAGING
using System.Security.Cryptography;
using System.Text;
using PandaLcarsTactical.Settings;

namespace PandaLcarsTactical.Notify;

internal sealed class NotifyStagingCredential(string path)
{
    private static readonly byte[] Scope = Encoding.ASCII.GetBytes("PANDA Notify LCARS local staging device v1");

    internal static NotifyStagingCredential ForCurrentUser() => new(Path.Combine(Environment.GetFolderPath(
        Environment.SpecialFolder.LocalApplicationData), LocalProfile.Name, "device.dpapi"));

    internal string? Read()
    {
        if (!File.Exists(path)) return null;
        using var file = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read | FileShare.Delete);
        if (file.Length is <= 0 or > 4096) throw new IOException("Invalid staging credential file");
        using var reader = new StreamReader(file);
        byte[] cipher = Convert.FromBase64String(reader.ReadToEnd());
        byte[] clear = ProtectedData.Unprotect(cipher, Scope, DataProtectionScope.CurrentUser);
        try
        {
            var token = Encoding.ASCII.GetString(clear);
            return NotifyStagingClient.IsToken(token) ? token : throw new CryptographicException();
        }
        finally { CryptographicOperations.ZeroMemory(clear); }
    }

    internal void Save(string token)
    {
        byte[] clear = Encoding.ASCII.GetBytes(token);
        try
        {
            byte[] cipher = ProtectedData.Protect(clear, Scope, DataProtectionScope.CurrentUser);
            AtomicFile.Write(path, Convert.ToBase64String(cipher));
        }
        finally { CryptographicOperations.ZeroMemory(clear); }
    }

    internal void Delete() => File.Delete(path);
}
#endif

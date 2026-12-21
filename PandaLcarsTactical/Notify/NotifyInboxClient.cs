#if !LCARS_NOTIFY_STAGING
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace PandaLcarsTactical.Notify;

internal sealed record ReadOnlyNotifyMessage(string Sender, string Title, string Body, long Created);
internal sealed record ReadOnlyNotifyInbox(int Unread, ReadOnlyNotifyMessage[] Messages);
internal sealed record ReadOnlyNotifyResult(string State, ReadOnlyNotifyInbox? Inbox = null);

internal sealed class NotifyAccessCredential(string clientId, string clientSecret)
{
    internal string ClientId { get; } = clientId;
    internal string ClientSecret { get; } = clientSecret;
}

internal sealed class NotifyInboxClient : IDisposable
{
    // Dedicated, separately provisioned GET-only adapter. Not the existing device or push API.
    private static readonly Uri Endpoint = new("https://pandas-lcars-notify.pandanuovo.workers.dev/v1/lcars-inbox");
    private static readonly byte[] Scope = Encoding.UTF8.GetBytes("PANDAs LCARS Notify inbox / read only / v1");
    private static readonly byte[] AccessScope = Encoding.UTF8.GetBytes("PANDAs LCARS Notify inbox / cloudflare access / v1");
    private const int MaxBody = 256 * 1024;
    private const int MaxAccessCredential = 1024;
    private static readonly Regex Token = new(@"\A[A-Za-z0-9_-]{43}\z");
    private static readonly Regex AccessClientId = new(@"\A[A-Za-z0-9._-]{1,128}\z");
    private static readonly Regex AccessClientSecret = new(@"\A(?:[A-Fa-f0-9]{64}|cfast_[A-Za-z0-9]{40}[a-f0-9]{8})\z");
    private readonly HttpClient http;
    private readonly Func<string?> readCredential;
    private readonly Func<NotifyAccessCredential?> readAccessCredential;

    internal NotifyInboxClient() : this(ReadCredential, ReadAccessCredential,
        new HttpClientHandler { AllowAutoRedirect = false, UseCookies = false }) { }

    internal NotifyInboxClient(Func<string?> reader, Func<NotifyAccessCredential?> accessReader, HttpMessageHandler handler)
    {
        readCredential = reader;
        readAccessCredential = accessReader;
        http = new HttpClient(handler);
    }

    private static string? ReadCredential()
    {
        var clear = ReadProtectedCredential("inbox-read.dpapi", Scope);
        if (clear is null) return null;
        try { return clear.Length == 43 && clear.All(b => b <= 127) ? Encoding.ASCII.GetString(clear) : null; }
        finally { CryptographicOperations.ZeroMemory(clear); }
    }

    private static NotifyAccessCredential? ReadAccessCredential()
    {
        var clear = ReadProtectedCredential("inbox-access.dpapi", AccessScope);
        if (clear is null) return null;
        try { return ParseAccessCredential(clear); }
        finally { CryptographicOperations.ZeroMemory(clear); }
    }

    private static byte[]? ReadProtectedCredential(string fileName, byte[] scope)
    {
        var local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        if (string.IsNullOrEmpty(local)) return null;
        var path = Path.Combine(local, "PandaLcarsNotifyProduction", fileName);
        if (!File.Exists(path)) return null;
        using var file = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read | FileShare.Delete);
        if (file.Length is <= 0 or > 8192) return null;
        byte[] cipher = new byte[(int)file.Length];
        file.ReadExactly(cipher);
        if (file.ReadByte() != -1) return null;
        return ProtectedData.Unprotect(cipher, scope, DataProtectionScope.CurrentUser);
    }

    internal static NotifyAccessCredential? ParseAccessCredential(ReadOnlyMemory<byte> utf8)
    {
        if (utf8.Length is <= 0 or > MaxAccessCredential) return null;
        try
        {
            using var doc = JsonDocument.Parse(utf8, new JsonDocumentOptions { MaxDepth = 2 });
            var value = doc.RootElement;
            if (value.ValueKind != JsonValueKind.Object || value.EnumerateObject().Count() != 2 ||
                !String(value, "clientId", 128, out var clientId) ||
                !String(value, "clientSecret", 128, out var clientSecret)) return null;
            var credential = new NotifyAccessCredential(clientId, clientSecret);
            return ValidAccessCredential(credential) ? credential : null;
        }
        catch (Exception ex) when (ex is JsonException or InvalidOperationException) { return null; }
    }

    private static bool ValidAccessCredential(NotifyAccessCredential credential) =>
        AccessClientId.IsMatch(credential.ClientId) && AccessClientSecret.IsMatch(credential.ClientSecret);

    internal async Task<ReadOnlyNotifyResult> ReadAsync(CancellationToken lifetime)
    {
        try
        {
            var token = readCredential();
            if (token is null || !Token.IsMatch(token)) return new("not_configured");
            var access = readAccessCredential();
            if (access is null || !ValidAccessCredential(access)) return new("not_configured");
            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(lifetime);
            timeout.CancelAfter(TimeSpan.FromSeconds(8));
            using var request = new HttpRequestMessage(HttpMethod.Get, Endpoint);
            request.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
            request.Headers.Add("CF-Access-Client-Id", access.ClientId);
            request.Headers.Add("CF-Access-Client-Secret", access.ClientSecret);
            using var response = await http.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, timeout.Token);
            // An Access application can return its login redirect when service authentication fails.
            if (response.StatusCode is HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden or HttpStatusCode.Found)
                return new("auth_required");
            if (response.StatusCode != HttpStatusCode.OK ||
                response.Content.Headers.ContentType?.MediaType != "application/json" ||
                response.Content.Headers.ContentLength > MaxBody) return new("unavailable");

            using var stream = await response.Content.ReadAsStreamAsync(timeout.Token);
            using var bytes = new MemoryStream();
            var buffer = new byte[4096];
            for (;;)
            {
                var count = await stream.ReadAsync(buffer.AsMemory(), timeout.Token);
                if (count == 0) break;
                if (bytes.Length + count > MaxBody) return new("invalid_response");
                bytes.Write(buffer, 0, count);
            }
            using var doc = JsonDocument.Parse(bytes.ToArray(), new JsonDocumentOptions { MaxDepth = 5 });
            return Parse(doc.RootElement);
        }
        catch (OperationCanceledException) when (lifetime.IsCancellationRequested) { return new("cancelled"); }
        catch (Exception ex) when (ex is HttpRequestException or OperationCanceledException or IOException or
            CryptographicException or JsonException or UnauthorizedAccessException or ObjectDisposedException)
        { return new("unavailable"); }
    }

    private static ReadOnlyNotifyResult Parse(JsonElement obj)
    {
        if (obj.ValueKind != JsonValueKind.Object || !String(obj, "source", 16, out var source) || source != "notify" ||
            !String(obj, "asOf", 40, out var asOf) || !DateTimeOffset.TryParse(asOf, out var when) ||
            when < DateTimeOffset.UtcNow.AddMinutes(-2) || when > DateTimeOffset.UtcNow.AddMinutes(1) ||
            !Number(obj, "unread", 1_000_000, out var unread) ||
            !obj.TryGetProperty("messages", out var messages) || messages.ValueKind != JsonValueKind.Array ||
            messages.GetArrayLength() > 50) return new("invalid_response");
        var items = new List<ReadOnlyNotifyMessage>();
        foreach (var m in messages.EnumerateArray())
        {
            if (m.ValueKind != JsonValueKind.Object || !String(m, "sender", 120, out var sender) ||
                !String(m, "title", 200, out var title) || !String(m, "body", 4000, out var body) ||
                !Number(m, "created", 253_402_300_799_999L, out var created)) return new("invalid_response");
            items.Add(new(sender, title, body, created));
        }
        return new("ok", new((int)unread, items.ToArray()));
    }

    private static bool String(JsonElement obj, string key, int max, out string value)
    {
        value = obj.TryGetProperty(key, out var field) && field.ValueKind == JsonValueKind.String
            ? field.GetString()! : "";
        return field.ValueKind == JsonValueKind.String && value.Length <= max;
    }

    private static bool Number(JsonElement obj, string key, long max, out long value)
    {
        value = -1;
        return obj.TryGetProperty(key, out var field) && field.ValueKind == JsonValueKind.Number &&
            field.TryGetInt64(out value) && value >= 0 && value <= max;
    }

    public void Dispose() => http.Dispose();
}
#endif

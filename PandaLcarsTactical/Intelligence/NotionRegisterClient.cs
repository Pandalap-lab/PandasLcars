#if LCARS_NOTION_PRODUCTION
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace PandaLcarsTactical.Intelligence;

internal sealed class NotionRegisterClient : IDisposable
{
    private static readonly Uri Endpoint = new("https://pandas-lcars-register.pandanuovo.workers.dev/v1/lcars-register");
    private static readonly byte[] Scope = Encoding.UTF8.GetBytes("PANDAs LCARS Notion project register / production / v1");
    private const int MaxBody = 131072;
    private readonly HttpClient http;
    private readonly Func<string?> credentialReader;
    private readonly Uri endpoint;

    internal NotionRegisterClient()
    {
        http = new HttpClient(new SocketsHttpHandler
        {
            AllowAutoRedirect = false,
            UseCookies = false,
            ConnectCallback = ConnectRegisterAsync
        });
        credentialReader = ReadCredential;
        endpoint = Endpoint;
    }
#if LCARS_PROJECT_TESTS
    internal NotionRegisterClient(Func<string?> readCredential, HttpMessageHandler fixture)
    {
        credentialReader = readCredential;
        http = new HttpClient(fixture);
        endpoint = new Uri("https://fixture.invalid/v1/lcars-register");
    }
#endif

    private static async ValueTask<Stream> ConnectRegisterAsync(
        SocketsHttpConnectionContext context, CancellationToken cancellationToken)
    {
        var target = context.DnsEndPoint;
        if (target.Port != Endpoint.Port || !target.Host.Equals(Endpoint.IdnHost, StringComparison.OrdinalIgnoreCase))
        {
            // A configured proxy keeps its normal address selection and authentication.
            return await OpenSocketAsync(new Socket(SocketType.Stream, ProtocolType.Tcp),
                socket => socket.ConnectAsync(target, cancellationToken));
        }

        var addresses = await Dns.GetHostAddressesAsync(target.Host, cancellationToken);
        var supportedAddresses = addresses.Where(address => address.AddressFamily switch
        {
            AddressFamily.InterNetwork => Socket.OSSupportsIPv4,
            AddressFamily.InterNetworkV6 => Socket.OSSupportsIPv6,
            _ => false
        }).ToArray();
        if (supportedAddresses.Length == 0) throw new SocketException((int)SocketError.HostNotFound);

        var preferredFamily = supportedAddresses[0].AddressFamily;
        var preferredAddresses = supportedAddresses.Where(address => address.AddressFamily == preferredFamily).ToArray();
        var alternateAddresses = supportedAddresses.Where(address => address.AddressFamily != preferredFamily).ToArray();
        if (alternateAddresses.Length == 0)
            return await ConnectFamilyAsync(preferredAddresses, target.Port, cancellationToken);

        // A stalled IPv6 or IPv4 route must leave time for the other family inside the request deadline.
        // SocketsHttpHandler still performs TLS against the original HTTPS hostname.
        using var firstAttempt = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        firstAttempt.CancelAfter(TimeSpan.FromSeconds(1));
        try
        {
            return await ConnectFamilyAsync(preferredAddresses, target.Port, firstAttempt.Token);
        }
        catch (Exception ex) when (!cancellationToken.IsCancellationRequested &&
            ex is SocketException or OperationCanceledException)
        {
            return await ConnectFamilyAsync(alternateAddresses, target.Port, cancellationToken);
        }
    }

    private static ValueTask<Stream> ConnectFamilyAsync(
        IPAddress[] addresses, int port, CancellationToken cancellationToken) =>
        OpenSocketAsync(new Socket(addresses[0].AddressFamily, SocketType.Stream, ProtocolType.Tcp),
            socket => socket.ConnectAsync(addresses, port, cancellationToken));

    private static async ValueTask<Stream> OpenSocketAsync(Socket socket, Func<Socket, ValueTask> connect)
    {
        try
        {
            socket.NoDelay = true;
            await connect(socket);
            return new NetworkStream(socket, ownsSocket: true);
        }
        catch
        {
            socket.Dispose();
            throw;
        }
    }

    private static string? ReadCredential()
    {
#if LCARS_PROJECT_TESTS
        return null;
#else
        var local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        if (string.IsNullOrEmpty(local)) return null;
        var path = Path.Combine(local, "PandaLcarsIntelligenceProduction", "register-read.dpapi");
        if (!File.Exists(path)) return null;
        using var file = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read | FileShare.Delete);
        if (file.Length is <= 0 or > 8192) return null;
        byte[] cipher = new byte[(int)file.Length];
        file.ReadExactly(cipher);
        if (file.ReadByte() != -1) return null;
        byte[] clear = ProtectedData.Unprotect(cipher, Scope, DataProtectionScope.CurrentUser);
        try
        {
            if (clear.Length != 43 || clear.Any(b => b > 127)) return null;
            var token = Encoding.ASCII.GetString(clear);
            return Regex.IsMatch(token, @"\A[A-Za-z0-9_-]{43}\z") ? token : null;
        }
        finally { CryptographicOperations.ZeroMemory(clear); }
#endif
    }

    internal async Task<(string State, JsonElement? Data)> ReadAsync(CancellationToken lifetime)
    {
        string? token;
        try
        {
            token = credentialReader();
        }
        catch (Exception ex) when (ex is IOException or CryptographicException or UnauthorizedAccessException)
        {
            return ("local_access_error", null);
        }
        if (token is null || !Regex.IsMatch(token, @"\A[A-Za-z0-9_-]{43}\z")) return ("not_configured", null);

        try
        {
            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(lifetime);
            timeout.CancelAfter(TimeSpan.FromSeconds(9));
            using var request = new HttpRequestMessage(HttpMethod.Get, endpoint);
            request.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
            using var response = await http.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, timeout.Token);
            if (response.StatusCode is HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden) return ("auth_required", null);
            if ((int)response.StatusCode >= 500) return ("source_unavailable", null);
            if (!response.IsSuccessStatusCode) return ("unavailable", null);
            if (response.Content.Headers.ContentType?.MediaType != "application/json" ||
                response.Content.Headers.ContentLength > MaxBody) return ("invalid_response", null);
            using var stream = await response.Content.ReadAsStreamAsync(timeout.Token);
            using var output = new MemoryStream();
            var buffer = new byte[4096];
            for (;;)
            {
                var count = await stream.ReadAsync(buffer.AsMemory(), timeout.Token);
                if (count == 0) break;
                if (output.Length + count > MaxBody) return ("invalid_response", null);
                output.Write(buffer, 0, count);
            }
            using var doc = JsonDocument.Parse(output.ToArray(), new JsonDocumentOptions { MaxDepth = 8 });
            var value = doc.RootElement;
            if (value.ValueKind != JsonValueKind.Object || !value.TryGetProperty("source", out var source) ||
                source.ValueKind != JsonValueKind.String || source.GetString() != "notion" ||
                !value.TryGetProperty("asOf", out var time) || time.ValueKind != JsonValueKind.String ||
                !DateTimeOffset.TryParse(time.GetString(), out var asOf) || asOf < DateTimeOffset.UtcNow.AddMinutes(-5) ||
                asOf > DateTimeOffset.UtcNow.AddMinutes(1) ||
                !value.TryGetProperty("projects", out var projects) || projects.ValueKind != JsonValueKind.Array ||
                projects.GetArrayLength() > 99 || !ValidRows(projects))
                return ("invalid_response", null);
            // Only forward an exact, allowlisted editor destination, never arbitrary upstream metadata.
            string? editUrl = value.TryGetProperty("editUrl", out var edit) && edit.ValueKind == JsonValueKind.String &&
                Regex.IsMatch(edit.GetString()!, @"\Ahttps://app\.notion\.com/p/[a-fA-F0-9]{32}\z") ? edit.GetString() : null;
            return ("ok", JsonSerializer.SerializeToElement(new { source = "notion", asOf, projects, editUrl }));
        }
        catch (OperationCanceledException) when (lifetime.IsCancellationRequested) { return ("cancelled", null); }
        catch (OperationCanceledException) { return ("request_timeout", null); }
        catch (HttpRequestException) { return ("network_error", null); }
        catch (IOException) { return ("network_error", null); }
        catch (JsonException) { return ("invalid_response", null); }
        catch (ObjectDisposedException) { return (lifetime.IsCancellationRequested ? "cancelled" : "unavailable", null); }
    }

    private static bool ValidRows(JsonElement projects)
    {
        var limits = new[] {120, 120, 120, 120, 250};
        var names = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var row in projects.EnumerateArray())
        {
            if (row.ValueKind != JsonValueKind.Array || row.GetArrayLength() != 6) return false;
            for (int i = 0; i < limits.Length; i++)
            {
                if (row[i].ValueKind != JsonValueKind.String || row[i].GetString() is not { } field ||
                    field.Length > limits[i] || (i < 2 && string.IsNullOrWhiteSpace(field)) ||
                    (i == 0 && !names.Add(field))) return false;
            }
            if (row[5].ValueKind != JsonValueKind.Null &&
                (row[5].ValueKind != JsonValueKind.String || !Regex.IsMatch(row[5].GetString()!,
                    @"\Ahttps://app\.notion\.com/p/[a-fA-F0-9]{32}\z"))) return false;
        }
        return true;
    }

    public void Dispose() => http.Dispose();
}
#endif

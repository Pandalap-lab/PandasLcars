#if LCARS_NOTIFY_STAGING
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace PandaLcarsTactical.Notify;

internal sealed record NotifyMessage(long Id, string Sender, string Title, string Body, long Created);
internal sealed record NotifyInbox(int Unread, NotifyMessage[] Messages);
internal sealed record NotifyResult(string State, NotifyInbox? Inbox = null);

internal sealed class NotifyStagingClient(NotifyStagingCredential credentials) : IDisposable
{
    private const string LocalOrigin = "http://127.0.0.1:18795";
    private readonly HttpClient http = new(new HttpClientHandler
    {
        AllowAutoRedirect = false,
        UseCookies = false,
        UseProxy = false
    })
    {
        BaseAddress = new Uri(LocalOrigin),
        Timeout = TimeSpan.FromSeconds(4),
        MaxResponseContentBufferSize = 2 * 1024 * 1024
    };

    private string? token;
    private bool loaded;

    internal async Task<NotifyResult> ReadAsync(CancellationToken cancellation, long[]? readIds = null)
    {
        if (!loaded)
        {
            token = credentials.Read();
            loaded = true;
        }
        if (token is null) return new("pair");

        if (readIds is not null)
        {
            using var marked = await RequestAsync(HttpMethod.Post, "/api/read", new { ids = readIds }, cancellation);
            if (!marked.IsSuccessStatusCode) return RequestFailure(marked.StatusCode);
        }
        using var response = await RequestAsync(HttpMethod.Get, "/api/state", null, cancellation);
        if (!response.IsSuccessStatusCode) return RequestFailure(response.StatusCode);

        var inbox = await response.Content.ReadFromJsonAsync<NotifyInbox>(cancellationToken: cancellation);
        if (inbox is null || inbox.Unread < 0 || inbox.Messages is null ||
            inbox.Messages.Length > 200 || inbox.Messages.Any(message =>
                message is null || message.Id < 1 || message.Id > 9_007_199_254_740_991L ||
                message.Created < 0 || message.Created > 253_402_300_799_999L ||
                message.Sender is null || message.Title is null || message.Body is null))
            return new("unavailable");
        return new("ok", inbox);
    }

    internal async Task<NotifyResult> PairAsync(string code, string name, int slot, CancellationToken cancellation)
    {
        if (!loaded)
        {
            token = credentials.Read();
            loaded = true;
        }
        if (token is not null) return await ReadAsync(cancellation);
        if (string.IsNullOrWhiteSpace(code) || code.Length > 128 ||
            string.IsNullOrWhiteSpace(name) || name.Length > 50 || slot is not (4 or 5))
            return new("invalid");

        using var response = await RequestAsync(HttpMethod.Post, "/api/register", new { code, name, slot }, cancellation);
        if (!response.IsSuccessStatusCode)
            return response.StatusCode switch
            {
                HttpStatusCode.Forbidden => new("invalidCode"),
                HttpStatusCode.Conflict => new("occupied"),
                _ => new("unavailable")
            };
        var reply = await response.Content.ReadFromJsonAsync<PairReply>(cancellationToken: cancellation);
        if (reply?.Token is not { } newToken || !IsToken(newToken)) return new("unavailable");
        token = newToken;
        credentials.Save(newToken);
        return await ReadAsync(cancellation);
    }

    private async Task<HttpResponseMessage> RequestAsync(
        HttpMethod method, string path, object? payload, CancellationToken cancellation)
    {
        using var request = new HttpRequestMessage(method, path);
        if (token is not null) request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        if (payload is not null)
        {
            request.Headers.Add("Origin", LocalOrigin);
            request.Content = JsonContent.Create(payload);
        }
        return await http.SendAsync(request, cancellation);
    }

    private NotifyResult RequestFailure(HttpStatusCode code)
    {
        if (code != HttpStatusCode.Unauthorized) return new("unavailable");
        token = null;
        credentials.Delete();
        return new("expired");
    }

    internal static bool IsToken(string value) => Regex.IsMatch(value, @"\A[A-Za-z0-9_-]{43}\z");

    public void Dispose() => http.Dispose();

    private sealed record PairReply(string Token);
}
#endif

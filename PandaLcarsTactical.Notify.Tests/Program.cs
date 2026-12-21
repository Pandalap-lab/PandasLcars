using System.Net;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using PandaLcarsTactical.Notify;

const string token = "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
const string path = "https://pandas-lcars-notify.pandanuovo.workers.dev/v1/lcars-inbox";
var serviceId = new string('1', 32) + ".access";
var serviceSecret = "cfast_" + new string('Q', 40) + new string('0', 8);
var accessCredential = new NotifyAccessCredential(serviceId, serviceSecret);
if (args.SequenceEqual(new[]{"--stage-contract-stdin"}))
{
    var replies = await JsonSerializer.DeserializeAsync<BridgeReply[]>(Console.OpenStandardInput()) ?? throw new InvalidOperationException("Missing fixtures");
    var cases = new Queue<BridgeReply>(replies);
    using var bridge = new Fixture { Response = () => {
        var next = cases.Dequeue();
        return new HttpResponseMessage((HttpStatusCode)next.Status){Content=new StringContent(next.Body, Encoding.UTF8, "application/json")};
    }};
    using var reader = new NotifyInboxClient(() => token, () => accessCredential, bridge);
    foreach(var expected in new[]{"ok","auth_required","unavailable","ok"})
    {
        var got = await reader.ReadAsync(CancellationToken.None);
        if(got.State!=expected || (got.Inbox is not null)!=(expected=="ok"))throw new InvalidOperationException("Unexpected Notify worker response");
        if(got.Inbox is { } inbox && (inbox.Unread!=1 || inbox.Messages.Length!=2 || inbox.Messages[0].Sender!="Synthetic" || inbox.Messages[0].Title!="Newest" || inbox.Messages[0].Body!="Fixture text"))
            throw new InvalidOperationException("Native Notify projection differs from worker reply");
    }
    if(cases.Count!=0 || bridge.Count!=4 || bridge.Method!=HttpMethod.Get || bridge.Uri!=path || bridge.HasContent ||
        bridge.Authorization!="Bearer "+token || bridge.ClientId!=serviceId || bridge.ClientSecret!=serviceSecret)
        throw new InvalidOperationException("Unexpected Notify fixture requests");
    Console.WriteLine("PASS Notify Worker -> Windows reader (four synthetic responses).");
    return;
}
using var fixture = new Fixture();
string? credential = null;
NotifyAccessCredential? access = accessCredential;
using var client = new NotifyInboxClient(() => credential, () => access, fixture);
void Assert(bool yes, string label)
{
    if (!yes) throw new Exception(label);
    Console.WriteLine("PASS " + label);
}
Task<ReadOnlyNotifyResult> Read() => client.ReadAsync(CancellationToken.None);
Assert((await Read()).State == "not_configured" && fixture.Count == 0, "missing credential never contacts network");
credential = "fake";
Assert((await Read()).State == "not_configured" && fixture.Count == 0, "malformed credential never contacts network");
credential = token;
access = null;
Assert((await Read()).State == "not_configured" && fixture.Count == 0, "missing Access credential never contacts network");
access = new NotifyAccessCredential(serviceId + "\r\nUnexpected: header", serviceSecret);
Assert((await Read()).State == "not_configured" && fixture.Count == 0, "malformed Access credential never contacts network");
access = new NotifyAccessCredential(serviceId, serviceSecret + "\r\nUnexpected: header");
Assert((await Read()).State == "not_configured" && fixture.Count == 0, "malformed Access secret never contacts network");
access = accessCredential;

NotifyAccessCredential? ParseAccess(object value) =>
    NotifyInboxClient.ParseAccessCredential(JsonSerializer.SerializeToUtf8Bytes(value));
var parsedAccess = ParseAccess(new { clientId = serviceId, clientSecret = serviceSecret });
Assert(parsedAccess?.ClientId == serviceId && parsedAccess.ClientSecret == serviceSecret,
    "valid bounded Access profile");
Assert(ParseAccess(new { clientId = serviceId, clientSecret = new string('f', 64) }) is not null,
    "legacy Access secret remains compatible");
Assert(ParseAccess(new { clientId = serviceId, clientSecret = serviceSecret, other = true }) is null &&
    ParseAccess(new { ClientId = serviceId, clientSecret = serviceSecret }) is null &&
    ParseAccess(new { clientId = serviceId, clientSecret = 123 }) is null &&
    NotifyInboxClient.ParseAccessCredential(Encoding.UTF8.GetBytes("""{"clientId":"one","clientId":"two"}""")) is null,
    "reject unknown, duplicate, incorrectly cased or non-string Access fields");
Assert(ParseAccess(new { clientId = new string('x', 129), clientSecret = serviceSecret }) is null &&
    NotifyInboxClient.ParseAccessCredential(new byte[1025]) is null &&
    NotifyInboxClient.ParseAccessCredential(Encoding.UTF8.GetBytes("{")) is null,
    "reject invalid or oversized Access profiles");
HttpResponseMessage Reply(HttpStatusCode code, object? obj = null) => new(code) {
    Content = new StringContent(JsonSerializer.Serialize(obj), Encoding.UTF8, "application/json")
};
object Payload(string source = "notify", int unread = 2, DateTimeOffset? asOf = null) => new {
    source, unread, asOf = asOf ?? DateTimeOffset.UtcNow, messages = new[] {
      new { sender = "SYNTHETIC", title = "Title", body = "Secret text fixture", created = 1700000000000L, ignored = "do not forward" }
    }
};
fixture.Response = () => Reply(HttpStatusCode.OK, Payload());
var ok = await Read();
Assert(ok.State == "ok" && ok.Inbox?.Unread == 2 && ok.Inbox.Messages[0].Sender == "SYNTHETIC" &&
    ok.Inbox.Messages[0].Title == "Title" && ok.Inbox.Messages[0].Body == "Secret text fixture" &&
    ok.Inbox.Messages[0].Created == 1700000000000L, "valid message fields and unread");
Assert(fixture.Method == HttpMethod.Get && fixture.Uri == path && fixture.Authorization == "Bearer " + token &&
    fixture.ClientId == serviceId && fixture.ClientSecret == serviceSecret && !fixture.HasContent,
    "fixed GET endpoint and scoped Bearer and Access headers");
fixture.Response = () => Reply(HttpStatusCode.Forbidden);
Assert((await Read()).State == "auth_required", "reject denied");
fixture.Response = () =>
{
    var login = Reply(HttpStatusCode.Found);
    login.Headers.Location = new Uri("https://access-fixture.invalid/login");
    return login;
};
var requestsBeforeLogin = fixture.Count;
Assert((await Read()).State == "auth_required" && fixture.Count == requestsBeforeLogin + 1,
    "report Access login redirect without making another request");
fixture.Response = () => Reply(HttpStatusCode.TemporaryRedirect);
Assert((await Read()).State == "unavailable", "reject other redirects");
fixture.Response = () => Reply(HttpStatusCode.OK, Payload("bad"));
Assert((await Read()).State == "invalid_response", "reject wrong source");
fixture.Response = () => Reply(HttpStatusCode.OK, Payload(unread: -1));
Assert((await Read()).State == "invalid_response", "reject negative count");
fixture.Response = () => Reply(HttpStatusCode.OK, Payload(asOf: DateTimeOffset.UtcNow.AddMinutes(-3)));
Assert((await Read()).State == "invalid_response", "reject stale response");
fixture.Response = () => Reply(HttpStatusCode.OK, new string('x', 300000));
Assert((await Read()).State != "ok", "reject oversized body");
fixture.Response = () => Reply(HttpStatusCode.OK, Payload(unread: 0));
Assert((await Read()).Inbox?.Unread == 0, "recovery and zero count");

internal sealed record BridgeReply(int Status,string Body);
internal sealed class Fixture : HttpMessageHandler
{
    internal Func<HttpResponseMessage> Response = () => new(HttpStatusCode.ServiceUnavailable);
    internal int Count;
    internal HttpMethod? Method;
    internal string? Uri;
    internal string? Authorization;
    internal string? ClientId;
    internal string? ClientSecret;
    internal bool HasContent;
    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage req, CancellationToken token)
    {
        Count++;
        Method = req.Method;
        Uri = req.RequestUri?.AbsoluteUri;
        Authorization = req.Headers.Authorization?.ToString();
        ClientId = Header(req, "CF-Access-Client-Id");
        ClientSecret = Header(req, "CF-Access-Client-Secret");
        HasContent = req.Content is not null;
        return Task.FromResult(Response());
    }

    private static string? Header(HttpRequestMessage req, string name) =>
        req.Headers.TryGetValues(name, out var values) ? values.Single() : null;
}

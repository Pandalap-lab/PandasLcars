using System.Net;
using System.Text;
using System.Text.Json;
using PandaLcarsTactical.Intelligence;

static void Equal<T>(T actual,T expected,string name) {if(!EqualityComparer<T>.Default.Equals(actual,expected))throw new InvalidOperationException(name);}
#if LCARS_NOTION_PRODUCTION
if (args.SequenceEqual(new[]{"--stage-contract-stdin"}))
{
    var replies = await JsonSerializer.DeserializeAsync<BridgeReply[]>(Console.OpenStandardInput()) ?? throw new InvalidOperationException("Missing fixtures");
    Equal(replies.Length,4,"reply count");
    var bridgeCases = new Queue<BridgeReply>(replies);
    using var client = new NotionRegisterClient(() => new string('A',43), new RegisterFixture(_ => {
        var next = bridgeCases.Dequeue();
        return new HttpResponseMessage((HttpStatusCode)next.Status){Content=new StringContent(next.Body, Encoding.UTF8, "application/json")};
    }));
    foreach(var expected in new[]{"ok","auth_required","source_unavailable","ok"})
    {
        var got = await client.ReadAsync(CancellationToken.None);
        Equal(got.State,expected,"register worker response");
        Equal(got.Data is not null,expected=="ok","rows only on success");
        if(got.Data is { } data)
        {
            Equal(data.GetProperty("projects").GetArrayLength(),2,"worker rows through native parser");
            Equal(data.GetProperty("projects")[0][0].GetString(),"Synthetic A","first worker row");
            Equal(data.GetProperty("projects")[1][5].ValueKind,JsonValueKind.Null,"no non-Notion link escapes");
        }
    }
    Console.WriteLine("PASS Notion Worker -> Windows reader (four synthetic responses).");
    return;
}
#endif
static bool Valid(string json){using var doc=JsonDocument.Parse(json);return NotionProjectClient.IsRequest(doc.RootElement,out _);}
Equal(Valid("""{"type":"notionProjectRead","id":"one-test"}"""),true,"valid request");
foreach(var bad in new[]{"null","[]","{}", """{"type":"notionProjectRead","id":"x","url":"https://other.invalid"}""", """{"type":"notionProjectRead","id":"x","id":"y"}""", """{"type":"notionProjectRead","id":12}""", """{"type":"notionProjectRead","id":"a b"}"""})
    Equal(Valid(bad),false,"invalid request");

string token=new('A',43);
const string source="https://app.notion.com/p/3f2846adf71081cd8da5cf82ce617922";
string ValidPayload(string? link=null,DateTimeOffset? time=null)=>JsonSerializer.Serialize(new {state="ok",project=new {title="LCARS Dashboard",status="SYNTHETIC",nextStep="Synthetic test",source=link??source,fetchedAt=(time??DateTimeOffset.UtcNow).ToString("O")}});
var cases=new (int Code,string Body,string Expected)[]{
    (200,ValidPayload(),"ok"),
    (200,ValidPayload("https://other.invalid"),"invalid_response"),
    (200,ValidPayload(time:DateTimeOffset.UtcNow.AddHours(-1)),"invalid_response"),
    (200,"{}", "invalid_response"),(200,"not-json","invalid_response"),
    (200,new string('x',17000),"invalid_response"),
    (401,"""{"state":"auth_expired"}""","auth_expired"),
    (401,"""{"state":"source_auth_required"}""","source_auth_required"),
    (401,"""{"state":"auth_required"}""","auth_required"),
    (403,"{}","forbidden"),(302,"{}","unavailable"),
    (503,"""{"state":"not_configured"}""","not_configured"),
    (503,"""{"state":"source_unavailable"}""","unavailable")
};
foreach(var c in cases)
{
    var handler=new FixtureHandler(_=>new HttpResponseMessage((HttpStatusCode)c.Code){Content=new StringContent(c.Body,Encoding.UTF8,"application/json")});
    using var client=new NotionProjectClient(()=>token,handler);
    var result=await client.GetAsync(CancellationToken.None);
    Equal(result.State,c.Expected,"state "+c.Expected);
    Equal(result.Project is not null,c.Expected=="ok","data only on success");
    Equal(handler.Calls,1,"one request");
}
{
    var handler=new FixtureHandler(_=>throw new HttpRequestException("synthetic network unavailable"));
    using var client=new NotionProjectClient(()=>token,handler);
    Equal((await client.GetAsync(CancellationToken.None)).State,"offline","network unavailable");
}
var transportErrors = new (HttpRequestError Error, string Expected)[]
{
    (HttpRequestError.NameResolutionError, "dns_error"),
    (HttpRequestError.SecureConnectionError, "tls_error"),
    (HttpRequestError.ProxyTunnelError, "proxy_error")
};
foreach (var entry in transportErrors)
{
    var handler = new FixtureHandler(_ => throw new HttpRequestException(entry.Error, "synthetic transport error"));
    using var client = new NotionProjectClient(() => token, handler);
    var result = await client.GetAsync(CancellationToken.None);
    Equal(result.State, entry.Expected, "transport diagnostic");
    Equal(result.Project is null, true, "transport failure has no project data");
}
{
    var handler = new FixtureHandler(_ => throw new TaskCanceledException("synthetic request timeout"));
    using var client = new NotionProjectClient(() => token, handler);
    var result = await client.GetAsync(CancellationToken.None);
    Equal(result.State, "request_timeout", "native request timeout");
    Equal(result.Project is null, true, "timeout has no project data");
}
{
    var handler=new FixtureHandler(_=>throw new InvalidOperationException("must not call"));
    using var client=new NotionProjectClient(()=>null,handler);
    Equal((await client.GetAsync(CancellationToken.None)).State,"auth_required","missing credential");
    Equal(handler.Calls,0,"no call without credential");
}
{
    var writes=0;
    var handler=new FixtureHandler(_ =>
    {
        writes++;
        if(writes==2)throw new HttpRequestException("synthetic network unavailable");
        if(writes==3)return new HttpResponseMessage(HttpStatusCode.Unauthorized)
          {Content=new StringContent("""{"state":"auth_expired"}""",Encoding.UTF8,"application/json")};
        return new HttpResponseMessage(HttpStatusCode.OK)
          {Content=new StringContent(ValidPayload(),Encoding.UTF8,"application/json")};
    });
    using var client=new NotionProjectClient(()=>token,handler);
    var first=await client.GetAsync(CancellationToken.None);
    Equal(first.State,"ok","initial project");
    var offline=await client.GetAsync(CancellationToken.None);
    Equal(offline.State,"offline","offline distinct");
    Equal(offline.Project is null,true,"no stale data after network failure");
    var expired=await client.GetAsync(CancellationToken.None);
    Equal(expired.State,"auth_expired","expired distinct");
    Equal(expired.Project is null,true,"no stale data after expiry");
    var recovered=await client.GetAsync(CancellationToken.None);
    Equal(recovered.State,"ok","recovery after failure");
    Equal(recovered.Project is not null,true,"recovered response has data");
    Equal(handler.Calls,4,"one request per attempt");
}
using(var client=new NotionProjectClient(()=>throw new InvalidOperationException("synthetic credential unavailable")))
    Equal((await client.GetAsync(CancellationToken.None)).State,"auth_required","configured endpoint still fails closed when credential reader throws");
using(var client=new NotionProjectClient(()=>null))
    Equal((await client.GetAsync(CancellationToken.None)).State,"auth_required","configured default must not issue HTTP without credential");
#if LCARS_NOTION_PRODUCTION
{
    var provider = new RegisterFixture(_ => throw new InvalidOperationException("Must not call"));
    using var client = new NotionRegisterClient(() => null, provider);
    Equal((await client.ReadAsync(CancellationToken.None)).State, "not_configured", "register credential missing");
    Equal(provider.Calls, 0, "no HTTP request without a credential");
}
{
    var provider = new RegisterFixture(_ => throw new InvalidOperationException("Must not call"));
    using var client = new NotionRegisterClient(() => throw new UnauthorizedAccessException(), provider);
    Equal((await client.ReadAsync(CancellationToken.None)).State, "local_access_error", "register Windows access failed");
    Equal(provider.Calls, 0, "no HTTP request after local credential access failure");
}
foreach (var (failure, state) in new (Exception Failure, string State)[]
{
    (new HttpRequestException("synthetic transport exception"), "network_error"),
    (new TaskCanceledException("synthetic timeout"), "request_timeout")
})
{
    using var client = new NotionRegisterClient(() => token, new RegisterFixture(_ => throw failure));
    var result = await client.ReadAsync(CancellationToken.None);
    Equal(result.State, state, "register transport error has a diagnostic state");
    Equal(result.Data is null, true, "register transport error contains no project data");
}
{
    string Payload(DateTimeOffset t, string p) => """{"source":"notion","asOf":""" +
        System.Text.Json.JsonSerializer.Serialize(t) + ""","projects":""" + p + ""","debug":"ignored"}""";
    var good = """[["Synthetic","Live","0.6.22","0.6.23","Test",null]]""";
    var unsafeLink = """[["Synthetic","Live","0.6.22","0.6.23","Test","https://example.invalid/"]]""";
    var replies = new Queue<HttpResponseMessage>(new[] {
        new HttpResponseMessage(HttpStatusCode.OK) {Content=new StringContent(Payload(DateTimeOffset.UtcNow,good), Encoding.UTF8, "application/json")},
        new HttpResponseMessage(HttpStatusCode.Unauthorized),
        new HttpResponseMessage(HttpStatusCode.ServiceUnavailable),
        new HttpResponseMessage(HttpStatusCode.OK) {Content=new StringContent(Payload(DateTimeOffset.UtcNow.AddMinutes(-9),good), Encoding.UTF8, "application/json")},
        new HttpResponseMessage(HttpStatusCode.OK) {Content=new StringContent(Payload(DateTimeOffset.UtcNow,unsafeLink), Encoding.UTF8, "application/json")},
        new HttpResponseMessage(HttpStatusCode.OK) {Content=new StringContent(Payload(DateTimeOffset.UtcNow,good), Encoding.UTF8, "application/json")}
    });
    using var client = new NotionRegisterClient(() => token, new RegisterFixture(_ => replies.Dequeue()));
    var ok = await client.ReadAsync(CancellationToken.None);
    Equal(ok.State, "ok", "register accepts current structured rows");
    Equal(ok.Data!.Value.TryGetProperty("debug", out _), false, "upstream metadata not forwarded");
    var denied = await client.ReadAsync(CancellationToken.None);
    Equal(denied.State, "auth_required", "register scope rejected");
    Equal(denied.Data is null, true, "no old rows after denied registration");
    Equal((await client.ReadAsync(CancellationToken.None)).State, "source_unavailable", "register server unavailable");
    Equal((await client.ReadAsync(CancellationToken.None)).State, "invalid_response", "old register cannot show as current");
    Equal((await client.ReadAsync(CancellationToken.None)).State, "invalid_response", "wrong project URL denied by the native bridge");
    Equal((await client.ReadAsync(CancellationToken.None)).State, "ok", "register recovers after failure");
}
#endif
Console.WriteLine("PASS native synthetic contract tests (no real network and no private data).");

sealed class FixtureHandler(Func<HttpRequestMessage,HttpResponseMessage> action):HttpMessageHandler
{
    public int Calls {get;private set;}
    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request,CancellationToken ct)
    {
        Calls++;
        if(request.Method!=HttpMethod.Get||request.RequestUri?.AbsoluteUri!="https://fixture.invalid/v1/lcars-project"||
            request.Headers.Authorization?.Scheme!="Bearer")throw new InvalidOperationException("Unexpected fixture request");
        return Task.FromResult(action(request));
    }
}
#if LCARS_NOTION_PRODUCTION
sealed record BridgeReply(int Status,string Body);
sealed class RegisterFixture(Func<HttpRequestMessage,HttpResponseMessage> action):HttpMessageHandler
{
    public int Calls {get;private set;}
    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request,CancellationToken ct)
    {
        Calls++;
        if(request.Method!=HttpMethod.Get||request.RequestUri?.AbsoluteUri!="https://fixture.invalid/v1/lcars-register"||
            request.Headers.Authorization?.Scheme!="Bearer")throw new InvalidOperationException("Unexpected register fixture request");
        return Task.FromResult(action(request));
    }
}
#endif

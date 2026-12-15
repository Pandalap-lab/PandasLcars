using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace PandaLcarsTactical.Intelligence;

// Never derive the endpoint, identity, or token from WebView input.
internal sealed record ProjectSnapshot(string Title, string Status, string NextStep, string Source, string FetchedAt);
internal sealed record ProjectResult(string State, ProjectSnapshot? Project = null);
internal sealed class NotionProjectClient : IDisposable
{
    private const string Source = "https://app.notion.com/p/3f2846adf71081cd8da5cf82ce617922";
#if LCARS_NOTION_PRODUCTION
    // This dedicated endpoint was verified from the approved PandaSpeed account.
    private static readonly Uri ApprovedEndpoint = new Uri("https://pandas-lcars-notion-production.pandanuovo.workers.dev/v1/lcars-project");
#else
    private static readonly Uri? ApprovedEndpoint = new Uri("https://pandas-lcars-notion-staging.pandanuovo.workers.dev/v1/lcars-project");
#endif
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    private readonly HttpClient http;
    private readonly Uri? endpoint;
    private readonly SemaphoreSlim gate = new(1, 1);
    private readonly Func<string?> tokenReader;
    internal NotionProjectClient(Func<string?> tokenReader)
    {
        this.tokenReader=tokenReader;
        endpoint=ApprovedEndpoint;
        http=new HttpClient(new HttpClientHandler { AllowAutoRedirect=false, UseCookies=false }) {Timeout=TimeSpan.FromSeconds(15)};
    }
#if LCARS_PROJECT_TESTS
    // Compiled exclusively in the local native contract-test executable, not into LCARS.
    internal NotionProjectClient(Func<string?> tokenReader,HttpMessageHandler fixtureHandler)
    {
        this.tokenReader=tokenReader;
        endpoint=new Uri("https://fixture.invalid/v1/lcars-project");
        http=new HttpClient(fixtureHandler){Timeout=TimeSpan.FromSeconds(15)};
    }
#endif

    public static bool IsRequest(JsonElement message, out string? id)
    {
        id = null;
        if(message.ValueKind != JsonValueKind.Object) return false;
        var fields = message.EnumerateObject().ToArray();
        if(fields.Length != 2 || fields.Select(f=>f.Name).Distinct().Count()!=2 ||
           !message.TryGetProperty("type", out var kind) || kind.ValueKind!=JsonValueKind.String ||
           kind.GetString()!="notionProjectRead" || !message.TryGetProperty("id",out var request) ||
           request.ValueKind!=JsonValueKind.String) return false;
        id=request.GetString();
        return id is not null && Regex.IsMatch(id, @"\A[A-Za-z0-9_-]{1,64}\z");
    }

    public async Task<ProjectResult> GetAsync(CancellationToken lifetime)
    {
        if(endpoint is null || endpoint.Scheme!="https" ||
            endpoint.AbsolutePath!="/v1/lcars-project" || endpoint.Query.Length!=0 ||
            endpoint.Fragment.Length!=0 || endpoint.UserInfo.Length!=0) return new("not_configured");
        if(!await gate.WaitAsync(0,lifetime)) return new("busy");
        try
        {
            string? token;
            try {token=tokenReader();} catch {return new("auth_required");}
            if(token is null||!Regex.IsMatch(token,@"\A[A-Za-z0-9_-]{43}\z")) return new("auth_required");
            using var request=new HttpRequestMessage(HttpMethod.Get,endpoint);
            request.Headers.Authorization=new AuthenticationHeaderValue("Bearer",token);
            request.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
            // Never cache Notion content or log an upstream response or exception.
            using var timeout=CancellationTokenSource.CreateLinkedTokenSource(lifetime);
            timeout.CancelAfter(TimeSpan.FromSeconds(15));
            using var response=await http.SendAsync(request,HttpCompletionOption.ResponseHeadersRead,timeout.Token);
            if(response.StatusCode==HttpStatusCode.Forbidden) return new("forbidden");
            if(response.StatusCode!=HttpStatusCode.OK && response.StatusCode!=HttpStatusCode.Unauthorized && response.StatusCode!=HttpStatusCode.ServiceUnavailable)
                return new("unavailable");
            if(response.Content.Headers.ContentType?.MediaType!="application/json") return new("invalid_response");
            using var stream=await response.Content.ReadAsStreamAsync(timeout.Token);
            using var buffer=new MemoryStream();
            byte[] block=new byte[2048];
            for(;;){int length=await stream.ReadAsync(block.AsMemory(),timeout.Token); if(length==0) break;
                if(buffer.Length+length>16384)return new("invalid_response"); buffer.Write(block,0,length);}
            using var document=JsonDocument.Parse(buffer.ToArray());
            var root=document.RootElement;
            if(response.StatusCode==HttpStatusCode.ServiceUnavailable)
            {
                var state=root.ValueKind==JsonValueKind.Object&&root.TryGetProperty("state",out var ss)&&ss.ValueKind==JsonValueKind.String?ss.GetString():null;
                return new(state=="not_configured"?"not_configured":state=="rate_limited"?"unavailable":"unavailable");
            }
            if(response.StatusCode==HttpStatusCode.Unauthorized)
            {
                var state=root.ValueKind==JsonValueKind.Object&&root.TryGetProperty("state",out var s)&&s.ValueKind==JsonValueKind.String?s.GetString():null;
                return new(state=="auth_expired"?"auth_expired":state=="source_auth_required"?"source_auth_required":"auth_required");
            }
            if(root.ValueKind!=JsonValueKind.Object||root.EnumerateObject().Count()!=2||
                !root.TryGetProperty("state",out var st)||st.GetString()!="ok"||
                !root.TryGetProperty("project",out var p)||p.ValueKind!=JsonValueKind.Object) return new("invalid_response");
            var expected=new[]{"title","status","nextStep","source","fetchedAt"};
            if(p.EnumerateObject().Count()!=expected.Length||expected.Any(k=>!p.TryGetProperty(k,out var v)||v.ValueKind!=JsonValueKind.String))
                return new("invalid_response");
            var project=p.Deserialize<ProjectSnapshot>(Json);
            if(project is null||project.Title!="LCARS Dashboard"||project.Source!=Source||
                project.Status.Length>80||project.NextStep.Length>1200||
                !DateTimeOffset.TryParse(project.FetchedAt,out var fetched)||fetched>DateTimeOffset.UtcNow.AddMinutes(1)||
                fetched<DateTimeOffset.UtcNow.AddMinutes(-5))return new("invalid_response");
            return new("ok",project);
        }
        catch(OperationCanceledException) when(lifetime.IsCancellationRequested) {return new("cancelled");}
        catch(OperationCanceledException) {return new("request_timeout");}
        catch(HttpRequestException error)
        {
            return new(error.HttpRequestError switch
            {
                HttpRequestError.NameResolutionError => "dns_error",
                HttpRequestError.SecureConnectionError => "tls_error",
                HttpRequestError.ProxyTunnelError => "proxy_error",
                _ => "offline"
            });
        }
        catch(JsonException) {return new("invalid_response");}
        catch(InvalidOperationException) {return new("invalid_response");}
        finally {gate.Release();}
    }
    public void Dispose() {http.Dispose();}
}

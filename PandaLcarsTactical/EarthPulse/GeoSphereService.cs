using System.Globalization;
using System.Net;
using System.Text;

namespace PandaLcarsTactical.EarthPulse;

public sealed record GeoSphereSnapshot(string? Text, DateTimeOffset? FetchedAt, DateTimeOffset Start, DateTimeOffset End, string? Error);

// The official FDSN service has no browser CORS; fixed native HTTPS query only.
public sealed class GeoSphereService(HttpClient http, Func<DateTimeOffset>? clock = null)
{
    private readonly SemaphoreSlim gate = new(1,1);
    private readonly Func<DateTimeOffset> now = clock ?? (() => DateTimeOffset.UtcNow);
    private DateTimeOffset nextAttempt;
    private GeoSphereSnapshot? cached;
    public static string QueryUrl(DateTimeOffset start,DateTimeOffset end) => "https://geoweb.geosphere.at/fdsnws/event/1/query?starttime=" + start.UtcDateTime.ToString("yyyy-MM-ddTHH:mm:ss",CultureInfo.InvariantCulture) + "&endtime=" + end.UtcDateTime.ToString("yyyy-MM-ddTHH:mm:ss",CultureInfo.InvariantCulture) + "&format=text";
    public async Task<GeoSphereSnapshot> GetAsync(CancellationToken cancellationToken=default)
    {
        await gate.WaitAsync(cancellationToken).ConfigureAwait(false);
        try
        {
            var end=now();var start=end.AddHours(-24);
            if(end<nextAttempt && cached is not null)return cached;
            nextAttempt=end.AddMinutes(5);
            try
            {
                using var timeout=CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);timeout.CancelAfter(TimeSpan.FromSeconds(12));
                using var request=new HttpRequestMessage(HttpMethod.Get,QueryUrl(start,end));
                request.Headers.UserAgent.ParseAdd("PandasLcars/0.6.19 (+https://github.com/Pandalap-lab/PandasLcars)");
                request.Headers.Accept.ParseAdd("text/plain");
                using var response=await http.SendAsync(request,HttpCompletionOption.ResponseHeadersRead,timeout.Token).ConfigureAwait(false);
                if(response.StatusCode==HttpStatusCode.NoContent) return cached=new("",now(),start,end,null);
                response.EnsureSuccessStatusCode();
                const int limit=512*1024;
                if(response.Content.Headers.ContentLength is long size&&size>limit)throw new InvalidDataException("Response too large");
                await using var stream=await response.Content.ReadAsStreamAsync(timeout.Token).ConfigureAwait(false);
                using var buffer=new MemoryStream();byte[] chunk=new byte[16384];int count;
                while((count=await stream.ReadAsync(chunk,timeout.Token).ConfigureAwait(false))!=0){if(buffer.Length+count>limit)throw new InvalidDataException("Response too large");buffer.Write(chunk,0,count);}
                var text=Encoding.UTF8.GetString(buffer.ToArray());
                if(text.TrimStart().StartsWith('<'))throw new InvalidDataException("Unexpected response");
                return cached=new(text,now(),start,end,null);
            }
            catch(Exception ex) when(ex is HttpRequestException || ex is IOException || ex is InvalidDataException || ex is OperationCanceledException && !cancellationToken.IsCancellationRequested)
            {return cached=cached is null?new(null,null,start,end,"GeoSphere nicht erreichbar"):cached with { Error="GeoSphere nicht erreichbar · letzter Stand" };}
        }
        finally{gate.Release();}
    }
}

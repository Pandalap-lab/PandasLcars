using PandaLcarsTactical.EarthPulse;

namespace PandaLcarsTactical;

public sealed partial class MainWindow
{
    private GeoSphereService? geoSphereService;
    private async Task SendGeoSphereQuakesAsync()
    {
        try
        {
            var result=await (geoSphereService ??= new GeoSphereService(http)).GetAsync(lifetime.Token);
            Send(new {type="geoSphereQuakes",result.Text,result.FetchedAt,result.Start,result.End,result.Error});
        }
        catch(OperationCanceledException) when(closed) { }
        catch(Exception ex) when(ex is not OutOfMemoryException)
        { Send(new {type="geoSphereQuakes",text=(string?)null,error="GeoSphere nicht erreichbar"}); }
    }
}

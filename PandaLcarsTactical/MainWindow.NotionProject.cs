using System.Text.Json;
using PandaLcarsTactical.Intelligence;
namespace PandaLcarsTactical;

// Native-only Notion read, selected at build time, never from WebView configuration.
public sealed partial class MainWindow
{
#if LCARS_NOTION_PRODUCTION
    private readonly NotionProjectClient notionProject = new(ProductionNotionCredential.Read);
#else
    private readonly NotionProjectClient notionProject = new(StagingCredential.Read);
#endif
    private async Task SendNotionProjectAsync(JsonElement message, string source)
    {
        if(source != Origin + "/Web/index.html" || !NotionProjectClient.IsRequest(message,out var id)) return;
        ProjectResult result;
        try {result=await notionProject.GetAsync(lifetime.Token);}
        catch(OperationCanceledException) {return;}
        catch(ObjectDisposedException) when(closed) {return;}
        if(closed || lifetime.IsCancellationRequested || Dashboard.CoreWebView2?.Source != Origin + "/Web/index.html")return;
        Send(new {type="notionProjectResult",id,state=result.State,project=result.State=="ok"?result.Project:null});
    }
}

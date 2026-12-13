using System.Text.Json;
using PandaLcarsTactical.Intelligence;
namespace PandaLcarsTactical;

// PREPARED partial for the existing native window. Not installed or compiled.
// Add the explicit switch case described in INTEGRATION.md only after candidate recovery.
public sealed partial class MainWindow
{
    private readonly NotionProjectClient notionProject = new(StagingCredential.Read);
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

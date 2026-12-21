#if !LCARS_NOTIFY_STAGING
using PandaLcarsTactical.Notify;

namespace PandaLcarsTactical;

public sealed partial class MainWindow
{
    private readonly NotifyInboxClient notifyInboxClient = new();
    private bool notifyInboxBusy;

    private async Task HandleReadOnlyNotifyAsync(string source, string? id)
    {
        const string page = Origin + "/Web/index.html";
        if (source != page || Dashboard.CoreWebView2?.Source != page ||
            !Guid.TryParseExact(id, "D", out _)) return;
        if (notifyInboxBusy)
        {
            Send(new { type = "notifyInboxReadResult", id, state = "busy" });
            return;
        }
        notifyInboxBusy = true;
        try
        {
            var result = await notifyInboxClient.ReadAsync(lifetime.Token);
            if (!closed && Dashboard.CoreWebView2?.Source == page)
                Send(new { type = "notifyInboxReadResult", id, state = result.State, inbox = result.Inbox });
        }
        finally { notifyInboxBusy = false; }
    }
}
#endif

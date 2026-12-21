#if LCARS_NOTIFY_STAGING
using System.Net.Http;
using System.Security.Cryptography;
using System.Text.Json;
using PandaLcarsTactical.Notify;

namespace PandaLcarsTactical;

public sealed partial class MainWindow
{
    private readonly NotifyStagingClient notifyClient = new(NotifyStagingCredential.ForCurrentUser());
    private bool notifyBusy;

    private async Task HandleNotifyStagingAsync(string type, JsonElement message, string source, string? id)
    {
        const string page = Origin + "/Web/index.html";
        if (source != page || Dashboard.CoreWebView2?.Source != page || !Guid.TryParseExact(id, "D", out _)) return;
        if (notifyBusy)
        {
            Send(new { type = "notifyStagingResult", id, state = "busy" });
            return;
        }
        notifyBusy = true;
        NotifyResult result;
        try
        {
            result = type switch
            {
                "notifyStagingInbox" => await notifyClient.ReadAsync(lifetime.Token),
                "notifyStagingPair" when TryString(message, "code", out var code) &&
                    TryString(message, "name", out var name) &&
                    message.TryGetProperty("slot", out var slot) && slot.ValueKind == JsonValueKind.Number &&
                    slot.TryGetInt32(out var slotNumber) =>
                    await notifyClient.PairAsync(code, name, slotNumber, lifetime.Token),
                "notifyStagingRead" when TryReadIds(message, out var ids) =>
                    await notifyClient.ReadAsync(lifetime.Token, ids),
                _ => new("invalid")
            };
        }
        catch (OperationCanceledException) when (lifetime.IsCancellationRequested) { return; }
        catch (ObjectDisposedException) when (closed) { return; }
        catch (Exception ex) when (ex is HttpRequestException or OperationCanceledException or JsonException)
        {
            result = new("unavailable");
        }
        catch (Exception ex) when (ex is CryptographicException or IOException or UnauthorizedAccessException or FormatException)
        {
            result = new("credentialError");
        }
        finally { notifyBusy = false; }

        if (!closed && Dashboard.CoreWebView2?.Source == page)
            Send(new { type = "notifyStagingResult", id, state = result.State, inbox = result.Inbox });
    }

    private static bool TryString(JsonElement message, string key, out string value)
    {
        value = message.TryGetProperty(key, out var field) && field.ValueKind == JsonValueKind.String
            ? field.GetString() ?? "" : "";
        return value.Length > 0;
    }

    private static bool TryReadIds(JsonElement message, out long[] ids)
    {
        ids = [];
        if (!message.TryGetProperty("ids", out var field) || field.ValueKind != JsonValueKind.Array ||
            field.GetArrayLength() is < 1 or > 200) return false;
        ids = new long[field.GetArrayLength()];
        int index = 0;
        foreach (var item in field.EnumerateArray())
        {
            if (item.ValueKind != JsonValueKind.Number || !item.TryGetInt64(out long id) ||
                id is < 1 or > 9_007_199_254_740_991L) return false;
            ids[index++] = id;
        }
        return true;
    }
}
#endif

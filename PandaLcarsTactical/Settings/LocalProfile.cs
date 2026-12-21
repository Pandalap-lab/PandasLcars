namespace PandaLcarsTactical.Settings;

internal static class LocalProfile
{
#if LCARS_NOTIFY_STAGING
    internal const string Name = "PandaLcars0623ProjectTest";
#else
    internal const string Name = "PandaLcarsTactical";
#endif
}
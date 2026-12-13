using Microsoft.UI.Xaml;

namespace PandaLcarsTactical;

public partial class App : Application
{
    private Window? window;
    public App() => InitializeComponent();
    protected override void OnLaunched(LaunchActivatedEventArgs args)
    {
#if LCARS_PRIVATE_ACCEPTANCE_BUILD
        // Prevent even the portable test app from opening normal profile data.
        if (!string.Equals(Environment.UserName, "LCARS-Test", StringComparison.OrdinalIgnoreCase))
        {
            Exit();
            return;
        }
#endif
        window = new MainWindow();
        window.Activate();
    }
}

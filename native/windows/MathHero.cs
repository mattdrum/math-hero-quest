using System;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("Math Hero Quest")]
[assembly: AssemblyCompany("mattdrum")]
[assembly: AssemblyProduct("Math Hero Quest")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.0")]

namespace MathHeroQuest {
    sealed class GameWindow : Form {
        const string Host = "math-hero-quest.example";
        const string Home = "https://" + Host + "/index.html";
        readonly WebView2 browser = new WebView2();
        readonly bool check;
        FormWindowState previous;
        readonly Timer timeout = new Timer { Interval = 30000 };

        [STAThread]
        static int Main(string[] args) {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            bool test = args.Length == 1 && args[0] == "--smoke-test";
            if (test) Environment.ExitCode = 1;
            using (var window = new GameWindow(test)) Application.Run(window);
            return Environment.ExitCode;
        }

        GameWindow(bool test) {
            check = test;
            Text = "Math Hero Quest";
            Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            BackColor = Color.FromArgb(13, 17, 36);
            StartPosition = FormStartPosition.CenterScreen;
            MinimumSize = new Size(520, 360);
            ClientSize = new Size(1152, 680);
            browser.Dock = DockStyle.Fill;
            browser.DefaultBackgroundColor = BackColor;
            Controls.Add(browser);
            if (check) {
                ShowInTaskbar = false;
                Opacity = 0;
                timeout.Tick += delegate { Close(); };
                timeout.Start();
            }
            Shown += StartGame;
            FormClosed += delegate { timeout.Dispose(); };
        }

        async void StartGame(object sender, EventArgs args) {
            try {
                string data = check ? Path.Combine(Path.GetTempPath(), "MH-Check-" + Guid.NewGuid())
                    : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                                   "Math Hero Quest", "Profile");
                var env = await CoreWebView2Environment.CreateAsync(null, data);
                await browser.EnsureCoreWebView2Async(env);
                var web = browser.CoreWebView2;
                web.Settings.AreDefaultContextMenusEnabled = false;
                web.Settings.AreDevToolsEnabled = false;
                web.Settings.IsZoomControlEnabled = false;
                web.Settings.IsStatusBarEnabled = false;
                web.Settings.AreHostObjectsAllowed = false;
                web.Settings.IsWebMessageEnabled = false;
                web.SetVirtualHostNameToFolderMapping(Host,
                    Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "game"),
                    CoreWebView2HostResourceAccessKind.Deny);
                web.NavigationStarting += (s, e) => { if (e.Uri != Home) e.Cancel = true; };
                web.NewWindowRequested += (s, e) => { e.Handled = true; };
                web.PermissionRequested += (s, e) => { e.State = CoreWebView2PermissionState.Deny; };
                browser.KeyDown += (s, e) => {
                    if (e.KeyCode != Keys.F11) return;
                    e.Handled = true;
                    if (FormBorderStyle == FormBorderStyle.None) {
                        FormBorderStyle = FormBorderStyle.Sizable;
                        WindowState = previous;
                    } else {
                        previous = WindowState;
                        WindowState = FormWindowState.Normal;
                        FormBorderStyle = FormBorderStyle.None;
                        WindowState = FormWindowState.Maximized;
                    }
                };
                web.NavigationCompleted += async (s, e) => {
                    if (!e.IsSuccess) { Fail("The game could not load. Please repair the installation."); return; }
                    browser.Focus();
                    if (!check) return;
                    try {
                        await web.ExecuteScriptAsync("document.querySelector('#start').click()");
                        await System.Threading.Tasks.Task.Delay(700);
                        string ok = await web.ExecuteScriptAsync(
                            "window.MathHero.G.mode === 'play' && MH.Levels.validate().length === 0 && MH.Levels.WORLDS.length === 5");
                        Environment.ExitCode = ok == "true" ? 0 : 2;
                    } catch { Environment.ExitCode = 3; }
                    Close();
                };
                web.Navigate(Home);
            } catch (WebView2RuntimeNotFoundException) {
                Fail("Math Hero Quest needs the Microsoft Edge WebView2 Runtime. Install it from Microsoft and reopen the game.\n\nhttps://developer.microsoft.com/microsoft-edge/webview2/");
            } catch (Exception ex) { Fail(ex.Message); }
        }

        void Fail(string message) {
            if (!check) MessageBox.Show(message, "Math Hero Quest", MessageBoxButtons.OK, MessageBoxIcon.Error);
            Environment.ExitCode = 4;
            Close();
        }
    }
}

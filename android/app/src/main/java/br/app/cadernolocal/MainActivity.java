package br.app.cadernolocal;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.CookieManager;
import android.webkit.ServiceWorkerController;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;
import java.io.IOException;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.atomic.AtomicBoolean;

public final class MainActivity extends Activity {
    private static final int SHELL_COLOR = Color.rgb(240, 238, 251);
    private static final String HOST = "appassets.androidplatform.net";
    private static final String ASSET_PATH = "/assets/";
    private static final String HOME_PAGE = "https://" + HOST + ASSET_PATH + "index.html";
    private static final String ACCOUNT_WAS_VISIBLE = "caderno_account_was_visible";
    private static final int REMINDER_PERMISSION_REQUEST = 61;
    private static final String REMINDERS_OPEN = "document.dispatchEvent(new Event('caderno-reminders-open'))";
    private static final String REMINDERS_STATUS = "document.dispatchEvent(new Event('caderno-reminders-status'))";
    private static final String NEWS_CHANGED = "document.dispatchEvent(new Event('caderno-news-changed'))";
    private static final String ISLAND_ACTION = "document.dispatchEvent(new Event('caderno-island-action'))";
    private static final String LOCAL_CSP = "default-src 'self'; img-src 'self' data: blob:; "
            + "media-src 'self' data: blob:; manifest-src 'self'; "
            + "style-src 'self'; script-src 'self'; connect-src 'none'; object-src 'none'; "
            + "worker-src 'none'; frame-src 'none'; frame-ancestors 'none'; "
            + "base-uri 'none'; form-action 'none'";
    private static final String BACK_IN_PAGE = """
            (() => {
              if (typeof window.cadernoBack === 'function') return Boolean(window.cadernoBack());
              const dialog = document.querySelector('dialog[open]');
              if (dialog) {
                dialog.close();
                return true;
              }
              const active = document.querySelector('[data-view][aria-current="page"]');
              if (!active || active.dataset.view === 'today') return false;
              const home = document.querySelector('[data-view="today"]');
              if (!home) return false;
              home.click();
              return true;
            })()
            """;

    private WebView webView;
    private WebView accountWebView;
    private FrameLayout rootLayout;
    private final AndroidAccountLinks accountLinks = new AndroidAccountLinks(BuildConfig.CADERNO_ACCOUNT_ORIGIN);
    private BackupDocuments backupDocuments;
    private LocalAttachments localAttachments;
    private NewsRepository news;
    private final Runnable newsListener = () -> runOnUiThread(this::notifyNewsChanged);
    private final Runnable islandListener = () -> runOnUiThread(this::notifyIslandAction);
    private final AtomicBoolean openReminders = new AtomicBoolean();

    @Override
    @SuppressWarnings("deprecation") // Android 11–14 still use the window bar colors.
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        readReminderIntent(getIntent());
        readIslandIntent(getIntent());
        backupDocuments = new BackupDocuments(this, savedInstanceState);
        localAttachments = new LocalAttachments(this, () -> emitReminderEvent(
                "document.dispatchEvent(new Event('caderno-file-selected'))"));
        news = NewsRepository.get(this);
        news.addListener(newsListener);
        LiveIslandNotifier.setListener(islandListener);
        webView = new WebView(this);
        FrameLayout root = new FrameLayout(this);
        rootLayout = root;
        root.setBackgroundColor(SHELL_COLOR);
        root.addView(webView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            getWindow().setStatusBarColor(Color.TRANSPARENT);
            getWindow().setNavigationBarColor(Color.TRANSPARENT);
            root.setOnApplyWindowInsetsListener((view, insets) -> {
                Insets safe = insets.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(safe.left, safe.top, safe.right, safe.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(root);
        if (Build.VERSION.SDK_INT >= 30 && getWindow().getInsetsController() != null) {
            int lightBars = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                    | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            getWindow().getInsetsController().setSystemBarsAppearance(lightBars, lightBars);
        }
        configureWebView();
        ReminderScheduler.prepareChannel(this);
        LiveIslandNotifier.prepareChannel(this);
        webView.loadUrl(HOME_PAGE);
        if (!readAccountIntent(getIntent()) && !readDriveReturn(getIntent()) && !openReminders.get() && savedInstanceState != null
                && savedInstanceState.getBoolean(ACCOUNT_WAS_VISIBLE)) openAccount();
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::handleBack);
        }
    }

    @SuppressWarnings("deprecation")
    @SuppressLint("SetJavaScriptEnabled") // Each WebView is isolated and serves one allowlisted origin.
    private static void configureRestrictedSettings(WebView view) {
        WebSettings settings = view.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setGeolocationEnabled(false);
        settings.setSupportMultipleWindows(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
    }

    private void configureWebView() {
        configureRestrictedSettings(webView);
        ServiceWorkerController.getInstance().getServiceWorkerWebSettings().setBlockNetworkLoads(true);
        webView.setBackgroundColor(SHELL_COLOR);
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !HOME_PAGE.equals(request.getUrl().toString());
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(
                    WebView view, WebResourceRequest request) {
                return openLocalAsset(request);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                if (!HOME_PAGE.equals(url)) return;
                notifyReminderStatus();
                notifyNewsChanged();
                notifyIslandAction();
                if (openReminders.get()) emitReminderEvent(REMINDERS_OPEN);
            }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                             FileChooserParams params) {
                String[] types = params.getAcceptTypes();
                boolean photo = Arrays.stream(types).anyMatch(type -> type.startsWith("image/"));
                boolean statement = Arrays.stream(types)
                        .anyMatch(type -> "text/csv".equalsIgnoreCase(type)
                                || ".csv".equalsIgnoreCase(type)
                                || ".ofx".equalsIgnoreCase(type)
                                || "application/x-ofx".equalsIgnoreCase(type));
                BackupDocuments.Selection selection = photo ? BackupDocuments.Selection.IMAGE
                        : statement ? BackupDocuments.Selection.STATEMENT : BackupDocuments.Selection.BACKUP;
                backupDocuments.chooseImport(callback, selection);
                return true;
            }
        });
        webView.addJavascriptInterface(new BackupBridge(), "CadernoAndroid");
        webView.addJavascriptInterface(new ReminderBridge(), "CadernoAndroidReminders");
        webView.addJavascriptInterface(new NewsBridge(), "CadernoAndroidNews");
        webView.addJavascriptInterface(new AttachmentsBridge(), "CadernoAndroidFiles");
        webView.addJavascriptInterface(new IslandBridge(), "CadernoAndroidIsland");
        if (accountLinks.isAvailable()) webView.addJavascriptInterface(new AccountBridge(), "CadernoAndroidAccount");
    }

    private void createAccountWebView() {
        accountWebView = new WebView(this);
        configureRestrictedSettings(accountWebView);
        WebSettings settings = accountWebView.getSettings();
        settings.setUserAgentString(settings.getUserAgentString() + " CadernoLocalAndroid");
        CookieManager.getInstance().setAcceptThirdPartyCookies(accountWebView, false);
        accountWebView.setBackgroundColor(SHELL_COLOR);
        accountWebView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                String address = url.toString();
                if (!request.isForMainFrame()) return !accountLinks.isAccountUrl(address);
                if ("GET".equals(request.getMethod()) && accountLinks.isLocalExit(address)) {
                    showLocalMode();
                    return true;
                }
                if ("GET".equals(request.getMethod()) && accountLinks.isBrowserStart(address)) {
                    // Persist the initiating WebView's binding cookie before switching activities.
                    CookieManager.getInstance().flush();
                    openExternalBrowser(url);
                    return true;
                }
                if ("GET".equals(request.getMethod()) && accountLinks.isDriveBrowserStart(address)) {
                    // Google blocks its consent screen inside WebViews, so Drive access opens in the browser.
                    openExternalBrowser(url);
                    return true;
                }
                if (accountLinks.isAccountUrl(address)) return false;
                if (request.hasGesture() && ("https".equals(url.getScheme()) || "http".equals(url.getScheme()))) {
                    openExternalBrowser(url);
                }
                return true;
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                String resource = request.getUrl().toString();
                if (accountLinks.isAccountUrl(resource) || AndroidAccountLinks.isDriveResource(resource)) return null;
                return new WebResourceResponse("text/plain", "UTF-8", 403,
                        "Forbidden", Collections.emptyMap(), null);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                if (accountLinks.isAccountUrl(url)) notifyIslandAction();
            }
        });
        accountWebView.addJavascriptInterface(new IslandBridge(), "CadernoAndroidIsland");
        rootLayout.addView(accountWebView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
    }

    private void openExternalBrowser(Uri url) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, url).addCategory(Intent.CATEGORY_BROWSABLE));
        } catch (ActivityNotFoundException | SecurityException unavailable) {
            Toast.makeText(this, R.string.auth_browser_unavailable, Toast.LENGTH_SHORT).show();
        }
    }

    private void openAccount() {
        if (!accountLinks.isAvailable() || isDestroyed() || isFinishing()) return;
        if (accountWebView == null) {
            createAccountWebView();
            accountWebView.loadUrl(accountLinks.loginUrl());
        }
        showAccountMode();
    }

    private void showAccountMode() {
        webView.setVisibility(View.GONE);
        accountWebView.setVisibility(View.VISIBLE);
    }

    private void showLocalMode() {
        if (accountWebView != null) accountWebView.setVisibility(View.GONE);
        webView.setVisibility(View.VISIBLE);
    }

    private boolean accountIsVisible() {
        return accountWebView != null && accountWebView.getVisibility() == View.VISIBLE;
    }

    private boolean readAccountIntent(Intent intent) {
        if (intent == null || !Intent.ACTION_VIEW.equals(intent.getAction())) return false;
        String finish = accountLinks.finishUrl(intent.getDataString());
        if (finish == null) return false;
        intent.setData(null);
        intent.setAction(null);
        if (accountWebView == null) createAccountWebView();
        showAccountMode();
        accountWebView.loadUrl(finish);
        return true;
    }

    @Override
    protected void onResume() {
        super.onResume();
        refreshReminderStatus();
        NewsRefreshService.schedule(this);
        news.refresh(false, null, null);
        notifyNewsChanged();
        notifyIslandAction();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (readDriveReturn(intent)) return;
        if (readAccountIntent(intent)) return;
        readIslandIntent(intent);
        readReminderIntent(intent);
        if (openReminders.get()) {
            showLocalMode();
            emitReminderEvent(REMINDERS_OPEN);
        }
    }

    /** The Drive consent ends in the browser; the signed-in account view claims the one-time grant. */
    private boolean readDriveReturn(Intent intent) {
        if (intent == null || !Intent.ACTION_VIEW.equals(intent.getAction())) return false;
        String finish = accountLinks.driveFinishUrl(intent.getDataString());
        if (finish == null) return false;
        intent.setData(null);
        intent.setAction(null);
        if (accountWebView == null) createAccountWebView();
        showAccountMode();
        accountWebView.loadUrl(finish);
        return true;
    }

    private void readReminderIntent(Intent intent) {
        if (intent != null && ReminderScheduler.ACTION_OPEN.equals(intent.getAction())) {
            openReminders.set(true);
            intent.setAction(null);
        }
    }

    private void readIslandIntent(Intent intent) {
        if (intent != null && LiveIslandNotifier.ACTION_ISLAND.equals(intent.getAction())) {
            String command = intent.getStringExtra(LiveIslandNotifier.EXTRA_COMMAND);
            LiveIslandNotifier.enqueueAction(getApplicationContext(), command);
            intent.setAction(null);
        }
    }

    private void refreshReminderStatus() {
        Context application = getApplicationContext();
        ReminderScheduler.runAsync(() -> {
            ReminderScheduler.refresh(application);
            runOnUiThread(this::notifyReminderStatus);
        });
    }

    private void notifyReminderStatus() {
        emitReminderEvent(REMINDERS_STATUS);
    }

    private void notifyNewsChanged() {
        if (!isDestroyed() && !isFinishing() && webView != null && HOME_PAGE.equals(webView.getUrl())) {
            webView.evaluateJavascript(NEWS_CHANGED, null);
        }
    }

    private void notifyIslandAction() {
        if (isDestroyed() || isFinishing()) return;
        if (webView != null && HOME_PAGE.equals(webView.getUrl())) {
            webView.evaluateJavascript(ISLAND_ACTION, null);
        }
        if (accountWebView != null && accountLinks.isAccountUrl(accountWebView.getUrl())) {
            accountWebView.evaluateJavascript(ISLAND_ACTION, null);
        }
    }

    private void emitReminderEvent(String javascript) {
        if (!isDestroyed() && !isFinishing() && webView != null) {
            webView.evaluateJavascript(javascript, null);
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions,
                                           int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode != REMINDER_PERMISSION_REQUEST) return;
        if (Build.VERSION.SDK_INT >= 33 && grantResults.length > 0) {
            boolean blocked = grantResults[0] != PackageManager.PERMISSION_GRANTED
                    && !shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS);
            reminderSettings().edit().putBoolean("permission_blocked", blocked).apply();
        }
        refreshReminderStatus();
    }

    private SharedPreferences reminderSettings() {
        return getSharedPreferences("reminder_ui", MODE_PRIVATE);
    }

    private void requestReminderNotifications() {
        requestNotificationsForChannel(ReminderScheduler.CHANNEL_ID, ReminderScheduler.notificationsAllowed(this));
    }

    private void requestIslandNotifications() {
        requestNotificationsForChannel(LiveIslandNotifier.CHANNEL_ID, LiveIslandNotifier.notificationsAllowed(this));
    }

    private void requestNotificationsForChannel(String channelId, boolean allowed) {
        if (allowed) return;
        if (Build.VERSION.SDK_INT >= 33
                && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED
                && !reminderSettings().getBoolean("permission_blocked", false)) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},
                    REMINDER_PERMISSION_REQUEST);
            return;
        }
        boolean appNotificationsOn = getSystemService(android.app.NotificationManager.class)
                .areNotificationsEnabled();
        Intent settings = new Intent(appNotificationsOn ? Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS
                : Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                .putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
        if (appNotificationsOn) settings.putExtra(Settings.EXTRA_CHANNEL_ID, channelId);
        openReminderSettings(settings);
    }

    private void openReminderSettings(Intent intent) {
        try {
            startActivity(intent);
        } catch (ActivityNotFoundException | SecurityException error) {
            Toast.makeText(this, R.string.reminder_settings_unavailable, Toast.LENGTH_SHORT).show();
        }
    }

    private WebResourceResponse openLocalAsset(WebResourceRequest request) {
        Uri url = request.getUrl();
        String path = url.getPath();
        if ("GET".equals(request.getMethod()) && "https".equals(url.getScheme())
                && HOST.equals(url.getAuthority()) && path != null && path.startsWith(ASSET_PATH)) {
            String name = path.substring(ASSET_PATH.length());
            int extension = name.lastIndexOf('.');
            if (extension > 0 && name.matches("(?:fonts/)?[a-zA-Z0-9][a-zA-Z0-9._-]*")) {
                String type = switch (name.substring(extension + 1)) {
                    case "html" -> "text/html";
                    case "css" -> "text/css";
                    case "js" -> "text/javascript";
                    case "svg" -> "image/svg+xml";
                    case "png" -> "image/png";
                    case "webmanifest" -> "application/manifest+json";
                    case "woff2" -> "font/woff2";
                    default -> null;
                };
                if (type != null) {
                    try {
                        String encoding = "font/woff2".equals(type) ? null : "UTF-8";
                        Map<String, String> headers = new HashMap<>();
                        headers.put("X-Content-Type-Options", "nosniff");
                        if (type.equals("text/html")) headers.put("Content-Security-Policy", LOCAL_CSP);
                        return new WebResourceResponse(type, encoding, 200, "OK", headers,
                                getAssets().open(name));
                    } catch (IOException e) {
                        // A missing packaged asset never falls back to the network.
                    }
                }
            }
        }
        return new WebResourceResponse("text/plain", "UTF-8", 404,
                "Not Found", Collections.emptyMap(), null);
    }

    private void handleBack() {
        boolean fromAccount = accountIsVisible();
        WebView active = fromAccount ? accountWebView : webView;
        active.evaluateJavascript(BACK_IN_PAGE, handled -> {
            if ("true".equals(handled) || isFinishing() || isDestroyed() || fromAccount != accountIsVisible()) return;
            if (fromAccount) showLocalMode();
            else finish();
        });
    }

    @Override
    @SuppressWarnings("deprecation")
    @SuppressLint("GestureBackNavigation") // API 33 and later use the dispatcher in onCreate.
    public void onBackPressed() {
        handleBack();
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        outState.putBoolean(ACCOUNT_WAS_VISIBLE, accountIsVisible());
        backupDocuments.saveInstanceState(outState);
    }

    @Override
    @SuppressWarnings("deprecation")
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == LocalAttachments.REQUEST) {
            localAttachments.accept(resultCode, data);
        } else {
            backupDocuments.handleResult(requestCode, resultCode, data);
        }
    }

    @Override
    protected void onDestroy() {
        news.removeListener(newsListener);
        LiveIslandNotifier.setListener(null);
        backupDocuments.close();
        webView.removeJavascriptInterface("CadernoAndroid");
        webView.removeJavascriptInterface("CadernoAndroidReminders");
        webView.removeJavascriptInterface("CadernoAndroidNews");
        webView.removeJavascriptInterface("CadernoAndroidFiles");
        webView.removeJavascriptInterface("CadernoAndroidIsland");
        webView.removeJavascriptInterface("CadernoAndroidAccount");
        rootLayout.removeView(webView);
        webView.destroy();
        if (accountWebView != null) {
            accountWebView.removeJavascriptInterface("CadernoAndroidIsland");
            rootLayout.removeView(accountWebView);
            accountWebView.destroy();
        }
        super.onDestroy();
    }

    private final class AccountBridge {
        @JavascriptInterface
        public boolean isAvailable() {
            return accountLinks.isAvailable();
        }

        @JavascriptInterface
        public void openAccount() {
            runOnUiThread(MainActivity.this::openAccount);
        }
    }

    private final class BackupBridge {
        @JavascriptInterface
        public void saveBackup(String json) {
            runOnUiThread(() -> {
                if (!isDestroyed() && !isFinishing()) {
                    backupDocuments.chooseExport(json);
                }
            });
        }
    }

    private final class ReminderBridge {
        @JavascriptInterface
        public String getStatus() {
            return ReminderScheduler.getStatus(getApplicationContext());
        }

        @JavascriptInterface
        public String replaceReminders(String payload) {
            return ReminderScheduler.replace(getApplicationContext(), payload);
        }

        @JavascriptInterface
        public void requestNotifications() {
            runOnUiThread(() -> {
                if (!isDestroyed() && !isFinishing()) requestReminderNotifications();
            });
        }

        @JavascriptInterface
        public void openExactAlarmSettings() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= 31 && !isDestroyed() && !isFinishing()
                        && !ReminderScheduler.exactAllowed(MainActivity.this)) {
                    openReminderSettings(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
                            Uri.fromParts("package", getPackageName(), null)));
                }
            });
        }

        @JavascriptInterface
        public boolean consumeOpenReminders() {
            return openReminders.getAndSet(false);
        }
    }

    private final class NewsBridge {
        @JavascriptInterface
        public String getSnapshot() {
            return news.getSnapshot();
        }

        @JavascriptInterface
        public void refresh(boolean force) {
            news.refresh(force, null, null);
        }

        @JavascriptInterface
        public boolean openArticle(String url) {
            if (!news.isCachedArticle(url)) return false;
            Intent link = new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addCategory(Intent.CATEGORY_BROWSABLE);
            runOnUiThread(() -> {
                if (isFinishing() || isDestroyed()) return;
                try {
                    startActivity(link);
                } catch (ActivityNotFoundException | SecurityException unavailable) {
                    Toast.makeText(MainActivity.this, R.string.news_link_unavailable,
                            Toast.LENGTH_SHORT).show();
                }
            });
            return true;
        }
    }

    private final class AttachmentsBridge {
        @JavascriptInterface
        public void choose() {
            runOnUiThread(() -> {
                if (!isDestroyed() && !isFinishing()) localAttachments.choose();
            });
        }

        @JavascriptInterface
        public String getPending() {
            return localAttachments.pending();
        }

        @JavascriptInterface
        public void complete(String id, boolean saved) {
            runOnUiThread(() -> localAttachments.complete(id, saved));
        }

        @JavascriptInterface
        public void open(String id) {
            runOnUiThread(() -> {
                if (!isDestroyed() && !isFinishing()) localAttachments.open(id);
            });
        }

        @JavascriptInterface
        public void remove(String id) {
            runOnUiThread(() -> localAttachments.remove(id));
        }
    }

    private final class IslandBridge {
        @JavascriptInterface
        public String getStatus() {
            return LiveIslandNotifier.getStatus(getApplicationContext());
        }

        @JavascriptInterface
        public String sync(String payload) {
            return LiveIslandNotifier.sync(getApplicationContext(), payload);
        }

        @JavascriptInterface
        public void clear() {
            LiveIslandNotifier.cancel(getApplicationContext());
        }

        @JavascriptInterface
        public String consumeActions() {
            return LiveIslandNotifier.consumeActions(getApplicationContext());
        }

        @JavascriptInterface
        public void requestNotifications() {
            runOnUiThread(() -> {
                if (!isDestroyed() && !isFinishing()) requestIslandNotifications();
            });
        }
    }
}

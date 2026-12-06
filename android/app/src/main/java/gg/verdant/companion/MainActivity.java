package gg.verdant.companion;

import android.app.Activity;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.wifi.WifiInfo;
import android.net.wifi.WifiManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.text.InputType;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.net.HttpURLConnection;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.URL;
import java.util.Collections;
import java.util.Enumeration;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

public class MainActivity extends Activity {

    private static final String PREFS_NAME = "verdant_companion_prefs";
    private static final String KEY_HOST = "pc_host";
    private static final String KEY_PORT = "pc_port";
    private static final String DEFAULT_PORT = "3847";

    // Material Design 3 — Lush Botanical Dark Tokens
    private static final int COLOR_SURFACE = Color.parseColor("#0E1511");
    private static final int COLOR_SURFACE_CONTAINER = Color.parseColor("#1A221D");
    private static final int COLOR_SURFACE_HIGH = Color.parseColor("#242C27");
    private static final int COLOR_PRIMARY = Color.parseColor("#7EDA9E");
    private static final int COLOR_ON_PRIMARY = Color.parseColor("#00391D");
    private static final int COLOR_PRIMARY_CONTAINER = Color.parseColor("#00522C");
    private static final int COLOR_ON_PRIMARY_CONTAINER = Color.parseColor("#9AF7B9");
    private static final int COLOR_SECONDARY_CONTAINER = Color.parseColor("#374B3D");
    private static final int COLOR_ON_SECONDARY_CONTAINER = Color.parseColor("#D1E8D5");
    private static final int COLOR_ON_SURFACE = Color.parseColor("#DDE5DE");
    private static final int COLOR_ON_SURFACE_VARIANT = Color.parseColor("#BFC9C0");
    private static final int COLOR_OUTLINE_VARIANT = Color.parseColor("#404942");
    private static final int COLOR_TERTIARY = Color.parseColor("#D8C58D");
    private static final int COLOR_ERROR = Color.parseColor("#FFB4AB");

    private FrameLayout rootLayout;
    private LinearLayout webContainer;
    private ScrollView setupContainer;
    private WebView webView;
    private EditText ipInput;
    private EditText portInput;
    private TextView statusLabel;
    private Button scanButton;
    private Button awakeChip;

    private SharedPreferences prefs;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private boolean keepScreenAwake = true;
    private final AtomicBoolean scanning = new AtomicBoolean(false);

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Keep phone screen awake natively during matches (no browser HTTPS WakeLock limit)
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().setStatusBarColor(COLOR_SURFACE);
        getWindow().setNavigationBarColor(COLOR_SURFACE);

        prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);

        rootLayout = new FrameLayout(this);
        rootLayout.setBackgroundColor(COLOR_SURFACE);

        buildWebContainer();
        buildSetupContainer();

        rootLayout.addView(webContainer);
        rootLayout.addView(setupContainer);
        setContentView(rootLayout);

        String savedHost = prefs.getString(KEY_HOST, "");
        String savedPort = prefs.getString(KEY_PORT, DEFAULT_PORT);
        ipInput.setText(savedHost);
        portInput.setText(savedPort);

        if (!savedHost.isEmpty()) {
            connectToPc(savedHost, savedPort);
        } else {
            showSetupView("Open Verdant.gg on your PC, then tap Auto-Find PC or enter its LAN IP.");
        }
    }

    private int dp(int value) {
        return Math.round(TypedValue.applyDimension(
                TypedValue.COMPLEX_UNIT_DIP, value, getResources().getDisplayMetrics()));
    }

    private GradientDrawable roundedBg(int fillColor, int radiusDp, int strokeColor, int strokeDp) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(fillColor);
        d.setCornerRadius(dp(radiusDp));
        if (strokeDp > 0) {
            d.setStroke(dp(strokeDp), strokeColor);
        }
        return d;
    }

    private void buildWebContainer() {
        webContainer = new LinearLayout(this);
        webContainer.setOrientation(LinearLayout.VERTICAL);
        webContainer.setBackgroundColor(COLOR_SURFACE);
        webContainer.setVisibility(View.GONE);

        // Compact native M3 top control bar above WebView
        LinearLayout topBar = new LinearLayout(this);
        topBar.setOrientation(LinearLayout.HORIZONTAL);
        topBar.setGravity(Gravity.CENTER_VERTICAL);
        topBar.setBackgroundColor(COLOR_SURFACE_CONTAINER);
        topBar.setPadding(dp(12), dp(8), dp(12), dp(8));

        ImageView topLogo = new ImageView(this);
        topLogo.setImageResource(R.drawable.verdant_logo);
        topLogo.setScaleType(ImageView.ScaleType.FIT_CENTER);
        LinearLayout.LayoutParams topLogoLp = new LinearLayout.LayoutParams(dp(24), dp(24));
        topLogoLp.rightMargin = dp(8);
        topBar.addView(topLogo, topLogoLp);

        TextView brand = new TextView(this);
        brand.setText("Verdant.gg LAN");
        brand.setTextColor(COLOR_PRIMARY);
        brand.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        brand.setTypeface(Typeface.DEFAULT_BOLD);
        LinearLayout.LayoutParams brandLp = new LinearLayout.LayoutParams(
                0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
        topBar.addView(brand, brandLp);

        awakeChip = new Button(this);
        awakeChip.setAllCaps(false);
        awakeChip.setText("Awake: ON");
        awakeChip.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        awakeChip.setTextColor(COLOR_ON_PRIMARY);
        awakeChip.setBackground(roundedBg(COLOR_PRIMARY, 99, 0, 0));
        awakeChip.setPadding(dp(12), dp(4), dp(12), dp(4));
        awakeChip.setMinHeight(0);
        awakeChip.setMinimumHeight(0);
        awakeChip.setOnClickListener(v -> toggleScreenAwake());
        LinearLayout.LayoutParams awakeLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, dp(30));
        awakeLp.rightMargin = dp(8);
        topBar.addView(awakeChip, awakeLp);

        Button changePcBtn = new Button(this);
        changePcBtn.setAllCaps(false);
        changePcBtn.setText("PC IP");
        changePcBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        changePcBtn.setTextColor(COLOR_ON_SECONDARY_CONTAINER);
        changePcBtn.setBackground(roundedBg(COLOR_SECONDARY_CONTAINER, 99, COLOR_OUTLINE_VARIANT, 1));
        changePcBtn.setPadding(dp(12), dp(4), dp(12), dp(4));
        changePcBtn.setMinHeight(0);
        changePcBtn.setMinimumHeight(0);
        changePcBtn.setOnClickListener(v ->
                showSetupView("Update your PC LAN IP or tap Auto-Find PC."));
        LinearLayout.LayoutParams btnLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, dp(30));
        topBar.addView(changePcBtn, btnLp);

        webView = new WebView(this);
        webView.setBackgroundColor(COLOR_SURFACE);
        WebSettings ws = webView.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setDatabaseEnabled(true);
        ws.setAllowFileAccess(true);
        ws.setCacheMode(WebSettings.LOAD_DEFAULT);

        webView.setWebChromeClient(new WebChromeClient());
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request != null && request.isForMainFrame()) {
                    mainHandler.post(() -> showSetupView(
                            "Could not reach Verdant.gg on your PC. Verify both devices are on the same Wi-Fi and port 3847 is allowed."));
                }
            }
        });

        webContainer.addView(topBar, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));
        webContainer.addView(webView, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f));
    }

    private void buildSetupContainer() {
        setupContainer = new ScrollView(this);
        setupContainer.setBackgroundColor(COLOR_SURFACE);
        setupContainer.setFillViewport(true);

        LinearLayout wrapper = new LinearLayout(this);
        wrapper.setOrientation(LinearLayout.VERTICAL);
        wrapper.setGravity(Gravity.CENTER);
        wrapper.setPadding(dp(20), dp(32), dp(20), dp(32));

        // Main M3 Lush Green Card
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setBackground(roundedBg(COLOR_SURFACE_CONTAINER, 28, COLOR_OUTLINE_VARIANT, 1));
        card.setPadding(dp(22), dp(24), dp(22), dp(24));

        // Hero Brand Banner inside setup card
        ImageView heroBanner = new ImageView(this);
        heroBanner.setImageResource(R.drawable.verdant_banner);
        heroBanner.setScaleType(ImageView.ScaleType.CENTER_CROP);
        heroBanner.setAdjustViewBounds(true);
        heroBanner.setClipToOutline(true);
        heroBanner.setBackground(roundedBg(COLOR_SURFACE_HIGH, 18, COLOR_OUTLINE_VARIANT, 1));
        LinearLayout.LayoutParams bannerLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(156));
        bannerLp.bottomMargin = dp(16);
        card.addView(heroBanner, bannerLp);

        // Brand Logo + Badge Header Row
        LinearLayout headerRow = new LinearLayout(this);
        headerRow.setOrientation(LinearLayout.HORIZONTAL);
        headerRow.setGravity(Gravity.CENTER_VERTICAL);
        LinearLayout.LayoutParams headerRowLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        headerRowLp.bottomMargin = dp(12);

        ImageView cardLogo = new ImageView(this);
        cardLogo.setImageResource(R.drawable.verdant_logo);
        cardLogo.setScaleType(ImageView.ScaleType.FIT_CENTER);
        LinearLayout.LayoutParams cardLogoLp = new LinearLayout.LayoutParams(dp(44), dp(44));
        cardLogoLp.rightMargin = dp(12);
        headerRow.addView(cardLogo, cardLogoLp);

        LinearLayout titleStack = new LinearLayout(this);
        titleStack.setOrientation(LinearLayout.VERTICAL);

        TextView badge = new TextView(this);
        badge.setText("SECOND-SCREEN COMPANION · BETA");
        badge.setTextColor(COLOR_ON_PRIMARY_CONTAINER);
        badge.setTextSize(TypedValue.COMPLEX_UNIT_SP, 10);
        badge.setTypeface(Typeface.DEFAULT_BOLD);
        badge.setBackground(roundedBg(COLOR_PRIMARY_CONTAINER, 99, COLOR_PRIMARY, 1));
        badge.setPadding(dp(10), dp(3), dp(10), dp(3));
        LinearLayout.LayoutParams badgeLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        badgeLp.bottomMargin = dp(4);
        titleStack.addView(badge, badgeLp);

        TextView title = new TextView(this);
        title.setText("Verdant.gg");
        title.setTextColor(COLOR_ON_SURFACE);
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 24);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        titleStack.addView(title);

        headerRow.addView(titleStack);
        card.addView(headerRow, headerRowLp);

        TextView subtitle = new TextView(this);
        subtitle.setText("Connect to Verdant.gg running on your Windows PC over local Wi-Fi for live 0.1–5.0 draft votes, 3-option Rune + Summoner LCU pushes, and real-time build pivots.");
        subtitle.setTextColor(COLOR_ON_SURFACE_VARIANT);
        subtitle.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        LinearLayout.LayoutParams subLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        subLp.topMargin = dp(6);
        subLp.bottomMargin = dp(20);
        card.addView(subtitle, subLp);

        // Auto-Find LAN Button
        scanButton = new Button(this);
        scanButton.setAllCaps(false);
        scanButton.setText("Auto-Find PC on Wi-Fi");
        scanButton.setTextColor(COLOR_ON_PRIMARY);
        scanButton.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        scanButton.setTypeface(Typeface.DEFAULT_BOLD);
        scanButton.setBackground(roundedBg(COLOR_PRIMARY, 99, 0, 0));
        scanButton.setOnClickListener(v -> autoDiscoverPc());
        LinearLayout.LayoutParams scanLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(48));
        scanLp.bottomMargin = dp(18);
        card.addView(scanButton, scanLp);

        // Manual IP Label + Input
        TextView ipLabel = new TextView(this);
        ipLabel.setText("PC LAN IP Address (shown in PC Phone QR modal)");
        ipLabel.setTextColor(COLOR_ON_SURFACE_VARIANT);
        ipLabel.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        card.addView(ipLabel);

        ipInput = new EditText(this);
        ipInput.setHint("e.g. 192.168.1.42");
        ipInput.setHintTextColor(Color.parseColor("#8A938C"));
        ipInput.setTextColor(COLOR_ON_SURFACE);
        ipInput.setSingleLine(true);
        ipInput.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        ipInput.setBackground(roundedBg(COLOR_SURFACE_HIGH, 16, COLOR_OUTLINE_VARIANT, 1));
        ipInput.setPadding(dp(14), dp(12), dp(14), dp(12));
        LinearLayout.LayoutParams ipLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        ipLp.topMargin = dp(6);
        ipLp.bottomMargin = dp(12);
        card.addView(ipInput, ipLp);

        TextView portLabel = new TextView(this);
        portLabel.setText("Port (default 3847)");
        portLabel.setTextColor(COLOR_ON_SURFACE_VARIANT);
        portLabel.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        card.addView(portLabel);

        portInput = new EditText(this);
        portInput.setHint("3847");
        portInput.setHintTextColor(Color.parseColor("#8A938C"));
        portInput.setTextColor(COLOR_ON_SURFACE);
        portInput.setSingleLine(true);
        portInput.setInputType(InputType.TYPE_CLASS_NUMBER);
        portInput.setBackground(roundedBg(COLOR_SURFACE_HIGH, 16, COLOR_OUTLINE_VARIANT, 1));
        portInput.setPadding(dp(14), dp(12), dp(14), dp(12));
        LinearLayout.LayoutParams portLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        portLp.topMargin = dp(6);
        portLp.bottomMargin = dp(16);
        card.addView(portInput, portLp);

        Button connectBtn = new Button(this);
        connectBtn.setAllCaps(false);
        connectBtn.setText("Connect to PC");
        connectBtn.setTextColor(COLOR_ON_SECONDARY_CONTAINER);
        connectBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        connectBtn.setTypeface(Typeface.DEFAULT_BOLD);
        connectBtn.setBackground(roundedBg(COLOR_SECONDARY_CONTAINER, 99, COLOR_OUTLINE_VARIANT, 1));
        connectBtn.setOnClickListener(v -> {
            String host = ipInput.getText().toString().trim()
                    .replace("http://", "")
                    .replace("https://", "")
                    .replaceAll("/.*$", "");
            String port = portInput.getText().toString().trim();
            if (port.isEmpty()) port = DEFAULT_PORT;
            if (host.isEmpty()) {
                statusLabel.setTextColor(COLOR_ERROR);
                statusLabel.setText("Enter your PC's LAN IP or tap Auto-Find PC on Wi-Fi.");
                return;
            }
            connectToPc(host, port);
        });
        LinearLayout.LayoutParams connLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(46));
        connLp.bottomMargin = dp(14);
        card.addView(connectBtn, connLp);

        statusLabel = new TextView(this);
        statusLabel.setTextColor(COLOR_TERTIARY);
        statusLabel.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        statusLabel.setGravity(Gravity.CENTER);
        card.addView(statusLabel);

        wrapper.addView(card, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));
        setupContainer.addView(wrapper);
    }

    private void toggleScreenAwake() {
        keepScreenAwake = !keepScreenAwake;
        if (keepScreenAwake) {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            awakeChip.setText("Awake: ON");
            awakeChip.setTextColor(COLOR_ON_PRIMARY);
            awakeChip.setBackground(roundedBg(COLOR_PRIMARY, 99, 0, 0));
        } else {
            getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            awakeChip.setText("Awake: OFF");
            awakeChip.setTextColor(COLOR_ON_SURFACE_VARIANT);
            awakeChip.setBackground(roundedBg(COLOR_SURFACE_HIGH, 99, COLOR_OUTLINE_VARIANT, 1));
        }
    }

    private void showSetupView(String message) {
        webContainer.setVisibility(View.GONE);
        setupContainer.setVisibility(View.VISIBLE);
        statusLabel.setTextColor(COLOR_TERTIARY);
        statusLabel.setText(message);
    }

    private void connectToPc(String host, String port) {
        prefs.edit().putString(KEY_HOST, host).putString(KEY_PORT, port).apply();
        ipInput.setText(host);
        portInput.setText(port);

        String targetUrl = "http://" + host + ":" + port + "/mobile";
        statusLabel.setTextColor(COLOR_PRIMARY);
        statusLabel.setText("Connecting to " + targetUrl + " ...");

        setupContainer.setVisibility(View.GONE);
        webContainer.setVisibility(View.VISIBLE);
        webView.loadUrl(targetUrl);
    }

    private String detectWifiSubnetPrefix() {
        try {
            WifiManager wm = (WifiManager) getApplicationContext().getSystemService(WIFI_SERVICE);
            if (wm != null) {
                WifiInfo info = wm.getConnectionInfo();
                int ipInt = info != null ? info.getIpAddress() : 0;
                if (ipInt != 0) {
                    int a = ipInt & 0xff;
                    int b = (ipInt >> 8) & 0xff;
                    int c = (ipInt >> 16) & 0xff;
                    return a + "." + b + "." + c + ".";
                }
            }
        } catch (Exception ignored) {
        }

        try {
            Enumeration<NetworkInterface> ifaces = NetworkInterface.getNetworkInterfaces();
            for (NetworkInterface nif : Collections.list(ifaces)) {
                if (!nif.isUp() || nif.isLoopback()) continue;
                for (InetAddress addr : Collections.list(nif.getInetAddresses())) {
                    String hostAddr = addr.getHostAddress();
                    if (hostAddr != null && hostAddr.indexOf(':') < 0 && !addr.isLoopbackAddress()) {
                        int lastDot = hostAddr.lastIndexOf('.');
                        if (lastDot > 0) {
                            return hostAddr.substring(0, lastDot + 1);
                        }
                    }
                }
            }
        } catch (Exception ignored) {
        }
        return "192.168.1.";
    }

    private void autoDiscoverPc() {
        if (!scanning.compareAndSet(false, true)) return;
        String port = portInput.getText().toString().trim();
        final String targetPort = port.isEmpty() ? DEFAULT_PORT : port;
        final String prefix = detectWifiSubnetPrefix();

        scanButton.setEnabled(false);
        scanButton.setText("Scanning " + prefix + "* :" + targetPort + " ...");
        statusLabel.setTextColor(COLOR_TERTIARY);
        statusLabel.setText("Searching your Wi-Fi subnet for Verdant.gg PC...");

        ExecutorService pool = Executors.newFixedThreadPool(24);
        AtomicBoolean found = new AtomicBoolean(false);

        for (int i = 1; i <= 254; i++) {
            final String candidateIp = prefix + i;
            pool.execute(() -> {
                if (found.get()) return;
                HttpURLConnection conn = null;
                try {
                    URL url = new URL("http://" + candidateIp + ":" + targetPort + "/api/snapshot");
                    conn = (HttpURLConnection) url.openConnection();
                    conn.setConnectTimeout(450);
                    conn.setReadTimeout(450);
                    conn.setRequestMethod("GET");
                    if (conn.getResponseCode() == 200 && found.compareAndSet(false, true)) {
                        mainHandler.post(() -> {
                            scanning.set(false);
                            scanButton.setEnabled(true);
                            scanButton.setText("Auto-Find PC on Wi-Fi");
                            connectToPc(candidateIp, targetPort);
                        });
                    }
                } catch (Exception ignored) {
                } finally {
                    if (conn != null) conn.disconnect();
                }
            });
        }

        pool.shutdown();
        new Thread(() -> {
            try {
                pool.awaitTermination(7, java.util.concurrent.TimeUnit.SECONDS);
            } catch (InterruptedException ignored) {
            }
            if (!found.get()) {
                mainHandler.post(() -> {
                    scanning.set(false);
                    scanButton.setEnabled(true);
                    scanButton.setText("Auto-Find PC on Wi-Fi");
                    statusLabel.setTextColor(COLOR_ERROR);
                    statusLabel.setText("No PC found on " + prefix + "*:" + targetPort + ". Start Verdant.gg.exe on PC or enter IP manually.");
                });
            }
        }).start();
    }

    @Override
    public void onBackPressed() {
        if (webContainer.getVisibility() == View.VISIBLE && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }
}

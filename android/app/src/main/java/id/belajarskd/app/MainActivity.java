package id.belajarskd.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.JsResult;
import android.webkit.RenderProcessGoneDetail;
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
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.Collections;

/** Menampilkan app web dari dalam APK. Semua fiturnya ada di assets/app.js; kelas ini hanya jembatan ke Android. */
public class MainActivity extends Activity {
    // Progres (localStorage) terikat ke alamat ini. Kalau diganti, progres semua pengguna hilang.
    private static final String HOST = "appassets.androidplatform.net";
    private static final int PILIH_IMPOR = 1, SIMPAN_EKSPOR = 2;

    private FrameLayout bingkai;
    private WebView web;
    private ValueCallback<Uri[]> tungguFile;

    @Override protected void onCreate(Bundle simpanan) {
        super.onCreate(simpanan);
        bingkai = new FrameLayout(this);
        setContentView(bingkai);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            bingkai.setOnApplyWindowInsetsListener((v, w) -> {
                Insets i = w.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        warnai(getColor(R.color.kertas));
        web = new WebView(this);
        web.setBackgroundColor(Color.TRANSPARENT);
        bingkai.addView(web, new FrameLayout.LayoutParams(-1, -1));

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMediaPlaybackRequiresUserGesture(false); // alarm sesi fokus
        web.addJavascriptInterface(new Jembatan(), "SkdAndroid");
        web.setWebViewClient(new Klien());
        web.setWebChromeClient(new Dialog());

        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::kembali);
        }
        if (simpanan == null || web.restoreState(simpanan) == null) web.loadUrl("https://" + HOST + "/index.html");
    }

    @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); web.saveState(b); }

    @Override protected void onDestroy() {
        bingkai.removeAllViews();
        web.destroy();
        super.onDestroy();
    }

    /* ---------- Tombol kembali ---------- */
    @SuppressWarnings({"deprecation", "GestureBackNavigation"}) // Android 13+ lewat OnBackInvokedDispatcher di atas
    @Override public void onBackPressed() { kembali(); } // Android 12 ke bawah

    /** Tutup dialog dulu, lalu mundur satu halaman. Dari halaman Hari ini, keluar dari app. */
    private void kembali() {
        web.evaluateJavascript("window.skdKembali ? skdKembali() : 'keluar'", hasil -> {
            if ("\"dialog\"".equals(hasil)) return;
            if ("\"mundur\"".equals(hasil) && web.canGoBack()) web.goBack();
            else moveTaskToBack(true);
        });
    }

    /* ---------- Warna bilah sistem ---------- */
    @SuppressWarnings("deprecation")
    private void warnai(int warna) {
        boolean terang = Color.luminance(warna) > 0.5f;
        bingkai.setBackgroundColor(warna);
        getWindow().setStatusBarColor(warna);
        getWindow().setNavigationBarColor(warna);
        if (Build.VERSION.SDK_INT >= 30) {
            int bit = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) c.setSystemBarsAppearance(terang ? bit : 0, bit);
        } else {
            getWindow().getDecorView().setSystemUiVisibility(terang ? View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR : 0);
        }
    }

    /* ---------- Dipanggil dari assets/app.js ---------- */
    private class Jembatan {
        @JavascriptInterface public void warna(String hex) {
            runOnUiThread(() -> { try { warnai(Color.parseColor(hex)); } catch (IllegalArgumentException e) { /* warna lama tetap dipakai */ } });
        }

        @JavascriptInterface public void ekspor(String nama, String isi) {
            // Ditaruh di file dulu, karena Android boleh menutup app selama pemilih folder terbuka
            try { Files.write(fileEkspor().toPath(), isi.getBytes(StandardCharsets.UTF_8)); }
            catch (IOException e) { runOnUiThread(() -> pesan("Ekspor gagal. Periksa sisa penyimpanan HP.")); return; }
            Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType("application/json").putExtra(Intent.EXTRA_TITLE, nama);
            runOnUiThread(() -> buka(i, SIMPAN_EKSPOR, "Tidak ada app pengelola file di HP ini."));
        }

        @JavascriptInterface public void bukaBuku() {
            Intent i = new Intent(Intent.ACTION_VIEW).setDataAndType(BukuProvider.URI, "application/pdf").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            runOnUiThread(() -> buka(i, 0, "Pasang app pembaca PDF dulu untuk membuka buku."));
        }
    }

    private File fileEkspor() { return new File(getCacheDir(), "ekspor.json"); }
    private void pesan(String s) { Toast.makeText(this, s, Toast.LENGTH_LONG).show(); }

    private boolean buka(Intent i, int kode, String kalauGagal) {
        try {
            if (kode == 0) startActivity(i); else startActivityForResult(i, kode);
            return true;
        } catch (ActivityNotFoundException e) { pesan(kalauGagal); return false; }
    }

    @Override protected void onActivityResult(int kode, int hasil, Intent data) {
        Uri uri = hasil == RESULT_OK && data != null ? data.getData() : null;
        if (kode == PILIH_IMPOR && tungguFile != null) {
            tungguFile.onReceiveValue(uri == null ? null : new Uri[] {uri});
            tungguFile = null;
        } else if (kode == SIMPAN_EKSPOR) {
            if (uri != null) {
                try (OutputStream o = getContentResolver().openOutputStream(uri, "wt")) {
                    Files.copy(fileEkspor().toPath(), o);
                    pesan("Data progres diekspor.");
                } catch (IOException | RuntimeException e) { pesan("Ekspor gagal. Coba simpan di folder lain."); }
            }
            fileEkspor().delete();
        }
    }

    private class Klien extends WebViewClient {
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            String path = u.getPath();
            if (HOST.equals(u.getHost()) && path != null) {
                try {
                    String jenis = jenis(path);
                    boolean teks = jenis.startsWith("text/") || jenis.endsWith("json") || jenis.endsWith("xml");
                    return new WebResourceResponse(jenis, teks ? "utf-8" : null, getAssets().open("www" + path));
                } catch (IOException e) { /* tidak ada di APK: 404 */ }
            }
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
        }

        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (HOST.equals(u.getHost())) return false;
            if ("https".equals(u.getScheme()) || "http".equals(u.getScheme())) buka(new Intent(Intent.ACTION_VIEW, u), 0, "Tidak ada browser di HP ini.");
            return true;
        }

        @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            recreate(); // progres sudah tersimpan, cukup muat ulang
            return true;
        }
    }

    static String jenis(String path) {
        switch (path.substring(path.lastIndexOf('.') + 1)) {
            case "html": return "text/html";
            case "js": return "text/javascript";
            case "css": return "text/css";
            case "json": return "application/json";
            case "webmanifest": return "application/manifest+json";
            case "svg": return "image/svg+xml";
            case "png": return "image/png";
            case "woff2": return "font/woff2";
            default: return "application/octet-stream";
        }
    }

    private class Dialog extends WebChromeClient {
        @Override public boolean onJsConfirm(WebView v, String url, String teks, JsResult r) {
            new AlertDialog.Builder(MainActivity.this).setMessage(teks)
                .setPositiveButton("Ya", (d, n) -> r.confirm())
                .setNegativeButton("Batal", (d, n) -> r.cancel())
                .setOnCancelListener(d -> r.cancel()).show();
            return true;
        }

        @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
            if (tungguFile != null) tungguFile.onReceiveValue(null);
            tungguFile = cb;
            // Semua jenis file: banyak pengelola file tidak mengenali .json. Isi file diperiksa di app.js.
            Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
            // false hanya boleh dikembalikan kalau callback belum dipakai, jadi batalkan lewat callback
            if (!buka(i, PILIH_IMPOR, "Tidak ada app pengelola file di HP ini.")) { tungguFile = null; cb.onReceiveValue(null); }
            return true;
        }
    }
}

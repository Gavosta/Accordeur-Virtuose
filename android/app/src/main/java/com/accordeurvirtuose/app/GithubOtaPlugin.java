package com.accordeurvirtuose.app;

import android.app.Activity;
import android.content.SharedPreferences;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.plugin.WebView;
import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

@CapacitorPlugin(name = "GithubOta")
public class GithubOtaPlugin extends Plugin {

    private static final String OTA_PREFS = "accordeur_ota_prefs";
    private static final String KEY_OTA_VERSION = "ota_version";
    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    @PluginMethod
    public void getInstalledBundleInfo(PluginCall call) {
        SharedPreferences capPrefs = getContext().getSharedPreferences(WebView.WEBVIEW_PREFS_NAME, Activity.MODE_PRIVATE);
        SharedPreferences otaPrefs = getContext().getSharedPreferences(OTA_PREFS, Activity.MODE_PRIVATE);

        String capPath = capPrefs.getString(WebView.CAP_SERVER_PATH, "");
        String otaVersion = otaPrefs.getString(KEY_OTA_VERSION, "");
        boolean usingOta = capPath != null && !capPath.isEmpty() && new File(capPath, "index.html").exists();

        JSObject ret = new JSObject();
        ret.put("activeVersion", usingOta ? otaVersion : "");
        ret.put("isUsingOtaBundle", usingOta);
        ret.put("bundlePath", usingOta ? capPath : "");
        call.resolve(ret);
    }

    @PluginMethod
    public void installWebBundle(PluginCall call) {
        String downloadUrl = call.getString("url");
        String version = call.getString("version");

        if (downloadUrl == null || downloadUrl.isEmpty() || version == null || version.isEmpty()) {
            call.reject("Paramètres URL et version requis.");
            return;
        }

        executor.execute(() -> {
            try {
                File bundlesRoot = new File(getContext().getFilesDir(), "ota_bundles");
                if (!bundlesRoot.exists()) {
                    bundlesRoot.mkdirs();
                }

                String safeVersion = version.replaceAll("[^a-zA-Z0-9._-]", "_");
                File targetDir = new File(bundlesRoot, safeVersion);
                if (targetDir.exists()) {
                    deleteRecursive(targetDir);
                }
                targetDir.mkdirs();

                downloadAndUnzip(downloadUrl, targetDir);

                File indexFile = new File(targetDir, "index.html");
                if (!indexFile.exists()) {
                    // Check if zip wrapped files inside a single subfolder like dist/
                    File distSub = new File(targetDir, "dist");
                    if (new File(distSub, "index.html").exists()) {
                        targetDir = distSub;
                    } else {
                        deleteRecursive(targetDir);
                        call.reject("Le paquet téléchargé ne contient pas index.html.");
                        return;
                    }
                }

                final String finalPath = targetDir.getAbsolutePath();

                // Persist into Capacitor's native WebView settings so it survives restarts
                SharedPreferences capPrefs = getContext().getSharedPreferences(WebView.WEBVIEW_PREFS_NAME, Activity.MODE_PRIVATE);
                capPrefs.edit().putString(WebView.CAP_SERVER_PATH, finalPath).apply();

                SharedPreferences otaPrefs = getContext().getSharedPreferences(OTA_PREFS, Activity.MODE_PRIVATE);
                otaPrefs.edit().putString(KEY_OTA_VERSION, version).apply();

                // Clean older OTA bundles to keep storage minimal
                File[] children = bundlesRoot.listFiles();
                if (children != null) {
                    for (File child : children) {
                        if (!finalPath.startsWith(child.getAbsolutePath())) {
                            deleteRecursive(child);
                        }
                    }
                }

                JSObject ret = new JSObject();
                ret.put("success", true);
                ret.put("version", version);
                ret.put("bundlePath", finalPath);
                call.resolve(ret);

                // Switch live WebView base path immediately
                getActivity().runOnUiThread(() -> getBridge().setServerBasePath(finalPath));
            } catch (Exception ex) {
                call.reject("Erreur installation mise à jour OTA : " + ex.getMessage(), ex);
            }
        });
    }

    @PluginMethod
    public void resetToBuiltInBundle(PluginCall call) {
        SharedPreferences capPrefs = getContext().getSharedPreferences(WebView.WEBVIEW_PREFS_NAME, Activity.MODE_PRIVATE);
        capPrefs.edit().remove(WebView.CAP_SERVER_PATH).apply();

        SharedPreferences otaPrefs = getContext().getSharedPreferences(OTA_PREFS, Activity.MODE_PRIVATE);
        otaPrefs.edit().remove(KEY_OTA_VERSION).apply();

        JSObject ret = new JSObject();
        ret.put("success", true);
        call.resolve(ret);

        getActivity().runOnUiThread(() -> getBridge().setServerAssetPath("public"));
    }

    private void downloadAndUnzip(String urlString, File targetDir) throws IOException {
        HttpURLConnection conn = openWithRedirects(urlString, 5);
        String canonicalTargetDir = targetDir.getCanonicalPath();

        try (InputStream rawIn = new BufferedInputStream(conn.getInputStream());
             ZipInputStream zis = new ZipInputStream(rawIn)) {
            ZipEntry entry;
            byte[] buffer = new byte[8192];
            while ((entry = zis.getNextEntry()) != null) {
                File outFile = new File(targetDir, entry.getName());
                String canonicalOut = outFile.getCanonicalPath();
                if (!canonicalOut.equals(canonicalTargetDir) && !canonicalOut.startsWith(canonicalTargetDir + File.separator)) {
                    throw new IOException("Chemin ZIP invalide : " + entry.getName());
                }

                if (canonicalOut.equals(canonicalTargetDir)) {
                    zis.closeEntry();
                    continue;
                }

                if (entry.isDirectory()) {
                    if (!outFile.exists()) {
                        outFile.mkdirs();
                    }
                } else {
                    File parent = outFile.getParentFile();
                    if (parent != null && !parent.exists()) {
                        parent.mkdirs();
                    }
                    try (FileOutputStream fos = new FileOutputStream(outFile)) {
                        int count;
                        while ((count = zis.read(buffer)) != -1) {
                            fos.write(buffer, 0, count);
                        }
                    }
                }
                zis.closeEntry();
            }
        } finally {
            conn.disconnect();
        }
    }

    private HttpURLConnection openWithRedirects(String urlString, int remainingRedirects) throws IOException {
        URL url = new URL(urlString);
        HttpURLConnection conn = (HttpURLConnection) url.openConnection();
        conn.setInstanceFollowRedirects(false);
        conn.setConnectTimeout(15000);
        conn.setReadTimeout(30000);
        conn.setRequestProperty("User-Agent", "AccordeurVirtuose-Android-OTA");

        int status = conn.getResponseCode();
        if (status == HttpURLConnection.HTTP_MOVED_TEMP ||
            status == HttpURLConnection.HTTP_MOVED_PERM ||
            status == HttpURLConnection.HTTP_SEE_OTHER ||
            status == 307 || status == 308) {
            if (remainingRedirects <= 0) {
                conn.disconnect();
                throw new IOException("Trop de redirections HTTP.");
            }
            String location = conn.getHeaderField("Location");
            conn.disconnect();
            if (location == null || location.isEmpty()) {
                throw new IOException("Redirection sans en-tête Location.");
            }
            return openWithRedirects(location, remainingRedirects - 1);
        }

        if (status < 200 || status >= 300) {
            conn.disconnect();
            throw new IOException("Échec téléchargement HTTP " + status);
        }

        return conn;
    }

    private void deleteRecursive(File file) {
        if (file.isDirectory()) {
            File[] children = file.listFiles();
            if (children != null) {
                for (File child : children) {
                    deleteRecursive(child);
                }
            }
        }
        file.delete();
    }
}

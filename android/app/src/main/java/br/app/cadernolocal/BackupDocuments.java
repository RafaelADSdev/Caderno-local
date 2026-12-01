package br.app.cadernolocal;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.ValueCallback;
import android.widget.Toast;

import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.time.LocalDate;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

final class BackupDocuments {
    enum Selection { BACKUP, STATEMENT, IMAGE }

    private static final int IMPORT_BACKUP = 1;
    private static final int EXPORT_BACKUP = 2;
    private static final int MAX_BYTES = 8 * 1024 * 1024;
    private static final String JSON = "application/json";
    private static final String AWAITING_EXPORT = "awaiting-backup-destination";

    private final Activity activity;
    private final File pendingBackup;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private ValueCallback<Uri[]> importCallback;
    private boolean exporting;

    BackupDocuments(Activity activity, Bundle savedState) {
        this.activity = activity;
        pendingBackup = new File(activity.getCacheDir(), "backup-awaiting-destination.json");
        exporting = savedState != null && savedState.getBoolean(AWAITING_EXPORT);
        if (!exporting) {
            discardPendingBackup();
        }
    }

    @SuppressWarnings("deprecation")
    void chooseImport(ValueCallback<Uri[]> callback, Selection selection) {
        completeImport(null);
        importCallback = callback;
        String[] types = switch (selection) {
            case BACKUP -> new String[]{JSON, "text/plain", "application/octet-stream"};
            case STATEMENT -> new String[]{"text/csv", "text/comma-separated-values", "application/x-ofx",
                    "application/ofx", "text/plain", "application/octet-stream"};
            case IMAGE -> new String[]{"image/*"};
        };
        Intent picker = new Intent(Intent.ACTION_OPEN_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE)
                .setType(types.length == 1 ? types[0] : "*/*")
                .putExtra(Intent.EXTRA_MIME_TYPES, types)
                .putExtra(Intent.EXTRA_LOCAL_ONLY, true);
        try {
            activity.startActivityForResult(picker, IMPORT_BACKUP);
        } catch (ActivityNotFoundException | SecurityException e) {
            completeImport(null);
            notify(R.string.import_picker_unavailable);
        }
    }

    void chooseExport(String json) {
        if (exporting) {
            return;
        }
        if (json == null || json.isEmpty() || json.length() > MAX_BYTES) {
            notify(R.string.export_failed);
            return;
        }
        exporting = true;
        worker.execute(() -> {
            try {
                byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
                if (bytes.length > MAX_BYTES) {
                    throw new IOException("Backup is too large");
                }
                Files.write(pendingBackup.toPath(), bytes);
                activity.runOnUiThread(this::showExportPicker);
            } catch (IOException | SecurityException e) {
                activity.runOnUiThread(() -> finishExport(R.string.export_failed));
            }
        });
    }

    @SuppressWarnings("deprecation")
    private void showExportPicker() {
        if (activity.isDestroyed() || activity.isFinishing()) {
            finishExport(0);
            return;
        }
        Intent picker = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE)
                .setType(JSON)
                .putExtra(Intent.EXTRA_LOCAL_ONLY, true)
                .putExtra(Intent.EXTRA_TITLE, "caderno-local-" + LocalDate.now() + ".json");
        try {
            activity.startActivityForResult(picker, EXPORT_BACKUP);
        } catch (ActivityNotFoundException | SecurityException e) {
            finishExport(R.string.export_picker_unavailable);
        }
    }

    void handleResult(int requestCode, int resultCode, Intent data) {
        Uri selected = resultCode == Activity.RESULT_OK && data != null ? data.getData() : null;
        Uri document = selected != null && "content".equals(selected.getScheme()) ? selected : null;
        if (requestCode == IMPORT_BACKUP) {
            completeImport(document);
        } else if (requestCode == EXPORT_BACKUP) {
            if (document != null) {
                worker.execute(() -> writeExport(document));
            } else {
                finishExport(resultCode == Activity.RESULT_OK ? R.string.export_failed : 0);
            }
        }
    }

    private void writeExport(Uri destination) {
        int message;
        try (InputStream input = Files.newInputStream(pendingBackup.toPath());
             OutputStream output = activity.getContentResolver().openOutputStream(destination, "wt")) {
            if (output == null) {
                throw new IOException("Backup destination is unavailable");
            }
            byte[] buffer = new byte[8192];
            int count;
            while ((count = input.read(buffer)) != -1) {
                output.write(buffer, 0, count);
            }
            message = R.string.export_saved;
        } catch (IOException | SecurityException e) {
            message = R.string.export_failed;
        }
        final int status = message;
        activity.runOnUiThread(() -> finishExport(status));
    }

    private void completeImport(Uri document) {
        if (importCallback != null) {
            ValueCallback<Uri[]> callback = importCallback;
            importCallback = null;
            callback.onReceiveValue(document == null ? null : new Uri[]{document});
        }
    }

    private void finishExport(int message) {
        discardPendingBackup();
        exporting = false;
        if (message != 0) {
            notify(message);
        }
    }

    private void discardPendingBackup() {
        try {
            Files.deleteIfExists(pendingBackup.toPath());
        } catch (IOException ignored) {
            // A failed cleanup leaves a private cache file, which the system can evict.
        }
    }

    private void notify(int message) {
        if (!activity.isDestroyed() && !activity.isFinishing()) {
            Toast.makeText(activity, message, Toast.LENGTH_SHORT).show();
        }
    }

    void saveInstanceState(Bundle outState) {
        outState.putBoolean(AWAITING_EXPORT, exporting);
    }

    void close() {
        completeImport(null);
        worker.shutdown();
    }
}

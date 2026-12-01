package br.app.cadernolocal;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;
import android.widget.Toast;

import java.util.Map;
import java.util.UUID;
import org.json.JSONException;
import org.json.JSONObject;

/** Links a document selected through the Android picker without copying or uploading it. */
final class LocalAttachments {
    static final int REQUEST = 3;
    private static final int READ = Intent.FLAG_GRANT_READ_URI_PERMISSION;
    private static final String PENDING = "pending-selection";
    private final Activity activity;
    private final SharedPreferences attachments;
    private final Runnable changed;

    LocalAttachments(Activity activity, Runnable changed) {
        this.activity = activity;
        this.changed = changed;
        attachments = activity.getSharedPreferences("local-attachments", Activity.MODE_PRIVATE);
    }

    @SuppressWarnings("deprecation")
    void choose() {
        if (!pending().isEmpty()) {
            changed.run();
            return;
        }
        Intent picker = new Intent(Intent.ACTION_OPEN_DOCUMENT)
                .setType("*/*")
                .addCategory(Intent.CATEGORY_OPENABLE)
                .addFlags(READ | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION)
                .putExtra(Intent.EXTRA_LOCAL_ONLY, true);
        try {
            activity.startActivityForResult(picker, REQUEST);
        } catch (ActivityNotFoundException | SecurityException unavailable) {
            notify(R.string.import_picker_unavailable);
        }
    }

    void accept(int resultCode, Intent result) {
        if (resultCode != Activity.RESULT_OK || result == null || result.getData() == null) return;
        Uri uri = result.getData();
        if (!"content".equals(uri.getScheme()) || !pending().isEmpty()) return;
        boolean previouslyGranted = activity.getContentResolver().getPersistedUriPermissions().stream()
                .anyMatch(grant -> grant.isReadPermission() && grant.getUri().equals(uri));
        try {
            String name = displayName(uri);
            String mime = activity.getContentResolver().getType(uri);
            String id = UUID.randomUUID().toString();
            JSONObject entry = new JSONObject()
                    .put("id", id).put("name", name).put("mime", mime == null ? "" : mime);
            activity.getContentResolver().takePersistableUriPermission(uri, READ);
            if (!attachments.edit().putString(id, uri.toString())
                    .putString(PENDING, entry.toString()).commit()) {
                if (!previouslyGranted) release(uri);
                notify(R.string.attachment_unavailable);
                return;
            }
            changed.run();
        } catch (JSONException | RuntimeException unavailable) {
            notify(R.string.attachment_unavailable);
        }
    }

    private String displayName(Uri uri) {
        try (Cursor result = activity.getContentResolver().query(
                uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (result != null && result.moveToFirst()) {
                String value = result.getString(0);
                if (value != null) {
                    String title = value.replaceAll("[\\p{Cntrl}]+", " ").trim();
                    if (!title.isEmpty()) return title.substring(0, Math.min(title.length(), 160));
                }
            }
        }
        return activity.getString(R.string.attachment_default_name);
    }

    String pending() {
        return attachments.getString(PENDING, "");
    }

    void complete(String id, boolean saved) {
        if (!validId(id) || pending().isEmpty()) return;
        try {
            if (!id.equals(new JSONObject(pending()).getString("id"))) return;
        } catch (JSONException invalid) {
            return;
        }
        attachments.edit().remove(PENDING).apply();
        if (!saved) remove(id);
    }

    void open(String id) {
        Uri uri = uriFor(id);
        if (uri == null) {
            notify(R.string.attachment_unavailable);
            return;
        }
        try {
            String type = activity.getContentResolver().getType(uri);
            Intent view = new Intent(Intent.ACTION_VIEW)
                    .setDataAndType(uri, type == null ? "*/*" : type)
                    .addFlags(READ);
            activity.startActivity(view);
        } catch (ActivityNotFoundException | SecurityException unavailable) {
            notify(R.string.attachment_unavailable);
        }
    }

    void remove(String id) {
        Uri uri = uriFor(id);
        if (uri == null) return;
        attachments.edit().remove(id).apply();
        for (Map.Entry<String, ?> item : attachments.getAll().entrySet()) {
            if (!PENDING.equals(item.getKey()) && uri.toString().equals(item.getValue())) return;
        }
        release(uri);
    }

    private void release(Uri uri) {
        try {
            activity.getContentResolver().releasePersistableUriPermission(uri, READ);
        } catch (SecurityException ignored) {
            // The provider or the user may already have revoked the grant.
        }
    }

    private Uri uriFor(String id) {
        if (!validId(id)) return null;
        String value = attachments.getString(id, null);
        if (value == null) return null;
        Uri uri = Uri.parse(value);
        return "content".equals(uri.getScheme()) ? uri : null;
    }

    private static boolean validId(String id) {
        return id != null && id.matches("[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}");
    }

    private void notify(int text) {
        if (!activity.isDestroyed() && !activity.isFinishing()) {
            Toast.makeText(activity, text, Toast.LENGTH_SHORT).show();
        }
    }
}

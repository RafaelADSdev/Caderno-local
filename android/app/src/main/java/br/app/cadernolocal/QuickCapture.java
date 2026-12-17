package br.app.cadernolocal;

import android.annotation.SuppressLint;
import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.graphics.drawable.Icon;
import android.os.Build;
import android.os.Bundle;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.UUID;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONObject;

public final class QuickCapture extends BroadcastReceiver {
    private static final int ID = 43;
    private static final String PREFS = "quick_capture";


    static void hide(Context context) {
        context.getSharedPreferences(PREFS, 0).edit().clear().apply();
        context.getSystemService(NotificationManager.class).cancel(ID);
    }

    static void show(Context context, String account) {
        if (!LiveIslandNotifier.notificationsAllowed(context)) return;
        String token = UUID.randomUUID().toString();
        context.getSharedPreferences(PREFS, 0).edit()
                .putString("token", token).putString("account", account).apply();
        post(context, token, "Toque para escrever");
    }

    // HyperOS may filter RemoteInput actions from the expanded island.
    // Both the card and its visible actions open the editor directly.
    private static PendingIntent editor(Context context, String token, String kind, int code) {
        Intent open = new Intent(context, CapturePanelActivity.class)
                .setAction(kind).putExtra("token", token)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(context, code, open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static Notification.Action action(Context context, int icon, String label, PendingIntent target) {
        return new Notification.Action.Builder(Icon.createWithResource(context, icon), label, target).build();
    }

    static String account(Context context, String token) {
        var prefs = context.getSharedPreferences(PREFS, 0);
        return token != null && token.equals(prefs.getString("token", null))
                ? prefs.getString("account", "") : "";
    }

    @SuppressLint("MissingPermission")
    static void post(Context context, String token, String status) {
        if (!token.equals(context.getSharedPreferences(PREFS, 0).getString("token", null))
                || !LiveIslandNotifier.notificationsAllowed(context)) return;
        Bundle extras = new Bundle();
        extras.putBoolean("android.requestPromotedOngoing", true);
        extras.putString("miui.focus.param", LiveIslandNotifier.buildXiaomiFocusParam(
                "shortcuts", "Criar", status, "Criar", "none", 0, false, false));
        PendingIntent note = editor(context, token, "note", 4301);
        PendingIntent task = editor(context, token, "task", 4302);
        PendingIntent hide = PendingIntent.getBroadcast(context, 4303,
                new Intent(context, QuickCapture.class).setAction("hide").putExtra("token", token),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder builder = new Notification.Builder(context, LiveIslandNotifier.CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_capture_note).setColor(0xff7051cc)
                .setLargeIcon(LiveIslandNotifier.sessionIcon(context, R.drawable.ic_capture_note, false))
                .setContentTitle("Nota ou tarefa").setContentText(status)
                .setVisibility(Notification.VISIBILITY_PRIVATE).setOnlyAlertOnce(true)
                .setOngoing(true).setShowWhen(false).addExtras(extras)
                .setContentIntent(note)
                .addAction(action(context, R.drawable.ic_capture_note, "Nota", note))
                .addAction(action(context, R.drawable.ic_capture_task, "Tarefa", task))
                .addAction(action(context, R.drawable.ic_panel_close, "Ocultar", hide));
        if (Build.VERSION.SDK_INT >= 36) builder.setShortCriticalText("Criar");
        context.getSystemService(NotificationManager.class).notify(ID, builder.build());
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        var prefs = context.getSharedPreferences(PREFS, 0);
        String token = intent.getStringExtra("token");
        if (token == null || !token.equals(prefs.getString("token", null))) return;
        if ("hide".equals(intent.getAction())) hide(context);
    }

    // A null result means the server confirmed the insert.
    static String save(String origin, String cookie, String account, String kind, String text) {
        if (cookie == null || account.isEmpty()) return "Entre novamente no Caderno";
        HttpsURLConnection connection = null;
        try {
            byte[] data = new JSONObject().put("account", account).put("kind", kind)
                    .put("date", LocalDate.now().toString()).put("text", text)
                    .toString().getBytes(StandardCharsets.UTF_8);
            connection = (HttpsURLConnection) new URL(origin + "/api/quick-capture").openConnection();
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(3000);
            connection.setReadTimeout(4000);
            connection.setRequestMethod("POST");
            connection.setRequestProperty("Origin", origin);
            connection.setRequestProperty("Cookie", cookie);
            connection.setRequestProperty("Content-Type", "application/json; charset=utf-8");
            connection.setDoOutput(true);
            connection.setFixedLengthStreamingMode(data.length);
            try (var output = connection.getOutputStream()) { output.write(data); }
            int code = connection.getResponseCode();
            if (code == 201) return null;
            if (code == 401) return "Entre novamente no Caderno";
            if (code == 422 && "task".equals(kind)) return "Informe uma tarefa com até 160 caracteres";
        } catch (Exception unavailable) {
            return "Falha de conexão. Confira o Caderno antes de reenviar.";
        } finally {
            if (connection != null) connection.disconnect();
        }
        return "Não foi possível salvar. Tente novamente.";
    }
}

package br.app.cadernolocal;

import android.annotation.SuppressLint;
import android.app.KeyguardManager;
import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.RemoteInput;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.graphics.drawable.Icon;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.webkit.CookieManager;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.UUID;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONObject;

public final class QuickCapture extends BroadcastReceiver {
    private static final int ID = 43;
    private static final String PREFS = "quick_capture";
    private static final String TEXT = "capture_text";

    static void hide(Context context) {
        context.getSharedPreferences(PREFS, 0).edit().clear().apply();
        context.getSystemService(NotificationManager.class).cancel(ID);
    }

    static void show(Context context, String account) {
        if (!LiveIslandNotifier.notificationsAllowed(context)) return;
        String token = UUID.randomUUID().toString();
        context.getSharedPreferences(PREFS, 0).edit()
                .putString("token", token).putString("account", account).apply();
        post(context, token, "Crie uma nota ou tarefa sem abrir o app");
    }

    private static Notification.Action action(Context context, String token, int code, String kind, String label) {
        boolean reply = !"hide".equals(kind);
        Intent intent = new Intent(context, QuickCapture.class).setAction(kind).putExtra("token", token);
        int flags = PendingIntent.FLAG_CANCEL_CURRENT | (reply ? PendingIntent.FLAG_MUTABLE : PendingIntent.FLAG_IMMUTABLE);
        PendingIntent target = PendingIntent.getBroadcast(context, code, intent, flags);
        Notification.Action.Builder builder = new Notification.Action.Builder(
                Icon.createWithResource(context, R.drawable.ic_reminder_notification), label, target);
        if (reply) {
            builder.addRemoteInput(new RemoteInput.Builder(TEXT).setLabel(label).build());
            builder.setAllowGeneratedReplies(false);
            if (Build.VERSION.SDK_INT >= 31) builder.setAuthenticationRequired(true);
        }
        return builder.build();
    }

    @SuppressLint("MissingPermission")
    private static void post(Context context, String token, String status) {
        if (!token.equals(context.getSharedPreferences(PREFS, 0).getString("token", null))
                || !LiveIslandNotifier.notificationsAllowed(context)) return;
        Bundle extras = new Bundle();
        extras.putBoolean("android.requestPromotedOngoing", true);
        extras.putString("miui.focus.param", LiveIslandNotifier.buildXiaomiFocusParam(
                "shortcuts", "Atalhos", status, "Criar", "none", 0, false, false));
        Intent open = new Intent(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        Notification.Builder builder = new Notification.Builder(context, LiveIslandNotifier.CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_reminder_notification)
                .setContentTitle("Atalhos do Caderno").setContentText(status)
                .setVisibility(Notification.VISIBILITY_PRIVATE).setOnlyAlertOnce(true)
                .setOngoing(true).setShowWhen(false).addExtras(extras)
                .setContentIntent(PendingIntent.getActivity(context, ID, open, PendingIntent.FLAG_IMMUTABLE))
                .addAction(action(context, token, 4301, "note", "Nota rápida"))
                .addAction(action(context, token, 4302, "task", "Tarefa"))
                .addAction(action(context, token, 4303, "hide", "Ocultar"));
        if (Build.VERSION.SDK_INT >= 36) builder.setShortCriticalText("Criar");
        context.getSystemService(NotificationManager.class).notify(ID, builder.build());
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        var prefs = context.getSharedPreferences(PREFS, 0);
        String token = intent.getStringExtra("token");
        if (token == null || !token.equals(prefs.getString("token", null))) return;
        String kind = intent.getAction();
        if ("hide".equals(kind)) { hide(context); return; }
        if (!"note".equals(kind) && !"task".equals(kind)) return;
        if (context.getSystemService(KeyguardManager.class).isDeviceLocked()) {
            post(context, token, "Desbloqueie o celular e tente novamente");
            return;
        }
        Bundle results = RemoteInput.getResultsFromIntent(intent);
        String text = results == null ? "" : results.getCharSequence(TEXT, "").toString().trim();
        if (text.isEmpty() || text.length() > 1500) {
            post(context, token, "Digite entre 1 e 1500 caracteres");
            return;
        }
        String origin = BuildConfig.CADERNO_ACCOUNT_ORIGIN;
        String cookie = CookieManager.getInstance().getCookie(origin + "/api/quick-capture");
        String account = prefs.getString("account", "");
        PendingResult pending = goAsync();
        Context app = context.getApplicationContext();
        new Thread(() -> {
            String status = save(origin, cookie, account, kind, text);
            new Handler(Looper.getMainLooper()).post(() -> {
                try { post(app, token, status); } finally { pending.finish(); }
            });
        }, "quick-capture").start();
    }

    private static String save(String origin, String cookie, String account, String kind, String text) {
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
            if (code == 201) return "note".equals(kind) ? "Nota salva em Notas" : "Tarefa criada";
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

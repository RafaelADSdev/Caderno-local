package br.app.cadernolocal;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.drawable.Icon;
import android.os.Build;
import android.os.Bundle;
import java.util.Set;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

final class LiveIslandNotifier {
    static final String CHANNEL_ID = "live_island";
    static final String ACTION_ISLAND = "br.app.cadernolocal.ISLAND_ACTION";
    static final String EXTRA_COMMAND = "command";
    private static final int NOTIFICATION_ID = 42;
    private static final int MAX_PAYLOAD_BYTES = 16 * 1024;
    private static final String ACTION_PREFS = "live_island_actions";
    private static final String ACTION_QUEUE = "queue";
    private static final Pattern ACTION_ID = Pattern.compile("[a-z0-9_-]{1,32}");
    private static final Pattern HEX_COLOR = Pattern.compile("#[0-9a-fA-F]{6}");
    private static final Set<String> ALLOWED_COMMANDS = Set.of(
            "focus-toggle", "focus-complete", "focus-reset",
            "workout-toggle", "finish-workout", "complete-pinned",
            "record-water", "complete-reminder", "dismiss-island");
    private static volatile Runnable listener;

    private LiveIslandNotifier() {}

    static void setListener(Runnable actionListener) {
        listener = actionListener;
    }

    static void prepareChannel(Context context) {
        NotificationChannel channel = new NotificationChannel(CHANNEL_ID,
                context.getString(R.string.island_channel), NotificationManager.IMPORTANCE_DEFAULT);
        channel.setDescription(context.getString(R.string.island_channel_description));
        channel.setSound(null, null);
        channel.enableVibration(false);
        channel.setShowBadge(false);
        channel.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
        context.getSystemService(NotificationManager.class).createNotificationChannel(channel);
    }

    static boolean notificationsAllowed(Context context) {
        if (Build.VERSION.SDK_INT >= 33
                && context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) {
            return false;
        }
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        NotificationChannel channel = manager.getNotificationChannel(CHANNEL_ID);
        return manager.areNotificationsEnabled()
                && (channel == null || channel.getImportance() != NotificationManager.IMPORTANCE_NONE);
    }

    static String getStatus(Context context) {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        boolean promoted = Build.VERSION.SDK_INT >= 36 && manager.canPostPromotedNotifications();
        try {
            return new JSONObject()
                    .put("supported", true)
                    .put("notifications", notificationsAllowed(context))
                    .put("promoted", promoted)
                    .put("manufacturer", Build.MANUFACTURER == null ? "" : Build.MANUFACTURER)
                    .put("sdk", Build.VERSION.SDK_INT)
                    .toString();
        } catch (JSONException error) {
            return "{\"supported\":true,\"notifications\":false,\"promoted\":false}";
        }
    }

    static boolean isAllowedCommand(String command) {
        return command != null && ALLOWED_COMMANDS.contains(command);
    }

    static synchronized void enqueueAction(Context context, String command) {
        if (!isAllowedCommand(command)) return;
        SharedPreferences prefs = context.getSharedPreferences(ACTION_PREFS, Context.MODE_PRIVATE);
        try {
            JSONArray queue = new JSONArray(prefs.getString(ACTION_QUEUE, "[]"));
            if (queue.length() >= 16) {
                JSONArray trimmed = new JSONArray();
                for (int i = 1; i < queue.length(); i++) trimmed.put(queue.get(i));
                queue = trimmed;
            }
            queue.put(command);
            prefs.edit().putString(ACTION_QUEUE, queue.toString()).apply();
        } catch (JSONException ignored) {
            prefs.edit().putString(ACTION_QUEUE, new JSONArray().put(command).toString()).apply();
        }
        Runnable current = listener;
        if (current != null) current.run();
    }

    static synchronized String consumeActions(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(ACTION_PREFS, Context.MODE_PRIVATE);
        String raw = prefs.getString(ACTION_QUEUE, "[]");
        if (!"[]".equals(raw)) {
            prefs.edit().putString(ACTION_QUEUE, "[]").apply();
        }
        return raw;
    }

    static void cancel(Context context) {
        context.getSystemService(NotificationManager.class).cancel(NOTIFICATION_ID);
    }

    @SuppressLint("MissingPermission")
    static String sync(Context context, String payload) {
        if (payload == null || payload.length() > MAX_PAYLOAD_BYTES) {
            return "{\"ok\":false,\"reason\":\"invalid\"}";
        }
        JSONObject data;
        try {
            data = new JSONObject(payload);
        } catch (JSONException error) {
            return "{\"ok\":false,\"reason\":\"invalid\"}";
        }
        if (!data.optBoolean("active", false)) {
            cancel(context);
            return "{\"ok\":true,\"active\":false}";
        }
        if (!notificationsAllowed(context)) {
            return "{\"ok\":false,\"reason\":\"permission\"}";
        }

        prepareChannel(context);

        String kind = clamp(data.optString("kind", "ambient"), 24);
        String title = clamp(data.optString("title", "Caderno Local").trim(), 120);
        if (title.isEmpty()) title = "Caderno Local";
        String subtitle = clamp(data.optString("subtitle", "").trim(), 200);
        String chip = clamp(data.optString("chip", "").trim(), 12);
        String timerMode = clamp(data.optString("timerMode", "none"), 16);
        long whenMillis = data.optLong("whenMillis", 0L);
        int progress = Math.max(0, data.optInt("progress", 0));
        int maxProgress = Math.max(0, data.optInt("maxProgress", 0));
        boolean expandFirst = data.optBoolean("expandFirst", false);
        String accentRaw = data.optString("accentHex", "#694e9f");
        int accentColor = HEX_COLOR.matcher(accentRaw).matches()
                ? Color.parseColor(accentRaw)
                : Color.rgb(105, 78, 159);

        Intent openIntent = new Intent(context, MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent tapIntent = PendingIntent.getActivity(
                context, 4200, openIntent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Notification.Builder builder = new Notification.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_reminder_notification)
                .setContentTitle(title)
                .setContentText(subtitle.isEmpty() ? title : subtitle)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setColor(accentColor)
                .setVisibility(Notification.VISIBILITY_PRIVATE)
                .setContentIntent(tapIntent);

        if (Build.VERSION.SDK_INT >= 31) {
            if ("workout".equals(kind)) builder.setCategory(Notification.CATEGORY_WORKOUT);
            else if ("focus".equals(kind)) builder.setCategory(Notification.CATEGORY_STOPWATCH);
            else builder.setCategory(Notification.CATEGORY_PROGRESS);
        } else {
            builder.setCategory(Notification.CATEGORY_PROGRESS);
        }

        boolean hasLiveTimer = ("countdown".equals(timerMode) || "stopwatch".equals(timerMode)) && whenMillis > 0;
        if ("countdown".equals(timerMode) && whenMillis > 0) {
            builder.setWhen(whenMillis).setShowWhen(true).setUsesChronometer(true).setChronometerCountDown(true)
                    .setTimeoutAfter(Math.max(1L, whenMillis - System.currentTimeMillis()));
        } else if ("stopwatch".equals(timerMode) && whenMillis > 0) {
            builder.setWhen(whenMillis).setShowWhen(true).setUsesChronometer(true).setChronometerCountDown(false);
        } else {
            builder.setShowWhen(false).setUsesChronometer(false);
        }

        if (Build.VERSION.SDK_INT >= 36) {
            if (!chip.isEmpty()) {
                builder.setShortCriticalText(chip.length() > 7 ? chip.substring(0, 7) : chip);
            }
            if (maxProgress > 0) {
                Notification.ProgressStyle style = new Notification.ProgressStyle()
                        .setStyledByProgress(true)
                        .addProgressSegment(new Notification.ProgressStyle.Segment(maxProgress).setColor(accentColor))
                        .setProgress(Math.min(progress, maxProgress));
                builder.setStyle(style);
            }
        } else {
            if (maxProgress > 0) {
                builder.setProgress(maxProgress, Math.min(progress, maxProgress), false);
            } else if (!subtitle.isEmpty()) {
                builder.setStyle(new Notification.BigTextStyle().bigText(subtitle));
            }
        }

        JSONArray actions = data.optJSONArray("actions");
        if (actions != null) {
            int count = Math.min(3, actions.length());
            for (int index = 0; index < count; index++) {
                JSONObject actionObj = actions.optJSONObject(index);
                if (actionObj == null) continue;
                String actionId = actionObj.optString("id", "");
                String label = clamp(actionObj.optString("label", "").trim(), 28);
                if (!ACTION_ID.matcher(actionId).matches() || !isAllowedCommand(actionId) || label.isEmpty()) continue;
                PendingIntent actionPending;
                if ("finish-workout".equals(actionId)) {
                    Intent activityAction = new Intent(context, MainActivity.class)
                            .setAction(ACTION_ISLAND)
                            .putExtra(EXTRA_COMMAND, actionId)
                            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
                    actionPending = PendingIntent.getActivity(context, 4210 + index, activityAction,
                            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
                } else {
                    Intent broadcast = new Intent(context, LiveIslandActionReceiver.class)
                            .setAction(ACTION_ISLAND)
                            .putExtra(EXTRA_COMMAND, actionId);
                    actionPending = PendingIntent.getBroadcast(context, 4210 + index, broadcast,
                            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
                }
                Notification.Action action = new Notification.Action.Builder(
                        Icon.createWithResource(context, R.drawable.ic_reminder_notification),
                        label,
                        actionPending).build();
                builder.addAction(action);
            }
        }

        Bundle extras = new Bundle();
        extras.putBoolean("android.requestPromotedOngoing", true);
        String xiaomiParam = buildXiaomiFocusParam(
                kind, title, subtitle, chip, timerMode, whenMillis, hasLiveTimer, expandFirst);
        if (xiaomiParam != null) extras.putString("miui.focus.param", xiaomiParam);
        builder.addExtras(extras);

        try {
            context.getSystemService(NotificationManager.class).notify(NOTIFICATION_ID, builder.build());
            return "{\"ok\":true,\"active\":true}";
        } catch (SecurityException error) {
            return "{\"ok\":false,\"reason\":\"permission\"}";
        }
    }

    private static String buildXiaomiFocusParam(
            String kind, String title, String subtitle, String chip,
            String timerMode, long whenMillis, boolean hasLiveTimer, boolean expandFirst) {
        try {
            String kindLabel = switch (kind) {
                case "focus" -> "Foco";
                case "workout" -> "Treino";
                case "pinned" -> "Agora";
                default -> "Caderno";
            };
            JSONObject textInfo = new JSONObject()
                    .put("frontTitle", kindLabel)
                    .put("title", title)
                    .put("content", subtitle.isEmpty() ? kindLabel : subtitle);

            JSONObject imageTextInfoLeft = new JSONObject()
                    .put("type", 1)
                    .put("textInfo", textInfo);

            JSONObject rightInfo = new JSONObject();
            if (hasLiveTimer) {
                rightInfo.put("timerInfo", new JSONObject()
                        .put("timerType", "countdown".equals(timerMode) ? -1 : 1)
                        .put("timerWhen", whenMillis)
                        .put("timerSystemCurrent", System.currentTimeMillis()));
            } else {
                rightInfo.put("textInfo", new JSONObject()
                        .put("title", chip.isEmpty() ? "Ativo" : chip));
            }

            JSONObject bigIslandArea = new JSONObject()
                    .put("imageTextInfoLeft", imageTextInfoLeft)
                    .put("sameWidthDigitInfo", rightInfo);

            JSONObject paramIsland = new JSONObject()
                    .put("islandProperty", 1)
                    .put("islandTimeout", 3600)
                    .put("bigIslandArea", bigIslandArea)
                    .put("smallIslandArea", new JSONObject().put("layoutType", 1));

            JSONObject baseInfo = new JSONObject()
                    .put("type", 1)
                    .put("title", title)
                    .put("content", subtitle.isEmpty() ? kindLabel : subtitle);

            JSONObject paramV2 = new JSONObject()
                    .put("protocol", 1)
                    .put("business", "caderno_live")
                    .put("enableFloat", expandFirst)
                    .put("updatable", true)
                    .put("ticker", title)
                    .put("aodTitle", title)
                    .put("baseInfo", baseInfo)
                    .put("param_island", paramIsland);

            return new JSONObject().put("param_v2", paramV2).toString();
        } catch (JSONException error) {
            return null;
        }
    }

    private static String clamp(String value, int maxLength) {
        if (value == null) return "";
        return value.length() <= maxLength ? value : value.substring(0, maxLength);
    }
}

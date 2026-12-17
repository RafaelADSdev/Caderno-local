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
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Shader;
import android.graphics.drawable.Drawable;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.text.SpannableString;
import android.text.style.TypefaceSpan;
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
    static final int NOTIFICATION_ID = 42;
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

    private static final Handler CLOCK = new Handler(Looper.getMainLooper());
    private static Runnable ticker;
    private static Notification runningCard;
    private static volatile Notification panelCard;

    static Notification panelCard() { return panelCard; }

    private static void stopClock() {
        if (ticker != null) CLOCK.removeCallbacks(ticker);
        ticker = null;
        runningCard = null;
        CLOCK.post(() -> {
            synchronized (LiveIslandNotifier.class) {
                if (ticker == null) IslandTimerService.detach();
            }
        });
    }

    static synchronized void cancel(Context context) {
        panelCard = null;
        stopClock();
        context.getSystemService(NotificationManager.class).cancel(NOTIFICATION_ID);
    }

    @SuppressLint("MissingPermission")
    static synchronized String sync(Context context, String payload) {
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

        boolean workout = "workout".equals(kind);
        boolean session = workout || "focus".equals(kind);
        Intent openIntent = new Intent(context, session ? TimerPanelActivity.class : MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        if (session) openIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        PendingIntent tapIntent = PendingIntent.getActivity(
                context, 4200, openIntent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        int symbol = workout ? R.drawable.ic_live_workout
                : session ? R.drawable.ic_live_focus : R.drawable.ic_reminder_notification;
        Notification.Builder builder = new Notification.Builder(context, CHANNEL_ID)
                .setSmallIcon(symbol)
                .setContentTitle(title)
                .setContentText(subtitle.isEmpty() ? title : subtitle)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setColor(accentColor)
                .setVisibility(Notification.VISIBILITY_PRIVATE)
                .setContentIntent(tapIntent);

        if (session) {
            builder.setLargeIcon(sessionIcon(context, symbol, workout))
                    .setColor(workout ? 0xff087965 : 0xff6643bd)
                    .setContentText(title)
                    .setSubText("none".equals(timerMode) ? "Em pausa" : workout ? "Treino" : "Foco");
        }

        if (Build.VERSION.SDK_INT >= 31) {
            if ("workout".equals(kind)) builder.setCategory(Notification.CATEGORY_WORKOUT);
            else if ("focus".equals(kind)) builder.setCategory(Notification.CATEGORY_STOPWATCH);
            else builder.setCategory(Notification.CATEGORY_PROGRESS);
        } else {
            builder.setCategory(Notification.CATEGORY_PROGRESS);
        }

        boolean hasLiveTimer = ("countdown".equals(timerMode) || "stopwatch".equals(timerMode)) && whenMillis > 0;
        builder.setShowWhen(false);
        if (!session && Build.VERSION.SDK_INT >= 36 && !chip.isEmpty()) {
            builder.setShortCriticalText(chip);
        }
        if (session && !hasLiveTimer && maxProgress > 0) {
            builder.setProgress(maxProgress, Math.min(progress, maxProgress), false);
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
                if (session && "dismiss-island".equals(actionId)) {
                    label = "Painel";
                    actionPending = tapIntent;
                } else if ("finish-workout".equals(actionId)) {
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

        stopClock();
        if (!session) panelCard = null;
        if (session) {
            final String activity = title;
            builder.setDeleteIntent(PendingIntent.getBroadcast(context, 4240,
                    new Intent(context, LiveIslandActionReceiver.class).setAction(ACTION_ISLAND)
                            .putExtra(EXTRA_COMMAND, "dismiss-island"), PendingIntent.FLAG_IMMUTABLE));
            boolean countdown = "countdown".equals(timerMode);
            NotificationManager manager = context.getSystemService(NotificationManager.class);
            PowerManager power = context.getSystemService(PowerManager.class);
            // HyperOS can use the title instead of the system chronometer in compact mode.
            // Reuse the notification and its actions. Derive time from the original anchor.
            Runnable timer = new Runnable() {
                private boolean first = true;

                @Override
                public void run() {
                    synchronized (LiveIslandNotifier.class) {
                        if (ticker != this) return;
                        long now = System.currentTimeMillis();
                        long seconds = IslandClock.seconds(whenMillis, now, countdown);
                        if (countdown && seconds == 0) {
                            cancel(context);
                            return;
                        }
                        if (first || power.isInteractive()) {
                            String time = hasLiveTimer ? IslandClock.display(seconds) : chip;
                            SpannableString digits = new SpannableString(time);
                            digits.setSpan(new TypefaceSpan("monospace"), 0, time.length(), 0);
                            builder.setContentTitle(digits);
                            if (Build.VERSION.SDK_INT >= 36) builder.setShortCriticalText(time);
                            if (maxProgress > 0 && countdown) {
                                int done = (int) Math.max(0, maxProgress - seconds);
                                if (Build.VERSION.SDK_INT >= 36) {
                                    builder.setStyle(new Notification.ProgressStyle()
                                            .addProgressSegment(new Notification.ProgressStyle.Segment(maxProgress)
                                                    .setColor(accentColor)).setProgress(done));
                                } else builder.setProgress(maxProgress, done, false);
                            }
                            if (countdown) builder.setTimeoutAfter(Math.max(1, whenMillis - now));
                            Bundle details = new Bundle();
                            details.putBoolean("android.requestPromotedOngoing", true);
                            details.putString("caderno.kind", kind);
                            details.putBoolean("caderno.running", hasLiveTimer);
                            details.putLong("caderno.anchor", whenMillis);
                            details.putInt("caderno.total", maxProgress);
                            details.putInt("caderno.progress", progress);
                            details.putString("miui.focus.param", buildXiaomiFocusParam(kind, time, activity,
                                    time, timerMode, whenMillis, hasLiveTimer, first && expandFirst));
                            builder.addExtras(details);
                            try {
                                Notification card = builder.build();
                                runningCard = card;
                                manager.notify(NOTIFICATION_ID, card);
                                panelCard = card;
                                if (first && hasLiveTimer) IslandTimerService.begin(context);
                            } catch (SecurityException denied) {
                                stopClock();
                                return;
                            }
                            first = false;
                        }
                        if (hasLiveTimer) CLOCK.postDelayed(this, IslandClock.nextTick(whenMillis, now));
                        else stopClock();
                    }
                }
            };
            ticker = timer;
            timer.run();
            if (!notificationsAllowed(context)) return "{\"ok\":false,\"reason\":\"permission\"}";
            return "{\"ok\":true,\"active\":true}";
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

    static synchronized Notification runningNotification() {
        return runningCard;
    }

    private static Bitmap sessionIcon(Context context, int symbol, boolean workout) {
        Bitmap image = Bitmap.createBitmap(144, 144, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(image);
        Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG);
        fill.setShader(new LinearGradient(0, 0, 144, 144,
                workout ? 0xff139a80 : 0xff9272ed, workout ? 0xff074c49 : 0xff43268e,
                Shader.TileMode.CLAMP));
        canvas.drawCircle(72, 72, 71, fill);
        fill.setShader(null);
        fill.setColor(0x77ffffff);
        fill.setStyle(Paint.Style.STROKE);
        fill.setStrokeWidth(3);
        canvas.drawCircle(72, 72, 63, fill);
        Drawable glyph = context.getDrawable(symbol);
        if (glyph != null) {
            glyph.setBounds(25, 25, 119, 119);
            if (workout) canvas.rotate(-35, 72, 72);
            glyph.draw(canvas);
        }
        return image;
    }

    static String buildXiaomiFocusParam(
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

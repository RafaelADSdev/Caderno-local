package br.app.cadernolocal;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.util.Log;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

final class ReminderScheduler {
    static final String CHANNEL_ID = "reminders";
    static final String ACTION_DUE = "br.app.cadernolocal.REMINDER_DUE";
    static final String ACTION_OPEN = "br.app.cadernolocal.OPEN_REMINDERS";
    private static final String TAG = "CadernoReminders";
    private static final String PREFS = "scheduled_reminders";
    private static final String SNAPSHOT = "snapshot";
    private static final int LIMIT = 5_000;
    private static final int PAYLOAD_LIMIT = 5 * 1024 * 1024;
    private static final int NOTIFICATION_ID = 1;
    private static final long LATE_LIMIT_MILLIS = 24 * 60 * 60 * 1000;
    private static final Pattern ID = Pattern.compile("[A-Za-z0-9_-]{1,64}");
    private static final Pattern DATE = Pattern.compile("[0-9]{4}-[0-9]{2}-[0-9]{2}");
    private static final Pattern TIME = Pattern.compile("[0-9]{2}:[0-9]{2}");
    private static final ExecutorService WORKER = Executors.newSingleThreadExecutor();

    private record Entry(String id, String title, String details, LocalDateTime start,
                         ReminderRecurrence.Repeat repeat, int interval, LocalDateTime next) {
        Entry withNext(LocalDateTime occurrence) {
            return new Entry(id, title, details, start, repeat, interval, occurrence);
        }

        boolean hasSameSchedule(Entry previous) {
            return previous != null && start.equals(previous.start)
                    && repeat == previous.repeat && interval == previous.interval;
        }

        LocalDateTime firstAtOrAfter(LocalDateTime threshold) {
            return ReminderRecurrence.firstAtOrAfter(start, repeat, interval, threshold);
        }
    }

    private ReminderScheduler() {}

    static void runAsync(Runnable action) {
        WORKER.execute(action);
    }

    static void prepareChannel(Context context) {
        NotificationChannel channel = new NotificationChannel(CHANNEL_ID,
                context.getString(R.string.reminder_channel), NotificationManager.IMPORTANCE_HIGH);
        channel.setDescription(context.getString(R.string.reminder_channel_description));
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

    static boolean exactAllowed(Context context) {
        return Build.VERSION.SDK_INT < 31
                || context.getSystemService(AlarmManager.class).canScheduleExactAlarms();
    }

    static synchronized String getStatus(Context context) {
        try {
            return result(context, readPlan(context), true);
        } catch (JSONException | RuntimeException error) {
            return failure(context);
        }
    }

    static synchronized String replace(Context context, String payload) {
        try {
            if (payload == null || payload.length() > PAYLOAD_LIMIT) return failure(context);
            JSONArray rows = new JSONArray(payload);
            if (rows.length() > LIMIT) return failure(context);
            Map<String, Entry> previous = readPlan(context);
            Map<String, Entry> plan = new LinkedHashMap<>();
            LocalDateTime currentTime = LocalDateTime.now();
            for (int index = 0; index < rows.length(); index++) {
                Entry entry = readEntry(rows.getJSONObject(index));
                Entry prior = previous.get(entry.id);
                Entry updated = entry.withNext(entry.hasSameSchedule(prior)
                        ? prior.next : entry.firstAtOrAfter(currentTime));
                if (plan.put(entry.id, updated) != null) return failure(context);
            }
            if (!previous.equals(plan) && !writePlan(context, plan)) return failure(context);
            NotificationManager manager = context.getSystemService(NotificationManager.class);
            for (String id : previous.keySet()) {
                if (!plan.containsKey(id)) manager.cancel(id, NOTIFICATION_ID);
            }
            program(context, plan, ZoneId.systemDefault());
            return result(context, plan, true);
        } catch (JSONException | RuntimeException error) {
            return failure(context);
        }
    }

    static synchronized void refresh(Context context) {
        try {
            Map<String, Entry> plan = readPlan(context);
            if (notificationsAllowed(context)) deliverDue(context, plan);
            program(context, plan, ZoneId.systemDefault());
        } catch (JSONException | RuntimeException error) {
            Log.w(TAG, "Could not restore the next reminder alarm");
        }
    }

    private static void deliverDue(Context context, Map<String, Entry> plan) throws JSONException {
        ZoneId zone = ZoneId.systemDefault();
        Instant now = Instant.now();
        LocalDateTime nowLocal = LocalDateTime.ofInstant(now, zone);
        Map<String, Entry> updated = new LinkedHashMap<>(plan);
        Map<String, Entry> due = new LinkedHashMap<>();
        for (Entry entry : plan.values()) {
            if (entry.next == null) continue;
            Instant trigger = entry.next.atZone(zone).toInstant();
            if (trigger.isAfter(now)) continue;
            if (now.toEpochMilli() - trigger.toEpochMilli() <= LATE_LIMIT_MILLIS) {
                due.put(entry.id, entry);
            }
            // A backward clock adjustment must not replay a delivered local occurrence.
            LocalDateTime cutoff = entry.next.isAfter(nowLocal) ? entry.next : nowLocal;
            updated.put(entry.id, entry.withNext(entry.firstAtOrAfter(cutoff.plusNanos(1))));
        }
        if (plan.equals(updated)) return;
        if (!writePlan(context, updated)) {
            // Give a transient write error time to clear before the next OS wakeup.
            scheduleAt(context, now.toEpochMilli() + 60_000);
            throw new IllegalStateException("Cannot save reminder progress");
        }
        plan.putAll(updated);
        prepareChannel(context);
        for (Entry entry : due.values()) postNotification(context, entry);
    }

    private static void program(Context context, Map<String, Entry> plan, ZoneId zone) {
        long earliest = Long.MAX_VALUE;
        if (notificationsAllowed(context)) {
            for (Entry entry : plan.values()) {
                if (entry.next != null) {
                    earliest = Math.min(earliest, entry.next.atZone(zone).toInstant().toEpochMilli());
                }
            }
        }
        if (earliest == Long.MAX_VALUE) {
            PendingIntent current = alarmIntent(context, PendingIntent.FLAG_NO_CREATE);
            if (current != null) context.getSystemService(AlarmManager.class).cancel(current);
            return;
        }
        scheduleAt(context, Math.max(System.currentTimeMillis() + 1000, earliest));
    }

    @SuppressLint("ScheduleExactAlarm") // Permission checked before scheduling.
    private static void scheduleAt(Context context, long trigger) {
        AlarmManager alarms = context.getSystemService(AlarmManager.class);
        PendingIntent operation = alarmIntent(context, PendingIntent.FLAG_UPDATE_CURRENT);
        if (exactAllowed(context)) {
            try {
                alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, trigger, operation);
                return;
            } catch (SecurityException ignored) {
                // Permission revocation can race the check.
            }
        }
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, trigger, operation);
    }

    private static PendingIntent alarmIntent(Context context, int flags) {
        Intent intent = new Intent(context, ReminderAlarmReceiver.class).setAction(ACTION_DUE);
        return PendingIntent.getBroadcast(context, 0, intent, flags | PendingIntent.FLAG_IMMUTABLE);
    }

    @SuppressLint("MissingPermission") // Android 13+ may revoke permission between check and notify.
    private static void postNotification(Context context, Entry entry) {
        if (!notificationsAllowed(context)) return;
        Intent open = new Intent(context, MainActivity.class).setAction(ACTION_OPEN)
                .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent tap = PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_IMMUTABLE);
        String text = entry.details.isEmpty() ? context.getString(R.string.reminder_notification_text)
                : entry.details;
        Notification notification = new Notification.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_reminder_notification)
                .setContentTitle(entry.title)
                .setContentText(text)
                .setStyle(new Notification.BigTextStyle().bigText(text))
                .setContentIntent(tap)
                .setVisibility(Notification.VISIBILITY_PRIVATE)
                .setCategory(Notification.CATEGORY_REMINDER)
                .setAutoCancel(true)
                .build();
        try {
            context.getSystemService(NotificationManager.class).notify(entry.id, NOTIFICATION_ID,
                    notification);
        } catch (SecurityException ignored) {
            // The Android notification permission can be changed while an alarm runs.
        }
    }

    private static SharedPreferences settings(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private static Map<String, Entry> readPlan(Context context) throws JSONException {
        JSONArray rows = new JSONArray(settings(context).getString(SNAPSHOT, "[]"));
        Map<String, Entry> plan = new LinkedHashMap<>();
        for (int index = 0; index < rows.length(); index++) {
            JSONObject stored = rows.getJSONObject(index);
            Entry entry = readEntry(stored);
            String next = string(stored, "next");
            plan.put(entry.id, entry.withNext(next.isEmpty() ? null : LocalDateTime.parse(next)));
        }
        return plan;
    }

    private static boolean writePlan(Context context, Map<String, Entry> plan) throws JSONException {
        JSONArray rows = new JSONArray();
        for (Entry entry : plan.values()) {
            rows.put(new JSONObject()
                    .put("id", entry.id).put("title", entry.title).put("details", entry.details)
                    .put("date", entry.start.toLocalDate().toString())
                    .put("time", entry.start.toLocalTime().toString())
                    .put("repeat", entry.repeat.wireValue).put("intervalDays", entry.interval)
                    .put("next", entry.next == null ? "" : entry.next.toString()));
        }
        return settings(context).edit().putString(SNAPSHOT, rows.toString()).commit();
    }

    private static Entry readEntry(JSONObject row) throws JSONException {
        String id = string(row, "id");
        String title = string(row, "title").trim();
        String details = string(row, "details").trim();
        String date = string(row, "date");
        String time = string(row, "time");
        if (!ID.matcher(id).matches() || title.isEmpty() || title.length() > 160
                || !DATE.matcher(date).matches() || date.startsWith("0000")
                || !TIME.matcher(time).matches()) {
            throw new JSONException("Invalid reminder");
        }
        ReminderRecurrence.Repeat repeat = ReminderRecurrence.Repeat.parse(string(row, "repeat"));
        int interval = row.optInt("intervalDays", 0);
        if (repeat == ReminderRecurrence.Repeat.INTERVAL && (interval < 1 || interval > 365)) {
            throw new JSONException("Invalid reminder interval");
        }
        LocalDateTime start = LocalDate.parse(date).atTime(LocalTime.parse(time));
        if (details.length() > 480) details = details.substring(0, 480);
        return new Entry(id, title, details, start, repeat,
                repeat == ReminderRecurrence.Repeat.INTERVAL ? interval : 0, null);
    }

    private static String string(JSONObject row, String key) throws JSONException {
        Object value = row.get(key);
        if (value instanceof String text) return text;
        throw new JSONException("Invalid reminder field");
    }

    private static String result(Context context, Map<String, Entry> plan, boolean ok) {
        boolean notifications = notificationsAllowed(context);
        long scheduled = notifications ? plan.values().stream().filter(entry -> entry.next != null).count() : 0;
        Map<String, Object> state = new LinkedHashMap<>();
        state.put("supported", true);
        state.put("notifications", notifications);
        state.put("exact", exactAllowed(context));
        state.put("scheduled", scheduled);
        state.put("ok", ok);
        return new JSONObject(state).toString();
    }

    private static String failure(Context context) {
        Log.w(TAG, "Could not synchronize reminders");
        return result(context, Collections.emptyMap(), false);
    }
}

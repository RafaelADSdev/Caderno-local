package br.app.cadernolocal;

import android.app.AlarmManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public final class ReminderAlarmReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        String action = intent.getAction();
        if (action == null) return;
        switch (action) {
            case ReminderScheduler.ACTION_DUE, Intent.ACTION_BOOT_COMPLETED,
                    Intent.ACTION_MY_PACKAGE_REPLACED, Intent.ACTION_TIME_CHANGED,
                    Intent.ACTION_TIMEZONE_CHANGED,
                    AlarmManager.ACTION_SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED -> {
                PendingResult pending = goAsync();
                Context application = context.getApplicationContext();
                ReminderScheduler.runAsync(() -> {
                    try {
                        ReminderScheduler.refresh(application);
                    } finally {
                        pending.finish();
                    }
                });
            }
            default -> { }
        }
    }
}

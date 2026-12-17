package br.app.cadernolocal;

import android.app.Service;
import android.app.Notification;
import android.content.Context;
import android.content.Intent;
import android.os.IBinder;

// Keep only a user-started running timer alive while the WebView is suspended.
public final class IslandTimerService extends Service {
    private static IslandTimerService active;

    static void begin(Context context) {
        try {
            context.startService(new Intent(context, IslandTimerService.class));
        } catch (IllegalStateException | SecurityException restricted) {
            // A background restore can be restricted. The existing notification still works.
        }
    }

    static void detach() {
        if (active == null) return;
        active.stopForeground(STOP_FOREGROUND_DETACH);
        active.stopSelf();
        active = null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        synchronized (LiveIslandNotifier.class) {
            Notification card = LiveIslandNotifier.runningNotification();
            if (card != null) {
                try {
                    startForeground(LiveIslandNotifier.NOTIFICATION_ID, card);
                    active = this;
                    return START_NOT_STICKY;
                } catch (IllegalStateException | SecurityException restricted) {
                    // The app can continue ticking while its process is active.
                }
            }
        }
        stopSelf(startId);
        return START_NOT_STICKY;
    }

    @Override
    public void onDestroy() {
        if (active == this) {
            active = null;
            LiveIslandNotifier.cancel(this);
        }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) { return null; }
}

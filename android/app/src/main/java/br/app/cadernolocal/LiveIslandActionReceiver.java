package br.app.cadernolocal;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public final class LiveIslandActionReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || !LiveIslandNotifier.ACTION_ISLAND.equals(intent.getAction())) return;
        String command = intent.getStringExtra(LiveIslandNotifier.EXTRA_COMMAND);
        if (!LiveIslandNotifier.isAllowedCommand(command)) return;
        Context application = context.getApplicationContext();
        if ("dismiss-island".equals(command)) {
            LiveIslandNotifier.cancel(application);
        }
        LiveIslandNotifier.enqueueAction(application, command);
    }
}

package br.app.cadernolocal;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.net.Network;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;

public final class NewsRefreshService extends JobService {
    private static final int JOB_ID = 1642;
    private final Handler main = new Handler(Looper.getMainLooper());
    private JobParameters active;
    private NewsRepository.Refresh refresh;

    static void schedule(Context context) {
        JobScheduler scheduler = context.getSystemService(JobScheduler.class);
        if (scheduler == null) return;
        try {
            if (scheduler.getPendingJob(JOB_ID) != null) return;
            JobInfo job = new JobInfo.Builder(JOB_ID, new ComponentName(context, NewsRefreshService.class))
                    .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                    .setPeriodic(30 * 60_000L)
                    .setPersisted(true)
                    .build();
            if (scheduler.schedule(job) != JobScheduler.RESULT_SUCCESS) {
                Log.w("CadernoNews", "Periodic news refresh could not be scheduled");
            }
        } catch (IllegalArgumentException | SecurityException unavailable) {
            Log.w("CadernoNews", "Periodic news refresh not available");
        }
    }

    @Override
    public boolean onStartJob(JobParameters params) {
        Network network = Build.VERSION.SDK_INT >= 28 ? params.getNetwork() : null;
        refresh = NewsRepository.get(this).refresh(false, network,
                () -> main.post(() -> {
                    if (active != params) return;
                    active = null;
                    refresh = null;
                    jobFinished(params, false);
                }));
        active = refresh == null ? null : params;
        return refresh != null;
    }

    @Override
    public boolean onStopJob(JobParameters params) {
        if (active == params) cancelRefresh();
        return true;
    }

    @Override
    public void onDestroy() {
        cancelRefresh();
        super.onDestroy();
    }

    private void cancelRefresh() {
        if (refresh != null) refresh.cancel();
        active = null;
        refresh = null;
    }
}

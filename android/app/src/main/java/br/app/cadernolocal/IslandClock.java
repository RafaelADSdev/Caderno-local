package br.app.cadernolocal;

import java.util.Locale;

final class IslandClock {
    private IslandClock() {}

    static long seconds(long anchor, long now, boolean countdown) {
        return countdown ? Math.max(0, anchor - now + 999) / 1000
                : Math.max(0, now - anchor) / 1000;
    }

    static String display(long seconds) {
        long hours = seconds / 3600;
        return hours == 0
                ? String.format(Locale.ROOT, "%02d:%02d", seconds / 60, seconds % 60)
                : String.format(Locale.ROOT, "%d:%02d:%02d", hours, seconds / 60 % 60, seconds % 60);
    }

    static long nextTick(long anchor, long now) {
        return 1000L - Math.floorMod(now - anchor, 1000L);
    }
}

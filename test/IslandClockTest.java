package br.app.cadernolocal;

public final class IslandClockTest {
    private static void check(long anchor, long now, boolean countdown, String expected) {
        String actual = IslandClock.display(IslandClock.seconds(anchor, now, countdown));
        if (!actual.equals(expected)) throw new AssertionError(actual + " != " + expected);
    }

    public static void main(String[] args) {
        long start = 1710000000123L;
        check(start, start, false, "00:00");
        check(start, start + 999, false, "00:00");
        check(start, start + 1000, false, "00:01");
        check(start, start + 34992, false, "00:34");
        check(start, start + 3599999, false, "59:59");
        check(start, start + 3600000, false, "1:00:00");
        check(start + 90000, start, true, "01:30");
        check(start + 90000, start + 89999, true, "00:01");
        check(start + 90000, start + 92000, true, "00:00");
        if (IslandClock.nextTick(start, start + 34992) != 8) throw new AssertionError();
        if (IslandClock.nextTick(start + 90000, start + 111) != 889) throw new AssertionError();
        System.out.println("IslandClock: 11 checks passed");
    }
}

package br.app.cadernolocal;

import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;

final class ReminderRecurrence {
    enum Repeat {
        ONCE("Nunca"),
        HOURLY("Horária"),
        DAILY("Diária"),
        INTERVAL("Intervalo"),
        WEEKLY("Semanal"),
        MONTHLY("Mensal");

        final String wireValue;

        Repeat(String wireValue) {
            this.wireValue = wireValue;
        }

        static Repeat parse(String wireValue) {
            for (Repeat repeat : values()) {
                if (repeat.wireValue.equals(wireValue)) return repeat;
            }
            throw new IllegalArgumentException("Invalid reminder recurrence");
        }
    }

    private ReminderRecurrence() {}

    static LocalDateTime firstAtOrAfter(
            LocalDateTime start, Repeat repeat, int intervalDays, LocalDateTime threshold) {
        if (!start.isBefore(threshold)) return start;
        LocalDateTime occurrence = switch (repeat) {
            case ONCE -> null;
            case HOURLY -> periodic(start, threshold, ChronoUnit.HOURS, 1);
            case DAILY -> periodic(start, threshold, ChronoUnit.DAYS, 1);
            case INTERVAL -> periodic(start, threshold, ChronoUnit.DAYS, intervalDays);
            case WEEKLY -> periodic(start, threshold, ChronoUnit.DAYS, 7);
            case MONTHLY -> monthly(start, threshold);
        };
        return occurrence != null && occurrence.getYear() <= 9999 ? occurrence : null;
    }

    private static LocalDateTime periodic(
            LocalDateTime start, LocalDateTime threshold, ChronoUnit unit, int step) {
        long periods = unit.between(start, threshold) / step;
        LocalDateTime occurrence = start.plus(periods * step, unit);
        return occurrence.isBefore(threshold) ? occurrence.plus(step, unit) : occurrence;
    }

    private static LocalDateTime monthly(LocalDateTime start, LocalDateTime threshold) {
        YearMonth month = YearMonth.from(threshold);
        int day = start.getDayOfMonth();
        while (month.getYear() <= 9999) {
            if (day <= month.lengthOfMonth()) {
                LocalDateTime occurrence = month.atDay(day).atTime(start.toLocalTime());
                if (!occurrence.isBefore(threshold)) return occurrence;
            }
            month = month.plusMonths(1);
        }
        return null;
    }
}

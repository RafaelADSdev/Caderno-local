package br.app.cadernolocal;

import static org.junit.Assert.*;
import static org.robolectric.Shadows.shadowOf;

import android.Manifest;
import android.app.NotificationManager;
import android.graphics.Color;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.GraphicsMode;

@RunWith(RobolectricTestRunner.class)
@Config(sdk = 34)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
public class IslandPaletteTest {
    @Test public void workoutUsesVioletEvenWithLegacyAccent() throws Exception {
        var app = RuntimeEnvironment.getApplication();
        shadowOf(app).grantPermissions(Manifest.permission.POST_NOTIFICATIONS);
        LiveIslandNotifier.prepareChannel(app);
        var payload = new org.json.JSONObject().put("active", true).put("kind", "workout")
                .put("timerMode", "none").put("chip", "00:06").put("accentHex", "#2f9468");
        LiveIslandNotifier.sync(app, payload.toString());
        var notification = app.getSystemService(NotificationManager.class).getActiveNotifications()[0].getNotification();
        assertEquals(0xff6643bd, notification.color);
        var icon = LiveIslandNotifier.sessionIcon(app, R.drawable.ic_live_workout, true);
        int violet = 0;
        for (int y = 0; y < icon.getHeight(); y++) {
            for (int x = 0; x < icon.getWidth(); x++) {
                int pixel = icon.getPixel(x, y);
                if (Color.alpha(pixel) < 240) continue;
                assertTrue(Color.blue(pixel) >= Color.green(pixel));
                if (Color.blue(pixel) > Color.green(pixel) + 40) violet++;
            }
        }
        assertTrue(violet > 5000);
        LiveIslandNotifier.cancel(app);
    }
}

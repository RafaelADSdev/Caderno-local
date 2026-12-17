package br.app.cadernolocal;

import static org.junit.Assert.*;
import static org.robolectric.Shadows.shadowOf;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationManager;
import android.content.Intent;
import android.view.View;
import android.view.ViewGroup;
import android.widget.EditText;
import android.widget.TextView;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;

@RunWith(RobolectricTestRunner.class)
@Config(sdk = 34)
public class QuickCaptureTest {
    private View find(View view, String label) {
        if (view instanceof EditText && label.isEmpty()) return view;
        if (view instanceof TextView text && label.contentEquals(text.getText())) return view;
        if (view instanceof ViewGroup group) {
            for (int i = 0; i < group.getChildCount(); i++) {
                View match = find(group.getChildAt(i), label);
                if (match != null) return match;
            }
        }
        return null;
    }

    @Test public void notificationOpensEditorWithoutRemoteInput() throws Exception {
        var app = RuntimeEnvironment.getApplication();
        shadowOf(app).grantPermissions(Manifest.permission.POST_NOTIFICATIONS);
        LiveIslandNotifier.prepareChannel(app);
        QuickCapture.show(app, "test-account");
        Notification card = app.getSystemService(NotificationManager.class).getActiveNotifications()[0].getNotification();
        assertEquals(3, card.actions.length);
        assertEquals(card.contentIntent, card.actions[0].actionIntent);
        for (int i = 0; i < 2; i++) {
            assertNull(card.actions[i].getRemoteInputs());
            card.actions[i].actionIntent.send();
            Intent intent = shadowOf(app).getNextStartedActivity();
            assertEquals(CapturePanelActivity.class.getName(), intent.getComponent().getClassName());
            try (var controller = Robolectric.buildActivity(CapturePanelActivity.class, intent).setup()) {
                View root = controller.get().getWindow().getDecorView();
                EditText field = (EditText) find(root, "");
                View save = find(root, i == 0 ? "Salvar nota" : "Criar tarefa");
                assertFalse(save.isEnabled());
                field.setText("Comprar café");
                assertTrue(save.isEnabled());
                find(root, i == 0 ? "Tarefa" : "Nota").performClick();
                assertEquals("Comprar café", field.getText().toString());
                assertTrue(find(root, i == 0 ? "Criar tarefa" : "Salvar nota").isEnabled());
            }
        }
        QuickCapture.hide(app);
        assertEquals(0, app.getSystemService(NotificationManager.class).getActiveNotifications().length);
    }
}

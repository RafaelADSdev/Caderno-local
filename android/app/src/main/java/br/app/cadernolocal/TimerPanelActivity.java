package br.app.cadernolocal;

import android.app.Activity;
import android.app.Notification;
import android.app.PendingIntent;
import android.content.Intent;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.content.res.ColorStateList;
import android.os.Bundle;
import android.os.SystemClock;
import android.text.TextUtils;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.ImageButton;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

/** A floating activity opened by the notification, independent of the main WebView. */
public final class TimerPanelActivity extends Activity {
    private static final int WHITE = 0xfff8f8fc;
    private static final int MUTED = 0xffb7b7c5;
    private int accent;
    private boolean workout;
    private TextView clock, status, toggle;
    private Dial dial;
    private long pendingUntil;
    private Boolean running;
    private Notification previous;

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private LinearLayout row() {
        LinearLayout layout = new LinearLayout(this);
        layout.setGravity(Gravity.CENTER_VERTICAL);
        return layout;
    }

    private TextView label(String text, int size, int color) {
        TextView v = new TextView(this);
        v.setText(text);
        v.setTextColor(color);
        v.setTextSize(size);
        v.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
        v.setIncludeFontPadding(false);
        v.setSingleLine();
        v.setEllipsize(TextUtils.TruncateAt.END);
        return v;
    }

    private static LinearLayout.LayoutParams flex(int height) {
        return new LinearLayout.LayoutParams(0, height, 1f);
    }

    private void pill(View view, int color) {
        GradientDrawable shape = new GradientDrawable();
        shape.setColor(color);
        shape.setCornerRadius(dp(32));
        view.setBackground(new RippleDrawable(ColorStateList.valueOf(0x36ffffff), shape, null));
    }

    private void icon(TextView view, int id) {
        Drawable image = getDrawable(id).mutate();
        image.setTint(view.getCurrentTextColor());
        view.setCompoundDrawablesRelativeWithIntrinsicBounds(image, null, null, null);
        view.setCompoundDrawablePadding(dp(6));
    }

    private TextView button(String text, int color, int background, View.OnClickListener click) {
        TextView view = label(text, 15, color);
        view.setGravity(Gravity.CENTER);
        view.setPadding(dp(12), 0, dp(12), 0);
        view.setAutoSizeTextTypeUniformWithConfiguration(11, 15, 1, TypedValue.COMPLEX_UNIT_SP);
        pill(view, background);
        view.setOnClickListener(click);
        view.setFocusable(true);
        return view;
    }

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        Notification card = LiveIslandNotifier.panelCard();
        if (card == null) {
            startActivity(new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            finish();
            return;
        }
        workout = "workout".equals(card.extras.getString("caderno.kind"));
        accent = workout ? 0xff72e7bd : 0xffc1afff;
        setFinishOnTouchOutside(true);
        getWindow().setGravity(Gravity.TOP | Gravity.CENTER_HORIZONTAL);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        LinearLayout panel = row();
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setPadding(dp(20), dp(16), dp(20), dp(8));
        GradientDrawable surface = new GradientDrawable(GradientDrawable.Orientation.TL_BR,
                new int[]{workout ? 0xff16332f : 0xff30274c, 0xff14151c, 0xff101116});
        surface.setCornerRadius(dp(30));
        surface.setStroke(dp(1), 0x28ffffff);
        panel.setBackground(surface);

        LinearLayout header = row();
        ImageView badge = new ImageView(this);
        badge.setImageResource(workout ? R.drawable.ic_live_workout : R.drawable.ic_live_focus);
        badge.setColorFilter(accent);
        badge.setPadding(dp(9), dp(9), dp(9), dp(9));
        pill(badge, 0x18ffffff);
        header.addView(badge, dp(42), dp(42));
        LinearLayout heading = row();
        heading.setOrientation(LinearLayout.VERTICAL);
        heading.setPadding(dp(12), 0, dp(6), 0);
        status = label("", 11, accent);
        status.setLetterSpacing(0.1f);
        heading.addView(status);
        TextView name = label(card.extras.getCharSequence(Notification.EXTRA_TEXT, "").toString(), 18, WHITE);
        name.setPadding(0, dp(3), 0, 0);
        heading.addView(name);
        header.addView(heading, flex(-2));
        ImageButton close = new ImageButton(this);
        close.setImageResource(R.drawable.ic_panel_close);
        close.setContentDescription("Fechar painel");
        close.setOnClickListener(v -> finish());
        pill(close, 0x12ffffff);
        header.addView(close, dp(44), dp(44));
        panel.addView(header, -1, -2);

        LinearLayout face = row();
        clock = label("", 56, WHITE);
        clock.setTypeface(Typeface.create("sans-serif", Typeface.NORMAL));
        clock.setFontFeatureSettings("tnum");
        clock.setLetterSpacing(-0.035f);
        clock.setAutoSizeTextTypeUniformWithConfiguration(20, 58, 1, TypedValue.COMPLEX_UNIT_SP);
        clock.setGravity(Gravity.CENTER_VERTICAL);
        face.addView(clock, flex(dp(90)));
        dial = new Dial();
        face.addView(dial, dp(64), dp(64));
        panel.addView(face, -1, dp(104));

        LinearLayout controls = row();
        toggle = button("Pausar", 0xff11131a, accent, v -> invoke(0));
        controls.addView(toggle, flex(dp(50)));
        controls.addView(new View(this), dp(10), 1);
        TextView end = button(workout ? "Finalizar" : "Concluir", WHITE, 0xff303139, v -> invoke(1));
        icon(end, R.drawable.ic_panel_stop);
        controls.addView(end, flex(dp(50)));
        panel.addView(controls, -1, -2);
        LinearLayout footer = row();
        footer.addView(button("Abrir Caderno", MUTED, 0, v -> {
            startActivity(new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            finish();
        }), flex(dp(46)));
        footer.addView(button("Ocultar ilha", MUTED, 0, v -> {
            LiveIslandNotifier.cancel(this);
            LiveIslandNotifier.enqueueAction(this, "dismiss-island");
            finish();
        }), flex(dp(46)));
        panel.addView(footer, -1, -2);
        ScrollView scroll = new ScrollView(this);
        scroll.addView(panel);
        setContentView(scroll);
        getWindow().setLayout(Math.min(dp(410), getResources().getDisplayMetrics().widthPixels - dp(24)), -2);
        WindowManager.LayoutParams params = getWindow().getAttributes();
        params.y = dp(12);
        getWindow().setAttributes(params);
        panel.setAlpha(0);
        panel.setTranslationY(-dp(14));
        panel.animate().alpha(1).translationY(0).setDuration(180).start();
    }

    private void invoke(int index) {
        Notification card = LiveIslandNotifier.panelCard();
        if (card == null || workout != "workout".equals(card.extras.getString("caderno.kind"))
                || running == null || running != card.extras.getBoolean("caderno.running") || card.actions == null || card.actions.length <= index) {
            return;
        }
        try {
            if (workout && index == 1) {
                startActivity(new Intent(this, MainActivity.class)
                        .setAction(LiveIslandNotifier.ACTION_ISLAND)
                        .putExtra(LiveIslandNotifier.EXTRA_COMMAND, "finish-workout")
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP));
            } else {
                card.actions[index].actionIntent.send();
            }
            if (index == 1) finish();
            else {
                pendingUntil = SystemClock.elapsedRealtime() + 4500;
                toggle.setEnabled(false);
                toggle.setText("Aguarde");
            }
        } catch (PendingIntent.CanceledException expired) {
            finish();
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (clock != null) refresh.run();
    }

    @Override
    protected void onPause() {
        if (clock != null) clock.removeCallbacks(refresh);
        super.onPause();
    }

    private final Runnable refresh = new Runnable() {
        @Override public void run() {
            Notification card = LiveIslandNotifier.panelCard();
            if (card == null || workout != "workout".equals(card.extras.getString("caderno.kind"))) {
                finish();
                return;
            }
            boolean live = card.extras.getBoolean("caderno.running");
            if (running == null || running != live || (pendingUntil > 0 && SystemClock.elapsedRealtime() >= pendingUntil)) {
                if (pendingUntil > 0 && running != null && running == live) {
                    Toast.makeText(TimerPanelActivity.this, "Confira a conexão e tente novamente.", Toast.LENGTH_SHORT).show();
                }
                running = live;
                pendingUntil = 0;
                toggle.setEnabled(true);
                toggle.setText(live ? "Pausar" : "Retomar");
                icon(toggle, live ? R.drawable.ic_panel_pause : R.drawable.ic_panel_play);
                status.setText(!live ? "EM PAUSA" : workout ? "TREINO" : "FOCO");
            }
            if (card != previous) {
                previous = card;
                clock.setText(card.extras.getCharSequence(Notification.EXTRA_TITLE));
                int total = card.extras.getInt("caderno.total");
                long seconds = IslandClock.seconds(card.extras.getLong("caderno.anchor"), System.currentTimeMillis(), !workout);
                int done = live ? (int) Math.max(0, total - seconds) : card.extras.getInt("caderno.progress");
                if (workout && !live) {
                    String[] parts = clock.getText().toString().split(":");
                    try { seconds = Integer.parseInt(parts[parts.length - 1]); }
                    catch (NumberFormatException ignored) { seconds = 0; }
                }
                dial.fraction = workout ? seconds % 60 / 60f : done / (float) Math.max(1, total);
                dial.invalidate();
            }
            clock.postDelayed(this, 250);
        }
    };

    private final class Dial extends View {
        private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        float fraction;
        Dial() { super(TimerPanelActivity.this); }
        @Override protected void onDraw(Canvas c) {
            float r = getWidth() / 2f;
            c.translate(r, r);
            paint.setStrokeCap(Paint.Cap.ROUND);
            for (int i = 0; i < 60; i++) {
                paint.setColor(i < fraction * 60 ? accent : 0x42ffffff);
                paint.setStrokeWidth(i % 5 == 0 ? dp(2) : dp(1));
                c.drawLine(0, -r + dp(2), 0, -r + dp(i % 5 == 0 ? 10 : 7), paint);
                c.rotate(6);
            }
            paint.setColor(accent);
            c.rotate(fraction * 360);
            c.drawCircle(0, -r + dp(15), dp(3), paint);
        }
    }
}

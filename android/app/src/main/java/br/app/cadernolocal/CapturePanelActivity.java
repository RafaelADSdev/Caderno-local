package br.app.cadernolocal;

import android.app.Activity;
import android.content.res.ColorStateList;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.os.Bundle;
import android.text.Editable;
import android.text.InputType;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.webkit.CookieManager;
import android.widget.EditText;
import android.widget.ImageButton;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

public final class CapturePanelActivity extends Activity {
    private static final int LILAC = 0xffc6b5ff, MINT = 0xff7ce7c6, INK = 0xff161423;
    private String token;
    private boolean task, saving;
    private TextView notes, tasks, hint, submit;
    private ImageButton close;
    private EditText input;

    private int dp(int n) {
        return Math.round(n * getResources().getDisplayMetrics().density);
    }

    private LinearLayout row() {
        LinearLayout line = new LinearLayout(this);
        line.setGravity(Gravity.CENTER_VERTICAL);
        return line;
    }

    private GradientDrawable box(int color, int radius) {
        GradientDrawable shape = new GradientDrawable();
        shape.setColor(color);
        shape.setCornerRadius(dp(radius));
        return shape;
    }

    private TextView text(String value, int size, int color) {
        TextView v = new TextView(this);
        v.setText(value);
        v.setTextSize(size);
        v.setTextColor(color);
        v.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
        return v;
    }

    private void style(TextView v, int icon, int foreground, int background) {
        v.setGravity(Gravity.CENTER);
        v.setPadding(dp(13), 0, dp(13), 0);
        v.setTextColor(foreground);
        v.setFocusable(true);
        v.setBackground(new RippleDrawable(ColorStateList.valueOf(0x30ffffff), box(background, 24), null));
        var image = getDrawable(icon).mutate();
        image.setTint(foreground);
        v.setCompoundDrawablesRelativeWithIntrinsicBounds(image, null, null, null);
        v.setCompoundDrawablePadding(dp(6));
    }

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        token = getIntent().getStringExtra("token");
        if (QuickCapture.account(this, token).isEmpty()) {
            Toast.makeText(this, "Abra o Caderno para renovar o acesso.", Toast.LENGTH_LONG).show();
            finish();
            return;
        }
        setFinishOnTouchOutside(false);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        getWindow().setGravity(Gravity.TOP | Gravity.CENTER_HORIZONTAL);
        LinearLayout panel = row();
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setPadding(dp(16), dp(14), dp(16), dp(16));
        var surface = new GradientDrawable(GradientDrawable.Orientation.TL_BR,
                new int[]{0xff2d2842, 0xff181821, 0xff121218});
        surface.setCornerRadius(dp(28));
        surface.setStroke(dp(1), 0x32ffffff);
        panel.setBackground(surface);

        LinearLayout tabs = row();
        notes = text("Nota", 15, LILAC);
        tasks = text("Tarefa", 15, MINT);
        notes.setOnClickListener(v -> select(false));
        tasks.setOnClickListener(v -> select(true));
        tabs.addView(notes, -2, dp(44));
        tabs.addView(tasks, -2, dp(44));
        tabs.addView(new View(this), new LinearLayout.LayoutParams(0, 1, 1));
        close = new ImageButton(this);
        close.setImageResource(R.drawable.ic_panel_close);
        close.setContentDescription("Fechar");
        close.setBackground(box(0x16ffffff, 24));
        close.setOnClickListener(v -> finish());
        tabs.addView(close, dp(44), dp(44));
        panel.addView(tabs, -1, -2);

        input = new EditText(this);
        input.setBackground(null);
        input.setTextSize(20);
        input.setTextColor(0xfffaf9ff);
        input.setHintTextColor(0xffb5afc9);
        input.setPadding(dp(6), dp(18), dp(6), dp(16));
        input.setMinLines(3);
        input.setMaxLines(6);
        input.setGravity(Gravity.TOP | Gravity.START);
        input.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES
                | InputType.TYPE_TEXT_FLAG_MULTI_LINE);
        input.setImeOptions(EditorInfo.IME_FLAG_NO_EXTRACT_UI);
        input.addTextChangedListener(new TextWatcher() {
            public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
            public void onTextChanged(CharSequence s, int start, int before, int count) {}
            public void afterTextChanged(Editable value) { validateText(); }
        });
        panel.addView(input, -1, -2);
        View rule = new View(this);
        rule.setBackgroundColor(0x24ffffff);
        panel.addView(rule, -1, dp(1));
        LinearLayout bottom = row();
        bottom.setPadding(dp(6), dp(12), 0, 0);
        hint = text("", 13, 0xffb5afc9);
        hint.setPadding(0, 0, dp(8), 0);
        hint.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        bottom.addView(hint, new LinearLayout.LayoutParams(0, -2, 1));
        submit = text("", 15, INK);
        submit.setOnClickListener(v -> save());
        bottom.addView(submit, -2, dp(48));
        panel.addView(bottom, -1, -2);
        ScrollView scroll = new ScrollView(this);
        scroll.addView(panel);
        setContentView(scroll);
        getWindow().setLayout(Math.min(dp(422), getResources().getDisplayMetrics().widthPixels - dp(24)), -2);
        WindowManager.LayoutParams params = getWindow().getAttributes();
        params.y = dp(12);
        getWindow().setAttributes(params);
        select("task".equals(getIntent().getAction()));
        input.requestFocus();
        input.post(() -> getSystemService(InputMethodManager.class).showSoftInput(input, 0));
        panel.setAlpha(0);
        panel.setTranslationY(-dp(12));
        panel.animate().alpha(1).translationY(0).setDuration(170).start();
    }

    private void select(boolean next) {
        if (saving) return;
        task = next;
        style(notes, R.drawable.ic_capture_note, task ? 0xffd0ccdf : LILAC, task ? 0 : 0x32ac91ff);
        style(tasks, R.drawable.ic_capture_task, task ? MINT : 0xffd0ccdf, task ? 0x2426d6a8 : 0);
        notes.setSelected(!task);
        tasks.setSelected(task);
        input.setHint(task ? "O que precisa ser feito?" : "Escreva uma ideia…");
        submit.setText(task ? "Criar tarefa" : "Salvar nota");
        style(submit, R.drawable.ic_capture_send, INK, task ? MINT : LILAC);
        validateText();
    }

    private void validateText() {
        int length = input.getText().toString().trim().length();
        int limit = task ? 160 : 1500;
        boolean valid = length > 0 && length <= limit && !saving;
        submit.setEnabled(valid);
        submit.setAlpha(valid ? 1f : 0.56f);
        hint.setTextColor(length > limit ? 0xffffa399 : 0xffb5afc9);
        hint.setText(length == 0 ? (task ? "Ex. Ligar amanhã 9h" : "Salvar em Notas") : length + " / " + limit);
    }

    private void save() {
        if (saving || !submit.isEnabled()) return;
        String owner = QuickCapture.account(this, token);
        String body = input.getText().toString().trim();
        String origin = BuildConfig.CADERNO_ACCOUNT_ORIGIN;
        String cookie = CookieManager.getInstance().getCookie(origin + "/api/quick-capture");
        String kind = task ? "task" : "note";
        saving = true;
        submit.setEnabled(false);
        input.setEnabled(false);
        close.setEnabled(false);
        submit.setText("Salvando…");
        new Thread(() -> {
            String error = QuickCapture.save(origin, cookie, owner, kind, body);
            runOnUiThread(() -> {
                if (isFinishing() || isDestroyed()) return;
                if (error == null) {
                    String message = task ? "Tarefa criada" : "Nota salva";
                    QuickCapture.post(this, token, message);
                    Toast.makeText(this, message, Toast.LENGTH_SHORT).show();
                    finish();
                    return;
                }
                saving = false;
                close.setEnabled(true);
                input.setEnabled(true);
                select(task);
                hint.setTextColor(0xffffa399);
                hint.setText(error);
            });
        }, "save-capture").start();
    }
}

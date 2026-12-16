package io.github.mbsweets.dukandardiary;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * ऐप बंद हो तब भी याद की घंटी: वेब ऐप अपनी "आज/आगे की याद" की सूची (plan) देता है,
 * यह उन्हें फ़ोन के अलार्म में लगा देता है। फ़ोन दोबारा चालू हो या ऐप अपडेट हो तो फिर से लगाता है।
 */
public class ReminderReceiver extends BroadcastReceiver {
    static final String CH = "yaad";
    private static final int MAX = 40, BASE = 7000;

    @Override
    public void onReceive(Context c, Intent in) {
        String a = in.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(a) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)) {
            schedule(c, prefs(c).getString("plan", "[]"));
            return;
        }
        show(c, in.getStringExtra("id"), in.getStringExtra("title"), in.getStringExtra("body"), in.getStringExtra("url"));
    }

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("dd", Context.MODE_PRIVATE); }

    static void schedule(Context c, String json) {
        SharedPreferences p = prefs(c);
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        int old = p.getInt("planN", 0);
        for (int i = 0; i < old; i++) am.cancel(pi(c, i, new Intent(c, ReminderReceiver.class)));
        List<JSONObject> list = new ArrayList<>();
        long now = System.currentTimeMillis(), end = now + 8L * 86400000L;
        try {
            JSONArray arr = new JSONArray(json == null ? "[]" : json);
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.optJSONObject(i);
                if (o == null) continue;
                long at = o.optLong("at", 0);
                if (at > now && at < end) list.add(o);
            }
        } catch (Exception e) { /* ख़राब सूची: कुछ नहीं लगाते */ }
        Collections.sort(list, (x, y) -> Long.compare(x.optLong("at"), y.optLong("at")));
        int n = Math.min(MAX, list.size());
        for (int i = 0; i < n; i++) {
            JSONObject o = list.get(i);
            Intent it = new Intent(c, ReminderReceiver.class)
                .putExtra("id", o.optString("id")).putExtra("title", o.optString("title"))
                .putExtra("body", o.optString("body")).putExtra("url", o.optString("url"));
            try { am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, o.optLong("at"), pi(c, i, it)); } catch (Exception e) { /* कुछ नहीं */ }
        }
        p.edit().putString("plan", json).putInt("planN", n).apply();
    }

    private static PendingIntent pi(Context c, int i, Intent it) {
        return PendingIntent.getBroadcast(c, BASE + i, it, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void channel(Context c) {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CH, "याद और सूचनाएँ", NotificationManager.IMPORTANCE_HIGH);
            ((NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE)).createNotificationChannel(ch);
        }
    }

    /** एक ही याद (id) दोबारा आए तो नई नहीं बनती, वही बदल जाती है */
    static void show(Context c, String id, String title, String body, String url) {
        try {
            channel(c);
            Intent open = new Intent(c, MainActivity.class).putExtra("url", url == null ? "" : url)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            int nid = id == null || id.isEmpty() ? (int) (System.currentTimeMillis() & 0xfffffff) : id.split("@")[0].hashCode();
            PendingIntent tap = PendingIntent.getActivity(c, nid, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            NotificationCompat.Builder b = new NotificationCompat.Builder(c, CH)
                .setSmallIcon(R.drawable.ic_stat).setColor(0xFF7A1F1F)
                .setContentTitle(title == null || title.isEmpty() ? c.getString(R.string.appName) : title)
                .setContentText(body).setStyle(new NotificationCompat.BigTextStyle().bigText(body))
                .setAutoCancel(true).setContentIntent(tap).setPriority(NotificationCompat.PRIORITY_HIGH);
            NotificationManagerCompat.from(c).notify(nid, b.build());
        } catch (SecurityException e) { /* सूचना की इजाज़त नहीं */ }
    }
}

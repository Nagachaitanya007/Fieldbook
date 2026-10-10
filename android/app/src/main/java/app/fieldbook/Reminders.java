package app.fieldbook;

import android.app.AlarmManager;
import android.app.Activity;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.app.NotificationCompat;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

public final class Reminders {
    static final String PREFS = "fieldbook.reminders";
    private static final String KEY = "items";
    private static final long LATE_MS = 15_000L;

    private Reminders() {}

    public static void schedule(Context context, String id, String title, String body, long when, String sound, String uri) {
        if (id == null || id.isEmpty()) return;
        long now = System.currentTimeMillis();
        if (when < now - LATE_MS) {
            cancel(context, id);
            return;
        }
        if (when <= now) {
            show(context, id, title, body, sound, uri);
            forget(context, id);
            return;
        }
        AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarms == null) return;
        PendingIntent pending = alarmPending(context, id, title, body, sound, uri, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        boolean exact = true;
        if (Build.VERSION.SDK_INT >= 31) exact = alarms.canScheduleExactAlarms();
        try {
            if (exact) alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, pending);
            else alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, pending);
        } catch (SecurityException error) {
            alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, pending);
        }
        remember(context, id, title, body, when, sound, uri);
    }

    public static void cancel(Context context, String id) {
        if (id == null || id.isEmpty()) return;
        AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarms != null) {
            PendingIntent pending = alarmPending(context, id, "", "", "soothe", "", PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
            if (pending != null) alarms.cancel(pending);
        }
        forget(context, id);
    }

    public static void show(Context context, String id, String title, String body, String sound, String uri) {
        if (id == null || id.isEmpty()) return;
        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) return;
        String channel = ensureChannel(context, manager, sound, uri);
        String heading = title == null || title.trim().isEmpty() ? "Meeting" : title.trim();
        String text = body == null || body.trim().isEmpty() ? "Time for this meeting" : body.trim();
        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, channel)
            .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setContentTitle(heading)
            .setContentText(text)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
            .setWhen(System.currentTimeMillis())
            .setAutoCancel(true)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setContentIntent(openPending(context, id));
        if (Build.VERSION.SDK_INT < 26) {
            Uri tone = toneUri(context, sound, uri);
            if (tone != null) builder.setSound(tone);
            builder.setVibrate(new long[] {0, 180, 120, 180});
        }
        manager.notify(requestCode(id), builder.build());
    }

    public static void rescheduleAll(Context context) {
        JSONArray items = load(context);
        long now = System.currentTimeMillis();
        long grace = 12L * 60L * 60L * 1000L;
        for (int i = 0; i < items.length(); i++) {
            JSONObject row = items.optJSONObject(i);
            if (row == null) continue;
            String id = row.optString("id", "");
            if (id.isEmpty()) continue;
            long at = row.optLong("at", 0);
            String title = row.optString("title", "");
            String body = row.optString("body", "");
            String sound = row.optString("sound", "soothe");
            String uri = row.optString("uri", "");
            if (at > now) schedule(context, id, title, body, at, sound, uri);
            else if (at >= now - grace) {
                show(context, id, title, body, sound, uri);
                forget(context, id);
            } else forget(context, id);
        }
    }

    public static void askExactOnce(Activity activity) {
        if (Build.VERSION.SDK_INT < 31) return;
        AlarmManager alarms = (AlarmManager) activity.getSystemService(Context.ALARM_SERVICE);
        if (alarms == null || alarms.canScheduleExactAlarms()) return;
        SharedPreferences prefs = activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        if (prefs.getBoolean("askedExact", false)) return;
        prefs.edit().putBoolean("askedExact", true).apply();
        try {
            Intent intent = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM);
            intent.setData(Uri.parse("package:" + activity.getPackageName()));
            activity.startActivity(intent);
        } catch (ActivityNotFoundException ignored) {
            /* inexact alarms still fire */
        }
    }

    public static String storeTone(Context context, Uri source) {
        if (source == null) return "";
        String type = "";
        try {
            type = context.getContentResolver().getType(source);
        } catch (SecurityException ignored) {
            type = "";
        }
        String ext = "ogg";
        if (type != null) {
            if (type.contains("mpeg") || type.contains("mp3")) ext = "mp3";
            else if (type.contains("wav")) ext = "wav";
            else if (type.contains("flac")) ext = "flac";
            else if (type.contains("mp4") || type.contains("m4a") || type.contains("aac")) ext = "m4a";
            else if (type.contains("ogg")) ext = "ogg";
        }
        String name = Integer.toHexString(source.toString().hashCode()) + "." + ext;
        File dir = new File(context.getFilesDir(), "tones");
        if (!dir.exists() && !dir.mkdirs()) return source.toString();
        File dest = new File(dir, name);
        boolean tooBig = false;
        try (InputStream in = context.getContentResolver().openInputStream(source); OutputStream out = new FileOutputStream(dest)) {
            if (in == null) return source.toString();
            byte[] buf = new byte[8192];
            int total = 0;
            int read;
            while ((read = in.read(buf)) > 0) {
                total += read;
                if (total > 8_000_000) {
                    tooBig = true;
                    break;
                }
                out.write(buf, 0, read);
            }
        } catch (IOException | SecurityException error) {
            return source.toString();
        }
        if (tooBig) {
            dest.delete();
            return source.toString();
        }
        return "content://" + context.getPackageName() + ".tones/" + name;
    }

    public static Uri toneUri(Context context, String sound, String uri) {
        String pkg = context.getPackageName();
        if ("garden".equals(sound)) return Uri.parse("android.resource://" + pkg + "/" + R.raw.garden);
        if ("system".equals(sound)) {
            Uri fallback = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
            if (fallback != null) return fallback;
            return Uri.parse("android.resource://" + pkg + "/" + R.raw.soothe);
        }
        if ("custom".equals(sound) && uri != null && !uri.isEmpty()) return Uri.parse(uri);
        return Uri.parse("android.resource://" + pkg + "/" + R.raw.soothe);
    }

    static void forget(Context context, String id) {
        JSONArray items = load(context);
        JSONArray next = new JSONArray();
        for (int i = 0; i < items.length(); i++) {
            JSONObject row = items.optJSONObject(i);
            if (row == null || id.equals(row.optString("id"))) continue;
            next.put(row);
        }
        save(context, next);
    }

    private static void remember(Context context, String id, String title, String body, long when, String sound, String uri) {
        try {
            JSONArray items = load(context);
            JSONArray next = new JSONArray();
            JSONObject row = new JSONObject();
            row.put("id", id);
            row.put("title", title == null ? "" : title);
            row.put("body", body == null ? "" : body);
            row.put("at", when);
            row.put("sound", sound == null || sound.isEmpty() ? "soothe" : sound);
            row.put("uri", uri == null ? "" : uri);
            boolean placed = false;
            for (int i = 0; i < items.length(); i++) {
                JSONObject old = items.optJSONObject(i);
                if (old == null) continue;
                if (id.equals(old.optString("id"))) {
                    if (!placed) next.put(row);
                    placed = true;
                } else next.put(old);
            }
            if (!placed) next.put(row);
            save(context, next);
        } catch (JSONException ignored) {
            /* a missed cache still rings until reboot */
        }
    }

    private static String ensureChannel(Context context, NotificationManager manager, String sound, String uri) {
        String id = channelId(sound, uri);
        if (Build.VERSION.SDK_INT < 26) return id;
        if (manager.getNotificationChannel(id) != null) return id;
        String name = "Soothing";
        if ("garden".equals(sound)) name = "Garden";
        else if ("system".equals(sound)) name = "Phone sound";
        else if ("custom".equals(sound)) name = "Chosen sound";
        NotificationChannel channel = new NotificationChannel(id, name, NotificationManager.IMPORTANCE_HIGH);
        channel.setDescription("Meeting reminders");
        channel.enableVibration(true);
        channel.setVibrationPattern(new long[] {0, 180, 120, 180});
        Uri tone = toneUri(context, sound, uri);
        if (tone != null) {
            channel.setSound(tone, new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build());
        }
        manager.createNotificationChannel(channel);
        return id;
    }

    private static String channelId(String sound, String uri) {
        if ("garden".equals(sound)) return "fieldbook-garden";
        if ("system".equals(sound)) return "fieldbook-system";
        if ("custom".equals(sound)) return "fieldbook-c-" + Integer.toHexString(uri == null ? 0 : uri.hashCode());
        return "fieldbook-soothe";
    }

    private static PendingIntent alarmPending(Context context, String id, String title, String body, String sound, String uri, int flags) {
        Intent intent = new Intent(context, ReminderReceiver.class);
        intent.setAction("app.fieldbook.REMIND");
        intent.putExtra("id", id);
        intent.putExtra("title", title == null ? "" : title);
        intent.putExtra("body", body == null ? "" : body);
        intent.putExtra("sound", sound == null ? "soothe" : sound);
        intent.putExtra("uri", uri == null ? "" : uri);
        return PendingIntent.getBroadcast(context, requestCode(id), intent, flags);
    }

    private static PendingIntent openPending(Context context, String id) {
        Intent open = new Intent(context, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        open.putExtra("noteId", id);
        return PendingIntent.getActivity(context, requestCode(id), open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static int requestCode(String id) {
        return id.hashCode() & 0x7fffffff;
    }

    private static JSONArray load(Context context) {
        String raw = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, "[]");
        try {
            return new JSONArray(raw);
        } catch (JSONException error) {
            return new JSONArray();
        }
    }

    private static void save(Context context, JSONArray items) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, items.toString()).apply();
    }
}

package app.fieldbook;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class ReminderReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
        String id = intent.getStringExtra("id");
        if (id == null || id.isEmpty()) return;
        Reminders.show(context, id, intent.getStringExtra("title"), intent.getStringExtra("body"), intent.getStringExtra("sound"), intent.getStringExtra("uri"));
        Reminders.forget(context, id);
    }
}

package app.fieldbook;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import java.io.File;
import java.io.FileNotFoundException;

/** Serves a ringtone the person picked, so the alarm can play it after a reboot. */
public class ToneProvider extends ContentProvider {
    @Override
    public boolean onCreate() {
        return true;
    }

    @Override
    public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        String name = uri == null ? null : uri.getLastPathSegment();
        if (name == null || !name.matches("[0-9a-f]{1,8}\\.(ogg|mp3|m4a|wav|flac)")) throw new FileNotFoundException();
        File file = new File(new File(getContext().getFilesDir(), "tones"), name);
        if (!file.isFile()) throw new FileNotFoundException();
        return ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY);
    }

    @Override
    public String getType(Uri uri) {
        String name = uri == null ? "" : uri.getLastPathSegment();
        if (name != null && name.endsWith(".mp3")) return "audio/mpeg";
        if (name != null && name.endsWith(".m4a")) return "audio/mp4";
        if (name != null && name.endsWith(".wav")) return "audio/wav";
        if (name != null && name.endsWith(".flac")) return "audio/flac";
        return "audio/ogg";
    }

    @Override
    public Cursor query(Uri uri, String[] projection, String selection, String[] selectionArgs, String sortOrder) {
        return null;
    }

    @Override
    public Uri insert(Uri uri, ContentValues values) {
        return null;
    }

    @Override
    public int delete(Uri uri, String selection, String[] selectionArgs) {
        return 0;
    }

    @Override
    public int update(Uri uri, ContentValues values, String selection, String[] selectionArgs) {
        return 0;
    }
}

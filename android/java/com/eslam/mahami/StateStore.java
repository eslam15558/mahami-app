package com.eslam.mahami;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.ByteArrayOutputStream;

// حفظ حالة التطبيق في ملف داخل مجلد التطبيق، مع fsync وإعادة تسمية ذرية،
// عشان البيانات تعيش حتى لو العملية اتقتلت (force-stop) بعد الحفظ مباشرة.
final class StateStore {
    private StateStore() { }

    static void write(File dir, String text) throws IOException {
        File tmp = new File(dir, "state.json.tmp");
        FileOutputStream o = new FileOutputStream(tmp);
        try {
            o.write(text.getBytes("UTF-8"));
            o.flush();
            o.getFD().sync();
        } finally {
            o.close();
        }
        File f = new File(dir, "state.json");
        if (!tmp.renameTo(f)) {
            f.delete();
            if (!tmp.renameTo(f)) throw new IOException("rename failed");
        }
    }

    static String read(File dir) {
        File f = new File(dir, "state.json");
        if (!f.exists()) return "";
        try {
            FileInputStream in = new FileInputStream(f);
            try {
                ByteArrayOutputStream b = new ByteArrayOutputStream();
                byte[] buf = new byte[8192];
                int n;
                while ((n = in.read(buf)) > 0) b.write(buf, 0, n);
                return new String(b.toByteArray(), "UTF-8");
            } finally {
                in.close();
            }
        } catch (IOException e) {
            return "";
        }
    }
}

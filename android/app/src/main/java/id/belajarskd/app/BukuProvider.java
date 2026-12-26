package id.belajarskd.app;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;

/** Meminjamkan buku PDF di dalam APK ke app pembaca PDF. Hanya satu file ini yang bisa dibaca. */
public class BukuProvider extends ContentProvider {
    static final String NAMA = "Buku-Materi-SKD-2026.pdf";
    static final Uri URI = Uri.parse("content://id.belajarskd.app.buku/" + NAMA);

    /** Pembaca PDF butuh file biasa, jadi buku disalin dulu ke cache. Selalu disalin ulang supaya ikut versi APK. */
    private synchronized File buku(Uri uri) throws FileNotFoundException {
        if (!NAMA.equals(uri.getLastPathSegment())) throw new FileNotFoundException(uri.toString());
        File tujuan = new File(getContext().getCacheDir(), NAMA);
        File sementara = new File(getContext().getCacheDir(), NAMA + ".tmp");
        try (InputStream isi = getContext().getAssets().open("www/buku/" + NAMA)) {
            Files.copy(isi, sementara.toPath(), StandardCopyOption.REPLACE_EXISTING);
            Files.move(sementara.toPath(), tujuan.toPath(), StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException e) {
            throw new FileNotFoundException(e.toString());
        }
        return tujuan;
    }

    @Override public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        if (!"r".equals(mode)) throw new FileNotFoundException("Hanya bisa dibaca");
        return ParcelFileDescriptor.open(buku(uri), ParcelFileDescriptor.MODE_READ_ONLY);
    }

    @Override public Cursor query(Uri uri, String[] kolom, String s, String[] a, String u) {
        if (kolom == null) kolom = new String[] {OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE};
        MatrixCursor c = new MatrixCursor(kolom, 1);
        try {
            long ukuran = buku(uri).length();
            Object[] baris = new Object[kolom.length];
            for (int i = 0; i < kolom.length; i++) {
                if (OpenableColumns.DISPLAY_NAME.equals(kolom[i])) baris[i] = NAMA;
                else if (OpenableColumns.SIZE.equals(kolom[i])) baris[i] = ukuran;
            }
            c.addRow(baris);
        } catch (FileNotFoundException e) { /* kursor kosong */ }
        return c;
    }

    @Override public boolean onCreate() { return true; }
    @Override public String getType(Uri uri) { return "application/pdf"; }
    @Override public Uri insert(Uri uri, ContentValues v) { return null; }
    @Override public int delete(Uri uri, String s, String[] a) { return 0; }
    @Override public int update(Uri uri, ContentValues v, String s, String[] a) { return 0; }
}

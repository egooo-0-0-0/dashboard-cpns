# APK Android

Membungkus app web di akar repo menjadi APK offline. Isinya disalin saat build, jadi jangan mengubah soal atau tampilan di sini.

## Membuat APK

Butuh JDK 17+ dan Android SDK (platform 36, build-tools 36.0.0), dengan `ANDROID_HOME` mengarah ke SDK.

1. Taruh `belajar-skd.jks` dan `kunci.properties` di folder ini. Keduanya diabaikan git. **Jangan pernah di-commit: repo ini publik.**
2. Naikkan `VERSI` di `sw.js` kalau isi app berubah. Nomor versi APK mengikuti angka itu.
3. Jalankan `./gradlew assembleRelease`. Hasilnya di `app/build/outputs/apk/release/app-release.apk`.

Isi `kunci.properties`: `storeFile`, `storePassword`, `keyAlias`, `keyPassword`.
Untuk mencoba tanpa kunci rilis: `./gradlew assembleDebug`.

## Yang tidak boleh diganti

- Kunci tanda tangan dan `applicationId`: APK baru tidak bisa menimpa yang lama.
- `HOST` di `MainActivity.java`: progres pengguna tersimpan di alamat itu.

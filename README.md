# BiometrikFoto

**Fotoğrafını çek, biyometrik fotoğrafın hazır olsun!**

BiometrikFoto; tamamen ücretsiz teknolojilerle çalışan, sunucusuz, gizlilik odaklı, Türkçe arayüzlü ve çevrimdışı çalışabilen bir **biyometrik fotoğraf stüdyosu PWA** uygulamasıdır.

> **Gizlilik:** Fotoğraflarınız cihazınızda işlenir. Hiçbir sunucuya yüklenmez.

## Özellikler

- **%100 Yerel İşleme:** Backend, veritabanı, üyelik, analitik veya ücretli API içermez.
- **Kamera & Galeri Desteği:** MediaDevices API ile ön/arka kamera seçimi, yüz hizalama rehberi ve iPhone Safari / Android Chrome uyumlu çekim; JPG, PNG ve WebP desteği.
- **Akıllı Yüz Algılama ve Kadrajlama:** Yerel `@mediapipe/tasks-vision` FaceLandmarker ile göz hizası, baş üst sınırı ve eğim tespiti + otomatik kadrajlama (başarısız olursa manuel kadrajlama).
- **Beyaz Arka Plan:** Yerel MediaPipe Selfie Segmenter (`outputConfidenceMasks`) ile doğal kenar geçişli beyaz arka plan (#FFFFFF) ve orijinal ile karşılaştırma modu.
- **Hazır Fotoğraf Profilleri (Düzenlenebilir):**
  - Türkiye Biyometrik Fotoğraf (`50 × 60 mm`, `591 × 709 px` @ `300 DPI`)
  - Pasaport Fotoğrafı (`50 × 60 mm`)
  - Schengen Vize Fotoğrafı (`35 × 45 mm`)
  - ABD Vize Fotoğrafı DS-160 (`600 × 600 px`, `≤ 240 KB`)
  - MEBBİS Fotoğrafı (`394 × 512 px`)
  - Özel Ölçü (mm/px, DPI, maksimum KB düzenlenebilir)
- **Teknik Kontrol Paneli:** Yüz algılama, ortalama, göz hizası, baş kadrajı, arka plan beyazlığı, keskinlik, çözünürlük ve ölçü kontrolleri (*cihaz içi teknik tahmin sunar*).
- **Dışa Aktarma:** JPEG/PNG indirme, 300 DPI metadata yazımı, dosya boyutu sıkıştırma, tekli fotoğraf veya 4’lü / 6’lı baskı sayfası.
- **Çevrimdışı PWA:** Service Worker ile uygulama kabuğu ve yerel yapay zeka modelleri cihazda önbelleğe alınır.

## Geliştirme

```bash
npm install
npm run dev
```

Testler ve derleme:

```bash
npm run typecheck
npm test
npm run build
```

## Yayınlama (GitHub Pages veya Vercel)

Bu klasördeki tüm dosyaları doğrudan GitHub deponuza sürükleyip yükleyebilirsiniz.

### Seçenek 1: GitHub Pages (`docs/` Klasörü ile — En Kolay)
Projenin `/BiometrikFoto/` alt yolu için önceden derlenmiş hali `docs/` klasöründe hazırdır:
1. Dosyaları GitHub deponuza yükleyin.
2. Depo ayarlarından **Settings > Pages > Source** bölümünde **Deploy from a branch** seçin.
3. **Branch** olarak `main`, **Folder** olarak `/docs` seçip **Save** butonuna basın.
4. Birkaç dakika içinde `https://<kullanici>.github.io/BiometrikFoto/` üzerinden açılır.

### Seçenek 2: Vercel / Cloudflare Pages / Netlify
1. GitHub deponuzu bağlayın.
2. Çevre değişkeni olarak `VITE_BASE_PATH=/` verin ve çıktı klasörü olarak `docs` (veya `npm run build`) kullanın.

> Not: Kamera erişimi (özellikle iPhone Safari) için uygulamanın HTTPS üzerinden açılması gerekir.

## Lisanslar

- Uygulama kaynak kodu: [MIT Lisansı](./LICENSE)
- MediaPipe Tasks Vision ve önceden eğitilmiş modeller: Apache License 2.0 ([THIRD_PARTY_LICENSES.txt](./THIRD_PARTY_LICENSES.txt))

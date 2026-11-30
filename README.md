# Persona

Türkçe kişisel blog ve özgeçmiş sitesi.

## Başlatma

```bash
npm ci
npm run dev
```

Önizleme adresi `http://127.0.0.1:4173`. Bir dosyayı düzenledikten sonra sunucuyu yeniden başlatabilir veya ikinci terminalde `npm run build` çalıştırabilirsin. Yayına hazır statik dosyalar `dist/` altında oluşur.

## Ana sayfa

En yeni yazı manşette görünür. İkinci sayfa yazının açılışından otomatik hazırlanır ve yazının devamına bağlanır. Önceki yazılar tarih sırasıyla arşive geçer. Site adı ve kullanıcı adı `content/site.json` dosyasından gelir.

## Yazı ekleme

`npm run yazi -- "Yazının başlığı"` komutu tarihli bir taslak oluşturur. Dosyaya özetini ve metnini yaz. Gazetede görünmesi için `"taslak": false` yapıp `npm run build` çalıştır. Başlık, özet, tarih ve kategori normal bir sayı için yeterlidir.

İstersen `content/yazilar/` içinde elle bir Markdown dosyası da oluşturabilirsin. Dosya adı bağlantıda kullanılır. Üstteki `---` satırları arasına şu JSON bilgilerini koy:

```md
---
{
  "baslik": "Yazının başlığı",
  "ozet": "Liste ve yazı sayfasında gösterilecek bir cümle.",
  "tarih": "2026-11-27",
  "kategori": "Notlar",
  "gorsel": "notes"
}
---

Yazının giriş paragrafı.

## İlk bölüm

Bir paragraf.
```

- Arşivde birden fazla kategori varsa kategori filtresi görünür.
- Manşete fotoğraf eklemek için görseli `src/assets/` içine koy ve dosya adını `kapak` alanına yaz. Özel manşet, fotoğraf kredisi ve bölüm spotları için mevcut OSAI yazısındaki isteğe bağlı `gazete` alanını örnek alabilirsin.
- `gorsel` için `curve`, `notes` veya `shape` kullanabilir ya da alanı boş bırakabilirsin.
- `ornek: true` yazıya örnek etiketi ekler. `taslak: true` yazıyı derlemeden çıkarır. Her iki alan da JSON içinde çift tırnakla yazılır.
- `##` başlıkları yazının içindekiler menüsüne eklenir.
- `::: deney curve`, `::: deney notes` veya `::: deney shape` satırını boş satırlar arasında kullanarak hazır bir etkileşim yerleştir. Etkileşimlerin davranışı `src/assets/experiments.js` dosyasında yer alır.

## Özgeçmiş

`content/ozgecmis.json` içinde ad, unvan, tanıtım ve diğer bilgileri düzenle. Deneyim ve eğitim için `baslik`, `kurum`, `tarih` ve isteğe bağlı `aciklama` alanları olan nesneler ekle. Beceriler metin listesi, bağlantılar ise `etiket` ve `url` alanlarına sahip nesnelerden oluşur. Boş bölümler sayfada gizlenir.

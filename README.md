# iyi-fabrika

Fabrikadaki makineleri canlı gösteren bir web uygulaması. Tamamı [iyi](https://iyi.dev) ile yazıldı: makineleri [iyi-modbus](https://github.com/cangnss/iyi-modbus) okur, veriyi [iyi-mqtt](https://github.com/cangnss/iyi-mqtt) taşır, ekranı [Kurt](https://github.com/iyikurt/kurt) gösterir.

> **Deneysel.** Makineler simülasyondur, gerçek bir makineyle henüz denenmedi.

**Demo:** https://cangnss.github.io/iyi-fabrika/

![Canlı pano](docs/pano.png)

![Canlı veri](docs/canli.png)

*Görüntülerdeki geçmiş, örnek veridir.*

## Çalıştırmak

Gerekenler: [iyi](https://iyi.dev) 0.22, [Kurt](https://github.com/iyikurt/kurt) 0.6 ve Mosquitto (`brew install mosquitto`).

```sh
./start.sh      # derler, arka planda başlatır: http://127.0.0.1:3000
./stop.sh       # hepsini durdurur
```

Terminali kapatınca durmaz. Kayıtlar `data/` klasöründedir. 3000 doluysa: `PORT=3001 ./start.sh`

## Nasıl çalışır?

```
makineler ──Modbus──> toplayıcı ──MQTT──> broker ──MQTT──> kaydedici ──> SQLite ──> site
```

| Program | İşi |
|---|---|
| `programs/machines.iyi` | Sahte makineler. Ara sıra durur, ara sıra cevap vermez |
| `programs/collector.iyi` | Makineleri okur, her okumayı numaralı bir MQTT mesajı yapar |
| `programs/recorder.iyi` | Mesajları veritabanına yazar |
| `app/`, `public/` | Kurt sitesi: canlı pano ve makineler |

Site kapalıyken makineler okunmaya devam eder. Broker kapalıyken mesajlar toplayıcının dosyasında, kaydedici kapalıyken broker'da bekler.

## Sayfalar

- **Canlı pano:** her makine bir satır, hepsi aynı saat ekseninde; son 1 saat ya da 8 saat.
- **Canlı veri:** satırın sağındaki düğme açar. Bir makinenin mesajları saniye saniye akar; başlık, makinenin durumunun rengindedir. Son 5 dakikanın grafiği, bugünün özeti ve duruşlar aynı ekrandadır.
- **Makineler:** listeleme, ekleme, düzenleme.

Soldaki menü daraltılabilir, telefonda düğmeyle açılır.

## Durumlar

| Durum | Anlamı |
|---|---|
| Çalışıyor / Duruyor | Makinenin kendi söylediği |
| Cevap yok | Toplayıcı soruyor, makine cevap vermiyor |
| Veri yok | 15 saniyedir hiçbir haber yok: toplayıcı, broker ya da kaydedici durmuş olabilir |

"Bugün", İstanbul saatiyle gece yarısından beri demektir. Çalışma oranı yalnızca izlenen süreye göre hesaplanır.

## Makine eklemek

**Makineler** sayfasından ad ve tür (CNC, pres, fırın, kompresör) seçerek eklenir ve düzenlenir. Yeni makine için sahte bir Modbus cihazı kendiliğinden açılır, verisi birkaç saniye içinde panoya gelir. Hiçbir şeyi yeniden başlatmak gerekmez. "Panoda izlensin" işareti kaldırılan makine panodan çıkar, geçmişi kalır.

## Gerçek makine

`machines.json` dosyasındaki `machines` listesine ekle ve yeniden başlat:

```json
{
  "name": "pres-1", "title": "Pres 1", "host": "192.168.1.20", "port": 502, "unit": 1, "every_ms": 1000,
  "running": "calisiyor", "pieces": "parca",
  "values": [
    {"name": "sicaklik", "title": "Sıcaklık", "table": "input", "address": 1, "type": "int16", "scale": 0.1, "unit": "°C"},
    {"name": "parca", "title": "Sayaç", "table": "holding", "address": 10, "type": "uint32", "unit": "adet"},
    {"name": "calisiyor", "title": "Çalışıyor", "table": "coils", "address": 0}
  ]
}
```

- `running`: çalışıp çalışmadığını söyleyen değer. Yoksa, makine cevap verdikçe çalışıyor sayılır.
- `pieces`: ürettiğini sayan değer. Sayaç sıfırlanırsa üretim kaybolmaz.
- İlk iki değer panoda, birincisi grafikte görünür.

Uygulama makinelere hiçbir şey yazmaz, yalnızca okur.

Site yalnızca bu bilgisayardan açılır. Giriş sayfası henüz yok: dışarıya açarsan herkes makine ekleyebilir.

## Demo sayfası

GitHub Pages program çalıştırmaz, yalnızca hazır dosyaları yayınlar. Bu yüzden `docs/` içindeki demo aynı ekranları kullanır, ama veriyi ziyaretçinin tarayıcısında üretir (`demo/demo.js`). Modbus, MQTT ve veritabanı orada yoktur.

Sitenin görünüşü değişince demoyu yenilemek için, site çalışırken:

```sh
demo/build.sh
```

Mesajlar tek tek yalnızca son 10 dakika saklanır; öncesi dakikalık özet olarak kalır.

## Veri kaybı

Her mesaj numaralıdır: iki kez gelen bir kez sayılır, gelmeyen `conditions.missing` sütununda görünür. Denemede broker kapanıp açıldı, kayıp olmadı.

Kaydedici bir mesajı ancak veritabanına yazdıktan sonra onaylar (iyi-mqtt `manual_ack`). Aniden kapanırsa broker onu yeniden gönderir.

## Testler

```sh
kurt test                               # site
iyi test programs/recording_test.iyi    # veritabanına yazma
```

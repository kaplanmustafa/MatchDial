# Maç verisi

Tek kaynak Highlightly (ücretsiz plan, günde 100 istek, 00:00 UTC'de sıfırlanır). Veriyi yalnızca sunucu (`push-server`) çeker; uygulama ve widget `GET /v1/matches` adresinden hazır kopyayı okur. Kullanıcı sayısı istek sayısını artırmaz.

## İstek bütçesi
- Her istekten önce Postgres'teki günlük sayaçtan tek bir atomik sorguyla hak alınır. Üst sınır 95'tir. Sağlayıcının bildirdiği sayı daha yüksekse o esas alınır.
- Planlayıcı (`feed.py`) önce günün zorunlu işlerini (fikstür, kadro, maç sonu, puan durumu) ayırır, kalan hakkı o gün oynanacak maç süresine böler. Böylece sınıra gelmeden son maça kadar yetecek aralık bulunur: tek maçta 3 dakika, en yoğun günlerde 4–10 dakika (simülasyon: `test_feed.py`).
- Devre arasının ilk 12 dakikasında ve kimsenin izlemediği maçlarda sorgu seyrekleşir.
- Öncelik: Türkiye ligleri ve Türk takımlarının Avrupa maçları. Beş büyük lig artan hakla canlı izlenir; hak yetmezse sonuçlar maç sonunda gelir.
- Hata durumunda 5 dakikadan başlayıp bir saate çıkan bekleme uygulanır.

## Kurulum
- Render ortam değişkeni: `HIGHLIGHTLY_KEY`. Anahtar repoya, uygulamaya veya GitHub'a konmaz. Anahtar yoksa istek atılmaz.
- `update-matches.yml` sunucuyu uyandırır ve bildirimleri tetikler; veri içermez.
- Yayın kanalları `push-server/channel_overrides.json` dosyasındadır; sağlayıcı kanal bilgisi vermez.

## Kurallar
- Sağlayıcı verisini veya logolarını repoya koymayın: koşullar verinin akış, dosya ya da API olarak üçüncü kişilere sunulmasını yasaklar. Testler uydurma veri kullanır.
- Takım kimlikleri (`teams.py`) telefonlarda kayıtlıdır; var olan bir kimliği değiştirmeyin.
- Ertelenen, iptal edilen veya tarihi kesinleşmeyen maçlar gösterilmez.

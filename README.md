# Otel Fiyat Karşılaştırma

İki ayrı kaynaktan gerçek zamanlı otel fiyatı çekip **aynı oteli farklı sitelerde** karşılaştıran Next.js tabanlı web uygulaması:

- **Amadeus Self-Service API** — resmi seyahat dağıtım (GDS) fiyatı.
- **SerpApi Google Hotels** — Google Hotels'in topladığı çoklu site fiyatları (Booking.com, Expedia, Vio.com, otelin kendi sitesi vb.).

Şehir + tarih ile arama yapılır; oteller en ucuz tekliflerine göre sıralanır, her otel için farklı sitelerin fiyatları yan yana listelenir ve en ucuz kaynak vurgulanır. Sonuçlar liste veya **harita** görünümünde incelenebilir (fiyat etiketli işaretçiler).

### Özellikler
- Çok kaynaklı fiyat karşılaştırma (Amadeus + Google Hotels/Booking/Expedia...).
- **Döviz normalizasyonu**: tüm fiyatlar seçilen para birimine çevrilerek adil karşılaştırılır (open.er-api.com, anahtarsız).
- **Rezervasyon linkleri**: her site fiyatına tıklayınca ilgili rezervasyon/otel sayfası açılır.
- **Otel görselleri** kartlarda gösterilir.
- **Filtreler ve sıralama**: yıldız, misafir puanı, maksimum fiyat; fiyat/puan/yıldıza göre sıralama.
- **Şehir otomatik tamamlama** (Amadeus location).
- **Favoriler**: otelleri kaydet (tarayıcıda localStorage), "sadece favoriler" filtresi.
- **Harita**: işaretçi kümeleme (clustering) + kart üzerinden tek-otel mini harita popup'ı (sekme değiştirmeden).
- **Fiyat geçmişi grafiği**: her arama sonucu fiyatlar kaydedilir; kart üzerindeki "Fiyat geçmişi" ile zaman içindeki değişim çizgi grafiği olarak gösterilir (Recharts).
- **Önbellek**: aynı arama 10 dk sunucu belleğinde tutulur (API kotası tasarrufu).

## Teknolojiler

- Next.js 16 (App Router) + TypeScript
- Tailwind CSS v4
- Amadeus Self-Service REST API (Hotel List + Hotel Search v3)
- SerpApi Google Hotels API
- Leaflet + React-Leaflet + react-leaflet-cluster + OpenStreetMap (harita/kümeleme, API anahtarı gerekmez)
- open.er-api.com (döviz kurları, anahtarsız)
- Recharts (fiyat geçmişi grafiği)

## 1. API anahtarlarını alma

### Amadeus
1. [developers.amadeus.com](https://developers.amadeus.com) adresinde ücretsiz hesap açın.
2. **My Self-Service Workspace > Create New App** ile bir uygulama oluşturup **API Key** + **API Secret** alın.
3. Varsayılan **test ortamı** (`https://test.api.amadeus.com`) ücretsizdir; sınırlı şehirde gerçek veri döner.

### SerpApi
1. [serpapi.com](https://serpapi.com) adresinde hesap açın (ücretsiz plan: **250 arama/ay**).
2. Hesabınızın **API Key** değerini kopyalayın.

> Her iki anahtar da isteğe bağlıdır: yalnızca biri tanımlıysa uygulama o kaynakla çalışır ve eksik kaynak için bir uyarı gösterir.

## 2. Ortam değişkenleri

Kök dizindeki `.env.local` dosyasını doldurun (`.env.example` örnektir):

```
AMADEUS_API_KEY=api_key_degeriniz
AMADEUS_API_SECRET=api_secret_degeriniz
AMADEUS_BASE_URL=https://test.api.amadeus.com

SERPAPI_KEY=serpapi_anahtariniz
DEFAULT_CURRENCY=EUR
```

> `.env.local` git'e eklenmez; anahtarlar yalnızca sunucu tarafında kullanılır ve tarayıcıya gönderilmez.

## 3. Çalıştırma

```bash
npm install
npm run dev
```

Ardından [http://localhost:3000](http://localhost:3000) adresini açın.

Production derlemesi:

```bash
npm run build
npm run start
```

## API rotaları

| Rota | Açıklama |
| --- | --- |
| `GET /api/city?keyword=paris` | Şehir adını IATA şehir kod(lar)ına çevirir (Amadeus). |
| `GET /api/hotels?city=Paris&checkInDate=2026-08-01&checkOutDate=2026-08-03&adults=1&currency=EUR` | Amadeus + Google Hotels fiyatlarını birleştirip döndürür. |
| `GET /api/price-history?hotelId=...&checkInDate=...&checkOutDate=...&adults=1&currency=EUR` | Bir otel + konaklama için zaman serisi fiyat geçmişi. |

## Mimari

```
Tarayıcı (page.tsx)
   -> GET /api/hotels                 (Next.js Route Handler, sunucu)
        Amadeus ve SerpApi paralel cagrilir:
        [Amadeus]  token -> sehir kodu -> otel ID listesi -> hotel-offers v3
        [SerpApi]  engine=google_hotels (coklu site fiyatlari)
        -> otel adina gore eslestirilir (src/lib/merge.ts)
   <- birlesik JSON (her otel = coklu kaynak fiyati)
   -> ComparisonTable + HotelCard ile karsilastirma
```

Dosyalar:
- `src/lib/amadeus.ts` — OAuth2 token cache'i ve `amadeusGet` yardımcısı.
- `src/lib/serpapi.ts` — Google Hotels çağrısı ve normalize (link + görsel dahil).
- `src/lib/merge.ts` — kaynakları otel adına göre eşleştirip birleştirme.
- `src/lib/fx.ts` — döviz kuru çevrimi (önbellekli).
- `src/lib/cache.ts` — TTL tabanlı bellek önbelleği.
- `src/lib/history.ts` — fiyat geçmişi deposu (DB'ye taşınabilir arayüz + JSON dosya uygulaması).
- `src/lib/useFavorites.ts` — localStorage favoriler hook'u.
- `src/lib/types.ts` — `PriceQuote`, `HotelComparison` gibi normalize tipler.
- `src/app/api/*` — sunucu tarafı rotalar.
- `src/components/*` — `SearchForm`, `HotelCard`, `ComparisonTable`, `HotelMap`, `Modal`.

## Notlar ve sınırlamalar

- **Para birimi**: SerpApi seçtiğiniz para biriminde fiyat döndürür; Amadeus ise otelin kendi para birimini döndürür. Farklı para birimleri karışırsa karşılaştırma yaklaşık olur (arayüzde bu konuda not gösterilir). Döviz çevrimi yapılmaz.
- **Otel eşleştirme**: Kaynaklar arası aynı otel, isim benzerliğine göre eşleştirilir (`src/lib/merge.ts`); nadiren yanlış eşleşme veya ayrı satır olarak görünebilir.
- **Amadeus test ortamı**: Bazı şehir/tarihlerde boş sonuç dönebilir; bu test verisinin sınırlı olmasındandır.
- **Kotalar**: SerpApi ücretsiz plan 250 arama/ay ile sınırlıdır. Amadeus tarafında şehir başına taranan otel sayısı 60 ile sınırlandırılmıştır (`src/app/api/hotels/route.ts` içindeki `MAX_HOTELS`).
- **Fiyat geçmişi**: Fiyatlar `data/price-history.json` içinde saklanır ve her arama yapıldıkça (önbellek boşsa) birikir; grafik en az 2 kayıt oluştuğunda çizilir. Depolama `src/lib/history.ts` içindeki `HistoryStore` arayüzü arkasındadır; ileride SQLite/Postgres'e geçmek için yalnızca yeni bir uygulama yazıp `historyStore`'u değiştirmek yeterlidir (kayıt şeması bir SQL tablosuyla birebir eşleşir). `data/` klasörü git'e eklenmez.

// Uygulama genelinde kullanilan sadelestirilmis (normalize edilmis) tipler.

/** Bir destinasyon (sehir/bolge) - Booking.com searchDestination sonucundan. */
export interface CityResult {
  name: string;
  /** Booking dest_id (arama icin gereken tanimlayici). */
  cityCode: string;
  countryCode: string;
  /** Booking arama tipi: CITY, REGION, DISTRICT, LANDMARK, HOTEL... */
  searchType?: string;
  /** Destinasyonun bagli oldugu sehir adi (otel sonuclari icin faydali). */
  cityName?: string;
  /** Insan-okur etiket, orn. "Istanbul, Marmara Region, Turkey". */
  label?: string;
}

/** Tek bir kaynagin (site/saglayici) verdigi fiyat teklifi. */
export interface PriceQuote {
  /** orn. "Booking.com", "Expedia", "Vio.com" */
  source: string;
  /** Saglayici turu: dogrudan Booking.com veya Google Hotels (coklu site). */
  provider: "booking" | "google";
  /** Konaklamanin tamami icin toplam fiyat (varsa). */
  total?: number;
  /** Gecelik fiyat. */
  perNight?: number;
  currency: string;
  logo?: string;
  roomDescription?: string;
  boardType?: string;
  /** Rezervasyon/detay baglantisi (varsa). */
  link?: string;
  /** Karsilastirma/siralama icin kullanilacak sayisal deger (kaynak para biriminde). */
  comparablePrice: number;
  /** Hedef para birimine cevrilmis deger (FX). */
  convertedPrice?: number;
  /** Cevrilen para birimi. */
  convertedCurrency?: string;
}

/** Bir otelin farkli kaynaklardan gelen fiyatlariyla birlesik gorunumu. */
export interface HotelComparison {
  id: string;
  name: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  /** Otel yildiz sinifi (Booking/Google). */
  hotelClass?: number;
  /** Genel misafir puani (0-5 olceginde normalize edilir). */
  rating?: number;
  reviews?: number;
  thumbnail?: string;
  /** comparablePrice'a gore artan sirali teklifler. */
  quotes: PriceQuote[];
  /** En dusuk comparablePrice'a sahip teklif. */
  cheapest: PriceQuote;
  /** Farkli kaynak sayisi. */
  sourceCount: number;
}

/** Bir kaynaktan gelen, henuz birlestirilmemis ham otel + teklifleri. */
export interface RawHotel {
  name: string;
  latitude?: number;
  longitude?: number;
  address?: string;
  hotelClass?: number;
  rating?: number;
  reviews?: number;
  thumbnail?: string;
  quotes: PriceQuote[];
}

/** /api/hotels rotasinin dondugu yanit. */
export interface HotelsApiResponse {
  city: CityResult;
  checkInDate: string;
  checkOutDate: string;
  adults: number;
  nights: number;
  /** Karsilastirmada kullanilan hedef para birimi. */
  currency: string;
  count: number;
  hotels: HotelComparison[];
  /** Otel adiyla arama yapildiysa, aranan otelin id'si (listede en uste sabitlenir). */
  primaryId?: string;
  /** Veri donen kaynaklar, orn. ["Booking.com", "Google Hotels"]. */
  providers: string[];
  /** Kaynaklardan biri hata verdiyse kullaniciya gosterilecek uyarilar. */
  warnings: string[];
}

// --- SerpApi Google Hotels ham yanit tipleri (kismi) ---

interface SerpApiRate {
  lowest?: string;
  extracted_lowest?: number;
  highest?: string;
  extracted_highest?: number;
}

export interface SerpApiPrice {
  source: string;
  logo?: string;
  link?: string;
  num_guests?: number;
  rate_per_night?: SerpApiRate;
  total_rate?: SerpApiRate;
}

export interface SerpApiProperty {
  type?: string;
  name: string;
  description?: string;
  link?: string;
  gps_coordinates?: { latitude?: number; longitude?: number };
  hotel_class?: string;
  extracted_hotel_class?: number;
  overall_rating?: number;
  reviews?: number;
  rate_per_night?: SerpApiRate;
  total_rate?: SerpApiRate;
  prices?: SerpApiPrice[];
  images?: Array<{ thumbnail?: string; original_image?: string }>;
}

export interface SerpApiHotelsResponse {
  search_metadata?: { status?: string };
  error?: string;
  properties?: SerpApiProperty[];
}

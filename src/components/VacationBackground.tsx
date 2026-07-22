"use client";

import { useBackgroundTheme } from "@/lib/backgroundTheme";
import { THEME_IMAGE } from "@/lib/cityTheme";

/**
 * Arka planda kesintisiz donen (panoramik) tatil goruntusu.
 * Desen [A][Amir][A][Amir] olacak sekilde 4 kopya kullanir; iki tam desen
 * kadar kaydirip basa donunce goruntu ozdes oldugu icin gecis dikissiz olur.
 * Aynalanmis kopyalar sayesinde kayma sirasindaki eklerde de dikis gorunmez.
 *
 * Aranan sehrin tipine (deniz/dag/sehir) gore gorsel degisir; tema
 * degistiginde `key` ile katman yeniden olusturulur ve yumusakca belirir.
 */
export default function VacationBackground() {
  const { theme } = useBackgroundTheme();
  const src = THEME_IMAGE[theme];

  return (
    <>
      <div key={src} className="pano-wrap animate-fade-in" aria-hidden>
        <div className="pano-track">
          {/* eslint-disable @next/next/no-img-element */}
          <img src={src} alt="" className="pano-slide" />
          <img src={src} alt="" className="pano-slide mirror" />
          <img src={src} alt="" className="pano-slide" />
          <img src={src} alt="" className="pano-slide mirror" />
          {/* eslint-enable @next/next/no-img-element */}
        </div>
      </div>
      <div className="pano-overlay" aria-hidden />
    </>
  );
}

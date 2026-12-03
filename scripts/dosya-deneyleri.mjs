// Initial values and the evidence files also render for readers without JavaScript.
const bar = (label, value, width) => `<div class="ledger-row"><span>${label}</span><div class="ledger-track"><i style="width:${width}%"></i></div><b>${value}</b></div>`;
const evidence = [
  ['Seçim', 'Seçim sabahı ünlü bir siyasetçinin sesiyle kaydedilmiş bir mesaj geldi. Sandığın açılmasına bir saat var.', 'Resmi seçim bilgisini yayımla', 'Kaydı doğrulayana kadar bekle', 'FCC arama kampanyasını belgeledi. Karar, kaç seçmenin bu yüzden evde kaldığını ölçmüyor.'],
  ['Kurum hesabı', 'Tanıdık bir kurum hesabı acil erişim istiyor. Ekip, işin bu sabah bitmesi gerektiğini söylüyor.', 'Bilinen numaradan geri ara', 'Önce talebin kurum kaydını iste', 'Google bazı grupların yapay zeka araçlarını kullandığını gözlemledi. Bu bulgu elindeki mesajın kime ait olduğunu göstermez.'],
  ['Araç testi', 'Bir yol testini onaylayacaksın. Belgede sürücünün gerektiğinde kontrolü alacağı yazıyor.', 'Müdahale denemesinin kaydını iste', 'Kapalı alanda yeni deneme iste', 'Tempe soruşturması operatörün dikkatinin yanı sıra risk değerlendirmesi ve gözetimde eksiklikler buldu.'],
  ['Biyoloji', 'Bir araştırma aracı için erişim başvuruları geldi. Ön değerlendirmede belirsizlik var.', 'Sınırlı erişimle yeniden değerlendir', 'Bağımsız incelemeyi bekle', '2026 uluslararası raporu bazı geliştiricilerin test sonrası ek koruma uyguladığını aktarıyor. Test sonuçları sahadaki olay sıklığını vermiyor.'],
];

export const dosyaDeneyleri = {
  atelye: () => `<figure class="folio-figure" data-lab="shop"><figcaption>Sipariş defteri</figcaption>
    <p>Eskiden 100 çivi için 10 saat gerekiyordu. Makine aynı siparişi 5 saatte çıkarıyor.</p>
    <label class="lab-control" hidden>Yeni sipariş <output>100 çivi</output><input type="range" min="0" max="300" step="10" value="100"></label>
    <div class="ledger">${bar('Eski sipariş', '10 saat', 66.67)}${bar('Makineyle', '5 saat', 33.33)}</div>
    <p class="lab-caption">Temsili atölye hesabı · Çubukların üst sınırı 15 saat.</p></figure>`,
  yorunge: () => `<figure class="folio-figure" data-lab="orbit"><figcaption>İki kuralla bir tur</figcaption>
    <p>İlk gezegenin uzaklığı ve tur süresi 1 birim. İkinci gezegenin uzaklığını seç.</p>
    <label class="lab-control" hidden>Uzaklık <output>1 kat</output><input type="range" min="1" max="3" step="0.1" value="1"></label>
    <div class="sky" aria-hidden="true"><div class="orbit-ring"><i class="star"></i><i class="planet first"></i><i class="planet second"></i></div></div>
    <div class="orbit-key"><span>1 / r <b data-first>1 tur süresi</b></span><span>1 / r² <b data-second>1 tur süresi</b></span></div>
    <button type="button" data-run hidden>Hareketi izle</button>
    <p class="lab-caption">Dairesel yörünge modeli. Tur süreleri ilk gezegenin turuna göre verilmiştir.</p></figure>`,
  yaprak: () => `<figure class="folio-figure" data-lab="leaf"><figcaption>Bahçedeki 121 fotoğraf</figcaption>
    <p>Kontrollü testte doğruluk %99,35. Sence başka kaynaklardan gelen 121 fotoğrafın kaçı doğru tanınır?</p>
    <label class="lab-control" hidden>Tahminin <output>60 / 121</output><input type="range" min="0" max="121" value="60"></label>
    <div class="leaf-matrix" aria-hidden="true">${'<i></i>'.repeat(121)}</div>
    <button type="button" data-reveal hidden>Sonucu aç</button><p class="leaf-answer" aria-live="polite"></p>
    <p class="lab-caption">Her kare bir fotoğraf. Mohanty ve arkadaşlarının 2016 dış testi, ilk veri seti.</p></figure>`,
  karar: () => `<figure class="folio-figure" data-lab="case"><figcaption>Karar defteri</figcaption>
    <p>Bir dosya seç. O anda ne yapacağını işaretleyip eldeki kanıta bak.</p>
    ${evidence.map(([label,scene,a,b,fact]) => `<details class="case-file"><summary>${label}</summary><p>${scene}</p>
      <div class="case-choices" hidden><button type="button" aria-pressed="false">${a}</button><button type="button" aria-pressed="false">${b}</button></div>
      <p class="case-evidence" aria-live="polite"><strong>Kayıtta ne var?</strong> ${fact}</p></details>`).join('')}
    <p class="lab-caption">Kararlar temsili, bulgular yazının sonundaki kurum kayıtlarından.</p></figure>`,
};

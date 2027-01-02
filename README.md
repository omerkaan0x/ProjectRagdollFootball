# Ragdoll Football

Tarayıcıda ve Steam üzerinden çalışan, aktif ragdoll fizikli 3D futbol oyunu. Three.js + Jolt Physics + TypeScript + Vite.

## Komutlar

| Komut | İşi |
|---|---|
| `npm run dev` | Oyunu açar (http://localhost:5173) |
| `npm run server` | Online maçın sunucusunu başlatır (`npm run dev` de açık olmalı) |
| `npm test` | Fizik, ağ ve mimari testleri |
| `npm run build` | Tip kontrolü + yayın sürümü (`dist/`) |
| `npm run desktop` | Steam sürümünü exe yapmadan, kendi penceresinde açar |
| `npm run build:desktop` | Tip kontrolü + Windows exe'si ve zip'i (`release/desktop/`) |
| `npm run assets:character` | `.blend` karakterini oyunun yüklediği `.glb` dosyasına çevirir |

## Online deneme

1. İki ayrı terminalde `npm run server` ve `npm run dev` çalıştır.
2. http://localhost:5173/?online adresini iki ayrı **pencerede** aç ve yan yana koy. Aynı pencerenin arkada
   kalan sekmesini tarayıcı durdurur, oradaki oyuncu yerinde bekler.
3. İsim yaz, bir pencerede sağ üstteki **Oda kur**'a bas ve ayarları seç, diğerinde listedeki odaya **Katıl**. Biri kırmızı,
   diğeri sarı takıma geçsin. Katılan **Hazırım**'a, odayı kuran **Maçı başlat**'a bassın.

Oyun önce isim sorar, sonra oda listesini açar. Listede her odanın adı, kuralları, kaç kişi olduğu ve maçın başlayıp başlamadığı
görünür. **Oda kur** ayrı bir menü açar: oda adı, takım büyüklüğü, kazanmak için gol sayısı ve maç süresi. Seçenekler
`src/config/RoomTuning.ts` içinde; sunucu bunların dışında bir değer kabul etmez.

Odadaki **Davet linkini kopyala** düğmesi o odanın linkini verir (`?online&oda=KOD`). Linki açan kişi **Odaya katıl** menüsünü
görür: oda, **Katıl** ve **Diğer odalar**. Kimse kendiliğinden odaya girmez. Sayfayı yenileyen ya da bağlantısı kopan oyuncu da
aynı menüyle odasına döner. Herkes çıkınca oda 30 saniye sonra kapanır. Aynı anda en fazla 6 oda açıktır; bu sayılar
`src/config/LobbyTuning.ts` içinde.

Odayı kuran oda sahibidir. Yalnızca oda sahibi:

- **Maçı başlatır.** Düğme, iki takımda da oyuncu varken ve diğer herkes hazır verince açılır.
- **Oyuncu atar.** Menüde ismin yanındaki **At** ile, maç sırasında sol üstteki **Oyuncular** tablosundan. Atılan oyuncu oda
  listesine döner ve aynı bağlantıyla o odaya bir daha giremez; sayfayı yenilerse girebilir.
- **Ayarları değiştirir.** Maçlar arasında, **Ayarlar** ile. Oda içindekilere dar gelecek kadar küçültülemez.

Oda sahibi çıkarsa yerine odada en uzun süredir bulunan oyuncu geçer. Sayfayı yenileyip ya da bağlantısı kopup geri dönen kurucu
yeniden oda sahibi olur; bunu sekmede saklanan gizli bir anahtar sağlar.

Gol sayısına ilk ulaşan takım kazanır; süre biterse önde olan kazanır, eşitlikte maç berabere biter. Sonra herkes menüye döner;
takımlar kalır, hazır durumu sıfırlanır. Her golden sonra kutlama bitince herkes kendi yarı sahasındaki yerine, top da ortaya döner
(yerler `src/simulation/pitch/startingPlace.ts` içinde). Maç sürerken gelen takım seçip **Maça gir**'e basınca oyuna girer. Maçtan çıkmak için
Esc'e, sonra sol üstteki **Odadan çık**'a basılır. Maçta herkesin ismi başının üstünde yazar.
**Tab** basılıyken takımlar ve pingler görünür, **H** soldaki tuş listesini kapatır ve açar.

Her bağlantı önce sunucudaki `Lobby`'ye gelir; `RoomDirectory` odaları açar ve kapatır. Dolu bir 3v3 maç bir iş parçacığının yarıdan
fazlasını kullandığı için her oda kendi iş parçacığında çalışır (`RoomThread`), odalar birbirini yavaşlatmaz. Bağlantılar ana
iş parçacığında kalır. Bozulan bir oda yalnızca kendi oyuncularını lobiye döndürür.

Maçın sonucuna yalnızca sunucu karar verir. Tarayıcı tuşları (`PlayerCommand`) gönderir, saniyede 60 kez maçın durumunu
(`SimulationSnapshot`) alır ve yumuşatarak gösterir. Durum ikili biçimde gider (`SnapshotCodec`, 3v3'te yaklaşık
440 bayt). `PlaybackClock` maçı bağlantının düzenine göre 0,02 - 0,25 saniye geriden gösterir. Sayılar
`src/config/NetworkTuning.ts` ve `src/config/PlaybackTuning.ts` içinde.

Tarayıcı aldığı durumları bildirir. Bildirimler gecikirse hat dolmuş demektir: `SnapshotPacer` o oyuncuya daha seyrek
gönderir, hat boşalınca yeniden hızlanır. Sunucunun adımlarını `ExactAlarm` tam zamanında başlatır. Bunun için Windows'tan
1 ms'lik zamanlayıcı ister; Node.js 26'dan eski sürümlerde bu yoktur, o zaman maç süren her oda bir işlemci çekirdeğini dolu tutar.

Kendi oyuncun sunucuyu beklemez: `src/prediction` senin tuşlarını küçük bir yerel sahada hemen uygular. Her tuş
kaydı numaralıdır; sunucu hangisini işlediğini geri bildirir ve aradaki fark yumuşakça kapanır. Top ayağındayken
oyuncuyla birlikte kayar ve birkaç santimlik fark düzeltilmez. Devrilmeye hep sunucu karar verir. Sayılar
`src/config/PredictionTuning.ts` içinde.

Topa hangi ayağın ne zaman değeceği adım döngüsüne bağlıdır. İki taraf farklı adımda olsaydı toplar birkaç dokunuşta
birbirinden uzaklaşırdı; bu yüzden sunucu oyuncunun adımını da gönderir (`stride`) ve `StrideSync` ikisini aynı adımda tutar.

Topun kimde olduğunu sunucu bildirir (`owner`). Başkasındaysa kendi ekranında da ayağın ona dokunmaz; yoksa top bir an ayağına gelip
geri giderdi. Yalnızca ayak koyma (V) hemen görünür ve sunucu yanıtlayana kadar başarılı sayılır.

Top yine de iki tarafta tam aynı yerde durmaz ve ayak ekranda topa değerken sunucuda ıskalayabilir. Tarayıcı onun için
vuruşu da bildirir (`hasHitBall`). `StrikeReferee` top sunucuda da o oyuncudaysa vuruşu sayar, rakip topa belirgin
biçimde daha yakınsa saymaz. Ayak koymada yalnızca sunucu karar verir. Sayılar `src/config/StrikeClaimTuning.ts` içinde.

Kendi oyuncun sunucunun bildirdiğinden ileridedir. Ekrandaki her şey aynı ana ait olsun diye top ve diğer oyuncular da
bildirildikleri yerde değil, şimdi oldukları yerde gösterilir; yalnızca duruşları biraz eskidir:

- `Foresight` herkesin şimdi nerede olduğunu ağırlık merkezinin hızından hesaplar. Yanılırsa `Whereabouts` o oyuncuyu
  yumuşakça doğru yere götürür.
- `PredictedBall` topun geçmişini tutar. Sunucu topun başka yerde olduğunu söylerse bütün geçmiş düzeltilir, `BallFlight`
  ve `Boards` topu bugüne getirir. Oyunda topu yine yalnızca ayaklar hareket ettirir; bu, tarayıcıdaki kopyayı sunucudakine uydurur.
- Bir şey düzeltilince görüntü sıçramaz, `GlidingPlace` onu yay gibi doğru yere götürür. Yalnızca çarpan top bir anda döner.
- Rakibin ayaklarının dibine giren şut orada kalır (`catchingReach`). Geçip geçmediğini sonunda sunucu söyler.

Geliştirme sırasında sağ üstteki **Ağ** paneli ping'i ve veri miktarını gösterir; ek ping, dalgalanma ve kayıp ile
kötü bir bağlantıyı taklit eder. **Tuşa anında tepki** kutusu önden hesabı açıp kapatır. Panel yayın sürümünde yoktur.

`src/config`, `src/network` veya `src/simulation` değişince sunucuyu yeniden başlat.

## Arkadaşlarla oynama

Maçı açan bilgisayara Node.js LTS ve `cloudflared` gerekir (`winget install --id Cloudflare.cloudflared -e`).
`tools/host-match.bat` dosyasına çift tıklanınca oyun derlenir, maç açılır ve arkadaşlara gönderilecek link ekrana
yazılır. Diğerleri yalnızca linki açar, ismini yazar ve oda kurar ya da bir odaya katılır; modem ayarı gerekmez. Link her açılışta değişir ve bilen herkes girebilir.

## Steam sürümü (exe)

Oyun Electron ile exe olur. Exe'nin içindeki sayfa web sürümüyle aynı koddur, ama iki sürüm **ayrı oynanır**: web oyuncuları
sunucuya, exe oyuncuları Steam üzerinden doğrudan birbirine bağlanır (P2P). Exe'de sunucu, link veya modem ayarı gerekmez.

### Arkadaşlarla oynama

1. `npm run build:desktop` oyunun klasörünü ve arkadaşlara gönderilecek zip'i `release/desktop/` içine koyar. Herkes **aynı
   zip'i** açar ve `Ragdoll Football.exe` çalıştırır; kurulum gerekmez. Exe imzasız olduğu için Windows ilk açılışta uyarabilir.
2. Herkesin Steam'i açık olur ve oynayanlar Steam'de arkadaş olur.
3. Biri **Online oyna** > **Oda kur** > **Arkadaş davet et** yolunu izler. Arkadaşları oyunda **Online oyna** ekranındaysa davet
   orada çıkar; davet beklemeden listedeki odaya da girebilirler.

Maç, odayı kuranın bilgisayarında çalışır. O çıkarsa oda herkes için kapanır; bu yüzden odayı interneti ve bilgisayarı en iyi
olan kurmalıdır. Farklı sürümler aynı odaya giremez: oda, derlenen dosyaların özetini (`build.txt`) taşır.

Oyunun henüz kendi Steam numarası yoktur, Valve'ın herkese açık deneme numarasını (480) kullanır. Bu yüzden Steam'de **Spacewar**
oynuyor görünürsün ve Steam oyunu kendisi başlatamaz: Steam sohbetinden davet kabul edilecekse oyun önce açılmış olmalıdır.
Kendi numaramız olunca yalnızca `src/desktop/steam/appId.ts` değişir.

### Nasıl çalışır

```
sayfa  <- DesktopBridge ->  PeerLobby  ->  HostedRoom (maç bu bilgisayarda)  ->  GuestDesk  <- Steam ->  GuestLine (arkadaş)
                                       ->  JoinedRoom (maç arkadaşta)        ->  GuestLine  <- Steam ->  GuestDesk (arkadaş)
```

- `PeerLobby` sayfayla, maç sunucusundaki `Lobby` ile aynı dili konuşur. Sayfa bu yüzden web sürümüyle aynıdır; farklar
  `src/app/platform` içindedir. Odayı kuranda web sunucusunun `Lobby` ve `RoomThread` kodu çalışır, yani sonuca yine tek bilgisayar
  karar verir.
- Her oda bir Steam lobisidir; lobinin bilgileri (`RoomAdvert`) oda listesini oluşturur. Oda sahibi yalnızca o lobideki
  oyuncuları dinler. Atılan oyuncu aynı Steam hesabıyla o odaya dönemez.
- Mesajlar Steam Networking Messages ile gider: Steam iki ev arasındaki en kısa yolu bulur, bulamazsa kendi ağından geçirir.
  Yazılar kesin ulaşır, maçın görüntüleri (`SimulationSnapshot`) kaybolabilir ve hiçbir şeyi bekletmez.
- Exe iki programdan oluşur. Electron yalnızca pencereyi açar; Steam, odalar ve maçlar arkadaki serviste
  (`src/desktop/service`), yani zip'le gelen `node.exe` içinde çalışır. Servis açılamazsa tek başına oynanabilir.
- Windows 11'deki Akıllı Uygulama Denetimi, imzasız ve tanımadığı dosyaları engeller. Bu yüzden Electron'un getirdiklerine
  imzasız dosya (`.node`, `.dll`) eklenmez: `node.exe` OpenJS, `steam_api64.dll` Valve imzalıdır. Node'un eklentiye gerek
  bırakmayan `node:ffi` modülü kullanılır; bu yüzden exe'yi derlemek için Node.js 26 gerekir.
- Steam'i yalnızca `src/desktop/steam` bilir ve Valve'ın `steam_api64.dll` dosyasını çağırır. Dosya
  `steamworks.js` paketinden gelir, paketin kendisi kullanılmaz. Gerisi `Platform` arayüzünü görür; testler onun yerine
  `FakePeers` koyar. Süreler `src/config/PeerTuning.ts` içinde.

## Klasörler

```
assets-source/        Ham dosyalar (.blend, .fbx, .wav...). Oyuna gitmez.
public/assets/        Oyunun yüklediği dosyalar (.glb, .ogg, .webp...).
  models/             characters, stadium, props
  animations/         characters
  audio/              sfx, music, ambience
  textures/  ui/
src/
  config/             Tüm oynanış sayıları (hız, güç, denge...)
  shared/math/        Vektör ve dönüş hesapları
  simulation/         Oyunun kendisi. Three.js ve tarayıcı bilmez; sunucuda da çalışır.
    physics/          Fizik arayüzleri; jolt/ bunların tek uygulaması
    ragdoll/          İskelet, eklem sınırları, kas güçleri
    character/        Durumlar, denge, yürüyüş, zıplama, kayma
      defence/        Topa dönük alçak savunma duruşu
      dribble/        Ayakla top sürme
      strike/         Topa tek dokunuş: techniques/ içinde yerden şut, vole, röveşata, kafa, sektirme ve ayak koyma
      skills/         Birkaç dokunuşluk çalımlar: moves/ içinde marsilya dönüşü ve rainbow flick
      emotes/         Danslar ve gösteriler: moves/ içinde solucan, backflip, halat dansı ve gölge boksu
      motion/         Hareketler; strikes/, skills/ ve emotes/ içinde her vuruşun, çalımın ve emote'un görünüşü
    rules/            Oyuncular arasında olanlar: top kimde, çarpışma, sıkışma, kayarak müdahale, ayak koyma
    ball/  pitch/
  prediction/         Kendi oyuncunu ve topu tarayıcıda önden hesaplar, sunucuya göre düzeltir
  room/               Oda bilgisi: ad, kod, ayarlar, oyuncular, oda sahibi, maçı başlatma şartı
  network/            Tarayıcı ile sunucu arasındaki mesajlar ve bağlantı
    codec/            Maç durumunu küçük ikili biçime çevirir
    transport/        WebSocket hattı, yapay gecikme, veri ölçümü
  server/             Maç sunucusu: bir odadaki takımlar, maçın başlaması ve bitmesi, tuşların işlenmesi, yayın
    lobby/            Açık odalar ve kimin nerede olduğu; bağlantıyı ve iş parçacıklarını bilmez
    threads/          Her odayı kendi iş parçacığında çalıştırır
  desktop/            Exe: pencere (Electron), arkadaki servis (Node) ve arkadaşlarla P2P maç
    page/             Pencere, sayfanın dosyaları ve sayfa ile program arasındaki köprü
    rooms/            Oda kurma, arkadaşların odalarını bulma ve katılma
    peer/             İki bilgisayar arasındaki hattın iki ucu
    platform/         Steam'den beklenenler, arayüz olarak
    steam/            Bunların Steam ile yapılmış hali
    native/           Windows'tan istenen zamanlayıcı
  presentation/       Three.js görüntüsü, kamera, arayüz. Sadece snapshot okur.
  input/              Klavye ve fare -> PlayerCommand
  app/                Giriş noktası; tek oyunculu (startPractice) ve online (startOnline) mod
tests/
```

Ham dosya ve oyuna giden kopyası aynı alt klasörde durur:
`assets-source/models/characters/footballer/` -> `public/assets/models/characters/footballer/`.

## Vuruşlar

Farenin tuşları ayakla (sol: şut, sağ: aşırtma), **F** kafayla vurur. Tuş basılıyken güç dolar, vuruş tuş **bırakılınca** seçilir:

1. `BallFlight` topun önündeki 0,8 saniyelik yolunu hesaplar, `StrikeForecast` bunu oyuncunun o anda duracağı yere göre verir.
2. Her `StrikeTechnique` o yolun her anına ne kadar uyduğunu söyler: top nerede, hangi ayağa yakın, oyuncu havada mı.
3. `StrikePlanner` en uygun tekniği, ayağı ve anı seçer. Gerekirse oyuncu topa doğru bir iki adım atar; topa hiçbir
   gizli kuvvet uygulanmaz. Kendi gövdesinin önünü kestiği topları eler. Ayağı topun olduğu taraf belirler. Tuş basılıyken
   hazırlanan ayak ancak öbürü belirgin biçimde daha iyiyse değişir; kamera dönüyorsa `AimForecast` vuruş anında nereye
   bakılacağını öngörür. Yerdeki topa vururken oyuncu yalnızca ayağın topa yetişeceği kadar nişana döner.
4. `StrikeController` o anı bekler ve savurur; aynı adlı `StrikeMotion` bunu harekete çevirir, `BallStriker` ayak veya
   kafa topa değince topu yollar.

Vuruş hızları `src/config/KickTuning.ts` içinde.

## Sektirme ve çalımlar

**Q** yerdeki topu ayakla havaya kaldırır, havadaki topu sektirir; basılı tutulunca sektirme sürer. Bunlar da birer
`StrikeTechnique`'tir (`FlickUp`, `FootJuggle`, `KneeJuggle`), yalnızca güç dolmasını beklemezler. `BallTosser` topu,
oyuncunun 0,8 saniye sonra olacağı yere atar: ayak, ayak, diz. Oyuncu o topa kadar yolunu değiştirmez; yeni yön bir
sonraki dokunuşta verilir. Sektirirken şuta veya kafaya basınca vole ya da kafa gelir.

**C** marsilya dönüşü, **R** rainbow flick yapar. Bir `Skill`, hangi saniyede hangi ayağın topa nerede dokunup onu nereye
göndereceğini ve vücudun nasıl döneceğini söyler. `SkillController` topun uygun yere gelmesini bekler ve sırayı yürütür;
ayak geç kalırsa hareket onu bekler. `SkillPerformer` topu ancak ayak gerçekten değince yollar, aynı adlı `SkillMotion`
bacakları oynatır. Düşünce, zıplayınca veya kayınca çalım yarıda kalır.

Sayılar `src/config/JuggleTuning.ts` ve `src/config/SkillTuning.ts` içinde.

## Emote'lar

**B** emote menüsünü açar. B basılıyken fareyi bir emote'a doğru itip tuşu bırakmak onu oynatır; B'ye kısa basılırsa menü açık
kalır ve **1-4** ya da sol tık seçer. Menü açıkken oyuncu koşmaya devam edebilir, kamera dönmez (`EmotePicker`, `EmoteWheel`).

| Tuş | Emote | Ne olur |
|---|---|---|
| 1 | Solucan | Ellerini yere koyup bacaklarını geri savurur, sonra olduğu yerde göğsü, karnı ve bacaklarıyla dalga yapar |
| 2 | Backflip | Geriye bir takla atar, ayakta iner |
| 3 | Halat dansı | Kollarını öne uzatır, sonra dirseklerini geri çekip geriye yaslanır |
| 4 | Gölge boksu | Gardını alır: iki jab, cross, sol kroşe ve eğilme, sonra baştan |

Backflip kendi biter, diğerleri oyuncu başka bir tuşa basana kadar sürer. Emote başlarken zaten basılı olan tuşlar sayılmaz, önce
bırakılmaları gerekir. Emote boyunca oyuncu başlarken baktığı yöne bakar; kamera çevrilse de dönmez, yani hareket yandan da
izlenebilir. Emote sırasında topa dokunulamaz ve oyuncu sert bir çarpışmada ya da kayarak müdahalede düşer.

Hareketler hazır animasyon değildir, fizikle yapılır. Bir `Emote` vücudun nasıl yol aldığını (hız, sıçrama, sürtünme), aynı adlı
`EmoteMotion` nasıl göründüğünü söyler; `EmotingState` ikisini yürütür. Sayılar `src/config/EmoteTuning.ts` içinde.

## Savunma

**Ctrl** basılıyken oyuncu alçalır, bacaklarını açar ve yürürken yüzünü hep topa döner (`DefensiveStance`, `DefenceLayer`).
Koşudan yavaştır ama yönünü çabuk değiştirir; üstüne koşan biri onu deviremez, kendisi düşer.

Topun bir sahibi vardır (`PossessionRule`): boştaki topa ilk dokunan. Top onun 1,8 metre yakınında kaldıkça başka kimsenin ayağı,
takım arkadaşınınki de, topa dokunmaz, onu itmez ve ona şut çekemez (`BallAccess`); yani üstüne koşarak top alınmaz, önce
çalmak gerekir: **V** ile ayak koyarak ya da **E** ile kayıp topa vurarak. Sahibi şut çeker ya da pas verirse, düşerse veya topu
fazla açarsa top yine boştadır. Yarım metreden yüksekteki topa herkes kafa ya da vole vurabilir.

**V** ayak koyar: `StandingTackle` de bir `StrikeTechnique`'tir. Oyuncu topa döner, gerekirse bir adım atar ve alçalıp bacağını
uzatır. Ayak topa gerçekten değerse `BallWinner` topu basılı yön tuşuna, ama rakibin üstüne olmayacak şekilde yollar; yön tuşu
yoksa top oyuncunun önünden geçer ve oyuncu rakiple topun arasında kalır. `TackleRule` rakibi biraz sendeletir, rakip 0,8 saniye
topu V ile bile geri alamaz. Ayak topa değmezse hiçbir şey olmaz ve oyuncu bir an geç kalır.

**E** ile kaymanın uzunluğu koşuya bağlıdır: hız ve kaç saniyedir koşulduğu (`RunUp`) başlangıç hızını ve süreyi belirler. Duran biri
bir metreden az, uzun koşan biri 6 metre kadar kayar.

Sayılar `src/config/DefenceTuning.ts`, `src/config/PossessionTuning.ts` ve `src/config/SlideTuning.ts` içinde.

Ctrl+W tarayıcıda sekmeyi kapatır ve bunu bir sekmede hiçbir sayfa engelleyemez. Oyun bu yüzden tam ekranda oynanır: sahaya tıklamak ya
da bir oyun tuşuna basmak fareyi (`MouseCapture`) ve tuşları (`KeyboardGuard`) oyuna alır. Ctrl tek başına yetmez, çünkü tarayıcılar
onu tam ekran izni için saymaz. Esc ikisini de bırakır, oynamaya devam edince geri gelirler. Fare oyunda değilken ekranda bir ipucu
çıkar. Chrome ve Edge'de sayfa uygulama olarak yüklenirse kendi penceresi olur ve tam ekran gerekmez. Tuşları veremeyen tarayıcılarda
(Firefox, Safari) ve `https` ya da `localhost` olmayan adreslerde sekme, Ctrl basılıyken kapanmadan önce sorar.

## Kod kuralları

- **Tek sorumluluk:** Her sınıf tek iş yapar; bağımlılıklarını dışarıdan alır.
- **Genişletme:** Yeni hareket = yeni `MotionLayer`. Yeni durum = yeni `CharacterState`. Oyuncular arasında yeni
  bir kural = yeni `MatchRule`. Yeni vuruş = yeni `StrikeTechnique` + `StrikeMotion`. Yeni çalım = yeni `Skill` + `SkillMotion`.
  Yeni emote = yeni `Emote` + `EmoteMotion`.
  Yeni oyuncu kaynağı (bot, ağ) = yeni `InputSource`. Mevcut sınıflar değişmez.
- **Bağımlılık yönü:** `app -> presentation / input / network / prediction -> simulation -> config / shared` ve
  `server -> network -> room -> simulation`. Tarayıcı kodu sunucuyu, sunucu da görüntü kodunu bilmez. Electron'u yalnızca `desktop`, Steam'i yalnızca `desktop/steam` bilir.
  `tests/architecture` bu yönü denetler.
- **Güvenlik:** Oyunculardan gelen her mesaj `parseClientMessage` içinde denetlenir; simülasyona ham veri girmez.
- **Sabit adım:** Simülasyon 60 tick çalışır, girdisi `PlayerCommand`, çıktısı `SimulationSnapshot`.

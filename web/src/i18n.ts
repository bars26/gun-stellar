export type Lang = "en" | "tr";

const en = {
  tagline: "Savings circles on Stellar",
  names: "gün · tanda · susu · chama",
  heroLead:
    "Friends pay the same amount every round. Each round the whole pot goes to one of you, until everyone has had it once. Gün keeps the money and the books in the open, so nobody has to trust the organizer.",
  how1t: "No seed phrases",
  how1: "Sign in with your face or fingerprint. Your account is a passkey wallet, and fees are paid for you.",
  how2t: "Collateral covers misses",
  how2: "If someone misses a payment, their own collateral pays it for as long as it lasts, so the recipient still gets the full pot. If it runs out, the circle ends early.",
  how3t: "Everything is visible",
  how3: "Every payment is marked on time, late or covered, round by round, on Stellar.",
  createAccount: "Create my account",
  haveAccount: "I already have one",
  signingIn: "Waiting for your passkey…",
  signOut: "Sign out",
  you: "You",
  balance: "Balance",
  getTestUsdc: "Get 3 test USDC",
  dripDone: "3 test USDC are on the way.",
  dripHasEnough: "You already have 3 or more test USDC. That is enough to start.",
  dripEmptyTitle: "Our test USDC ran out",
  dripEmpty: "You can ask Circle's faucet instead. Choose USDC and Stellar Testnet, then paste your address. If it does not accept your address, ask a friend to send you test USDC, or try here again later.",
  openFaucet: "Open Circle's faucet",
  myAddress: "My address",
  copyAddress: "Copy my address",
  copied: "Copied",
  shareAddressHint: "Send this to the organizer so they can add you to a circle.",
  myCircles: "My circles",
  noCircles: "No circles yet. Start one, or ask a friend to add you.",
  startCircle: "Start a circle",
  // create
  newCircle: "New circle",
  circleName: "Circle name",
  circleNamePh: "e.g. Kadıköy friends",
  localName: "What do you call it?",
  other: "other",
  amount: "Amount per round (USDC)",
  period: "Round length",
  weekly: "Weekly",
  monthly: "Monthly",
  demo: "2 minutes (demo)",
  members: "Members",
  membersHint: "3 to 12 people. You are first. Paste each friend's address (they get it from their own Gün home page).",
  addMember: "Add member",
  memberPh: "C… or G… address",
  order: "Payout order",
  orderSet: "I set the order",
  orderSetHint: "The list above is the order. Use the arrows.",
  orderDraw: "Draw",
  orderDrawHint: "Shuffled on chain when the last member joins.",
  collateral: "Collateral",
  tiered: "Tiered",
  tieredHint: "Who gets the pot earlier locks more: enough for the payments they still owe after their turn.",
  flat: "Same for everyone",
  flatHint: "Everyone locks the same number of payments.",
  flatRounds: "payments each",
  tieredCovers: "If a member pays every round up to and including their own turn, their collateral covers all they owe after it. A member who misses more payments than they locked breaks the circle. The last member locks nothing.",
  partlySecured: "Covers {k} missed payments per member. One more breaks the circle and it winds down.",
  noCollateral: "No collateral: the first missed payment ends the circle.",
  breakHint: "If a circle breaks, that round's payments and the honest members' remaining collateral are returned. Pots already paid out are not.",
  joinWindow: "Members have 1 day to join.",
  create: "Create circle",
  creating: "Creating…",
  summary: "Summary",
  potEach: "Pot each round",
  rounds: "rounds",
  locks: "locks",
  // circle
  forming: "Waiting for members",
  active: "Round {r} of {n}",
  completed: "Completed",
  broken: "Broken",
  cancelled: "Cancelled",
  pot: "pot",
  dueIn: "due in {t}",
  overdue: "overdue by {t}",
  recipient: "This round's pot goes to",
  join: "Join and lock {x} USDC",
  joinFree: "Join",
  pay: "Pay {x} USDC",
  paid: "You paid this round",
  settle: "Close the round and pay the pot",
  settleHint: "Anyone can do this once the round is due, or when everyone has paid.",
  cancel: "Cancel circle",
  invite: "Share invite link",
  inviteHint: "Members open this link, sign in, and join.",
  joined: "joined",
  notJoined: "not joined yet",
  history: "Rounds",
  marksLegend: "✅ on time · ⏰ late · 🛡️ covered from collateral · ❌ missed",
  collateralLocked: "Collateral locked",
  paidIn: "Paid in",
  received: "Received",
  books: "Books",
  notMember: "You are not a member of this circle.",
  turn: "Turn",
  loading: "Loading…",
  back: "Back",
  txOk: "Done",
  txFail: "Something went wrong",
  viewTx: "View on Stellar Expert",
  needUsdc: "You need {x} USDC for this. Get test USDC on the home page.",
  inspired: "Inspired by our earlier Gün on gno.land. Testnet only.",
  noContract: "This site has no contract configured (VITE_GUN_CONTRACT).",
};

type Dict = typeof en;

const tr: Dict = {
  tagline: "Stellar'da altın günü",
  names: "gün · tanda · susu · chama",
  heroLead:
    "Arkadaşlar her tur aynı parayı öder. Her tur toplanan para birinize gider, herkes bir kez alana kadar. Gün parayı ve hesabı herkesin gözü önünde tutar; kimsenin organizatöre güvenmesi gerekmez.",
  how1t: "Gizli kelime yok",
  how1: "Yüzünüz ya da parmak izinizle girin. Hesabınız bir passkey cüzdanı; işlem ücretlerini biz ödüyoruz.",
  how2t: "Teminat aksayanı karşılar",
  how2: "Biri ödemeyi kaçırırsa, teminatı yettiği sürece kendi teminatından ödenir ve sırası gelen yine tam parayı alır. Teminatı biterse gün erken kapanır.",
  how3t: "Her şey ortada",
  how3: "Her ödeme zamanında, geç ya da teminattan diye tur tur Stellar'a işlenir.",
  createAccount: "Hesabımı oluştur",
  haveAccount: "Zaten hesabım var",
  signingIn: "Passkey bekleniyor…",
  signOut: "Çıkış",
  you: "Sen",
  balance: "Bakiye",
  getTestUsdc: "3 test USDC al",
  dripDone: "3 test USDC yolda.",
  dripHasEnough: "Zaten 3 veya daha fazla test USDC'n var. Başlamak için yeterli.",
  dripEmptyTitle: "Test USDC'miz bitti",
  dripEmpty: "Bunun yerine Circle'ın musluğundan isteyebilirsin. USDC ve Stellar Testnet'i seç, sonra adresini yapıştır. Adresini kabul etmezse bir arkadaşından test USDC iste ya da daha sonra burayı yeniden dene.",
  openFaucet: "Circle musluğunu aç",
  myAddress: "Adresim",
  copyAddress: "Adresimi kopyala",
  copied: "Kopyalandı",
  shareAddressHint: "Bunu organizatöre gönder, seni bir güne eklesin.",
  myCircles: "Günlerim",
  noCircles: "Henüz gün yok. Bir tane başlat ya da bir arkadaşın seni eklesin.",
  startCircle: "Gün başlat",
  newCircle: "Yeni gün",
  circleName: "Günün adı",
  circleNamePh: "örn. Kadıköy kızları",
  localName: "Siz ne diyorsunuz?",
  other: "diğer",
  amount: "Tur başına tutar (USDC)",
  period: "Tur süresi",
  weekly: "Haftalık",
  monthly: "Aylık",
  demo: "2 dakika (deneme)",
  members: "Üyeler",
  membersHint: "3 ile 12 kişi. İlk sıra senin. Her arkadaşının adresini yapıştır (kendi Gün ana sayfasından alır).",
  addMember: "Üye ekle",
  memberPh: "C… ya da G… adresi",
  order: "Sıra",
  orderSet: "Sırayı ben belirlerim",
  orderSetHint: "Yukarıdaki liste sıradır. Okları kullan.",
  orderDraw: "Kura",
  orderDrawHint: "Son üye katıldığında zincir üstünde çekilir.",
  collateral: "Teminat",
  tiered: "Kademeli",
  tieredHint: "Parayı erken alan daha çok kilitler: sırası geçtikten sonra kalan ödemelerine yetecek kadar.",
  flat: "Herkese eşit",
  flatHint: "Herkes aynı sayıda ödeme kilitler.",
  flatRounds: "ödeme",
  tieredCovers: "Kendi sırası dahil her turu ödeyen üyenin teminatı, sonraki bütün ödemelerini karşılar. Kilitlediğinden fazla ödeme kaçıran üye günü bozar. Son sıradaki üye hiç kilitlemez.",
  partlySecured: "Üye başına {k} kaçırılan ödemeyi karşılar. Bir fazlası günü bozar ve gün kapanır.",
  noCollateral: "Teminat yok: ilk kaçırılan ödeme günü bitirir.",
  breakHint: "Gün bozulursa o turun ödemeleri ve dürüst üyelerin kalan teminatı geri verilir. Önceki turlarda dağıtılan para geri alınmaz.",
  joinWindow: "Üyelerin katılmak için 1 günü var.",
  create: "Günü oluştur",
  creating: "Oluşturuluyor…",
  summary: "Özet",
  potEach: "Her tur toplanan",
  rounds: "tur",
  locks: "kilitler",
  forming: "Üyeler bekleniyor",
  active: "Tur {r} / {n}",
  completed: "Tamamlandı",
  broken: "Bozuldu",
  cancelled: "İptal edildi",
  pot: "toplam",
  dueIn: "{t} kaldı",
  overdue: "{t} gecikti",
  recipient: "Bu turun parası",
  join: "Katıl ve {x} USDC kilitle",
  joinFree: "Katıl",
  pay: "{x} USDC öde",
  paid: "Bu turu ödedin",
  settle: "Turu kapat, parayı gönder",
  settleHint: "Vadesi gelince ya da herkes ödeyince bunu herkes yapabilir.",
  cancel: "Günü iptal et",
  invite: "Davet bağlantısını paylaş",
  inviteHint: "Üyeler bağlantıyı açar, giriş yapar ve katılır.",
  joined: "katıldı",
  notJoined: "henüz katılmadı",
  history: "Turlar",
  marksLegend: "✅ zamanında · ⏰ geç · 🛡️ teminattan · ❌ ödenmedi",
  collateralLocked: "Kilitli teminat",
  paidIn: "Ödedi",
  received: "Aldı",
  books: "Hesap",
  notMember: "Bu günün üyesi değilsin.",
  turn: "Sıra",
  loading: "Yükleniyor…",
  back: "Geri",
  txOk: "Tamam",
  txFail: "Bir şeyler ters gitti",
  viewTx: "Stellar Expert'te gör",
  needUsdc: "Bunun için {x} USDC gerekiyor. Ana sayfadan test USDC al.",
  inspired: "gno.land'deki ilk Gün'den esinlendi. Yalnızca testnet.",
  noContract: "Bu sitede kontrat ayarlı değil (VITE_GUN_CONTRACT).",
};

const dicts: Record<Lang, Dict> = { en, tr };

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem("gun.lang");
    if (saved === "en" || saved === "tr") return saved;
  } catch {
    /* storage blocked */
  }
  return navigator.language.toLowerCase().startsWith("tr") ? "tr" : "en";
}

let lang: Lang = initialLang();

export function getLang(): Lang {
  return lang;
}

export function setLang(l: Lang) {
  lang = l;
  try {
    localStorage.setItem("gun.lang", l);
  } catch {
    /* storage blocked */
  }
  document.documentElement.lang = l;
}

export type Key = keyof Dict;

export function t(key: Key, vars: Record<string, string | number> = {}): string {
  let s = dicts[lang][key];
  for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
  return s;
}

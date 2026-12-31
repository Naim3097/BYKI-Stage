// Words for /ms/obd2, "The reference" (Bahasa Malaysia). Owner: the obd2 builder; meta by the foundation. Shape: 07 §6.2 and docs/revamp/build/contracts.md.
// Plain data only. {fact:id} is filled at build time from src/content/facts.js; {name} at run time.
// Lines marked [NR] need a native Malay speaker (03b §8). [new] marks an interface string no document supplies (ruling C21).
// Sources: 772ca36 src/content/ms.js 646-840, kept by 03b §6.8 with its changes (679 removed; 686 without the
// US year, worded as 03b §5 row 18 words it; 703 with the app's P0171 causes, worded as the demo's Malay sample
// data words them; 761 becomes "Mod OBD2"; 822 hidden while IM Readiness and Freeze Frame are gated); meta from
// 03 §6.2 (ruling C8); meta.ogLine and meta.ogLabel from request assets-002; the #light alt from
// docs/revamp/build/generated/manifest.md §1 and its caption from ruling C22.
// Old lines kept word for word carry no mark; every changed or new Malay line is marked [NR].
// Numbers and standard names (protocols, pins, services, PIDs, units, code titles) live in src/data/obd2.js.
export default {
  meta: {
    title: 'Apa itu OBD2? Port, kod kerosakan dan data langsung | BYKI', // [NR]
    description: 'Cara OBD2 berfungsi: lokasi port, cara membaca kod kerosakan seperti P0420, maksud lampu check engine dan bacaan langsung yang dilaporkan kereta.', // [NR]
    ogAlt: 'BYKI. Apa itu OBD2? Contoh kod kerosakan P0420.', // [NR]
    ogLine: 'Apa itu OBD2?',
    ogLabel: 'Kod kerosakan · Contoh', // [NR] request assets-002
    updated: '2026-12-30',
  },
  head: {
    h: 'Apa itu OBD2?',
    lead: 'OBD2 ialah sistem standard yang digunakan oleh kereta untuk memantau dirinya dan melaporkan kerosakan. Halaman ini menerangkan port OBD2, kod kerosakan, lampu check engine dan data langsung. Maklumat ini terpakai untuk mana-mana pengimbas OBD2.',
  },
  what: {
    nav: 'Cara OBD2 berfungsi',
    h: 'Cara OBD2 berfungsi',
    texts: [
      'OBD bermaksud on-board diagnostics, iaitu diagnostik terbina dalam kereta. Komputer enjin memantau sensornya sepanjang masa. Apabila sesuatu bacaan berada di luar julat, komputer menyimpan kod kerosakan dan, bagi kerosakan yang lebih serius, menyalakan lampu check engine.',
      'OBD2 ialah generasi kedua sistem ini. Ia menggunakan port yang sama, format kod yang sama dan arahan yang sama bagi pelbagai jenama kereta. Ia dicipta untuk kawalan emisi, jadi ia terutamanya meliputi sistem enjin dan ekzos.',
    ],
    facts: [
      ['Port', '16 pin, dengan bentuk yang sama pada setiap kereta OBD2'], // [NR] "setiap kereta OBD2", as the English (03b §2.5)
      ['Format kod', 'Satu huruf dan empat aksara, contohnya P0171'],
      ['Arahan', 'Sepuluh servis standard yang boleh digunakan oleh mana-mana pengimbas'],
      ['EOBD', 'Versi OBD2 di Eropah. Bagi pemandu, ia berfungsi dengan cara yang sama'],
    ],
  },
  socket: {
    nav: 'Port dan protokol',
    h: 'Port OBD2 dan protokolnya',
    text: 'Setiap kereta OBD2 mempunyai port yang sama, tetapi setiap kereta menggunakan satu daripada lima protokol komunikasi. Pilih satu protokol untuk melihat pin yang digunakannya.',
    pick: 'Protokol', // [new] [NR] the protocol picker's name
    figure: 'Port OBD2 dengan 16 pin. Menyala untuk {protocol}: pin {pins}', // [new] [NR] the drawing's accessible name
    pin: 'Pin {n}: {name}',
    after: 'Pin 4 dan 5 ialah bumi, dan pin 16 ialah kuasa bateri. Tiga pin ini disambungkan pada setiap kereta OBD2. Pin 16 mempunyai kuasa walaupun suis pencucuh dimatikan, dan dari situlah penyesuai mendapat kuasanya.', // [NR] "setiap kereta OBD2" (03b §2.5)
    tableH: 'Lima protokol OBD2',
    cols: ['Protokol', 'Standard', 'Pin', 'Kelajuan'],
    pins: { // the pins a protocol lights; 4, 5 and 16 are in after (the old page named only these)
      '2': 'Bas SAE J1850, positif',
      '6': 'CAN high',
      '7': 'K-line',
      '10': 'Bas SAE J1850, negatif',
      '14': 'CAN low',
      '15': 'L-line',
    },
    protocols: {
      can: ['Digunakan oleh kebanyakan kereta yang lebih baharu', '250 atau 500 kbit/s'], // [NR] 03b §5 row 18: no year
      kwp: ['Banyak kereta Asia dan Eropah dari tahun 2000-an', 'Sehingga 10.4 kbit/s'],
      iso: ['Kereta Asia dan Eropah dari akhir 1990-an dan seterusnya', '10.4 kbit/s'],
      pwm: ['Kereta Ford yang lebih lama', '41.6 kbit/s'],
      vpw: ['Kereta General Motors yang lebih lama', '10.4 kbit/s'],
    },
  },
  codes: {
    nav: 'Membaca kod kerosakan',
    h: 'Cara membaca kod kerosakan',
    text: 'Kod kerosakan mempunyai lima aksara, dan setiap satunya mempunyai maksud. Pilih satu contoh atau masukkan satu kod untuk melihat maksud setiap aksara.', // [NR] the picker joins the field
    kindsH: 'Jenis kod kerosakan',
    facts: [
      ['Disahkan', 'Kereta telah mengesan kerosakan ini pada beberapa pemanduan dan memastikannya. Lampu check engine biasanya menyala'],
      ['Belum pasti', 'Dikesan pada satu pemanduan. Jika tidak berulang, kereta akan membuangnya'],
      ['Kekal', 'Kekal selepas kod dipadam, sehingga kereta lulus ujiannya sendiri. Pengimbas tidak boleh memadamnya'],
    ],
    // 703, with the causes of the app's P0171 entry, as the demo's Malay sample data words them (03b §5 row 19).
    after: 'Kod kerosakan memberitahu di mana kereta mengesan masalah. Ia tidak memberitahu bahagian mana yang perlu diganti. Sebagai contoh, P0171 bermaksud campuran bahan api terlalu kurus (lean). Puncanya mungkin kebocoran udara, pam bahan api lemah atau injektor kotor, dan mekanik perlu memastikan yang mana satu.', // [NR]
  },
  decoder: {
    pick: 'Contoh',
    field: 'Kod kerosakan',
    hint: 'Lima aksara, contohnya P0420', // [new] [NR]
    label: 'Kod kerosakan · Contoh', // [NR] the readout's label for an example: the share card's label (request assets-002)
    labelTyped: 'Kod kerosakan', // [new] the readout's label for a code the visitor typed
    parts: ['Sistem', 'Ditakrif oleh', 'Kawasan', 'Kerosakan'],
    systems: {
      P: ['Powertrain', 'Enjin, kotak gear dan emisi'],
      B: ['Badan', 'Beg udara, tempat duduk, penyaman udara dan lampu'],
      C: ['Casis', 'Brek, stereng dan suspensi'],
      U: ['Rangkaian', 'Komunikasi antara komputer kereta'],
    },
    standard: ['Standard', 'Maksud yang sama pada setiap jenama'],
    maker: ['Pengeluar', 'Maksud bergantung pada jenama'],
    powertrain: {
      '0': 'Pemeteran bahan api dan udara, kawalan emisi',
      '1': 'Pemeteran bahan api dan udara',
      '2': 'Pemeteran bahan api dan udara, litar injektor', // [NR] "injektor", as in the P0171 causes (one name per thing, 03b §2.2 rule 5)
      '3': 'Sistem pencucuhan atau misfire',
      '4': 'Kawalan emisi',
      '5': 'Kelajuan kenderaan dan kawalan melahu',
      '6': 'Komputer dan litar output',
      '7': 'Transmisi',
      '8': 'Transmisi',
      '9': 'Transmisi',
      A: 'Pacuan hibrid',
      B: 'Pacuan hibrid',
      C: 'Pacuan hibrid',
    },
    network: {
      '0': 'Pendawaian rangkaian',
      '1': 'Komunikasi dengan komputer terputus',
      '2': 'Komunikasi dengan komputer terputus',
      '3': 'Perisian tidak sepadan',
      '4': 'Data tidak sah',
    },
    group: 'Kumpulan {x}',
    makerArea: 'Ditakrif oleh pengeluar',
    fault: 'Kerosakan {n} dalam kawasan ini',
    withTitle: 'Dalam aplikasi BYKI, anda juga melihat tanda-tanda, punca biasa dan langkah yang perlu diambil.',
    standardOnly: 'Ini ialah kod standard. Baca kod ini dalam aplikasi BYKI untuk melihat maksudnya dan langkah yang perlu diambil.',
    // Qualified as the fact codes.makes is (06 C23): the app explains a maker's codes only for the makes it covers.
    makerOnly: 'Ini ialah kod khusus pengeluar. Tetapkan jenama kereta anda dalam aplikasi BYKI untuk melihat maksudnya bagi kereta anda, jika aplikasi meliputi jenama tersebut.', // [NR]
    invalid: 'Kod kerosakan bermula dengan P, B, C atau U, diikuti empat aksara. Contoh: P0171.',
    empty: 'Masukkan kod kerosakan.',
    demo: 'Lihat cara aplikasi BYKI menerangkannya', // [NR] 04 §5.7: P0171 and P0300, the demo's two codes
    demoOther: 'Lihat aplikasi BYKI pada kereta contoh', // [new] [NR] 04 §5.7: every other code ("Kereta contoh", glossary)
  },
  light: {
    nav: 'Lampu check engine',
    h: 'Maksud lampu check engine',
    facts: [
      ['Menyala tetap', 'Terdapat kod kerosakan tersimpan. Dalam kebanyakan kes kereta selamat dipandu, tetapi baca kod itu dalam masa terdekat'], // [NR] "soon" is "dalam masa terdekat" (03b §2.2 rule 10)
      ['Berkelip', 'Enjin mengalami misfire yang teruk. Kurangkan kelajuan dan periksakan kereta dengan segera'],
      ['Semasa dihidupkan', 'Lampu menyala seketika, kemudian padam. Ini normal. Kereta sedang menguji lampu itu'],
      ['Padam semula', 'Kerosakan itu sudah tidak berlaku. Kodnya mungkin masih tersimpan'],
    ],
    after: 'Lampu check engine hanya meliputi sistem enjin dan emisi. Brek, beg udara dan stereng mempunyai lampu amaran sendiri dan bukan sebahagian daripada OBD2.',
    alt: 'Lampu check engine menyala: simbol enjin berwarna ambar pada panel instrumen yang gelap', // [NR] manifest §1
    caption: 'Ilustrasi: lampu check engine. Nama rasminya ialah malfunction indicator lamp (MIL).', // [new] [NR] ruling C22
  },
  services: {
    nav: 'Mod OBD2', // [NR] 03b §6.8: 761 in BM becomes "Mod OBD2"
    h: 'Servis OBD2 (mod)',
    text: 'OBD2 mentakrifkan sepuluh servis, bernombor 01 hingga 0A. Bengkel sering memanggilnya mod. Setiap pengimbas OBD2 menggunakan servis yang sama.',
    cols: ['No.', 'Servis', 'Apa yang diberikan', 'Dalam BYKI'],
    yes: 'Ya',
    no: 'Tidak',
    unknown: 'Belum disahkan', // [NR] [new] C21
    rows: {
      '01': ['Data langsung', 'Bacaan enjin semasa'],
      '02': ['Freeze frame', 'Bacaan yang disimpan semasa kerosakan dikesan'],
      '03': ['Kod kerosakan tersimpan', 'Kerosakan yang telah disahkan oleh kereta'],
      '04': ['Padam kod', 'Memadam kod tersimpan dan memadamkan lampu check engine'],
      '05': ['Ujian sensor oksigen', 'Digunakan oleh kereta lama. Kereta CAN melaporkannya dalam servis 06'],
      '06': ['Keputusan ujian terbina dalam', 'Keputusan ujian komponen oleh kereta itu sendiri'],
      '07': ['Kod kerosakan belum pasti', 'Kerosakan yang dikesan sekali dan belum disahkan'],
      '08': ['Kawalan sistem', 'Membolehkan pengimbas menjalankan ujian pada kereta'],
      '09': ['Maklumat kenderaan', 'VIN dan nombor kalibrasi'],
      '0A': ['Kod kerosakan kekal', 'Kod yang hanya boleh dibuang oleh ujian kereta itu sendiri'],
    },
  },
  readings: {
    nav: 'Bacaan data langsung',
    h: 'Bacaan data langsung yang biasa (PID)',
    text: 'Setiap bacaan langsung mempunyai nombor standard yang dipanggil PID. Kereta hanya melaporkan bacaan yang ada sensornya, jadi senarainya berbeza antara kereta. Ini ialah bacaan yang paling kerap digunakan oleh pemandu.',
    cols: ['PID', 'Bacaan', 'Unit', 'Apa yang ditunjukkan', 'Nilai biasa'],
    // Unit yang ditulis berbeza dalam bahasa ini, seperti dalam aplikasi. Unit lain seperti dalam standard.
    units: { 'km/h': 'km/j' },
    rows: {
      '05': ['Suhu penyejuk', 'Suhu operasi enjin', '{fact:live.coolant}'],
      '0C': ['Kelajuan enjin', 'Berapa laju enjin berputar', '{fact:live.idle}'],
      '0D': ['Kelajuan kenderaan', 'Kelajuan yang diukur oleh komputer enjin', ''],
      '04': ['Beban enjin', 'Berapa kuat enjin sedang bekerja', ''],
      '11': ['Kedudukan pendikit', 'Sejauh mana pendikit terbuka', ''],
      '06': ['Fuel trim jangka pendek', 'Pembetulan segera pada campuran bahan api', '{fact:live.trim}'],
      '07': ['Fuel trim jangka panjang', 'Pembetulan yang dipelajari pada campuran bahan api', '{fact:live.trim}'],
      '0B': ['Tekanan manifold masukan', 'Tekanan udara dalam manifold masukan', ''],
      '0F': ['Suhu udara masuk', 'Suhu udara yang memasuki enjin', ''],
      '10': ['Aliran jisim udara', 'Jumlah udara yang memasuki enjin, jika kereta mempunyai sensor ini', ''],
      '0E': ['Timing advance', 'Pemasaan pencucuhan', ''],
      '42': ['Voltan modul kawalan', 'Voltan pada komputer enjin', '{fact:live.voltage}'],
      '2F': ['Paras bahan api', 'Paras bahan api daripada sensor tangki', ''],
      '1F': ['Masa enjin hidup', 'Masa sejak enjin dihidupkan', ''],
      '33': ['Tekanan barometrik', 'Tekanan udara luar', ''],
      '46': ['Suhu udara luar', 'Suhu udara luar, jika kereta melaporkannya', ''],
    },
    note: 'Nilai biasa adalah bagi enjin petrol yang sudah panas dan dalam keadaan baik. Rujuk spesifikasi kereta anda sendiri.',
  },
  tests: {
    nav: 'Readiness dan freeze frame',
    h: 'Monitor readiness dan freeze frame',
    text: 'Semasa anda memandu, kereta menguji sistem emisinya sendiri. Setiap ujian dipanggil monitor. Readiness menunjukkan monitor yang telah selesai sejak kod kerosakan kali terakhir dipadam.',
    monitors: [
      ['Misfire', 'Mengesan silinder yang gagal menyala'],
      ['Sistem bahan api', 'Memantau sejauh mana campuran bahan api sedang dibetulkan'],
      ['Komponen', 'Memeriksa sensor dan pendawaian untuk kerosakan'],
      ['Pemangkin', 'Memeriksa sama ada penukar pemangkin (catalytic converter) berfungsi'],
      ['Sistem EVAP', 'Memeriksa kebocoran wap pada tangki bahan api'],
      ['Sensor oksigen', 'Memeriksa sensor yang mengukur gas ekzos'],
      ['Pemanas sensor oksigen', 'Memeriksa pemanas dalam sensor tersebut'],
      ['EGR / VVT', 'Memeriksa kitar semula gas ekzos atau pemasaan injap'],
    ],
    after: 'Semua monitor bermula semula selepas kod kerosakan dipadam atau bateri ditanggalkan. Kebanyakannya selesai dalam beberapa hari pemanduan bercampur yang merangkumi permulaan enjin sejuk, pemanduan di bandar dan pemanduan stabil di lebuh raya. Pemeriksaan kenderaan yang membaca readiness memerlukan monitor tersebut selesai.',
    frameH: 'Freeze frame',
    frameText: 'Apabila sesuatu kerosakan menetapkan kod, kereta menyimpan bacaan enjin pada saat itu, seperti kelajuan, beban, suhu dan fuel trim. Mekanik menggunakannya untuk melihat keadaan semasa kerosakan itu berlaku.',
    // 822, the link to the app's IM Readiness and Freeze Frame, stays out while they are gated (03 §5.2; Q8).
  },
  words: {
    nav: 'Glosari',
    h: 'Glosari OBD2',
    items: [
      ['CAN', 'Controller Area Network. Pendawaian dan protokol yang digunakan oleh kereta moden antara komputernya.'],
      ['DTC', 'Diagnostic trouble code. Nama standard bagi kod kerosakan seperti P0171.'],
      ['ECU', 'Electronic control unit. Salah satu komputer kereta. Komputer enjin sering dipanggil ECM atau PCM.'],
      ['EOBD', 'Versi OBD2 di Eropah.'],
      ['Freeze frame', 'Bacaan enjin yang disimpan oleh kereta pada saat sesuatu kerosakan dikesan.'],
      ['Fuel trim', 'Jumlah bahan api yang ditambah atau dikurangkan oleh komputer enjin untuk memastikan campuran betul.'],
      ['MIL', 'Malfunction indicator lamp. Nama rasmi bagi lampu check engine.'],
      ['PID', 'Parameter ID. Nombor bagi sesuatu bacaan langsung, seperti 05 untuk suhu penyejuk.'],
      ['Readiness', 'Sama ada ujian kendiri emisi kereta telah selesai sejak kod kerosakan kali terakhir dipadam.'],
      ['VIN', 'Vehicle identification number. Nombor 17 aksara yang mengenal pasti kereta.'],
    ],
  },
};

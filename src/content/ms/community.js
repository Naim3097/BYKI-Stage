// Words for /community (Bahasa Malaysia), "The invitation". Owner: the community builder. Shape: 07 §6.2 and docs/revamp/build/contracts.md.
// Plain data only. {fact:id} is filled at build time from src/content/facts.js; {name} at run time.
// Lines marked [NR] need a native Malay speaker (03b §8). [new] marks a line no document gives word for word (ruling C21).
// Sources: ruling C29 (owner, 29 December 2026) and ruling C30 (owner, 30 December 2026: early access). Meta: written
// per ruling C8, since 03 §6.2 has no row for this page; the page shares the home card (route og 'home'), so ogAlt is
// the home card's; ogLine and ogLit wait for a card of its own (request assets-002's pattern).
// R1 wave 2 (31 December 2026, ruling C38): the purchase section now follows the invitation (Community.jsx) and says
// the store's state itself ("Orders open soon.", the opening time), so the opening line and "Until then" are gone:
// the join line `after` stands in every state (as in the English file). C30's members line and early access line stay here, because
// the section leaves them out on /community (request READ-to-BUY).
export default {
  meta: {
    title: 'Sertai Komuniti BYKI di WhatsApp | BYKI', // [NR] [new] ruling C8
    description: 'Sertai Kumpulan Komuniti BYKI di WhatsApp untuk kemas kini lebih cepat. Pautan ini membuka kumpulan itu dalam WhatsApp.', // [NR] [new] ruling C8
    ogAlt: 'BYKI. Kereta anda ada suara. Anak panah cahaya hijau di atas latar hitam.', // [NR]
    ogLine: 'Sertai Komuniti BYKI', // [NR]
    ogLit: 'Komuniti BYKI', // [NR]
    updated: '2026-12-31',
  },
  title: 'Sertai Komuniti BYKI', // [NR]
  // Early access for BYKI Community members (ruling C30). `first`: before_open while early access is on, above the
  // join line; {time} and {date} come from earlyAccessAt. `open`: early_access, above the join line, with `order` as
  // the secondary action to the purchase section's code form on this page (#order).
  early: {
    first: 'Ahli boleh membuat pesanan lebih awal, mulai {date}, pukul {time}\u00A0MYT, dengan kod yang dikongsi dalam kumpulan.', // [NR] C30, its {earlyAt} written as the checkout's opening.early
    open: 'Akses awal sudah dibuka.', // [NR] C30; R1 wave 2: the section's code form below says the rest (as in the English file)
    order: 'Buat pesanan dengan kod anda', // [NR] C30
  },
  // The join line, in every state: the purchase section below says when orders open, so there is no "Sebelum itu".
  after: 'Sertai Kumpulan Komuniti BYKI di WhatsApp untuk kemas kini lebih cepat.', // [NR] [new] R3: the one reason left is folded in (CHECK-UI F8)
  reasons: [], // 'Kemas kini lebih cepat.' is in the line above; 'Keluaran awal.' dropped: no early access (the owner, 31 December 2026)
  join: {
    label: 'Sertai di WhatsApp', // [NR]
    href: '{fact:community.whatsappUrl}',
  },
  note: 'Membuka WhatsApp. Ahli kumpulan mungkin dapat melihat nombor telefon anda.', // [NR]
};

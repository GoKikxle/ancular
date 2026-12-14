/**
 * The six sample wedding suppliers. Everything Albie says that's specific to a
 * kind of supplier comes from here, so the engine itself stays the same.
 * All businesses and people are invented.
 */
import type { SupplierKind, VendorPackage, VendorProfile } from "./types";

export type SupplierSeed = {
  business: string;
  description: string;
  address: string;
  profile: VendorProfile;
  packages: VendorPackage[];
};

const WEEKDAYS = [1, 2, 3, 4, 5];

export const SUPPLIERS: Record<SupplierKind, SupplierSeed> = {
  photographer: {
    business: "Northlight Photography",
    description: "Natural, unposed wedding photography and film across Milton Keynes and the home counties.",
    address: "Studio 4, The Old Bakery, Olney MK46 4AA",
    profile: {
      kind: "photographer",
      label: "Photographer",
      owner: { name: "Ellie Grant", pronoun: "she" },
      meeting: { name: "Consultation call", offer: "a free 30-minute call", minutes: 30, pricePence: 0, days: WEEKDAYS, open: "10:00", close: "18:00" },
      ask: "Are you after photography only, or photography and film?",
      perDay: 1,
      travel: "Ellie covers up to 50 miles from Milton Keynes; further away needs a quote.",
      faqs: [
        { match: "how many (photos|pictures)|how long .*(gallery|photos)|turnaround|when .* get (the )?(photos|pictures)", answer: "You'll get around 500 edited photos in an online gallery, usually within six weeks." },
        { match: "second (shooter|photographer)", answer: "A second photographer comes with the Classic and Heirloom collections." },
      ],
      portfolio: { match: "portfolio|examples|see (your|some)|your work|instagram|gallery|previous weddings", answer: "You can see recent weddings here: https://northlight.example/weddings (sample link)" },
      sample: { location: "Stowe", answer: "Photography and video please, about 140 guests", question: "When would we get the photos?", opener: "We're getting married on 4 September 2027 at Elmstone Barn. Are you free?", review: "Ellie made us feel so relaxed. The photos are unreal." },
    },
    packages: [
      { id: "essentials", name: "Essentials Collection", pricePence: 160000, includes: "six hours of photography, from bridal prep to first dance, and an online gallery", match: "photography only|just photo|only photo|photos only|just the photos" },
      { id: "classic", name: "Classic Collection", pricePence: 220000, includes: "ten hours of photography, a second photographer and an online gallery", match: "second shooter|second photographer|whole day of photos|full day of photos" },
      { id: "signature", name: "Signature Collection", pricePence: 280000, includes: "ten hours of photography and film, an edited gallery and a highlight film", match: "video|film|videograph|cinemat" },
      { id: "heirloom", name: "Heirloom Collection", pricePence: 360000, includes: "twelve hours of photography and film, a second shooter, a highlight film and a linen album", match: "album|everything|the works" },
    ],
  },

  venue: {
    business: "Elmstone Barn",
    description: "A restored threshing barn and walled garden for weddings of up to 160, near Woburn.",
    address: "Elmstone Lane, Husborne Crawley, Bedford MK43 0UT",
    profile: {
      kind: "venue",
      label: "Venue",
      owner: { name: "Hannah Reeve", pronoun: "she" },
      meeting: { name: "Venue viewing", offer: "a free viewing of the barn and gardens", minutes: 45, pricePence: 0, days: [2, 3, 4, 5, 6], open: "10:00", close: "16:00" },
      ask: "Roughly how many guests — for the meal, and in the evening?",
      perDay: 1,
      capacity: { seated: 160, evening: 200 },
      faqs: [
        { match: "outdoor|outside|garden ceremony|licen[cs]ed", answer: "Yes — we're licensed for ceremonies in the walled garden, with the barn as the wet-weather plan." },
        { match: "stay|accommodation|rooms|bedrooms|overnight", answer: "There are 12 bedrooms in the farmhouse and cottages for you and close family, included with exclusive use." },
        { match: "caterer|catering|food|supplier list|own caterer", answer: "You can choose from our list of four recommended caterers, all of whom know the barn well." },
        { match: "finish|end|last orders|curfew|music until|late", answer: "Music finishes at midnight, and carriages are at 12:30am." },
      ],
      portfolio: { match: "photos|pictures|see (the|your)|brochure|look like|instagram", answer: "Here's the brochure, with photos of the barn and gardens: https://elmstone.example/brochure (sample link)" },
      sample: { location: "Elmstone Barn", answer: "About 120 for the meal and 160 in the evening", question: "Can we have the ceremony outside?", opener: "Is Saturday 4 September 2027 free?", review: "Hannah thought of everything. The barn at dusk is magic." },
    },
    packages: [
      { id: "saturday", name: "Saturday exclusive use", pricePence: 980000, includes: "the barn, gardens and 12 bedrooms from 10am Saturday to 11am Sunday", days: [6], match: "saturday" },
      { id: "friday-sunday", name: "Friday or Sunday exclusive use", pricePence: 790000, includes: "the barn, gardens and 12 bedrooms for the day and that night", days: [5, 0], match: "friday|sunday" },
      { id: "midweek", name: "Midweek exclusive use", pricePence: 590000, includes: "the barn, gardens and 12 bedrooms, Monday to Thursday", days: [1, 2, 3, 4], match: "midweek|weekday|monday|tuesday|wednesday|thursday" },
    ],
  },

  caterer: {
    business: "Ember & Oak",
    description: "Wood-fired wedding feasts and evening food, across Bedfordshire and Buckinghamshire.",
    address: "Unit 2, Brook Farm, Newport Pagnell MK16 9LL",
    profile: {
      kind: "caterer",
      label: "Caterer",
      owner: { name: "Sam Okoro", pronoun: "he" },
      meeting: { name: "Tasting", offer: "a tasting at our kitchen (free once you've booked)", minutes: 60, pricePence: 0, days: [4, 5, 6], open: "11:00", close: "16:00" },
      ask: "How many guests, and are you thinking a sit-down meal, sharing feasts, or evening food?",
      perDay: 2,
      faqs: [
        { match: "vegan|vegetarian|gluten|coeliac|allerg|halal|kosher|dairy|dietary", answer: "We cater for every dietary need — vegan, gluten-free, halal, allergies — at no extra cost. We'll ask each guest's needs through your RSVPs." },
        { match: "staff|waiters|service|drinks|bar", answer: "Waiting staff are included. We can run the bar too; Sam will quote that separately." },
        { match: "venue|where do you|travel|kitchen on site", answer: "We bring our own field kitchen, so we can cook at almost any venue within 40 miles." },
      ],
      portfolio: { match: "menu|menus|sample|what food|dishes|see (your|some)", answer: "Here are this year's sample menus: https://emberandoak.example/menus (sample link)" },
      sample: { location: "Woburn", answer: "About 120 guests, we love the idea of sharing feasts", question: "Can you do vegan and halal?", opener: "We're getting married on 4 September 2027 at Elmstone Barn. Are you free?", review: "Sam's feast was the talk of the wedding. Every plate came back empty." },
    },
    packages: [
      { id: "feast", name: "Sharing feast", pricePence: 6200, perHead: true, includes: "three courses served to the table on boards, with wood-fired meats and seasonal sides", match: "sharing|feast|family style|boards" },
      { id: "plated", name: "Three-course plated", pricePence: 7400, perHead: true, includes: "a plated starter, main and dessert with a choice of two mains", match: "plated|sit[- ]down|three[- ]course|formal" },
      { id: "evening", name: "Evening street food", pricePence: 2400, perHead: true, includes: "wood-fired flatbreads and fries from our van, served for two hours", match: "evening|street food|late night|van|pizza" },
    ],
  },

  mua: {
    business: "Bloom Bridal Beauty",
    description: "Bridal hair and make-up that lasts from the first look to the last dance.",
    address: "12 High Street, Stony Stratford MK11 1AQ",
    profile: {
      kind: "mua",
      label: "Make-up artist",
      owner: { name: "Aisha Khan", pronoun: "she" },
      meeting: { name: "Bridal trial", offer: "a bridal trial (£90, taken off your package)", minutes: 90, pricePence: 9000, days: [2, 3, 4, 5, 6], open: "09:00", close: "17:00" },
      ask: "How many of you need hair and make-up on the morning, including you?",
      perDay: 1,
      travel: "Aisha travels up to 40 miles from Milton Keynes; further away needs a quote.",
      faqs: [
        { match: "how early|what time .* start|start time|how long", answer: "Aisha usually starts about four hours before the ceremony, depending on how many of you there are." },
        { match: "lashes|airbrush|products|skin", answer: "Lashes are included, and Aisha works with your skin type — she'll talk it all through at your trial." },
        { match: "mum|mother|flower girl|groom", answer: "Mums, flower girls and grooms are welcome — each extra person is £95." },
      ],
      portfolio: { match: "portfolio|examples|see (your|some)|your work|instagram|photos|looks", answer: "You can see recent brides here: https://bloombridal.example/brides (sample link)" },
      sample: { location: "Woburn", answer: "There are four of us including me", question: "How early do you start?", opener: "Are you free on 4 September 2027 for my wedding?", review: "Aisha calmed my nerves and my make-up didn't budge all night." },
    },
    packages: [
      { id: "bride", name: "Bride only", pricePence: 35000, party: 1, includes: "bridal hair and make-up on the morning, lashes and a touch-up kit", match: "just me|only me|bride only|just the bride" },
      { id: "bride-2", name: "Bride and two", pricePence: 56000, party: 3, includes: "hair and make-up for you and two others" },
      { id: "bride-4", name: "Bride and four", pricePence: 76000, party: 5, includes: "hair and make-up for you and four others, with an assistant" },
    ],
  },

  dj: {
    business: "Sunday Best DJs",
    description: "Wedding DJs who read the room, from first dance to last song.",
    address: "Bletchley, Milton Keynes MK2 2EA",
    profile: {
      kind: "dj",
      label: "DJ",
      owner: { name: "Kofi Mensah", pronoun: "he" },
      meeting: { name: "Planning call", offer: "a free 30-minute planning call", minutes: 30, pricePence: 0, days: WEEKDAYS, open: "12:00", close: "20:00" },
      ask: "Are you after just the evening party, or music for the ceremony and drinks too?",
      perDay: 1,
      faqs: [
        { match: "request|playlist|must[- ]play|do not play|songs", answer: "You'll get a planning form for must-plays and do-not-plays, and guests can send requests on the night." },
        { match: "lights|lighting|uplight|dance floor", answer: "Dance-floor lighting is included; uplighting for the room comes with the Full day package." },
        { match: "sound limit|noise|decibel", answer: "Kofi brings a sound limiter-friendly setup and works with the venue's limits." },
      ],
      portfolio: { match: "mix|playlist|hear|listen|videos|see (your|some)|instagram", answer: "Here's a recent wedding set and some videos: https://sundaybest.example/listen (sample link)" },
      sample: { location: "Elmstone Barn", answer: "Just the evening party please", question: "Do you take requests?", opener: "Is 4 September 2027 free? Our wedding is at Elmstone Barn.", review: "Kofi had my nan and my uni friends on the same dance floor. Legend." },
    },
    packages: [
      { id: "evening", name: "Evening party", pricePence: 79500, includes: "five hours from 7pm, sound, dance-floor lighting and a microphone for speeches", match: "evening|party|just the night|night only" },
      { id: "day-night", name: "Ceremony, drinks and evening", pricePence: 115000, includes: "ceremony music, a drinks-reception playlist and the evening party", match: "ceremony|drinks|walk(ing)? down|aisle" },
      { id: "full", name: "Full day with uplighting", pricePence: 145000, includes: "everything from ceremony to last song, plus uplighting for the room", match: "full day|whole day|everything|uplight" },
    ],
  },

  planner: {
    business: "Linen & Lace Planning",
    description: "Wedding planning and on-the-day coordination, so you can enjoy it.",
    address: "Woburn Sands, Milton Keynes MK17 8RZ",
    profile: {
      kind: "planner",
      label: "Planner",
      owner: { name: "Grace Adeyemi", pronoun: "she" },
      meeting: { name: "Discovery call", offer: "a free 45-minute discovery call", minutes: 45, pricePence: 0, days: WEEKDAYS, open: "09:30", close: "17:30" },
      ask: "Are you after help on the day itself, or with the planning too?",
      perDay: 1,
      faqs: [
        { match: "suppliers|recommend|vendors|who do you work with", answer: "Grace has a list of trusted local suppliers and will introduce you to the ones that fit." },
        { match: "budget|how much should|spend", answer: "Grace builds a budget with you in your first planning session and tracks it all the way." },
        { match: "rehearsal|day before|set up|setup", answer: "The rehearsal and set-up the day before are included in every package." },
      ],
      portfolio: { match: "portfolio|examples|see (your|some)|your work|instagram|weddings you've", answer: "Here are some weddings Grace has planned: https://linenandlace.example/weddings (sample link)" },
      sample: { location: "Luton Hoo", answer: "Mostly help on the day itself", question: "Do you recommend suppliers?", opener: "We're getting married on 4 September 2027 and feeling a bit overwhelmed!", review: "Grace ran the day so smoothly we didn't notice a single problem." },
    },
    packages: [
      { id: "on-the-day", name: "On-the-day coordination", pricePence: 120000, includes: "planning from six weeks out, the rehearsal, and Grace running the day", match: "on the day|day itself|the day only|coordinat" },
      { id: "partial", name: "Partial planning", pricePence: 280000, includes: "help from six months out with suppliers, timings and design, plus the day itself", match: "partial|some help|bits|planning too|help planning|both" },
      { id: "full", name: "Full planning", pricePence: 550000, includes: "everything from the venue search to the last dance (from £5,500, quoted for you)", match: "full planning|everything|all of it|from scratch|start to finish" },
    ],
  },
};

/** Suppliers shown in the supplier demo. Planners coordinate events, so they live on the host side. */
export const SUPPLIER_ORDER: SupplierKind[] = ["venue", "photographer", "caterer", "mua", "dj"];

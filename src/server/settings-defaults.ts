// Default content for every editable section of the site. Values saved in the
// `site_settings` table (via Admin → Content) are merged over these.

export type Link = { label: string; href: string };

export const DEFAULT_SETTINGS = {
  brand: {
    name: "AMANI",
    tagline: "Maison de Parfum, Nairobi",
    description:
      "A Nairobi fragrance house curating exceptional perfumes from the world's finest ateliers, chosen with patience, presented with care, delivered across Kenya.",
    logoUrl: "",
  },
  announcement: {
    enabled: true,
    messages: [
      "Complimentary delivery on orders above KES 5,000",
      "Find your signature with our Fragrance Finder",
      "Gift wrapping and a handwritten card on request",
    ],
  },
  hero: {
    eyebrow: "Maison de Parfum, Nairobi",
    heading: "More than a fragrance.\nA signature of you.",
    subheading: "Discover exceptional fragrances curated to make every moment unforgettable.",
    image: "/images/hero.webp",
    imageAlt: "An amber glass perfume bottle resting on travertine stone in warm afternoon light",
    primaryCta: { label: "Shop the Collection", href: "/shop" },
    secondaryCta: { label: "Discover our Bestsellers", href: "/shop?sort=bestselling" },
  },
  banners: [
    {
      eyebrow: "The Gifting Edit",
      heading: "A gift that speaks volumes",
      body: "Curated coffrets, hand-wrapped in our signature ivory box with a personal note, for birthdays, anniversaries and every quiet thank-you.",
      image: "/images/banner-gift.webp",
      imageAlt: "A gift box with ribbon beside perfume bottles",
      cta: { label: "Shop Gift Sets", href: "/collections/gift-sets" },
      theme: "dark",
    },
    {
      eyebrow: "New Arrivals",
      heading: "Find your new signature scent",
      body: "Newly arrived compositions and limited editions, luminous, unexpected, and in short supply.",
      image: "/images/banner-new.webp",
      imageAlt: "A clear perfume bottle with citrus and green leaves",
      cta: { label: "Explore New Arrivals", href: "/shop?sort=newest" },
      theme: "light",
    },
  ],
  benefits: [
    { icon: "gem", title: "Premium Quality", body: "Every bottle is stored away from heat and light, exactly as the perfumer intended." },
    { icon: "shield", title: "Authentic Fragrances", body: "Sourced directly from houses and authorised distributors. Never grey-market." },
    { icon: "lock", title: "Secure Payments", body: "Pay with M-Pesa. Confirmation arrives directly from Safaricom to us." },
    { icon: "truck", title: "Convenient Delivery", body: "Same-day across Nairobi, 1-3 days countrywide. Free above KES 5,000." },
  ],
  story: {
    eyebrow: "Our Story",
    heading: "Crafted with passion.\nInspired by you.",
    body:
      "Amani began with a simple conviction: that a fragrance is the most intimate thing you wear. We travel to the ateliers of Grasse, Florence and Muscat, smell hundreds of compositions, and bring home only the few that move us. Each one is chosen for its character, its craft, and the story it lets you tell.",
    image: "/images/story.webp",
    imageAlt: "Perfume raw materials, petals, resin and wood, on a linen cloth",
    videoUrl: "",
    cta: { label: "Read our story", href: "/about" },
    stats: [
      { value: "120+", label: "Fragrances curated" },
      { value: "18", label: "Independent houses" },
      { value: "47", label: "Counties delivered" },
    ],
  },
  testimonials: {
    eyebrow: "What our clients say",
    heading: "Real people. Lasting impressions.",
  },
  newsletter: {
    heading: "Be the first to know",
    body: "Get exclusive offers, new arrivals and fragrance inspiration delivered straight to your inbox.",
  },
  contact: {
    email: "concierge@amaniparfums.co.ke",
    phone: "+254 700 000 000",
    whatsapp: "+254 700 000 000",
    address: "The Atelier, Westlands, Nairobi",
    hours: "Monday to Saturday, 9:00 to 19:00",
    mapUrl: "",
  },
  social: {
    instagram: "https://instagram.com/",
    tiktok: "https://tiktok.com/",
    facebook: "https://facebook.com/",
    x: "",
    youtube: "",
  },
  footer: {
    about: "Exceptional fragrances, thoughtfully curated in Nairobi and delivered across Kenya.",
    columns: [
      {
        title: "Shop",
        links: [
          { label: "Men's Fragrances", href: "/collections/mens-perfumes" },
          { label: "Women's Fragrances", href: "/collections/womens-perfumes" },
          { label: "Unisex", href: "/collections/unisex-fragrances" },
          { label: "Gift Sets", href: "/collections/gift-sets" },
          { label: "Fragrance Finder", href: "/fragrance-finder" },
        ],
      },
      {
        title: "Client Care",
        links: [
          { label: "Track your order", href: "/track-order" },
          { label: "Shipping policy", href: "/pages/shipping" },
          { label: "Returns & refunds", href: "/pages/returns" },
          { label: "FAQs", href: "/pages/faq" },
          { label: "Contact us", href: "/contact" },
        ],
      },
      {
        title: "The Maison",
        links: [
          { label: "Our story", href: "/about" },
          { label: "Collections", href: "/collections" },
          { label: "My account", href: "/account" },
          { label: "Privacy policy", href: "/pages/privacy" },
          { label: "Terms of sale", href: "/pages/terms" },
        ],
      },
    ] as { title: string; links: Link[] }[],
    copyright: "© {year} Amani Parfums Ltd. All rights reserved.",
  },
  seo: {
    title: "AMANI, Luxury Perfumes in Kenya, Original Designer & Niche Fragrances",
    description:
      "Buy original luxury perfumes in Kenya. Niche and designer fragrances for men and women, authentic and long-lasting, with same-day delivery in Nairobi and M-Pesa checkout.",
    keywords: "buy perfumes in Kenya, luxury perfumes Kenya, original designer perfumes Nairobi, men's fragrances Kenya, women's perfumes online, best long-lasting perfumes",
    ogImage: "/images/hero.webp",
  },
  checkout: {
    giftWrapFee: 500,
    giftWrapLabel: "Signature gift box, ribbon and handwritten card",
    abandonedCartHours: 3,
    lowStockEmail: "",
    smsEnabled: false,
  },
  pages: {
    about: {
      title: "Our Story",
      body:
        "Amani, Swahili for peace, was founded in Nairobi by people who believe scent is memory made visible.\n\nWe work directly with perfume houses and authorised distributors. Every bottle we sell is authentic, stored in climate-controlled conditions, and inspected before it is wrapped.\n\nOur boutique in Westlands is open for private consultations. Online, our Fragrance Finder and our concierge team help you discover the composition that feels unmistakably yours.",
    },
    shipping: {
      title: "Shipping Policy",
      body:
        "Nairobi: same-day delivery for orders confirmed before 2 pm, otherwise next day.\n\nOther counties: 1-3 business days via our courier partners.\n\nComplimentary delivery on orders above the free-delivery threshold shown at checkout.\n\nYou will receive an SMS or email when your order is dispatched, with your rider or courier details.",
    },
    returns: {
      title: "Returns & Refunds",
      body:
        "For hygiene reasons we can only accept returns of unopened products in their original cellophane within 7 days of delivery.\n\nIf an item arrives damaged or incorrect, contact us within 48 hours and we will replace it at no cost.\n\nApproved refunds are returned to the original M-Pesa number within 5 business days.",
    },
    faq: {
      title: "Frequently Asked Questions",
      body:
        "Are your fragrances original?\nYes. We buy only from the houses themselves or their authorised regional distributors.\n\nHow do I pay?\nAt checkout, enter your M-Pesa number and press Pay Now. A prompt appears on your phone, enter your PIN to complete payment.\n\nWhat if my M-Pesa prompt doesn't appear?\nCheck that your phone is unlocked and has signal, then tap Retry payment. You are never charged twice for one order.\n\nCan I send a gift directly to someone?\nYes. Select 'This is a gift' at checkout, add a message and the recipient's details.",
    },
    privacy: {
      title: "Privacy Policy",
      body:
        "We collect only the information needed to fulfil your order and, with your consent, to send you updates. We comply with the Kenya Data Protection Act, 2019. We never sell your data. You can request access to or deletion of your data at any time by contacting us.",
    },
    terms: {
      title: "Terms of Sale",
      body:
        "All prices are in Kenyan Shillings and include VAT where applicable. An order is confirmed only once payment has been received and verified. We reserve the right to cancel orders affected by pricing errors or stock unavailability, in which case any payment is refunded in full.",
    },
  } as Record<string, { title: string; body: string }>,
};

export type SiteSettings = typeof DEFAULT_SETTINGS;
export type SettingKey = keyof SiteSettings;
export const SETTING_KEYS = Object.keys(DEFAULT_SETTINGS) as SettingKey[];

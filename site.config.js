// Усі налаштування сайту. Порожні поля просто не показуються.
export default {
  name: "MakarchukDev",

  // Головна сторінка. Текст лежить у pages/home.md, послуги беруться з pages/services.md, статті: три найновіші
  title: "Веброзробка, автоматизація та SEO для бізнесу",
  description: "Створення сайтів на Next.js, Laravel і WordPress, розробка Telegram- та Discord-ботів, технічне SEO. У блозі: практичні статті з прикладами коду.",
  homeContact: "Обговорімо ваш проєкт",

  // Сторінка з усіма статтями
  blog: {
    title: "Блог про створення сайтів",
    description: "Прості статті про WordPress, PHP, SEO та GitHub. З прикладами коду, які можна скопіювати."
  },

  lang: "uk",
  author: "MakarchukDev",
  repo: "MakarchukDev/makarchukdev.github.io",
  branch: "main",

  // Адреса сайту. Порожньо = адреса GitHub Pages. Для свого домену: "https://example.com"
  url: "",

  links: {
    GitHub: "https://github.com/MakarchukDev",
    Telegram: "https://t.me/MakarchukDevBot"
  },

  // Запрошення під кожною статтею. Порожня адреса = не показувати
  contact: { text: "Є питання до статті?", button: "Написати в Telegram", url: "https://t.me/MakarchukDevBot" },

  // Аналітика й реклама. Вставте номер, і сервіс запрацює. Порожнє поле нічого не завантажує.
  // Де взяти кожен номер, написано в GUIDE.md.
  analytics: {
    gtm: "GTM-P4QSFKPL", // Google Tag Manager:  GTM-ABC1234
    ga4: "",             // Google Analytics 4:  G-ABC123DEF4
    googleAds: "",       // Google Ads:          AW-123456789
    googleAdsLabel: "",  // мітка конверсії Ads: те, що після «/» в AW-123456789/AbC-D_efG
    metaPixel: "",       // Facebook, Instagram: 123456789012345
    tiktok: "",          // TikTok Pixel:        C4ABCDEFGHIJ1234567
    clarity: "",         // Microsoft Clarity:   abcd1234ef

    // У яких країнах питати згоду на cookie: ЄС, Ісландія, Ліхтенштейн, Норвегія, Британія, Швейцарія.
    // В інших усе вмикається одразу. true: питати всіх, false: нікого
    consent: [
      "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IS", "IE", "IT",
      "LV", "LI", "LT", "LU", "MT", "NL", "NO", "PL", "PT", "RO", "SK", "SI", "ES", "SE", "GB", "CH"
    ]
  },

  // Підтвердження сайту. Можна вставити код або весь тег <meta>
  verification: {
    google: "K0D3OTKc0oiGZvUDFL1YRS2XWMfg6re3uzfeMHJcEz4",    // Google Search Console
    bing: "",      // Bing Webmaster Tools
    facebook: ""   // Meta Business: підтвердження домену
  },

  // Теги, які блог сам знаходить у тексті, та їхні кольори
  tags: {
    WordPress: "#21759b",
    Laravel: "#ff2d20",
    PHP: "#7a86b8",
    Python: "#3572a5",
    MySQL: "#e38c00",
    JavaScript: "#d4b106",
    SEO: "#2da44e",
    LiqPay: "#7ab72b",
    GitHub: "#8250df",
    Git: "#f05133",
    Google: "#4285f4"
  }
};

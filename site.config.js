// Усі налаштування сайту. Порожні поля просто не показуються.
export default {
  name: "MakarchukDev",
  title: "Блог про створення сайтів",
  description: "Прості статті про WordPress, PHP, SEO та GitHub. З прикладами коду, які можна скопіювати.",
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

  // Картинка для соцмереж, якщо у статті немає своєї
  image: "https://avatars.githubusercontent.com/u/190340497?v=4",

  // Код підтвердження з Google Search Console
  googleVerification: "",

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

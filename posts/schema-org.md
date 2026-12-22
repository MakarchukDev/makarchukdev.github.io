---
description: Яку мікророзмітку Schema.org додати на сайт: готові приклади JSON-LD для компанії, статті й хлібних крихт. Чому FAQ у Google більше не працює.
tags: SEO, Google, PHP
---
# Мікророзмітка Schema.org: що додати на сайт

Людина бачить на сторінці адресу, ціну чи дату й розуміє, що це. Google бачить просто текст. Мікророзмітка підписує ці дані: ось телефон, ось години роботи, ось автор.

## Чого чекати від розмітки

Розмітка дає сторінці **право** на розширений вигляд у пошуку: ціну, зірочки, шлях до сторінки. Гарантії немає, Google про це попереджає. Слабку сторінку вона нагору не підніме.

Google підтримує три формати, а радить JSON-LD. Це окремий блок у коді, який не чіпає верстку. Його й використаємо.

## Компанія з адресою

Для майстерні, кафе, салону чи клініки. Обов'язкові лише назва й адреса, решта рекомендована.

```html contacts.html
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "LocalBusiness",
  "name": "ВелоДім",
  "url": "https://example.com/",
  "telephone": "+380000000000",
  "address": {
    "@type": "PostalAddress",
    "streetAddress": "вул. Прикладна, 1",
    "addressLocality": "Львів",
    "postalCode": "79000",
    "addressCountry": "UA"
  },
  "openingHoursSpecification": {
    "@type": "OpeningHoursSpecification",
    "dayOfWeek": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
    "opens": "09:00",
    "closes": "18:00"
  }
}
</script>
```

Замість загального `LocalBusiness` краще взяти точніший тип, наприклад `Restaurant`, `Dentist` або `BikeStore`.

> [!NOTE]
> Щоб компанія з'явилася на карті, потрібен профіль у Google Business. Розмітка його не замінює.

## Стаття

Обов'язкових полів немає. Google радить указати заголовок, автора, дати й картинку. У PHP зручно зібрати масив і перетворити його на JSON:

```php article.php
<?php
$schema = [
    '@context'      => 'https://schema.org',
    '@type'         => 'BlogPosting',
    'headline'      => $post['title'],
    'image'         => $post['image'],
    'datePublished' => date(DATE_ATOM, $post['created']),
    'dateModified'  => date(DATE_ATOM, $post['updated']),
    'author'        => [
        '@type' => 'Person',
        'name'  => $post['author'],
        'url'   => $post['author_url'],
    ],
];
?>
<script type="application/ld+json">
<?= json_encode($schema, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG) ?>
</script>
```

`JSON_HEX_TAG` потрібен для безпеки. Без нього текст `</script>` у назві статті зламає сторінку.

## Хлібні крихти

Показують Google місце сторінки на сайті.

```html product.html
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  "itemListElement": [
    { "@type": "ListItem", "position": 1, "name": "Велосипеди", "item": "https://example.com/bikes/" },
    { "@type": "ListItem", "position": 2, "name": "Дитячі", "item": "https://example.com/bikes/kids/" },
    { "@type": "ListItem", "position": 3, "name": "Велосипед Apollo 16" }
  ]
}
</script>
```

Останній пункт це сама сторінка, тому адреса в нього необов'язкова.

## FAQ більше не потрібен

Багато порад досі починаються з розмітки питань і відповідей. Вони застаріли: з 7 травня 2026 року Google не показує FAQ у результатах пошуку. Самі питання на сторінці лишайте, вони корисні людям. А заради місця в пошуку додавати `FAQPage` вже немає сенсу.

## За що можна отримати санкції

- **Прихований вміст.** У розмітці можна писати лише те, що людина бачить на сторінці.
- **Вигадані відгуки.** Рейтинг «4,9 на основі 312 відгуків», якого ніде немає, це обман.
- **Відгуки про себе.** Для `LocalBusiness` Google радить рейтинг лише сайтам, які збирають відгуки про інші компанії.
- **Чужий тип.** Стаття, підписана як товар, розширеного вигляду не отримає.

За порушення Google може вимкнути розширений вигляд для сайту.

## Як перевірити

1. [Rich Results Test](https://search.google.com/test/rich-results) покаже, чи придатна сторінка для розширеного вигляду.
2. [Schema Markup Validator](https://validator.schema.org/) знайде помилки в самій розмітці.
3. Search Console покаже проблеми на всіх сторінках, коли Google їх обійде.

У WordPress спершу подивіться, що вже є: SEO-плагіни та теми часто додають розмітку самі. Два різні описи однієї компанії гірші за один.

Розмітка допомагає тільки сторінкам, які вже в пошуку. Почніть з основ: [title і description](title-description.md) та [повний чек-лист](seo-audyt-saitu.md).

Джерела: [правила розмітки](https://developers.google.com/search/docs/appearance/structured-data/sd-policies), [стаття](https://developers.google.com/search/docs/appearance/structured-data/article) та [компанія](https://developers.google.com/search/docs/appearance/structured-data/local-business) в документації Google.

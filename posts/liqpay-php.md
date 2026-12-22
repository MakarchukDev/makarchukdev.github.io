# LiqPay у PHP: як працює підпис платежу

Щоб прийняти оплату через LiqPay, сайт надсилає два поля: `data` з даними платежу і `signature`, підпис. Підпис доводить, що дані не змінили дорогою.

## Готуємо платіж

Дані перетворюємо на JSON, а потім кодуємо в base64. Для підпису додаємо приватний ключ з обох боків.

```php pay.php
$data = base64_encode(json_encode([
    'version'     => 3,
    'public_key'  => $publicKey,
    'action'      => 'pay',
    'amount'      => 100,
    'currency'    => 'UAH',
    'description' => 'Замовлення 1024',
    'order_id'    => '1024',
    'server_url'  => 'https://example.com/liqpay/callback',
]));

$signature = base64_encode(
    sha1($privateKey . $data . $privateKey, true)
);
```

Обидва значення надсилаємо формою на сторінку оплати LiqPay. Це приклад для версії 3. Для іншої версії API звірте алгоритм підпису з документацією.

## Перевіряємо відповідь

Після оплати LiqPay звертається на ваш `server_url`. На цю адресу може написати будь-хто, тому спершу рахуємо підпис самі й порівнюємо.

```php callback.php
$data = $_POST['data'] ?? '';

$expected = base64_encode(
    sha1($privateKey . $data . $privateKey, true)
);

if (!hash_equals($expected, $_POST['signature'] ?? '')) {
    http_response_code(403);
    exit;
}

$payment = json_decode(base64_decode($data), true);
```

## Чого не забути

- Приватний ключ живе лише на сервері, не в JavaScript і не в git.
- Звірте суму, валюту та номер із замовленням у базі.
- Повідомлення може прийти двічі. Друге не повинно створити ще одну оплату.
- Сторінка «Дякуємо» не означає, що гроші надійшли. Вірте лише перевіреній відповіді.

Щоб не писати це вручну, можна взяти готовий пакет [liqpay-sdk](https://github.com/MakarchukDev/liqpay-sdk).

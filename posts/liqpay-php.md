# LiqPay у PHP: як працює підпис платежу

Щоб прийняти оплату через LiqPay, сайт надсилає два поля: `data` з даними платежу і `signature`, підпис. Підпис доводить, що дані не змінили дорогою.

## Рахуємо підпис

Приватний ключ додаємо з обох боків даних, рахуємо хеш і кодуємо його в base64. Ця функція потрібна двічі: для платежу і для перевірки відповіді.

```php liqpay.php
<?php
const LIQPAY_ALGO = 'sha1';

function liqpaySign(string $data, string $privateKey): string
{
    // true: потрібні самі байти хешу, а не текст
    return base64_encode(
        hash(LIQPAY_ALGO, $privateKey . $data . $privateKey, true)
    );
}
```

> [!IMPORTANT]
> Документація LiqPay тут суперечить сама собі. В описі вказано версію API 7 і хеш `sha3-256`, а в прикладах коду та в офіційному PHP SDK стоять версія 3 і `sha1`. Приклади нижче повторюють офіційний SDK. Перед запуском проведіть тестовий платіж. Якщо LiqPay відхилить підпис, замініть `sha1` на `sha3-256`.

Який хеш прийшов у відповіді, видно з довжини підпису: 28 символів означають `sha1`, а 44 символи `sha3-256`.

## Готуємо платіж

Дані перетворюємо на JSON, а потім кодуємо в base64. Обидва поля надсилаємо звичайною формою.

```php pay.php
<?php
require 'liqpay.php';

$publicKey  = getenv('LIQPAY_PUBLIC_KEY');
$privateKey = getenv('LIQPAY_PRIVATE_KEY');

$data = base64_encode(json_encode([
    'version'     => 3,
    'public_key'  => $publicKey,
    'action'      => 'pay',
    'amount'      => 100,
    'currency'    => 'UAH',
    'description' => 'Замовлення 1024',
    'order_id'    => '1024',
    'server_url'  => 'https://example.com/callback.php',
    'result_url'  => 'https://example.com/thanks',
]));
?>
<form method="post" action="https://www.liqpay.ua/api/3/checkout">
    <input type="hidden" name="data" value="<?= $data ?>">
    <input type="hidden" name="signature" value="<?= liqpaySign($data, $privateKey) ?>">
    <button>Оплатити</button>
</form>
```

Суму беріть із замовлення в базі, а не з форми на сайті. Інакше покупець зможе вписати свою.

## Перевіряємо відповідь

Після оплати LiqPay звертається на ваш `server_url`. На цю адресу може написати будь-хто, тому спершу рахуємо підпис самі й порівнюємо.

```php callback.php
<?php
require 'liqpay.php';

$data      = $_POST['data'] ?? '';
$signature = $_POST['signature'] ?? '';
$expected  = liqpaySign($data, getenv('LIQPAY_PRIVATE_KEY'));

if (!hash_equals($expected, $signature)) {
    http_response_code(403);
    exit;
}

$payment = json_decode(base64_decode($data), true);

// Відповідь справжня, але це ще не означає, що гроші надійшли
if ($payment['status'] === 'success') {
    markOrderPaid($pdo, $payment);
}
```

Правильний підпис має і відповідь про невдалу оплату. Тому статус перевіряємо окремо: `success` означає, що платіж пройшов, а `failure` та `error`, що ні.

## Позначаємо замовлення оплаченим

Повідомлення може прийти двічі. Умова `status = 'new'` не дає зарахувати оплату вдруге, а сума й валюта звіряються із замовленням.

```php orders.php
<?php
function markOrderPaid(PDO $pdo, array $payment): bool
{
    $query = $pdo->prepare(
        "UPDATE orders SET status = 'paid'
         WHERE id = ? AND status = 'new'
           AND total_cents = ? AND currency = ?"
    );
    $query->execute([
        $payment['order_id'],
        (int) round($payment['amount'] * 100),
        $payment['currency'],
    ]);

    return $query->rowCount() === 1;
}
```

Суму тут збережено в копійках цілим числом, щоб не порівнювати дроби. Якщо функція повернула `false`, замовлення вже оплачене або дані не збіглися. Такі випадки варто записувати в журнал.

## Тестуємо без грошей

У кабінеті LiqPay є окрема тестова пара ключів, обидва починаються із `sandbox_`. З ними гроші не списуються.

- Картка `4242 4242 4242 4242` дає успішну оплату.
- Картка `4000 0000 0000 0002` дає відмову.
- CVV і термін дії будь-які, аби термін ще не минув.

LiqPay не зможе звернутися до `localhost`, тому `server_url` має бути доступний з інтернету.

## Чого не забути

- Приватний ключ живе лише на сервері, не в JavaScript і не в git.
- Сторінка «Дякуємо» не означає, що гроші надійшли. Вірте лише перевіреній відповіді.
- Перед запуском замініть тестові ключі на справжні.

Щоб не писати це вручну, можна взяти готовий пакет [liqpay-sdk](https://github.com/MakarchukDev/liqpay-sdk).

Офіційні сторінки: [оплата](https://www.liqpay.ua/doc/api/internet_acquiring/checkout), [відповідь сервера](https://www.liqpay.ua/doc/api/callback), [тестування](https://www.liqpay.ua/uk/doc/api/testing).

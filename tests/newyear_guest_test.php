<?php
declare(strict_types=1);
require_once __DIR__.'/../public/api/lib/newyear_guest.php';
require_once __DIR__.'/../public/api/lib/guest_users.php';

$db = new PDO('sqlite::memory:');
$db->setAttribute(PDO::ATTR_ERRMODE,PDO::ERRMODE_EXCEPTION);
$db->exec("CREATE TABLE users(id TEXT,name TEXT,email TEXT,phone TEXT,password_hash TEXT,is_pro INTEGER,created_at INTEGER,last_login INTEGER);
CREATE TABLE guest_gift_claims(id TEXT, order_id TEXT, guest_user_id TEXT, email TEXT, template_slug TEXT, template_key TEXT, payload_json TEXT, status TEXT, updated_at INTEGER);
CREATE TABLE orders(order_id TEXT,user_id TEXT,template_slug TEXT,payment_id TEXT,status TEXT);
CREATE TABLE template_entitlements(order_id TEXT,user_id TEXT,template_slug TEXT,status TEXT);
CREATE TABLE cards(id TEXT PRIMARY KEY,user_id TEXT,user_email TEXT,entitlement_source TEXT,template_key TEXT,to_name TEXT,from_name TEXT,payload_json TEXT,passcode_hash TEXT,is_active INTEGER,created_at INTEGER,updated_at INTEGER)");
$count = 0;
function checkNY(bool $ok): void {
    global $count;
    if (!$ok) throw new RuntimeException('Failed check '.($count+1));
    ++$count;
}
$capture = ['id'=>'payment1','order_id'=>'order1','status'=>'captured','currency'=>'INR','amount'=>9900];
checkNY(newYearCapturedAmount($capture,'order1','payment1')===9900);
foreach (['id'=>'wrong','order_id'=>'other','currency'=>'USD','status'=>'authorized','amount'=>0,'amount_refunded'=>9900] as $field=>$value) {
    checkNY(newYearCapturedAmount([$field=>$value]+$capture,'order1','payment1')===null);
}
$email = 'buyer@example.invalid';
$owner = findOrCreateGuestUser($db,' BUYER@example.invalid ','9876543210',time());
checkNY(findOrCreateGuestUser($db,$email,'',time()) === $owner);
$draft = newYearGuestDraft(['t'=>'Aanya','f'=>'Kabir','pc'=>'7331','newyear3d'=>['letterBody'=>'Here’s to us!']]);
checkNY(!str_contains($draft,'"7331"'));
$slug = 'new-year-2027-3d';
$db->prepare("INSERT INTO guest_gift_claims VALUES ('nyc_test','order1',?,?,?,'newyear3d',?,'pending_payment',0)")->execute([$owner,$email,$slug,$draft]);
$db->prepare("INSERT INTO orders VALUES ('order1',?,?,'payment1','pending')")->execute([$owner,$slug]);
$db->prepare("INSERT INTO template_entitlements VALUES ('order1',?,?,'active')")->execute([$owner,$slug]);
$deliveries = [];
$send = function(PDO $db,array $row,string $id) use (&$deliveries): void { $deliveries[]=[$row['email'],$id]; };
checkNY(publishNewYearGuest($db,'order1','payment1',$send)===null);
$db->exec("UPDATE orders SET status='paid'");
checkNY(publishNewYearGuest($db,'order1','wrong',$send)===null);
$db->exec("UPDATE template_entitlements SET status='inactive'");
checkNY(publishNewYearGuest($db,'order1','payment1',$send)===null);
$db->exec("UPDATE template_entitlements SET status='active'");
$id = publishNewYearGuest($db,'order1','payment1',$send);
checkNY(is_string($id) && isValidCardId($id));
checkNY(publishNewYearGuest($db,'order1','payment1',$send)===$id);
checkNY($deliveries===[[$email,$id]]);
$rows = $db->query('SELECT * FROM cards')->fetchAll();
checkNY(count($rows)===1 && $rows[0]['user_email']===$email && $rows[0]['user_id']===$owner);
checkNY(password_verify('7331',$rows[0]['passcode_hash']));
$card = json_decode($rows[0]['payload_json'],true);
checkNY($card['has_pc'] && !isset($card['pc']) && $card['newyear3d']['letterBody']==='Here’s to us!');
echo "$count checks passed\n";

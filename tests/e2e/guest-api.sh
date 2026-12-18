#!/usr/bin/env bash
# Local HTTP acceptance using throwaway test keys and a fresh SQLite fixture.
# Requires PHP with sqlite, Composer dependencies, OpenSSL and Python 3.
set -eu
cd "$(dirname "$0")/../.."
E=$(mktemp -d)
mkdir -p "$E"/{tmp,store,site/api}
cp tests/e2e/template-packages/schema.sql "$E/"
cp -R public/api/{vendor,lib,funnel.php,card.php} "$E/site/api/"
openssl req -x509 -newkey rsa:2048 -nodes -keyout "$E/key.pem" -out "$E/cert.pem" -days 1 -subj "/CN=e2e" 2>/dev/null
php tests/e2e/template-packages/setup.php "$E" "$E/site"
TMPDIR=$E/tmp/ SMOOCHPAGE_CONFIG_PATH=$E/config.php php -S 127.0.0.1:5284 -t "$E/site" > "$E/server.log" 2>&1 &
pid=$!
trap 'kill $pid; rm -rf "$E"' EXIT
sleep 1
kill -0 "$pid"
cd "$E"
python3 -I - <<'PY'
import urllib.request as r,json,sqlite3,time
tokens=json.load(open('tokens.json'))
def call(payload=None,user=None,code=200,url='funnel.php',headers={}):
 h={'Content-Type':'application/json',**headers}
 if user:h['Authorization']='Bearer '+tokens[user]
 q=r.Request('http://127.0.0.1:5284/api/'+url, json.dumps(payload).encode() if payload is not None else None,h)
 try:res=r.urlopen(q)
 except r.HTTPError as err:res=err
 obj=json.load(res)
 print(url,user,res.status,obj.get('code',''))
 assert res.status==code
 return obj
call(code=401)
call(user='customer',code=403)
call({'event':'purchase'},code=400)
call({'event':'view_item','extra':True},code=400)
call({'event':'view_item'},headers={'Sec-Fetch-Site':'cross-site'},code=403)
call({'event':'view_item'},headers={'DNT':'1'})
call({'event':'view_item'},headers={'Sec-GPC':'1'})
call({'event':'view_item'})
db=sqlite3.connect('db.sqlite')
for i,(status,age) in enumerate([('paid',0),('created',0),('paid',10)]):
 db.execute("insert into orders(order_id,plan,template_slug,amount_paise,status,created_at,paid_at) values(?, 'template','test',4900,?,1,?)",(str(i),status,time.time()-age*86400))
db.commit()
data=call(user='admin')
assert data['paid_template_orders']==1 and data['counts']['view_item']==1
card={'k':'bday','t':'Guest','f':'Test','m':'Hello world','i':'abc12345','s':'b','th':'parchment','lg':'english'}
call(card,code=401,url='card.php')
call(card,user='customer',code=201,url='card.php')
call(dict(card,k='love'),user='customer',code=402,url='card.php')
PY

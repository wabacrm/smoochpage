#!/bin/zsh
# Local end-to-end acceptance run for the template package platform (PHP built-in server + SQLite + test sign-in).
# Needs: php 8.2+ (zip, gd, pdo_sqlite), sqlite3, node, openssl, Chrome, playwright-core.
# Env: PKG_DIR (folder with lights-on-birthday-1.0.0.zip and -1.0.1.zip), PW_CORE (playwright-core path), CHROME (binary).
# Never point this at production data: it builds its own throwaway site and database in $E.
set -e
HERE=${0:A:h}
REPO=${HERE:h:h:h}
E=${E2E_DIR:-$(mktemp -d)}
mkdir -p $E/tmp $E/store
cp $HERE/schema.sql $E/schema.sql
[ -f $E/key.pem ] || openssl req -x509 -newkey rsa:2048 -nodes -keyout $E/key.pem -out $E/cert.pem -days 2 -subj "/CN=e2e" 2>/dev/null
(cd $REPO && VITE_E2E_AUTH=1 npx vite build --outDir $E/site --emptyOutDir >/dev/null)
rm -f $E/site/api/config.php
# Package fixtures: 1.0.1 (current), a re-versioned 1.0.2 for upgrade/rollback, and the legacy 1.0.0 (must be refused).
mkdir -p $E/pkgs
cp $PKG_DIR/lights-on-birthday-1.0.1.zip $E/pkgs/
cp $PKG_DIR/lights-on-birthday-1.0.0.zip $E/pkgs/legacy-1.0.0.zip
python3 -I $HERE/reversion.py $PKG_DIR/lights-on-birthday-1.0.1.zip $E/pkgs/lights-on-birthday-1.0.2.zip 1.0.1 1.0.2
export PKG_WORK=$E/pkgs
php $HERE/setup.php $E $E/site
TMPDIR=$E/tmp/ SMOOCHPAGE_CONFIG_PATH=$E/config.php E2E_DOCROOT=$E/site php -d upload_max_filesize=64M -d post_max_size=70M -S 127.0.0.1:8090 -t $E/site $HERE/router.php > $E/server.log 2>&1 &
SERVER=$!
trap "kill $SERVER" EXIT
sleep 1
node $HERE/e2e.cjs $E
echo "Results: $E/e2e-results.json  Screenshots: $E/shots"

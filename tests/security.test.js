const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

test('HTTPS es obligatorio y el host es canonico', () => {
    const htaccess = read('.htaccess');
    assert.match(htaccess, /RewriteCond\s+%{HTTPS}\s+!=on/);
    assert.match(htaccess, /RewriteCond\s+%{HTTP:X-Forwarded-Proto}\s+!https/);
    assert.match(htaccess, /RewriteRule\s+\^\s+https:\/\/judysimulator\.wuaze\.com%\{REQUEST_URI\}\s+\[R=301,L,NE\]/);
    assert.match(htaccess, /RewriteCond\s+%{HTTP_HOST}\s+!\^judysimulator\\\.wuaze\\\.com\$/i);
});

test('HSTS y cabeceras de seguridad estan presentes', () => {
    const htaccess = read('.htaccess');
    assert.match(htaccess, /Header\s+always\s+set\s+Strict-Transport-Security\s+"max-age=31536000"/);
    const hsts = htaccess.match(/Strict-Transport-Security\s+"([^"]+)"/);
    assert.ok(hsts && !/includeSubDomains/i.test(hsts[1]));
    assert.match(htaccess, /X-Content-Type-Options\s+"nosniff"/);
    assert.match(htaccess, /X-Frame-Options\s+"SAMEORIGIN"/);
    assert.match(htaccess, /Referrer-Policy\s+"strict-origin-when-cross-origin"/);
    assert.match(htaccess, /Permissions-Policy/);
});

test('archivos sensibles no se sirven por HTTP', () => {
    const htaccess = read('.htaccess');
    assert.match(htaccess, /Options\s+-Indexes/);
    assert.match(htaccess, /config\\\.php/);
    assert.match(htaccess, /\.\*\\\.sql/);
    assert.match(htaccess, /Require\s+all\s+denied/);
});

test('las cookies de sesion son Secure, HttpOnly y SameSite', () => {
    const seguridad = read('seguridad.php');
    assert.match(seguridad, /session_set_cookie_params/);
    assert.match(seguridad, /'secure'\s*=>\s*\$https/);
    assert.match(seguridad, /'httponly'\s*=>\s*true/);
    assert.match(seguridad, /'samesite'\s*=>\s*'Lax'/);
    assert.match(seguridad, /session\.use_strict_mode/);
    assert.match(seguridad, /HTTP_X_FORWARDED_PROTO/);
});

test('todas las paginas con sesion cargan la configuracion segura', () => {
    const files = fs.readdirSync(root).filter((f) => f.endsWith('.php') && f !== 'seguridad.php');
    const conSesion = files.filter((f) => read(f).includes('session_start();'));
    assert.ok(conSesion.length >= 10, 'deben existir paginas con sesion');
    for (const file of conSesion) {
        const source = read(file);
        const idxConfig = source.indexOf('/seguridad.php');
        const idxSesion = source.indexOf('session_start();');
        assert.ok(idxConfig !== -1 && idxConfig < idxSesion, `${file} debe cargar seguridad.php antes de session_start()`);
    }
});

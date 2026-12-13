'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { INBOX_URL, isInstagramURL } = require('./main/navigation-policy.cjs');
for (const value of [INBOX_URL, 'https://instagram.com/accounts/login/', 'https://www.instagram.com:443/direct/inbox/', 'https://accountscenter.instagram.com/']) {
  test('allows Instagram HTTPS navigation: ' + value, () => assert.equal(isInstagramURL(value), true));
}
for (const value of ['http://www.instagram.com/', 'https://instagram.com.attacker.test/', 'https://evilinstagram.com/', 'https://instagram.com@attacker.test/', 'https://attacker@www.instagram.com/', 'https://www.instagram.com:8443/', 'file:///etc/passwd', 'javascript:alert(1)', 'data:text/html,test', '//instagram.com/', 'not a URL', 'https://attacker.test/?next=https://instagram.com']) {
  test('blocks unexpected navigation: ' + value, () => assert.equal(isInstagramURL(value), false));
}

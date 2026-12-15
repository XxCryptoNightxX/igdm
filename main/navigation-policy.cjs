'use strict';
const INBOX_URL = 'https://www.instagram.com/direct/inbox/';
function isInstagramURL(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password &&
      (!url.port || url.port === '443') &&
      (url.hostname === 'instagram.com' || url.hostname.endsWith('.instagram.com'));
  } catch { return false; }
}
module.exports = { INBOX_URL, isInstagramURL };

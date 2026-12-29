const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const panel = fs.readFileSync(path.join(__dirname, '../custom_components/ha_routeur/www/panel.js'), 'utf8');
const sandbox = {};
vm.runInNewContext(panel.slice(panel.indexOf('function attachRates'), panel.indexOf('function rateCells')), sandbox);
const {attachRates, rateText} = sandbox;
const rows = [{id:'tv'}, {id:'10.0.0.2'}, {id:'duplicate'}];
attachRates(rows, '5', [
 'wifi5 10.0.0.1 TV 5000000 120',
 'wifi24 10.0.0.6 tv 999 2',
 'wifi5 10.0.0.2 - 0 0',
 'wifi5 10.0.0.3 duplicate 400 30',
 'wifi5 10.0.0.4 duplicate 200 40'
].join('\n'));
assert.equal(rows[0].rate.ip, '10.0.0.1');
assert.equal(rateText(rows[0].rate.rx), '5 Mbit/s');
assert.equal(rateText(rows[0].rate.tx), '120 bit/s');
assert.equal(rateText(rows[1].rate.rx), '0 bit/s');
assert.equal(rateText(rows[2].rate?.rx), '—');
assert.equal(rateText('-'), '—');
assert.equal(rateText('999999'), '1 Mbit/s');
assert.equal(rateText('1500'), '1,5 kbit/s');

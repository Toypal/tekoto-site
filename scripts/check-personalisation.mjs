import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';import {transform} from 'esbuild';
const c={module:{exports:{}},exports:{}};vm.createContext(c);vm.runInContext((await transform(fs.readFileSync('lib/personalisation.ts','utf8'),{loader:'ts',format:'cjs'})).code,c);const {suppliedFirstName,missingFirstName}=c.module.exports;
assert.equal(suppliedFirstName('  James Smith '),'James');assert.equal(suppliedFirstName('Dr. Élodie Smith'),'Élodie');assert.equal(suppliedFirstName('Anne-Marie Brown'),'Anne-Marie');assert.equal(suppliedFirstName('O’Neill Smith'),'O’Neill');
for(const v of ['',null,'Unknown','test','customer','test@example.invalid','123456'])assert.equal(suppliedFirstName(v),'');assert.equal(missingFirstName('  '),true);assert.equal(missingFirstName('Sami'),false);
console.log('PASS: supplied names only; titles and whitespace handled; Unicode, apostrophes and hyphens preserved; placeholders, email addresses and numbers rejected.');

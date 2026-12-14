import assert from 'node:assert/strict';
import {matchPerson,parsePage} from '../GT/importer.js';
import {DEFAULT_SHIFTS} from '../GT/engine.js';

const team=[{name:'Ana María Rodríguez Martínez Fernández'},{name:'Luis Martínez'}];
assert.equal(matchPerson('Martínez',team).selected,null);
assert.equal(matchPerson('Rodríguez Martínez Fernández, Ana María',team).selected,team[0]);
assert.equal(matchPerson('Luis Martinez',team).selected,team[1]);

// Coordenadas equivalentes a una fila de la exportación propia.
const item=(x,y,str)=>({x,y,w:8,str});
const page=[
  item(10,10,'Indra · Diciembre 2026'),
  ...Array.from({length:31},(_,i)=>item(155+17*i,35,String(i+1))),
  item(700,30,'Horas  Noct.  Fest.'),
  item(10,58,team[0].name),
  item(155,58,'N12'),item(172,58,'L'),
  item(700,58,'12'),item(730,58,'8'),item(760,58,'0')
];
const row=parsePage(page,DEFAULT_SHIFTS.map(s=>s.code)).workers[0];
assert.equal(row.appTotals,true);
assert.deepEqual(row.reported,[12,8,0]);
assert.equal(row.name,team[0].name);
assert.deepEqual(row.cells.slice(0,2),['N12','L']);
console.log('Nombres y columnas del PDF OK');

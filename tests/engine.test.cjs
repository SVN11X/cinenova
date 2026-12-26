const test = require('node:test');
const assert = require('node:assert/strict');
const e = require('../core/engine.js');

test('HTML escaping neutralizes catalog strings', () => {
  assert.equal(e.escapeHTML('<img src=x onerror="alert(1)">'), '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
});
test('Discovery query constrains invalid filters and dates', () => {
  const { path, params } = e.discoverParams({ type:'tv', from:'1998', to:'2004', rating:'7.5', language:'ja', genre:'16', sort:'primary_release_date.desc' }, 2);
  assert.equal(path, '/discover/tv');
  assert.equal(params.get('first_air_date.gte'), '1998-01-01');
  assert.equal(params.get('first_air_date.lte'), '2004-12-31');
  assert.equal(params.get('with_original_language'), 'ja');
  assert.equal(params.get('vote_average.gte'), '7.5');
  assert.equal(params.get('sort_by'), 'first_air_date.desc');
  assert.equal(params.get('page'), '2');
  assert.equal(e.discoverParams({ type:'not-valid', sort:'wrong', genre:'-1' }, 10000).params.get('page'), '500');
});
test('Backups reject incompatible payloads and sanitize their items', () => {
  assert.throws(() => e.validateBackup({ data:{} }), /no compatible/);
  const data = e.validateBackup({ format:'cinenova-backup', version:1, data: { version:2, currentProfileId:'p1', profiles:[{ id:'p1', name:'Perfil', color:'#b7f568' }], libraries: { __global__:{}, p1:{ favorites:[{ id:56, _type:'tv', name:'Serie' },{ id:56, _type:'tv', name:'duplicado' },{ id:78,_type:'movie',title:'Película',poster_path:'javascript:evil' },{ id:'oops', title:'Invalid' }], history:[], progress:{ 'tv:56':{ pct:150, season:2, currentTime:100, duration:350, ts:1700000000000 } } } } } });
  assert.equal(data.libraries.p1.favorites.length, 2);
  assert.equal(data.libraries.p1.favorites[1].poster_path, undefined);
  assert.equal(data.libraries.p1.progress['tv:56'].pct, 100);
  assert.equal(data.libraries.p1.progress['tv:56'].currentTime, 100);
  assert.equal(data.libraries.p1.progress['tv:56'].duration, 350);
  assert.equal(data.currentProfileId, 'p1');
});
test('Personalization respects profiles and movie/series genres', () => {
  const store = { currentProfileId:'p', libraries:{ p:{ favorites:[{ id:1, _type:'tv', genre_ids:[35,18] },{ id:2,_type:'tv', genre_ids:[18] },{ id:3,_type:'movie', genre_ids:[12] }] } } };
  const signal = e.favoriteSignals(store);
  assert.equal(signal.type, 'tv');
  assert.equal(signal.genres[0], 18);
  assert.equal(signal.count, 3);
});
test('Provider rendering rules group availability types only', () => {
  const groups = e.watchGroups({ flatrate:[{ provider_id:9, provider_name:'Ejemplo', logo_path:'/safe.png' }], buy:[], free:[{ provider_id:8,provider_name:'Gratis' }] });
  assert.deepEqual(groups.map(item => item.title), ['Suscripción','Gratis']);
  assert.equal(e.safeHttps('javascript:alert(1)', ['themoviedb.org']), '');
  assert.equal(e.safeHttps('https://themoviedb.org/movie/1', ['themoviedb.org']).includes('themoviedb.org'), true);
});
test('The release label reads the date without a time zone shift', () => {
  assert.match(e.releaseLabel('2027-01-01'), /^Estreno: 0?1 de enero de 2027$/);
  for (const bad of ['', undefined, '2027', '2027-99-99']) assert.equal(e.releaseLabel(bad), 'Fecha por confirmar');
});
test('The bento cells fill every row at two and at five columns', () => {
  const cells = columns => (columns === 2 ? 2 : 4) + e.BENTO_SIZE - 1;
  for (const columns of [2, 5]) assert.equal(cells(columns) % columns, 0);
});

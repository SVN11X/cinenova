const test = require('node:test');
const assert = require('node:assert/strict');
const p = require('../core/playback.js');

test('rejects untrusted stream schemes and malformed ids', () => {
  assert.equal(p.safeUrl('javascript:alert(1)'), '');
  assert.equal(p.safeUrl('http://media.example.com/a.mp4'), '');
  assert.equal(p.safeUrl('https://admin:secret@host.example.com/a.mp4'), '');
  assert.equal(p.validContentKey('movie:15'), true);
  assert.equal(p.validContentKey('tv:15:2:4'), true);
  assert.equal(p.validContentKey('tv:15:0:4'), false);
});

test('retains compatible sources and subtitle tracks, rejects dangerous schemes', () => {
  const sources = p.normalizeManifest({ schemaVersion:1, entries: {
    'movie:25': [ { label:'Principal',url:'https://cdn.example.org/movie.mp4',type:'video/mp4',captions:[
      { lang:'es',url:'https://cdn.example.org/es.vtt' },
      { lang:'en',url:'https://cdn.example.org/en.srt',format:'srt' },
      { lang:'pt',url:'data:text/html,x' }
    ] }, { url:'https://cdn.example.org/malware.html', type:'text/html' } ],
    'movie:bad': [ {url:'https://cdn.example.org/test.mp4',type:'video/mp4'} ]
  }});
  assert.equal(sources['movie:25'].length, 1);
  assert.deepEqual(sources['movie:25'][0].captions.map(c => c.lang),['es','en']);
  assert.equal(sources['movie:bad'], undefined);
});

test('prefers Spanish, then English, and supports off', () => {
  const caps = [{lang:'en'},{lang:'es-CL'}];
  assert.equal(p.preferredCaption(caps), 'es-CL');
  assert.equal(p.preferredCaption(caps, 'en'),'en');
  assert.equal(p.preferredCaption(caps, 'off'),'');
  assert.equal(p.preferredCaption([{lang:'en'}]),'en');
});

test('sorts episodes by season and episode numbers', () => {
  const map = {'tv:9:2:1':[], 'tv:9:1:3':[], 'tv:9:1:1':[], 'movie:9':[], 'tv:12:1:1':[]};
  assert.deepEqual(p.availableEpisodes(map,9).map(i=>i.key),['tv:9:1:1','tv:9:1:3','tv:9:2:1']);
});

test('converts SRT to standards-compatible WebVTT without external libraries', () => {
  const vtt = p.srtToVtt('1\n00:00:01,000 --> 00:00:02,000\nHola\n\n2\n00:00:03,500 --> 00:00:04,999\nMundo');
  assert.ok(vtt.startsWith('WEBVTT\n\n'));
  assert.ok(vtt.includes('00:00:03.500 --> 00:00:04.999'));
  assert.throws(()=>p.srtToVtt('bad'),/válidos/);
});

'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const core = html.split('<script id="core">')[1].split('</script>')[0];
const {measure,parseDxf,csvText}=new Function(core+';return {measure,parseDxf,csvText}')();
const sample=fs.readFileSync(path.join(__dirname,'sample.dxf'),'utf8');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7, a+' != '+b);
test('metric sample, open guide and arc',()=>{
  const d=parseDxf(sample);
  assert.equal(d.unit,'mm');
  assert.equal(d.rooms.length,3);assert.equal(d.skipped['未闭合'],1);
  const [a,b,c]=d.rooms;
  near((a.area+b.area)/1e6,42); near(a.length/1e3,20.4);
  near(c.area/1e6,26.52+1.125*Math.PI);
  near(c.length/1e3,22.6+1.5*Math.PI);
});
test('two clockwise semicircles',()=>{
  const m=measure([{x:0,y:0,b:-1},{x:2,y:0,b:-1}]);
  near(m.area,Math.PI);near(m.length,2*Math.PI);
});
test('large offsets',()=>{
  const points=[[0,0],[0,5],[2,5],[2,0]].map(([x,y])=>({x:1e10+x,y:1e9+y,b:0}));
  near(measure(points).area,10);
});
test('unknown units never default to millimetres',()=>{
  assert.equal(parseDxf(sample.replace('$INSUNITS','$OTHER')).unit,null);
  assert.throws(()=>csvText([],''));
});
test('invalid DXF',()=>assert.throws(()=>parseDxf('0\nSECTION')));
test('CSV quoting, formula guards and inches',()=>{
  const csv=csvText([{id:1,layer:'=2+2,"abc"',handle:'A',area:1,length:1}],'in');
  assert.ok(csv.includes("'=2+2,"+'""abc""'));assert.ok(csv.includes('0.025400'));
});
test('degenerate boundary',()=>assert.equal(measure([{x:0,y:0},{x:1,y:1}]),null));
test('paper space and nonstandard normal',()=>{
  const source='0\nSECTION\n2\nENTITIES\n0\nLWPOLYLINE\n67\n1\n0\nLWPOLYLINE\n70\n1\n230\n-1\n0\nENDSEC\n0\nEOF';
  const d=parseDxf(source);assert.equal(d.rooms.length,0);
  assert.equal(d.skipped['图纸空间'],1);assert.equal(d.skipped['非默认法向'],1);
});

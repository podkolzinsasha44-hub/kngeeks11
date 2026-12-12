import {describe,it,expect} from 'vitest';
import {appearance,shirtNumbers,kitProfile,keeperColors} from '../src/ui/pitch/appearance';
import {faceGeometry,hairGeometry} from '../src/ui/pitch/characterGeometry';

describe('procedural footballer visuals',()=>{
  it('keeps individual identity stable across clubs, numbers and repeated runs',()=>{
    const p={id:12345,ht:182};
    expect(appearance(p)).toEqual(appearance({...p}));
    expect(appearance(p)).not.toEqual(appearance({id:12346,ht:182}));
    expect(appearance({id:12345,ht:195}).skin).toBe(appearance(p).skin);
    expect(appearance({id:-8,ht:NaN}).height).toBe(181);
    expect(appearance({id:0,ht:201}).height).toBe(201);
  });
  it('generates varied repeatable synthetic faces with bounded proportions',()=>{
    const a=Array.from({length:500},(_,id)=>appearance({id,ht:181}));
    expect(new Set(a.map(x=>x.seed)).size).toBe(500);
    expect(new Set(a.map(x=>x.style)).size).toBe(6);
    expect(new Set(a.map(x=>x.skin)).size).toBeGreaterThan(5);
    for(const p of a){expect(p.headWidth).toBeGreaterThan(.8);expect(p.headWidth).toBeLessThan(1.2)}
  });
  it('keeps real shirt numbers and assigns distinct fallbacks per side',()=>{
    const a=[{p:{id:1,num:17},home:true,keeper:false},{p:{id:2,num:17},home:true,keeper:false},{p:{id:3,num:null},home:true,keeper:true},{p:{id:4,num:17},home:false,keeper:false}];
    const n=shirtNumbers(a);expect(n).toEqual([17,2,1,17]);
  });
  it('uses the actual team palette consistently and separates goalkeeper colours',()=>{
    const t={id:'SPA',primary:'#cc1122',secondary:'#ffffff',short:'SPA'};
    expect(kitProfile(t.primary,t)).toMatchObject({key:'SPA',shirt:'#cc1122',trim:'#ffffff',label:'SPA'});
    expect(kitProfile(t.primary,t).pattern).toBe(kitProfile('#ffffff',t,false).pattern);
    const [a,b]=keeperColors('#cc1122','#ffffff');expect(a).not.toBe(b);expect([a,b]).not.toContain('#ffffff');
  });
  it('builds finite indexed face/scalp geometry and a cheaper lite tier',()=>{
    for(const lite of [true,false])for(const geo of [faceGeometry(lite,.91),faceGeometry(lite,1.09),...([1,2,3,4].map(s=>hairGeometry(lite,s)))]){
      const p=geo.getAttribute('position'),n=geo.getAttribute('normal'),uv=geo.getAttribute('uv');
      expect(p.count).toBe(n.count);expect(p.count).toBe(uv.count);
      expect(Array.from(p.array).every(Number.isFinite)).toBe(true);
      expect(Array.from(n.array).every(Number.isFinite)).toBe(true);
      expect(geo.index!.count).toBeGreaterThan(0);
      expect(geo.boundingSphere!.radius).toBeLessThan(.4);geo.dispose();
    }
    const a=faceGeometry(true),b=faceGeometry(false);expect(a.index!.count).toBeLessThan(b.index!.count);a.dispose();b.dispose();
  });
});

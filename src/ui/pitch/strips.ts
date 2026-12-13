import { kitProfile, type KitIdentity } from './appearance';

// In-game interpretations. Keep team records and the user's saved colours intact.
const strips: Record<string,string> = {
  SPA:'d31c32 ffffff band ffffff', SPA2:'d31c32 ffffff band ffffff', CSK:'ce1738 174596 bars 16448c',
  ZEN:'099add ffffff wave', KRA:'08794c 152424 wave 142825', LOK:'019457 df2431 sash', KRY:'68c6ee 163888 wave',
  DMO:'1650aa ffffff band ffffff', BAL:'1263b5 ffffff bars', ROS:'fadd25 104eaa plain 104eaa',
  BOU:'d01a32 151622 bars 151622', BRE:'de1833 ffffff bars 141522', CRY:'1355ac c31935 bars',
  FUL:'ffffff 171923 plain 141522', HUL:'f6a719 171717 bars 151515', LEE:'ffffff 2453a2 plain',
  LIV:'ce1333 f9f7e5 plain', MCI:'73bceb ffffff plain ffffff', MUN:'da1728 171a23 plain ffffff',
  NEW:'f3f5f8 151722 bars 151722', SUN:'de182b ffffff bars 171821', TOT:'ffffff 142347 plain 142347',
  ARS2:'df1723 ffffff sleeves ffffff', AVL:'771834 9cdeff sleeves ffffff', BHA:'1058bf ffffff bars ffffff',
  ALA:'1642b0 ffffff bars', ATH:'e0212d ffffff bars 171717', ATM:'d51f32 ffffff bars 1749ae',
  BAR:'18367d b30b44 bars', CEL:'84d8fa ffffff plain ffffff', DEP:'1651b4 ffffff bars',
  ELC:'f8fafc 107443 band', ESP:'1058c5 ffffff bars', LEV:'123479 ab1b3d bars', MAL:'82cdfc ffffff bars 1766ab',
  OSA:'c21a36 152646 plain 152646', RAC:'ffffff 19804f plain 162427', RAY:'ffffff de192c sash',
  BET:'099052 ffffff bars ffffff', RSO:'1251b1 ffffff bars ffffff', VAL:'ffffff e99324 plain 191a24',
  RMA:'fafbff c79740 plain', ATA:'1751b3 111621 bars 111621', BOL:'a01d32 19213c bars ffffff',
  CAG:'142547 b9142c halves', GEN:'a91d35 102c4a halves', FRO:'fada14 1253a4 plain', INT:'1450c9 161721 bars 111521',
  JUV:'f5f5f5 161722 bars 151515', LEC:'fbd51e d52524 bars 123b7e', MIL:'c6152c 161722 bars ffffff',
  NAP:'1a9ee9 ffffff plain ffffff', PAR:'ffffff 12151b cross 151515', ROM:'97112c ffad21 plain',
  SAS:'149b51 161722 bars 161722', UDI:'f5f5f5 161722 bars', VEN:'161722 fa711f sash',
  BRE2:'00865e ffffff plain ffffff', ELV:'ffffff 151515 plain 151515', FRA:'191923 d51026 bars 171717',
  HAM:'ffffff 1456a9 plain e52526', LEI:'ffffff d91a29 wave e22136', LEV2:'d71b2c 141414 band 141414',
  MON2:'ffffff 059451 sash', PAD:'13439b 141414 bars', STU:'ffffff e02139 band', ANG:'ffffff 151515 bars 151515',
  LEN2:'f9ca23 d52134 bars 161722', OL:'ffffff 1842aa band', OM:'ffffff 079ddd plain',
  ASM:'e0222f ffffff halves ffffff', NIC:'d6152c 151621 bars 151621', PSG:'18294b ef2646 central',
  TFC:'6a349e ffffff bars ffffff', TRO:'186bc2 ffffff plain', AJX:'ffffff da1b36 central',
  FCP:'174bb8 ffffff bars', SCP:'068956 ffffff hoops 151b23', GAL:'ba1025 ffa619 halves', FEN:'fada25 142954 bars',
};
export function strip(team: KitIdentity) {
  const [main,trim,pattern,shorts] = strips[team.id]?.split(' ') ?? [];
  return { ...team, primary:main?'#'+main:team.primary, secondary:trim?'#'+trim:team.secondary, pattern, shorts:shorts?'#'+shorts:undefined };
}
const rgb = (s:string) => [1,3,5].map(i=>parseInt(s.slice(i,i+2),16));
function contrast(a:string,b:string) {
  const x=rgb(a),y=rgb(b);
  return Math.hypot(...x.map((v,i)=>v-y[i])) + .6*Math.abs(x[1]-y[1]);
}
export function sideColors(h:KitIdentity,a:KitIdentity) {
  const left=strip(h), right=strip(a);
  const primary=left.primary;
  const away=[right.primary,right.secondary,'#f8faff','#192035','#f5cd36'];
  const second=away.find(c=>contrast(c,primary)>155 && contrast(c,'#48863d')>98);
  return [primary,second??'#f8faff'];
}
export function outfit(shirt:string,t:KitIdentity|undefined,home:boolean,keeper=false) {
  const s=strip(t??{id:home?'HOME':'AWAY',primary:shirt,secondary:'#ffffff'});
  const change=shirt!==s.primary;
  const p=kitProfile(shirt,change?{...s,secondary:s.primary}:s,home);
  return {...p, shorts:keeper||change?shirt:s.shorts??shirt,
    style:keeper?'wave':change?'plain':s.pattern??['plain','sash','wave','band','sleeves'][p.pattern]};
}
export type Outfit=ReturnType<typeof outfit>;

// Atlas coordinates are the actual UV islands of Astra's strip, not a screen overlay.
export function printKit(c:CanvasRenderingContext2D,p:Outfit,n:number){
  c.fillStyle=p.shirt;c.fillRect(0,0,256,256);
  c.fillStyle=p.trim;
  if(p.style==='bars')for(let x=6;x<256;x+=22)c.fillRect(x,0,9,142);
  if(p.style==='hoops')for(let y=9;y<142;y+=22)c.fillRect(0,y,256,9);
  if(p.style==='band')c.fillRect(0,47,256,19);
  if(p.style==='central')c.fillRect(44,0,40,142);
  if(p.style==='cross'){c.fillRect(57,0,14,142);c.fillRect(0,43,127,13)}
  if(p.style==='halves'){c.fillRect(0,0,64,142);c.fillRect(192,0,64,142)}
  if(p.style==='wave'||p.style==='sash'){
    c.save();c.beginPath();c.rect(0,0,256,142);c.clip();c.transform(1,-.72,0,1,0,0);
    c.globalAlpha=p.style==='wave' ? .19:1;
    for(const x of [0,128])for(let i=0;i<(p.style==='wave'?4:1);i++)c.fillRect(x,96+.72*x+i*14,128,p.style==='wave'?6:20);
    c.restore();
  }
  c.fillStyle=p.shirt;c.fillRect(158,19,68,95);
  c.fillStyle=p.shorts;c.fillRect(0,148,256,108);
  c.fillStyle=p.trim;for(const x of [31,223])c.fillRect(x,149,5,89);
  c.textAlign='center';c.fillStyle=p.ink;c.font='bold 11px Arial';c.fillText(p.label,192,34,60);
  c.font='900 83px Arial';c.fillText(String(n),192,102,61);
  c.fillStyle='#132037';c.fillRect(47,51,34,14);
  c.fillStyle='white';c.font='bold 10px Arial';c.fillText(p.label,64,62,31);
  c.fillStyle=p.trim;c.beginPath();c.arc(85,39,7,0,Math.PI*2);c.fill();
  c.strokeStyle=p.ink;c.lineWidth=1.5;c.stroke();
  c.fillStyle='#ffffff';c.strokeStyle='#101826';c.font='bold 23px Arial';c.lineWidth=3;
  c.strokeText(String(n),56,208,23);c.fillText(String(n),56,208,23);
}

import test from "node:test";
import assert from "node:assert/strict";
import { DS } from "../src/theme/designSystem.ts";

const rgb = hex => [1,3,5].map(i => parseInt(hex.slice(i,i+2),16));
const luminance = values => values.map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((s,x,i)=>s+x*[.2126,.7152,.0722][i],0);
const contrast = (a,b) => { const values=[luminance(a),luminance(b)].sort((a,b)=>b-a);return (values[0]+.05)/(values[1]+.05); };
for (const [mode,p] of Object.entries(DS.palettes)) {
  test(mode+" semantic text and controls meet 4.5:1",()=>{
    const check=(fg,bg,label)=>assert.ok(contrast(rgb(fg),bg)>=4.5,label);
    for(const bg of [p.canvas,p.surface,p.surfaceElevated]) {
      check(p.textPrimary,rgb(bg),"primary");
      check(p.textSecondary,rgb(bg),"secondary");
      check(p.accent,rgb(bg),"accent");
    }
    check(p.onAccent,rgb(p.accent),"solid CTA");
    check(p.accent,rgb(p.accentSoft),"active control");
    // Bound the worst case even if the blurred material behind the scrim is black or white.
    const opacity=parseInt(p.glassScrimStrong.slice(7),16)/255;
    for(const backing of [0,255]) {
      const bg=rgb(p.glassScrimStrong).map(x=>x*opacity+backing*(1-opacity));
      for(const fg of [p.textPrimary,p.textSecondary,p.accent]) check(fg,bg,"sheet glass text");
      const a=parseInt(p.glassScrim.slice(7),16)/255;
      const floating=rgb(p.glassScrim).map(x=>x*a+backing*(1-a));
      for(const fg of [p.textPrimary,p.glassText]) check(fg,floating,"floating glass text");
    }
  });
}
test("shared spacing, typography and touch targets",()=>{
  assert.deepEqual(Object.values(DS.spacing),[8,16,24,32,48]);
  assert.equal(DS.size.icon,24);
  assert.ok(DS.size.target>=44);
  assert.equal(Object.keys(DS.typography).length,4);
  for(const style of Object.values(DS.typography)) assert.ok(style.lineHeight/style.fontSize>=1.2&&style.lineHeight/style.fontSize<=1.5);
});


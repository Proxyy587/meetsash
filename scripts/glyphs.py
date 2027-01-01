"""Copies the icons, passengers and logo from the website into Sources/Sash/GlyphData.swift, so the app and the site stay the same.
Needs fonttools: pip install fonttools, then python3 scripts/glyphs.py"""
import os
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'
import re
from fontTools.svgLib.path import parse_path
from fontTools.pens.recordingPen import RecordingPen
src=open(R+'web/components/glyph.tsx').read()
body=src[src.index('const DRAWN = {'):src.index('} satisfies')]
n=lambda v:('%.2f'%v).rstrip('0').rstrip('.')
def dstr(d):
    p=RecordingPen(); parse_path(d,p); o=[]; cur=None
    for op,a in p.value:
        if op=='moveTo': o.append('M%s %s'%tuple(map(n,a[0]))); cur=a[0]; start=cur
        elif op=='lineTo': o.append('L%s %s'%tuple(map(n,a[0]))); cur=a[0]
        elif op=='curveTo': o.append('C'+' '.join(n(c) for q in a for c in q)); cur=a[2]
        elif op=='qCurveTo':
            q,e=a; c1=[cur[i]+2/3*(q[i]-cur[i]) for i in(0,1)]; c2=[e[i]+2/3*(q[i]-e[i]) for i in(0,1)]; o.append('C'+' '.join(n(c) for z in(c1,c2,e) for c in z)); cur=e
        elif op=='closePath': o.append('Z')
    return ''.join(o)
def rr(x,y,w,h,r): return f'M{x+r} {y}H{x+w-r}A{r} {r} 0 0 1 {x+w} {y+r}V{y+h-r}A{r} {r} 0 0 1 {x+w-r} {y+h}H{x+r}A{r} {r} 0 0 1 {x} {y+h-r}V{y+r}A{r} {r} 0 0 1 {x+r} {y}Z'
def el(cx,cy,a,b): return f'M{cx-a} {cy}A{a} {b} 0 0 1 {cx+a} {cy}A{a} {b} 0 0 1 {cx-a} {cy}Z'
want='open hand strip widths stack layouts slide back float keys touch board file terminal display notice safe settings power moon search book chat picture code download check close plus right private github map saved aside station'.split()
out=[]
for m in re.finditer(r'^  (\w+): (.*),$',body,re.M):
    k,v=m.groups()
    if k not in want: continue
    parts=[]
    for t in re.finditer(r'<(rect|path|circle|ellipse)\b(.*?)/>',v):
        tag,a=t.groups(); at=dict(re.findall(r'(\w+)="([^"]*)"',a)); g=lambda q,d=0.0: float(at.get(q,d))
        if tag=='rect': d=rr(g('x'),g('y'),g('width'),g('height'),g('rx'))
        elif tag=='circle': d=el(g('cx'),g('cy'),g('r'),g('r'))
        elif tag=='ellipse': d=el(g('cx'),g('cy'),g('rx'),g('ry'))
        else: d=at['d']
        s=dstr(d)
        if k=='github': s=dstr(d); s=re.sub(r'-?[\d.]+',lambda q:n(float(q.group())*1.5),s)
        lit='lit}' in a or '...lit' in a or 'var(--lit)' in a; fill='style={lit}' in a or '...lit' in a or 'style={dot}' in a
        kind=('lit' if lit else 'ink')+('Fill' if fill else 'Line'); w=at.get('strokeWidth')
        parts.append(f'.init(.{kind}, "{s}"'+(f', {w}' if w else '')+')')
    out.append(f'        .{k}: [{", ".join(parts)}],'); want.remove(k)
assert not want,want
names=[re.match(r'\s+\.(\w+)',l).group(1) for l in out]
ans=open(R+'web/components/answers.tsx').read()
logo=open(R+'web/components/logo.tsx').read()
rid=[]
for who in('man','hat','kid','cat'):
    v=re.search(r'^  '+who+r': (.*),$',ans,re.M).group(1); ps=[]
    for t in re.finditer(r'<(path|circle)\b(.*?)/>',v):
        tag,at=t.group(1),dict(re.findall(r'(\w+)="([^"]*)"',t.group(2)))
        d=at['d'] if tag=='path' else el(float(at.get('cx',0)),float(at.get('cy',0)),float(at['r']),float(at['r']))
        line='strokeWidth' in at; hair='hair' in t.group(2) or 'fill' in at
        ps.append(f'.init(.{"lit" if hair else "ink"}{"Line" if line else "Fill"}, "{dstr(d)}"'+(', 3' if line else '')+')')
    rid.append('        ['+', '.join(ps)+'],')
L={k:dstr(re.search(k+r' = "([^"]*)"',logo).group(1)) for k in('PANES','LIT','LETTERS')}
open(R+'Sources/Sash/GlyphData.swift','w').write('''// The icon set from web/components/glyph.tsx, on the same 24 point grid. Lines and curves only, with absolute positions.
extension Glyph {
    enum Name: String { case '''+', '.join('`%s`'%x if x in('right','private') else x for x in names)+''' }

    static let drawn: [Name: [Part]] = [
'''+'\n'.join(out)+'''
    ]

    /// Passengers, standing on y = 0. The second colour is hair, hats and cats.
    static let riders: [[Part]] = [
'''+'\n'.join(rid)+'''
    ]

    /// brand/logo-dark.svg, on its 308 by 128 grid.
    static let logo: [Part] = [.init(.litFill, "'''+L['PANES']+'''"), .init(.inkFill, "'''+L['LIT']+L['LETTERS']+'''")]
}
''')
print(len(out))

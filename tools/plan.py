"""Draws public/data/city.json as a plan, for checking roads and markings: python tools/plan.py out.png x y metres [pixels]"""
import json,math,os,sys
from PIL import Image,ImageDraw
c=json.load(open(os.path.join(os.path.dirname(__file__),'../public/data/city.json'),encoding='utf8'));o,X,Y,H=sys.argv[1],*map(float,sys.argv[2:5]);N=int(sys.argv[5]) if len(sys.argv)>5 else 1000;W=N*4//3;S=N/H
im=Image.new('RGB',(W,N),'#777');d=ImageDraw.Draw(im);q=lambda p:(W/2+(p[0]-X)*S,N/2-(p[1]-Y)*S)
C=dict(yard='#a9a48f',grass='#7da65c',walk='#c9c1ac',foot='#d5ccb4',square='#dcc99a',platform='#cfc6b0',tram='#c7ae80',cycle='#c08a78',lane='#8d8d8d',parking='#9a9a9a',road='#4a4b4e',bed='#c77',water='#59b')
for n in['yard','grass','walk','foot','cycle','parking','lane','square','bed','water','road','tram','platform']:
    for p in c['regions'].get(n,[]):
        m=Image.new('L',(W,N),0);e=ImageDraw.Draw(m);e.polygon([q(v) for v in p[0]],fill=255)
        b=m.getbbox()
        if not b:continue
        for h in p[1:]:e.polygon([q(v) for v in h],fill=0)
        im.paste(C[n],(0,0),m)
for b in c['buildings']:d.polygon([q(v) for v in b['p']],fill='#8a5a4a')
for t in c['tracks']:d.line([q(v) for v in t],fill='#200',width=2)
for x,y,a,w in c['zebra']:
    for i in range(int(w)):s=i-(int(w)-1)/2;cx,cy=x-math.sin(a)*s,y+math.cos(a)*s;d.line([q((cx-math.cos(a)*1.7,cy-math.sin(a)*1.7)),q((cx+math.cos(a)*1.7,cy+math.sin(a)*1.7))],fill='#fff',width=max(1,int(.5*S)))
K=dict(dash='#fff',solid='#ff0',double='#f80',stop='#f0f',bay='#0ff',bus='#fb0')
for k,l in c['marks']:d.line([q(v) for v in l],fill=K[k],width=2)
for x,y,a,t in c['arrows']:u=(x+math.cos(a)*4,y+math.sin(a)*4);d.line([q((x,y)),q(u)],fill='#0f0',width=3);d.text(q(u),t,fill='#0f0')
for x,y,*_ in c['trees']:u,v=q((x,y));d.ellipse([u-3,v-3,u+3,v+3],fill='#173')
for k,l in c['furniture'].items():
    for f in l:u,v=q(f);d.rectangle([u-1,v-1,u+1,v+1],fill='#00f')
im.save(o)

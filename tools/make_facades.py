"""Rectifies Wikimedia Commons photographs into facade textures. Usage: python tools/make_facades.py <photo_dir> <ids.json> <all.json>
Corner positions were marked by hand; walls (A,B) are OSM footprint edges in local metres, A = left end seen from outside."""
import sys,os,json,re,html
import cv2,numpy as np
R=os.path.join(os.path.dirname(__file__),'..');DIR,IDS,ALL=sys.argv[1:4]
# name: photo, quad TL TR BR BL (% of image), aspect w/h of the quad, crop (u0,v0,u1,v1), out width
Q={
'arcade':(642,[(47.6,24.5),(98.3,27.5),(98.6,79),(47.6,77)],1.55,(.035,.0,.655,1),1024),
'peach':(690,[(17.6,19.3),(84.2,24.4),(84.2,77.5),(17.4,79)],1.05,None,1024),
'cream':(643,[(52.6,37.4),(69.4,38.6),(69.4,67.3),(52.5,67.3)],1.0,None,1024),
'yellow':(643,[(69.9,24),(97.6,27.2),(97.6,67.6),(69.8,67.3)],1.5,None,1280),
'grey':(120,[(35.7,34.4),(53.6,23),(53.4,65),(35.8,82)],1.18,None,1024),
'green':(120,[(54.4,23.6),(69.2,14.8),(68.5,47.8),(54,65)],1.54,None,1280),
'brown':(120,[(47.2,-1),(97,0),(95.5,29.5),(47.2,26.5)],2.3,(.54,.04,.766,.97),512),
'piac18w':(628,[(.8,16.6),(97,19),(97,66.6),(.8,66.6)],2.55,None,2048),
'piac18n':(334,[(1,28),(76,6.5),(76.2,70.5),(1,66.5)],3.7,(.462,0,.5385,1),384),
'piac20c':(156,[(21.7,25.6),(75.3,25.6),(75.3,74.6),(21.7,74.6)],1.43,None,1280),
'piac20w':(155,[(48.4,34),(99.3,25.8),(99.3,64.3),(48.4,61.8)],1.98,None,1536),
'bank':(781,[(.4,21),(97,21),(97,99),(.4,99)],1.9,None,2048),
'subE':(627,[(10.3,35.2),(52.4,22.5),(52.4,90.3),(10.2,83.6)],1.25,None,1024),
'subN':(627,[(53,22.5),(87,52.2),(87,84.2),(53,90.3)],2.4,None,1024),
'pink':(639,[(33,29),(54.6,19),(52.8,75.8),(33,73.4)],.75,None,768),
's2n':(859,[(13.2,30.5),(49.4,17),(49.8,69.4),(14,67)],.94,None,1024),
's1e':(856,[(60,24),(79.6,31.4),(85.2,83.2),(61.2,83.9)],.68,None,896),
's1c':(856,[(43.6,24.8),(59.8,24),(61,83.9),(44.8,83.4)],.265,None,384),
'patika':(882,[(18.6,6.6),(95,7),(97,72.3),(16.8,72.3)],1.56,None,1536),
'hatvan':(377,[(66,20),(97,45),(97,78),(66.5,79)],1.6,(.075,.1,.672,.925),1024),
'kalvin17e':(567,[(43.4,19),(94,41),(94,74.4),(44.4,78.4)],2.33,(0,0,.5,1),1024),
'kalvin17s':(567,[(14.3,8.6),(42.8,19),(43.9,78.5),(12.5,82)],.95,None,768),
'white':(118,[(80.8,48),(93,55.4),(92.4,75.8),(79.6,65.6)],.9,(.0,.02,1,1),1024),
'bika':(118,[(66,41.6),(79.8,49),(79.2,65.8),(65.6,55)],3.3,None,1536),
'kistemplom':(173,[(33.4,11.4),(41.6,11),(41.9,66),(33.1,66)],.24,None,384),
}
ids=json.load(open(IDS,encoding='utf8'));A=json.load(open(ALL,encoding='utf8'))
out=os.path.join(R,'public/facades');os.makedirs(out,exist_ok=True);cred=[]
for n,(i,q,asp,crop,W) in Q.items():
    im=cv2.imread(f'{DIR}/{i}.jpg');h,w=im.shape[:2]
    c=crop or(0,0,1,1);FW=int(W/(c[2]-c[0]));FH=int(FW/asp)
    M=cv2.getPerspectiveTransform(np.float32([(a*w/100,b*h/100) for a,b in q]),np.float32([[0,0],[FW,0],[FW,FH],[0,FH]]))
    o=cv2.warpPerspective(im,M,(FW,FH),flags=cv2.INTER_LANCZOS4,borderMode=cv2.BORDER_REPLICATE)
    o=o[int(c[1]*FH):int(c[3]*FH),int(c[0]*FW):int(c[2]*FW)].astype(np.float32)
    b=cv2.GaussianBlur(o,(0,0),2);o=o+.55*(o-b)                       # mild unsharp after resampling
    L=np.percentile(o.mean(2),90);o=np.clip(o*np.clip(205/L,.8,1.7),0,255)    # common exposure so the scene sun lights them alike
    cv2.imwrite(f'{out}/{n}.jpg',o.astype(np.uint8),[1,86])
    m=A[ids[str(i)]];s=lambda k:html.unescape(re.sub('<[^>]+>','',str(m.get(k,'')))).strip()
    cred.append(dict(file=f'facades/{n}.jpg',title=ids[str(i)][5:],page=m['page'],author=s('Artist'),license=s('LicenseShortName'),licenseUrl=s('LicenseUrl')))
json.dump(cred,open(os.path.join(R,'public/data/credits.json'),'w',encoding='utf8'),ensure_ascii=False,indent=1)
print(len(cred),sorted({c['license'] for c in cred}))
# privacy + realism: a photographed passer-by would repeat along the arcade, so cover them with the neighbouring pier
p=os.path.join(out,'arcade.jpg');im=cv2.imread(p);im[900:1065,0:94]=im[900:1065,438:532].copy();cv2.imwrite(p,im,[1,90])

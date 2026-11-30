import json,hashlib,glob,sys,datetime,os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
q,r=sys.argv[1],sys.argv[2]
idx=json.load(open('data/index.json'))
for k,v in [a.split('=') for a in sys.argv[3:]]:
    did,f=k.split('.')
    for e in idx['dates']:
        if e['id']==did: e[f]=json.loads(v)
h=hashlib.sha1()
for f in sorted(glob.glob('data/20*.json')): h.update(open(f,'rb').read())
idx['version']=h.hexdigest()[:10]
now=datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
idx['updated']=now
json.dump(idx,open('data/index.json','w'),ensure_ascii=False,separators=(',',':'))
cl=json.load(open('data/changelog.json'));cl.append({'at':now,'q':q,'r':r})
json.dump(cl,open('data/changelog.json','w'),ensure_ascii=False,indent=0)

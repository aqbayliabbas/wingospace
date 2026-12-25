from pathlib import Path
import zipfile
p=Path('src/routes/index.tsx')
s=p.read_text('utf8')
s=s[:s.index('function Cover()')]+s[s.index('function Index()'):]
s='\n'.join(l for l in s.split('\n') if not ('gsap.from(".book"' in l or 'gsap.from(".ribbon' in l))
s=s.replace('Play, Pause, ','').replace('<SalesLetter/>','''<div className="vsl">
            <iframe src="https://player.vimeo.com/video/1199915067?app_id=122963" title="Présentation vidéo" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowFullScreen />
          </div>
          <a href="https://vimeo.com/1199915067" className="vimeoLink" target="_blank" rel="noopener noreferrer">Regarder sur Vimeo ↗</a>''')
c=Path('src/premium.css')
t=c.read_text('utf8')
t=t[:t.index('.wf .screen{')]+'''.wf .vsl iframe{display:block;width:100%;height:100%;border:0;background:black}
.wf .vimeoLink{margin-top:-12px;color:var(--muted-foreground);font-size:13px;text-decoration:underline;text-underline-offset:4px}
'''+t[t.index('.wf .heroActions{margin:0;justify-content:center;'):]
t=t[:t.index('@media(max-width:540px)')]+'''@media(max-width:540px){.wf .vsl{border-radius:16px}.wf .heroInner{gap:20px;padding-inline:14px}.wf .heroActions{width:100%}.wf .intro>p{padding-inline:6px}}'''
p.write_text(s,'utf8')
c.write_text(t,'utf8')
with zipfile.ZipFile('WingoFlow.zip') as z: files=z.namelist()
with zipfile.ZipFile('updated.zip','w',8) as z:
 for f in files:z.write(f)
with zipfile.ZipFile('updated.zip') as z: assert z.testzip() is None
Path('updated.zip').replace('WingoFlow.zip')

from pathlib import Path
import json,zipfile
p=Path('src/routes/index.tsx')
s=p.read_text('utf8').replace("Moi, c'est Louenes ABBAS","Moi, c'est <em>Louenes Abbas</em>")
p.write_text('import "../premium.css";\n'+s,'utf8')
pkg=json.loads(Path('package.json').read_text())
pkg['dependencies'].update({'framer-motion':'12.40.0','gsap':'3.14.2'})
Path('package.json').write_text(json.dumps(pkg,indent=2)+'\n')
lock=json.loads(Path('package-lock.json').read_text())
lock['packages']['']['dependencies']=pkg['dependencies']
for k,v in json.loads(Path('../motion-deps/package-lock.json').read_text())['packages'].items():
 if k: lock['packages'].setdefault(k,v)
Path('package-lock.json').write_text(json.dumps(lock,indent=2)+'\n')
with zipfile.ZipFile('WingoFlow.zip','w',8) as z:
 for f in Path('.').rglob('*'):
  if f.is_file() and (f.parts[0] in ['src','public'] or f.parent==Path('.') and f.suffix in ['.js','.json','.ts']): z.write(f)
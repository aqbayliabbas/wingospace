from pathlib import Path
p=Path('src/routes/index.tsx')
s=p.read_text('utf8').replace('Play, Check','Play, Pause, Check').replace('function Index()',Path('vsl.txt').read_text('utf8')+'\n\nfunction Index()')
s='\n'.join(l for l in s.split('\n') if not any(t in l for t in ['const [video,','const dialog =','gsap.to(".book"']))
s=s.replace('return <div className="studio"','return <span className="studio"')
i=s.index('function Cover()')
j=s.index('const scenes')
s=s[:i]+s[i:j].replace('<div ','<span ').replace('</div>','</span>')+s[j:]
s=s[:s.index('          <div className="intro">')]+'''          <div className="intro">
            <div className="eyebrow"><span/> Guide en arabe · 90 jours</div>
            <h1>Crée ton portfolio <em>avant ton premier client.</em></h1>
            <p>Découvre comment passer d’un brief fictif à ta première prise de contact, même pendant tes études.</p>
          </div>
          <SalesLetter/>
          <div className="heroActions">
            <Cta href={whatsappLink("Bonjour Louenes, je souhaite commander le guide WingoFlow à 2 500 DA.")}>Commander sur WhatsApp · 2 500 DA</Cta>
            <a href="#formation">Découvrir le programme ↓</a>
          </div>
        </div>
'''+s[s.index('      </section>',s.index('<dialog')):]
p.write_text(s,'utf8')
exec(Path('pack.py').read_text().split("with zipfile.ZipFile")[0].split("p=Path")[0])
exec("with zipfile.ZipFile"+Path('pack.py').read_text().split("with zipfile.ZipFile")[1])
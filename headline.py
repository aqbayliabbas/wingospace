from pathlib import Path
import zipfile
p=Path("src/routes/index.tsx")
s=p.read_text("utf8")
i=s.index("<h1>")
j=s.index("</p>",i)
s=s[:i]+"""<h1>Apprends le design. <em>Décroche ta première mission.</em></h1>
            <p>En 90 jours, crée ton premier projet sur Canva, publie-le sur Behance et contacte des clients potentiels avec les modèles de messages du guide.</p>"""+s[j+4:]
p.write_text(s,"utf8")
with zipfile.ZipFile("WingoFlow.zip") as z: files=z.namelist()
with zipfile.ZipFile("WingoFlow.zip","w",8) as z:
 for f in files:z.write(f)
print(len(files))


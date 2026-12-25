from pathlib import Path
p=Path('src/routes/index.tsx')
s=Path('../src/routes/index.tsx').read_text('utf8')
s='''import { motion, MotionConfig, AnimatePresence } from "framer-motion";
import { gsap } from "gsap";
import { ArrowUpRight, Play, Check as CheckIcon, Menu, X, Plus } from "lucide-react";
'''+s
s=s[:s.index('function Index()')]+Path('hero.txt').read_text('utf8')+s[s.index('      <section id="formation"'):]
s=s.replace('    <a href={href} className=', '    <motion.a whileHover={{y:-3}} whileTap={{scale:.97}} href={href} className="wfPrimary" data-old=')
i=s.index(' data-old=')
s=s[:i]+'''>
      {children} <ArrowUpRight size={18}/>
    </motion.a>
  );
}

function Check() {
  return <CheckIcon className="tick" size={17}/>;
}

'''+s[s.index('function Cover()'):]
s=s.replace('    </div>\n  );\n}\n\nfunction Plan','    </div></MotionConfig>\n  );\n}\n\nfunction Plan')
s=s.replace('<div key={f.tag}', '<motion.div classNamePlaceholder initial={{y:24}} whileInView={{y:0}} viewport={{once:true,amount:.15}} transition={{duration:.55,ease:"easeOut"}} key={f.tag}').replace('classNamePlaceholder ','')
s=s.replace('            </div>\n          ))}\n        </div>\n        <div className="mt-20','            </motion.div>\n          ))}\n        </div>\n        <div className="mt-20')
s=s.replace('{f.tag}</p>','<span className="stepNo">0{i+1}</span>{f.tag}</p>')
s=s.replace('<button onClick={() => setOpen','<button aria-expanded={open===i} aria-controls={`answer-${i}`} onClick={() => setOpen')
i=s.index('{q}<span')
j=s.index('            </div>',i)
s=s[:i]+'''{q}<motion.span animate={{rotate:open===i?45:0}}><Plus size={20}/></motion.span>
              </button>
              <div id={`answer-${i}`}><AnimatePresence initial={false}>{open===i && <motion.div style={{overflow:"hidden"}} initial={{height:0,opacity:0}} animate={{height:"auto",opacity:1}} exit={{height:0,opacity:0}} transition={{duration:.24}}><p className="px-5 pb-5 text-muted-foreground">{a}</p></motion.div>}</AnimatePresence></div>
'''+s[j:]
s=s.replace('>Commander le guide</Cta>', '>Commander sur WhatsApp</Cta>').replace('Trois façons <span className="text-brand">d\'avancer avec WingoFlow</span>','Choisis ton <em>accompagnement</em>').replace('De tes premiers visuels à tes premières missions','De tes premiers visuels à tes <em>premières missions</em>').replace('>Moi, c\'est Louenes ABBAS<','>Moi, c’est <em>Louenes Abbas</em><')
s=s.replace('className="mt-14 grid gap-3','className="summary mt-14 grid gap-3').replace('className="mt-12 grid grid-cols-1','className="pricing mt-12 grid grid-cols-1')
s=s.replace('className="mt-6 text-sm text-muted-foreground">Design graphique','className="mt-6 text-sm text-muted-foreground">Design graphique')
p.write_text(s,'utf8')
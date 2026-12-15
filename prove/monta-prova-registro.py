"""Monta la pagina di prova: la pagina vera + il finto alimentatore + lo scenario.
Uso:  python3 monta-prova.py ../kiprim-telecomando-v5.html /tmp/prova.html
Poi:  google-chrome --headless --no-sandbox --disable-gpu --user-data-dir=/tmp/profilo-prova \
        --virtual-time-budget=150000 --dump-dom file:///tmp/prova.html | grep -A40 'id="RISULTATI"'
"""
import sys, os
qui = os.path.dirname(os.path.abspath(__file__))
pagina = open(sys.argv[1], encoding='utf-8').read()
finto = open(os.path.join(qui, 'finto-alimentatore.js'), encoding='utf-8').read()
scenario = open(os.path.join(qui, 'scenario-registro.js'), encoding='utf-8').read()
gancio = """
window.addEventListener('error', e => { const d=document.createElement('pre'); d.className='ERRPAGINA'; d.textContent='ERRPAGINA: '+e.message+' @'+e.lineno; document.documentElement.appendChild(d); });
window.addEventListener('unhandledrejection', e => { const d=document.createElement('pre'); d.className='ERRPAGINA'; d.textContent='ERRPAGINA(promise): '+(e.reason&&e.reason.message||e.reason); document.documentElement.appendChild(d); });
window.__trasportoDiProva = () => { const f = new FintoAlimentatore({ohm:20, v:5, i:0.5, acceso:false}); f.apri = () => Promise.resolve(); window.__finto = f; return f; };
"""
i = pagina.index('<script>')
pagina = pagina[:i] + '<script>\n' + finto + gancio + '</script>\n' + pagina[i:]
j = pagina.rindex('</body>') if '</body>' in pagina else len(pagina)
pagina = pagina[:j] + '<script>\n' + scenario + '</script>\n' + pagina[j:]
open(sys.argv[2], 'w', encoding='utf-8').write(pagina)
print('pagina di prova scritta in', sys.argv[2])

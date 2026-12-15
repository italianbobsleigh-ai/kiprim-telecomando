"""Monta la prova della via USB: pagina vera + finto alimentatore + finto chip CH340 + scenario.
Uso:  python3 monta-prova-usb.py ../kiprim-telecomando-v6.html /tmp/prova-usb.html
Poi Chrome headless come in monta-prova.py e si legge <pre id="RISULTATI">.
"""
import sys, os
qui = os.path.dirname(os.path.abspath(__file__))
leggi = lambda n: open(os.path.join(qui, n), encoding='utf-8').read()
pagina = open(sys.argv[1], encoding='utf-8').read()
gancio = """
window.addEventListener('error', e => { const d=document.createElement('pre'); d.className='ERRPAGINA'; d.textContent='ERRPAGINA: '+e.message+' @'+e.lineno; document.documentElement.appendChild(d); });
window.addEventListener('unhandledrejection', e => { const d=document.createElement('pre'); d.className='ERRPAGINA'; d.textContent='ERRPAGINA(promise): '+(e.reason&&e.reason.message||e.reason); document.documentElement.appendChild(d); });
"""
i = pagina.index('<script>')
pagina = pagina[:i] + '<script>\n' + leggi('finto-alimentatore.js') + leggi('finto-usb.js') + gancio + '</script>\n' + pagina[i:]
j = pagina.rindex('</body>') if '</body>' in pagina else len(pagina)
pagina = pagina[:j] + '<script>\n' + leggi('scenario-usb.js') + '</script>\n' + pagina[j:]
open(sys.argv[2], 'w', encoding='utf-8').write(pagina)
print('pagina di prova scritta in', sys.argv[2])

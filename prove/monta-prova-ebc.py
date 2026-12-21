"""Monta la prova dell'EBC: pagina vera + finto Kiprim + finto EBC-A20, ognuno col suo finto chip CH340.
Uso:  python3 monta-prova-ebc.py ../kiprim-telecomando.html /tmp/prova-ebc.html
Poi:  node esegui-prova.js /tmp/prova-ebc.html
"""
import sys, os
qui = os.path.dirname(os.path.abspath(__file__))
leggi = lambda n: open(os.path.join(qui, n), encoding='utf-8').read()
pagina = open(sys.argv[1], encoding='utf-8').read()
gancio = """
window.addEventListener('error', e => { const d=document.createElement('pre'); d.className='ERRPAGINA'; d.textContent='ERRPAGINA: '+e.message+' @'+e.lineno; document.documentElement.appendChild(d); });
window.addEventListener('unhandledrejection', e => { const d=document.createElement('pre'); d.className='ERRPAGINA'; d.textContent='ERRPAGINA(promise): '+(e.reason&&e.reason.message||e.reason); document.documentElement.appendChild(d); });
"""
# il finto EBC usa il linguaggio vero (EBC.cod240, EBC.somma): lo prendo dalla parte "pura" di ebc.js
import re
lingua = pagina[pagina.index('const EBC = {'):pagina.index('/* ---------------- da qui in giù')]   # la parte "pura" di ebc.js, presa dalla pagina stessa
ebc = re.sub(r'\bLettoreEbc\b', 'LettoreEbcP', re.sub(r'\bEBC\b', 'EBCP', lingua))
i = pagina.index('<script>')
pagina = pagina[:i] + '<script>\n' + ebc + leggi('finto-alimentatore.js') + leggi('finto-usb.js') + leggi('finto-ebc.js') + gancio + '</script>\n' + pagina[i:]
j = pagina.rindex('</body>')
pagina = pagina[:j] + '<script>\n' + leggi('scenario-ebc.js') + '</script>\n' + pagina[j:]
open(sys.argv[2], 'w', encoding='utf-8').write(pagina)
print('pagina di prova scritta in', sys.argv[2])

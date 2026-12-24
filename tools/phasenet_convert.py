"""Converte i pesi di PhaseNet (SeisBench, versione "instance" 2) nel formato letto da rilevatore.js.

Uso:  python tools/phasenet_convert.py instance.pt.v2 lib/phasenet-instance-2/pesi.bin
Pesi: https://seisbench.gfz.de/mirror/models/v3/phasenet/instance.pt.v2
Serve solo numpy. Il file viene letto senza eseguire codice: sono ammessi soltanto tensori.
La normalizzazione (batch norm) viene assorbita nei pesi; i numeri sono salvati a 16 bit.
"""
import collections, pickle, sys, zipfile
import numpy as np

TIPI = {'FloatStorage': np.float32, 'LongStorage': np.int64}

def leggi(percorso):
    z = zipfile.ZipFile(percorso)
    pkl = next(n for n in z.namelist() if n.endswith('data.pkl'))
    base = pkl[:-len('data.pkl')]
    class U(pickle.Unpickler):
        def find_class(self, m, n):
            if (m, n) == ('collections', 'OrderedDict'): return collections.OrderedDict
            if (m, n) == ('torch._utils', '_rebuild_tensor_v2'):
                return lambda st, off, size, *a: st[off:off + int(np.prod(size))].reshape(size)
            if m == 'torch' and n in TIPI: return type(n, (), {'tipo': TIPI[n]})
            raise pickle.UnpicklingError(f'non ammesso: {m}.{n}')
        def persistent_load(self, p): return np.frombuffer(z.read(f'{base}data/{p[2]}'), p[1].tipo)
    return U(z.open(pkl)).load()

def main(origine, destinazione):
    sd = leggi(origine); pezzi = []
    def conv(nome, bn=None, asse=0):
        w = sd[nome + '.weight'].astype(np.float64)
        b = sd[nome + '.bias'].astype(np.float64) if nome + '.bias' in sd else np.zeros(w.shape[asse])
        if bn:
            k = sd[bn + '.weight'] / np.sqrt(sd[bn + '.running_var'].astype(np.float64) + 1e-3)
            w = w * k.reshape([-1 if i == asse else 1 for i in range(3)])
            b = (b - sd[bn + '.running_mean']) * k + sd[bn + '.bias']
        pezzi.extend([w.ravel(), b])
    conv('inc', 'in_bn')
    for i in range(5):
        conv(f'down_branch.{i}.0', f'down_branch.{i}.1')
        if i < 4: conv(f'down_branch.{i}.2', f'down_branch.{i}.3')
    for i in range(4):
        conv(f'up_branch.{i}.0', f'up_branch.{i}.1', asse=1)
        conv(f'up_branch.{i}.2', f'up_branch.{i}.3')
    conv('out')
    a = np.concatenate(pezzi).astype('<f2')
    assert np.isfinite(a).all()
    a.tofile(destinazione); print(a.size, 'numeri,', a.nbytes, 'byte')

if __name__ == '__main__': main(*sys.argv[1:3])

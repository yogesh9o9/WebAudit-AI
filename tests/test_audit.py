import unittest
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'public'/'engine'))
from audit import analyze, central_copy

def document():
    return dict(paras=[],title="Cedar Wood Furniture", description="Beautifully handmade tables, chairs and cabinets with nationwide delivery.", heading="Tables", h1=1,lang="en",viewport="width=device-width,initial-scale=1",canonical="https://example.com/",socialImage="/img",socialTitle="Title", robots="",anchors=0,broken=0,main=1,skips=0,images=0,examples=[],missing=0,unsized=0,charset=True,bytes=1024,scripts=0,css=1,blocking=0,first=150,redirects=0)

class TestScoring(unittest.TestCase):
    def test_clean(self):
        r=analyze(document())
        self.assertEqual(r['groups'],[100]*4)
        self.assertEqual(r['score'],100)
        self.assertFalse(any('Image alternatives'==c['name'] for c in r['checks']))

    def test_issues(self):
        d=document()
        d.update(viewport='width=device-width,maximum-scale=1',images=4,missing=2,robots='noindex,follow',first=1500)
        r=analyze(d)
        self.assertEqual({c['name'] for c in r['checks'] if not c['ok']},{'Pinch zoom','Image alternatives','Indexing preference','First response'})
        self.assertTrue(all(0<v<100 for v in r['groups']))

    def test_minimal(self):
        d=document()
        d.update(title='',description='',viewport='',anchors=2,broken=1)
        r=analyze(d)
        self.assertEqual(r['groups'][2],0)
        self.assertEqual(r['summary'],'')

    def test_extractive(self):
        p=['Solid oak tables are available with walnut finishes.','Our oak tables are custom made from local oak.','Order tables and seats made from oak and steel.']
        excerpt, words=central_copy(p)
        self.assertIn(excerpt,p)
        self.assertIn('tables',words)

if __name__=='__main__':
    unittest.main()


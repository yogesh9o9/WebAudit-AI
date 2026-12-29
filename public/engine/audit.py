"""Website quality scoring and extractive NLP. Compatible with CPython and MicroPython."""
import json

STOP = set("the this with your and that for from our have are you they more how can will other about what not new was all which has into their make when here who may its but any use also them than".split())


def terms(sentence):
    normalized = ''.join(c if c.isalpha() else ' ' for c in sentence.lower())
    return set(w for w in normalized.split() if len(w) > 2 and w not in STOP)


def central_copy(paragraphs):
    # TextRank over sentence similarity with normalized word overlap and uniform restarts.
    sentences = []
    for para in paragraphs:
        for raw in para.replace('! ', '!|').replace('? ', '?|').replace('. ', '.|').split('|'):
            s = raw.strip()
            if 35 <= len(s) <= 300 and s not in sentences and terms(s):
                sentences.append(s)
            if len(sentences) == 40:
                break
        if len(sentences) == 40:
            break
    if not sentences:
        return '', []
    docs = [terms(s) for s in sentences]
    n = len(docs)
    weights = []
    for i, a in enumerate(docs):
        row = [len(a & b) / (len(a) * len(b)) ** 0.5 if i != j else 0 for j,b in enumerate(docs)]
        total = sum(row)
        weights.append([w / total if total else 1 / n for w in row])
    rank = [1/n] * n
    for _ in range(12):
        rank = [0.15 / n + 0.85 * sum(rank[j] * weights[j][i] for j in range(n)) for i in range(n)]
    scores = {}
    for i, words in enumerate(docs):
        for word in words:
            scores[word] = scores.get(word, 0) + rank[i]
    keys = sorted(scores, key=lambda k: (-scores[k], k))[:5]
    return sentences[rank.index(max(rank))], keys


def analyze(d):
    checks = []
    def add(cat, label, ok, finding, fix, importance=1):
        checks.append(dict(cat=cat, name=label, ok=bool(ok), evidence=str(finding), fix=fix, weight=importance))
    summary, keywords = central_copy(d['paras'])
    title = d['title']
    desc = d['description']
    vp = d['viewport']
    add(0, 'Document title', title, title or 'Missing or blank title', 'Describe this page in a unique HTML title element.', 3)
    if title:
        add(0,'Title length', 15 <= len(title) <= 65, '%d characters' % len(title), 'Aim for a concise title of roughly 15–65 characters. Put the topic first.')
    add(0, 'Search description', desc, desc or 'No meta description found', 'Write an accurate summary in a meta description. Review the suggested excerpt in the content analysis.', 2)
    if desc:
        add(0,'Description length', 60 <= len(desc) <= 165, '%d characters' % len(desc), 'Use roughly 60–165 characters to convey the page’s value.')
    add(0,'Primary heading',d['h1']==1 and d['heading'], '%d H1 elements. %s' % (d['h1'],d['heading']), 'Use one clear, visible H1 describing the primary topic.',2)
    add(0,'Canonical link',d['canonical'],d['canonical'] or 'No usable canonical URL', 'Point a canonical link to the preferred public URL for this page.')
    add(0,'Indexing preference', not any(x in d['robots'].replace(',', ' ').split() for x in ['noindex','none']),d['robots'].strip() or 'No limiting robots meta directive detected','If this page should appear in search results, review the noindex directive.',3)
    add(0,'Social preview',d['socialTitle'] and d['socialImage'], 'Open Graph title and image found' if d['socialTitle'] and d['socialImage'] else 'Missing '+', '.join([label for label in ['socialTitle','socialImage'] if not d[label]]), 'Set og:title and og:image to control sharing previews.')
    if d['anchors']:
        add(0,'On-page links',not d['broken'],'%d of %d unique fragments have no HTML target' % (d['broken'],d['anchors']), 'Match fragment links to element IDs. Check client-side routing before editing.')
    add(1,'Document language',d['lang'],d['lang'] or 'No language declared','Set the lang attribute on the root html element to the page language.',2)
    add(1,'Main landmark',d['main']==1,'%d main landmarks' % d['main'],'Wrap the primary content in a single main element.',2)
    if d['images']:
        add(1,'Image alternatives',not d['missing'],'%d of %d images lack alt attributes. %s' % (d['missing'],d['images'],', '.join(d['examples'])), 'Add descriptive alt text to meaningful images and an empty alt to decorative ones.',3)
    add(1,'Heading order',not d['skips'],'%d heading level jumps' % d['skips'], 'Nest headings by level without skipping a level.')
    add(1,'Text encoding',d['charset'],'Declared' if d['charset'] else 'No charset declared','Specify UTF-8 in the response or early in the document head.')
    add(2,'Viewport declaration',vp,vp or 'Missing viewport meta tag','Add a viewport meta tag with width=device-width, initial-scale=1.',3)
    if vp:
        add(2,'Device width','width=device-width' in vp, vp, 'Use width=device-width to let mobile layouts use the screen width.',2)
        zoom = True
        for rule in vp.replace(';',',').split(','):
            if rule in ['user-scalable=no','user-scalable=0']:
                zoom = False
            if rule.startswith('maximum-scale='):
                try:
                    if float(rule.split('=')[1]) < 2:
                        zoom = False
                except ValueError:
                    pass
        add(2,'Pinch zoom',zoom,'No restrictive zoom directive detected' if zoom else 'Zoom appears restricted','Allow visitors to zoom to at least 200 percent.',3)
    if d['images']:
        add(2,'Reserved image space',not d['unsized'],'%d of %d images lack width or height attributes' % (d['unsized'],d['images']), 'Set intrinsic width and height or verify that CSS aspect-ratio already reserves the space.',2)
    add(3,'First response',d['first']<=800,'%d ms to response headers including redirects' % d['first'],'Review caching, redirects and server processing. Recheck at different times.',2)
    add(3,'HTML weight',d['bytes']<=200000,'%d bytes of decoded HTML' % d['bytes'],'Remove unused markup and reduce large inline data payloads.',2)
    add(3,'Redirect chain',d['redirects']<=1,'%d redirects' % d['redirects'],'Update links to point directly to the final address.')
    add(3,'External scripts',d['scripts']<=12,'%d script files referenced' % d['scripts'],'Review third-party scripts and load less important features on demand.')
    add(3,'Parser blocking',not d['blocking'],'%d external scripts without defer, async or module' % d['blocking'],'Defer non-critical scripts after checking execution order.',2)
    add(3,'Stylesheet requests',d['css']<=6,'%d stylesheet links' % d['css'],'Remove unused styles and consolidate small shared stylesheets.')
    def score(group):
        total = sum(c['weight'] for c in group)
        return int(0.5 + 100 * sum(c['weight'] for c in group if c['ok']) / total)
    return dict(checks=checks, score=score(checks), groups=[score([c for c in checks if c['cat']==i]) for i in range(4)], summary=summary, keywords=keywords)


def run(raw):
    return json.dumps(analyze(json.loads(raw)))


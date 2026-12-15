# -*- coding: utf-8 -*-
# 區域題庫產生器的共用部分：結構與數值只寫一次（META），兩種語言只差文字，確保雙語一致。
# 用法見 scripts/zone3-seed.py。重跑會先移除該區既有案件再寫入。
import io, json

LANGS = ('zh-TW', 'en')


def build_case(zone, m, t, src, pub_key, accessed):
    c = {
        'id': m['id'], 'zone': zone, 'level': m['level'], 'title': t['title'], 'summary': t['summary'],
        'scamType': m['scamType'], 'channel': m['channel'],
        'origin': {'countries': m['countries'], 'period': m['period'], 'note': t['note']},
        'sources': [{'publisher': src[k][pub_key], 'reference': src[k]['ref'], 'url': src[k]['url'],
                     'kind': src[k]['kind'], 'verified': True, 'accessed': accessed} for k in m['sources']],
        'tactics': m['tactics'],
        'villain': {'tier': m['tier'], 'alias': t['alias']},
        'patience': m['patience'],
        'message': {'senderLabel': t['sender'], 'segments': []},
        'tells': [], 'bait': {'recommendedPersona': m['rec'], 'rounds': []}, 'clues': [],
    }
    for sid, tell in m['segs']:
        seg = {'id': sid, 'text': t['seg'][sid]}
        if tell:
            seg['tellId'] = tell
        c['message']['segments'].append(seg)
    for tid, cat in m['tells']:
        label, expl = t['tell'][tid]
        c['tells'].append({'id': tid, 'category': cat, 'label': label, 'explanation': expl})
    for rid, clue, reps in m['rounds']:
        scammer, texts = t['round'][rid]
        r = {'id': rid, 'scammer': scammer}
        if clue:
            r['revealsClueId'] = clue
        r['replies'] = [{'id': yid, 'persona': p, 'text': texts[yid][0], 'stall': st, 'reaction': texts[yid][1]}
                        for yid, p, st in reps]
        c['bait']['rounds'].append(r)
    for cid, typ in m['clues']:
        c['clues'].append({'id': cid, 'type': typ, 'label': t['clue'][cid]})
    c['debrief'] = {'owlSummary': t['owl'], 'lesson': t['lesson'], 'whatToDo': t['todo']}
    return c


def write_zone(zone, src, meta, texts, channels, accessed):
    """texts / channels: {'zh-TW': ..., 'en': ...}；channels 的值是該語言要加入的檢舉管道清單。"""
    for lang in LANGS:
        p = 'content/%s.json' % lang
        d = json.load(io.open(p, encoding='utf-8'))
        d['cases'] = [c for c in d['cases'] if c['zone'] != zone]
        for m in meta:
            c = build_case(zone, m, texts[lang][m['id']], src, 'zh' if lang == 'zh-TW' else 'en', accessed)
            c['safetyNotice'] = d['defaultSafetyNotice']
            c['compliance'] = {'deidentified': True, 'paraphrased': True, 'noOperationalDetail': True}
            d['cases'].append(c)
        added = {ch['country'] for ch in channels[lang]}
        d['reportChannels'] = [ch for ch in d['reportChannels'] if ch['country'] not in added] + channels[lang]
        io.open(p, 'w', encoding='utf-8', newline='\n').write(json.dumps(d, ensure_ascii=False, indent=2) + '\n')
    print('ok', zone, len(meta), 'cases')

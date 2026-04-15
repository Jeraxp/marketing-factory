import json

with open('typebot-export-acelerapromarketing.json','r',encoding='utf-8') as f:
    d=json.load(f)

groups={g['id']:g for g in d['groups']}
title={g['id']:g.get('title') for g in d['groups']}
blocks={b['id']:(g['id'],b) for g in d['groups'] for b in g.get('blocks',[])}

print('EDGE MAP:')
for e in d['edges']:
    fr=e.get('from',{})
    to=e.get('to',{})
    if 'eventId' in fr:
        frs='event:'+fr['eventId']
    else:
        b=fr.get('blockId')
        it=fr.get('itemId')
        if b in blocks:
            gid,bobj=blocks[b]
            frs=f"{title[gid]}::{bobj.get('type')}[{b}]" + (f" item={it}" if it else '')
        else:
            frs=f"MISSING_BLOCK[{b}]" + (f" item={it}" if it else '')
    if 'groupId' in to:
        tg=to['groupId']
        ttitle=title.get(tg,'MISSING_GROUP')
        tb=to.get('blockId')
        if tb:
            tos=f"{ttitle}::block[{tb}]"
        else:
            tos=f"{ttitle}"
    else:
        tos=str(to)
    print('-',e['id'],'|',frs,'->',tos)

import json

with open('typebot-export-acelerapromarketing.json','r',encoding='utf-8') as f:
    d=json.load(f)

var_by_id={v['id']:v['name'] for v in d.get('variables',[])}
print('variables:')
for v in d.get('variables',[]):
    print('-',v['name'],v['id'])

print('\nblocks with variableId:')
for g in d['groups']:
    for b in g.get('blocks',[]):
        opts=b.get('options') or {}
        vid=opts.get('variableId')
        if vid:
            print(f"{g.get('title')} :: {b.get('type')} -> {var_by_id.get(vid,vid)}")

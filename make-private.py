#!/usr/bin/env python3
"""rop2stl -> private (Vilda 26.10. 9:16)"""
import glob, json, re, urllib.request

# token z managed PAT hosts.yml
path = glob.glob('/home/vildadmin/.openclaw/credentials/github/agents/*/*/hosts.yml')
assert path, "hosts.yml nenalezen"
token = None
for line in open(path[0]):
    m = re.search(r'oauth_token:\s*(\S+)', line)
    if m:
        token = m.group(1).strip()
        break
assert token, "token nenalezen"

req = urllib.request.Request(
    'https://api.github.com/repos/Vilda007/rop2stl',
    data=json.dumps({'private': True}).encode(),
    headers={'Authorization': 'token ' + token, 'Accept': 'application/vnd.github+json'},
    method='PATCH',
)
resp = json.loads(urllib.request.urlopen(req, timeout=30).read())
print('private:', resp.get('private'), '| full_name:', resp.get('full_name'), '| url:', resp.get('html_url'))
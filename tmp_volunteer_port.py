from pathlib import Path
import re

text = Path('others/volunteers.html').read_text(encoding='utf-8')
style_match = re.search(r'<style>(.*?)</style>', text, re.S)
body_match = re.search(r'<body>(.*?)</body>', text, re.S)
script_match = re.search(r'<script>(.*?)</script>\s*</body>', text, re.S)
if not style_match or not body_match or not script_match:
    raise ValueError('Could not parse volunteers.html')
style = style_match.group(1).strip()
body = body_match.group(1).strip()
script = script_match.group(1).strip()

# map ids with vh- prefix
ids = re.findall(r'id="([^\"]+)"', body)
unique_ids = []
for idv in ids:
    if idv not in unique_ids:
        unique_ids.append(idv)
mapping = {old: 'vh-' + old for old in unique_ids}

for old, new in sorted(mapping.items(), key=lambda x: -len(x[0])):
    body = body.replace(f'id="{old}"', f'id="{new}"')
    body = body.replace(f'#{old}', f'#{new}')
    script = script.replace(f"'{old}'", f"'{new}'")
    script = script.replace(f'"{old}"', f'"{new}"')

# Replace inline event handlers
body = body.replace('onclick="switchRole(', 'onclick="VolunteerHub.switchRole(event, ')
body = body.replace('onclick="switchModule(', 'onclick="VolunteerHub.switchModule(event, ')
body = body.replace('onclick="openModal(', 'onclick="VolunteerHub.openModal(event, ')
body = body.replace('onclick="closeModal(', 'onclick="VolunteerHub.closeModal(event, ')
body = body.replace('onclick="switchTab(', 'onclick="VolunteerHub.switchTab(event, ')

# Convert script into scoped VolunteerHub object
script = script.replace('let currentChart = null;', 'currentChart: null,')
script = script.replace("let currentRole = 'volunteer';", "currentRole: 'volunteer',")
script = re.sub(r'function switchRole\(([^)]*)\)', r'switchRole(event, \1)', script)
script = re.sub(r'function switchModule\(([^)]*)\)', r'switchModule(event, \1)', script)
script = re.sub(r'function openModal\(([^)]*)\)', r'openModal(event, \1)', script)
script = re.sub(r'function closeModal\(([^)]*)\)', r'closeModal(event, \1)', script)
script = script.replace('document.querySelectorAll(\'.role-btn\')', 'this.root.querySelectorAll(\'.role-btn\')')
script = script.replace('document.querySelectorAll(".role-btn")', 'this.root.querySelectorAll(\'.role-btn\')')
script = script.replace('document.querySelectorAll(\'.modal\')', 'this.root.querySelectorAll(\'.modal\')')
script = script.replace('document.querySelectorAll(".modal")', 'this.root.querySelectorAll(\'.modal\')')
script = script.replace('document.querySelectorAll(\'.nav-item\')', 'this.root.querySelectorAll(\'.nav-item\')')
script = script.replace('document.querySelectorAll(".nav-item")', 'this.root.querySelectorAll(\'.nav-item\')')
script = script.replace('document.querySelectorAll(\'.dashboard\')', 'this.root.querySelectorAll(\'.dashboard\')')
script = script.replace('document.querySelectorAll(".dashboard")', 'this.root.querySelectorAll(\'.dashboard\')')
script = script.replace('document.getElementById(', 'this.root.querySelector(')

# Replace internal calls with this. and root scoping
script = script.replace('switchModule(\'dashboard\')', 'this.switchModule(null, \'dashboard\')')
script = script.replace('switchModule(\'sponsorDashboard\')', 'this.switchModule(null, \'sponsorDashboard\')')
script = script.replace('switchModule(\'impact\')', 'this.switchModule(null, \'impact\')')
script = script.replace('openModal(\'notifications\')', 'this.openModal(event, \'notifications\')')
script = script.replace('openModal(\'profile\')', 'this.openModal(event, \'profile\')')
script = script.replace('openModal(\'editProfile\')', 'this.openModal(event, \'editProfile\')')
script = script.replace('openModal(\'addOpportunity\')', 'this.openModal(event, \'addOpportunity\')')
script = script.replace('openModal(\'registerOpportunity\')', 'this.openModal(event, \'registerOpportunity\')')
script = script.replace('openModal(\'joinTeam\')', 'this.openModal(event, \'joinTeam\')')
script = script.replace('openModal(\'sendMessage\')', 'this.openModal(event, \'sendMessage\')')
script = script.replace('openModal(\'confirmSponsorship\')', 'this.openModal(event, \'confirmSponsorship\')')
script = script.replace('closeModal(\'confirmSponsorship\')', 'this.closeModal(event, \'confirmSponsorship\')')
script = script.replace('switchTab(', 'this.switchTab(event, ')

# Replace any document.querySelectorAll and document.querySelector usages
script = re.sub(r'document\.querySelectorAll\(([^)]+)\)', r'this.root.querySelectorAll(\1)', script)
script = re.sub(r'document\.querySelector\(([^)]+)\)', r'this.root.querySelector(\1)', script)

# Ensure event safety
script = script.replace('event.target', 'event?.target')

# Add root assignment and init method
script_body = 'root: null,\n  currentChart: null,\n  currentRole: \'volunteer\',\n  init() {\n    this.root = document.getElementById(\'vh-volunteer-hub-app\');\n    if (!this.root) return;\n    this.switchModule(null, \'dashboard\');\n    this.root.querySelectorAll(\'.modal\').forEach(modal => {\n      modal.addEventListener(\'click\', e => { if (e.target === modal) this.closeModal(null, modal.id); });\n    });\n  },\n'

script = script_body + script + '\n};\n\nVolunteerHub.init();\n'
script = 'const VolunteerHub = {\n  ' + script

# Scope CSS selectors
scoped_lines = []
inside_at = False
for line in style.splitlines():
    stripped = line.strip()
    if not stripped:
        scoped_lines.append(line)
        continue
    if stripped.startswith('@'):
        scoped_lines.append(line)
        if '{' in line and not line.endswith('}'):
            inside_at = True
        continue
    if inside_at:
        scoped_lines.append(line)
        if '}' in line:
            inside_at = False
        continue
    if '{' in line:
        sel, rest = line.split('{', 1)
        sel = sel.strip()
        if sel == '*':
            new_sel = '#vh-volunteer-hub-app *'
        elif sel.startswith('#vh-volunteer-hub-app'):
            new_sel = sel
        elif sel.startswith('body'):
            new_sel = '#vh-volunteer-hub-app' + sel[4:]
        else:
            parts = [p.strip() for p in sel.split(',')]
            new_sel = ', '.join('#vh-volunteer-hub-app ' + p if not p.startswith('#vh-volunteer-hub-app') else p for p in parts)
        scoped_lines.append(new_sel + ' {' + rest)
    else:
        scoped_lines.append(line)
scoped_style = '\n'.join(scoped_lines)

out_path = Path('tmp_volunteer_app_snippet.txt')
out_path.write_text('===CSS===\n' + scoped_style + '\n===BODY===\n' + '<div id=\"vh-volunteer-hub-app\">\n' + body + '\n</div>\n===SCRIPT===\n' + script, encoding='utf-8')
print('DONE')

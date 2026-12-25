"""Creates <dir>/ios for a web game: a copy of Halve's WKWebView shell, renamed.
Usage: python3 tools/mkshell.py <dir> <XcodeName> <bundle-suffix>
       e.g. python3 tools/mkshell.py hole Hollow hollow  ->  com.worldwork.hollow
The icon is left as Halve's: replace ios/<Name>/Assets.xcassets/AppIcon.appiconset/icon-1024.png
(1024x1024 PNG, no alpha). Then run <dir>/ios/sync-web.sh."""
import os, shutil, sys
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
g, name, bid = sys.argv[1:4]
src, dst = f'{root}/halve/ios', f'{root}/{g}/ios'
if os.path.exists(dst): sys.exit(f'{dst} exists')
shutil.copytree(src, dst)
os.rename(f'{dst}/Halve', f'{dst}/{name}')
os.rename(f'{dst}/Halve.xcodeproj', f'{dst}/{name}.xcodeproj')
sch = f'{dst}/{name}.xcodeproj/xcshareddata/xcschemes'
os.rename(f'{sch}/Halve.xcscheme', f'{sch}/{name}.xcscheme')
shutil.rmtree(f'{dst}/{name}/web', ignore_errors=True)
for dp, _, fs in os.walk(dst):
    for f in fs:
        p = os.path.join(dp, f)
        if f.endswith(('.swift', '.plist', '.pbxproj', '.xcscheme', '.sh', '.md', '.xcworkspacedata')):
            s = open(p).read()
            s = s.replace('com.worldwork.halve', f'com.worldwork.{bid}').replace('Halve', name).replace('halve/', f'{g}/').replace('halve', g)
            open(p, 'w').write(s)
os.system(f'bash {dst}/sync-web.sh >/dev/null')
print('created', dst)

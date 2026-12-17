"""Create a clean source import bundle for WeChat DevTools."""
from pathlib import Path
import json
import zipfile

ROOT = Path(__file__).resolve().parent.parent
DEST = ROOT / 'artifacts' / '偏爱来信-微信导入包.zip'
PREFIX = Path('偏爱来信')

def include(path):
    return (
        path.is_file()
        and not any(part in {'.git', 'node_modules', '__pycache__'} for part in path.parts)
        and path.name != '.DS_Store'
        and not path.name.startswith('.env')
        and path.suffix not in {'.pem', '.key'}
    )

DEST.parent.mkdir(exist_ok=True)
with zipfile.ZipFile(DEST, 'w', compression=zipfile.ZIP_DEFLATED) as archive:
    for folder in ('miniprogram', 'cloudfunctions'):
        for source in sorted((ROOT / folder).rglob('*')):
            if include(source):
                archive.write(source, str(PREFIX / source.relative_to(ROOT)))
    archive.write(ROOT / 'project.config.json', str(PREFIX / 'project.config.json'))
    for filename in ('微信扫码预览起步.md', '微信双人模式配置.md'):
        archive.write(ROOT / 'docs' / filename, str(PREFIX / filename))
    archive.writestr(str(PREFIX / '开始阅读.txt'), '先阅读「微信扫码预览起步.md」。\n导入项目时选择包含 project.config.json 的这个文件夹。\n')

with zipfile.ZipFile(DEST) as archive:
    assert archive.testzip() is None, 'ZIP integrity check failed'
    project = json.loads(archive.read(str(PREFIX / 'project.config.json')))
    assert project['miniprogramRoot'] == 'miniprogram/'
    assert project['appid'].startswith('wx') and len(project['appid']) == 18, 'A real AppID is required'
    assert str(PREFIX / 'miniprogram/pages/index/index.wxml') in archive.namelist()
    assert str(PREFIX / 'miniprogram/app.js') in archive.namelist()
    print(f'Created {DEST.name}: {len(archive.namelist())} files, {DEST.stat().st_size:,} bytes')
    print(f"ZIP integrity, project root, AppID {project['appid']} and entry files verified.")

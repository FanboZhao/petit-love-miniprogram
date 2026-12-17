from pathlib import Path
import shutil

root = Path(__file__).resolve().parent.parent
shutil.copyfile(root / 'miniprogram/lib/core.js', root / 'cloudfunctions/loveApi/core.js')
print('Shared core synced to loveApi.')

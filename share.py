"""Create deterministic, standalone offline game packages. Run through npm run share."""
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
from tempfile import TemporaryDirectory
import json, sys
if hasattr(sys.stdout,'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')

ROOT = Path(__file__).resolve().parent
OUT = ROOT / 'artifacts'
GUIDE = """苍穹前线   /   {edition}

先解压，再双击「{html}」，用电脑上的 Edge 或 Chrome 运行，开启硬件加速。
无需联网。也可以只把 HTML 原文件发给朋友。聊天工具内置预览如为空白，请先保存文件。
{extra}
第一次飞行
  机库左边选飞机，右边的画笔可换涂装。点击顶部「任务」查看六种玩法。
  W / S 变速，A / D 转向，鼠标后拉抬头，Q / E 滚转，空格加力。
  飞机会保持姿态，按住 X 可改平。按 C 自由观察，再按一次返回驾驶。
  V 切换座舱，M 开关音效，P 暂停和拍照。完整按键在「操作指南」。

海岛巡礼
  在地标 970 米内保持取景 1.25 秒，收集灯塔、大桥、风车、天文台和港口。
  按住 T 可以跟随。航拍结束后保存明信片。

好友竞速
  落日竞速和群岛竞速共有六条航线，每条 12 环。漏环罚 4 秒，穿心补充加力。
  群岛竞速请留意净空，接近山脊及时拉升。净空低于 8 米，本局结束。
  手动穿过至少 8 环并完赛，保存好友挑战卡。使用 T 跟随时为练习。
  将 PNG 原图作为文件发给朋友。拖入机库或点「好友挑战」即可读取轨迹。
  使用同一版本游戏，避免截图和图片压缩。挑战为离线飞行回放。
"""

def digest(data):
    return sha256(data).hexdigest()

def build(hd):
    edition = '高清版' if hd else '轻量版'
    html = '苍穹前线-高清版.html' if hd else '苍穹前线.html'
    name = '苍穹前线-高清版.zip' if hd else '苍穹前线-四机试玩版.zip'
    data = (ROOT / html).read_bytes()
    text = data.decode('utf8')
    if '<script src=' in text or 'url(sky.jpg)' in text or text.count('application/octet-stream" id="body-') != (4 if hd else 0):
        raise ValueError(f'{html} 未正确内嵌游戏资源')
    guide = GUIDE.format(edition=edition, html=html, extra='机型编号旁可切换高清与经典机体。' if hd else '')
    files = {html:data, '打开前看我.txt':guide.replace('\n','\r\n').encode('utf-8-sig'),
             'Three-LICENSE.txt':(ROOT/'node_modules/three/LICENSE').read_bytes()}
    for fn in ('LICENSE','NOTICE.md'):
        files[fn]=(ROOT/fn).read_bytes()
    if hd:
        files['meshoptimizer-LICENSE.txt'] = (ROOT/'reuse/meshoptimizer-LICENSE.md').read_bytes()
    with TemporaryDirectory(dir=OUT) as tmp:
        archive = Path(tmp) / name
        with ZipFile(archive, 'w') as z:
            for filename, raw in files.items():
                entry = ZipInfo(filename, date_time=(2026,12,12,0,0,0))
                entry.create_system = 3
                entry.external_attr = 0o100644 << 16
                z.writestr(entry, raw, compress_type=ZIP_DEFLATED, compresslevel=6)
        with ZipFile(archive) as z:
            if z.namelist() != list(files) or any(z.read(f) != content for f,content in files.items()):
                raise ValueError(f'{name} 校验失败')
        archive.replace(ROOT / name)
    print(f'{edition}   {len(data)} bytes    SHA256 {digest(data)[:16]}')
    return {html:digest(data),name:digest((ROOT/name).read_bytes())}

if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    hashes = {**build(False), **build(True)}
    (OUT / 'release-hashes.json').write_text(json.dumps(hashes,ensure_ascii=False,indent=2)+'\n',encoding='utf8')

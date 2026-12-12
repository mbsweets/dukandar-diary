"""अपनी/AI फ़ोटो को पोस्टर के लिए तैयार करो: 1080x1920 (9:16) में काटो, JPEG में छोटा करो,
photos/poster/<प्रकार>/ में रखो और index.json बनाओ।
चलाएँ: python3 tools/add_poster_photos.py <प्रकार> <फ़ोटो...>   प्रकार: morning sweets snacks dairy grocery fest"""
import json, os, sys
from PIL import Image, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'photos', 'poster')
CATS = ['morning', 'sweets', 'snacks', 'dairy', 'grocery', 'fest']

def main():
    cat, files = sys.argv[1], sys.argv[2:]
    assert cat in CATS, f'प्रकार इनमें से हो: {CATS}'
    ip = os.path.join(OUT, 'index.json')
    idx = json.load(open(ip, encoding='utf-8')) if os.path.exists(ip) else {'source': 'Own and AI-made photos', 'cats': {}}
    lst = idx['cats'].setdefault(cat, [])
    os.makedirs(os.path.join(OUT, cat), exist_ok=True)
    for f in files:
        im = ImageOps.exif_transpose(Image.open(f)).convert('RGB')
        im = ImageOps.fit(im, (1080, 1920), Image.LANCZOS, centering=(0.5, 0.4))
        name = f'{cat}/{cat}-{len(lst) + 1:02d}.jpg'
        dst = os.path.join(OUT, name)
        for q in (78, 70, 62):
            im.save(dst, 'JPEG', quality=q, optimize=True, progressive=True)
            if os.path.getsize(dst) <= 260 * 1024: break
        lst.append({'f': name, 'kb': os.path.getsize(dst) // 1024})
        print(name, lst[-1]['kb'], 'KB')
    json.dump(idx, open(ip, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

if __name__ == '__main__':
    main()

"""Subset the upstream Noto Sans JP variable font for the site's Japanese copy."""

import argparse
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('upstream_font', type=Path)
    args = parser.parse_args()

    root = Path(__file__).resolve().parents[1]
    source = root / 'src'
    text_files = [root / 'index.html', *source.rglob('*.ts'), *source.rglob('*.tsx')]
    characters = set(range(0x3000, 0x3100))
    for path in text_files:
        if '.stories.' not in path.name:
            characters.update(
                ord(character)
                for character in path.read_text(encoding='utf-8')
                if ord(character) >= 0x2000
            )

    with TTFont(args.upstream_font, recalcTimestamp=False) as font:
        options = subset.Options()
        options.layout_features = ['*']
        selection = subset.Subsetter(options=options)
        selection.populate(unicodes=characters)
        selection.subset(font)
        font.flavor = 'woff2'
        font.save(source / 'assets/fonts/noto-sans-jp.woff2')


if __name__ == '__main__':
    main()

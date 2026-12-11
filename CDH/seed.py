"""게시글 seed 데이터를 MongoDB에 넣는다.

사용법:
    python seed.py          # posts 컬렉션이 비어 있을 때만 삽입
    python seed.py --reset  # posts 컬렉션을 비우고 다시 삽입
"""
import json
import sys
from datetime import datetime
from pathlib import Path

from db import posts

SEED_FILE = Path(__file__).parent / "data" / "seed_posts.json"


def load_seed():
    with open(SEED_FILE, encoding="utf-8") as f:
        items = json.load(f)
    for item in items:
        item["created_at"] = datetime.fromisoformat(item["created_at"])
        for c in item.get("comments", []):
            c["created_at"] = datetime.fromisoformat(c["created_at"])
    return items


def main():
    reset = "--reset" in sys.argv
    if reset:
        deleted = posts.delete_many({}).deleted_count
        print(f"기존 게시글 {deleted}개 삭제")
    elif posts.count_documents({}) > 0:
        print("이미 게시글이 있습니다. 다시 넣으려면 --reset 옵션을 사용하세요.")
        return

    items = load_seed()
    posts.insert_many(items)
    posts.create_index([("created_at", -1)])
    posts.create_index("tags")
    print(f"게시글 {len(items)}개 삽입 완료")


if __name__ == "__main__":
    main()

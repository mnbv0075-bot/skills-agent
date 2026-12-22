#!/usr/bin/env bash
# 완성 카드를 card-news-output 브랜치에 올리고 이슈에 댓글로 단다.
# 필요한 환경 변수: GH_TOKEN, GITHUB_REPOSITORY, ISSUE, RUN_URL, WORK, ZIP_URL
set -euo pipefail
branch=card-news-output
folder="issue-$ISSUE"
out=$(mktemp -d)

git init -q "$out"
cd "$out"
git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git remote add origin "https://github.com/$GITHUB_REPOSITORY.git"
git config credential.helper '!f() { echo username=x-access-token; echo "password=$GH_TOKEN"; }; f'

# 다른 주문이 동시에 올라가면 푸시가 거절되므로 다시 받아서 시도한다.
for try in 1 2 3 4 5; do
  if git fetch -q --depth 1 origin "$branch" 2>/dev/null; then
    git checkout -q -B "$branch" FETCH_HEAD
  else
    git checkout -q --orphan "$branch"
  fi
  rm -rf "$folder"
  mkdir "$folder"
  cp "$WORK"/cards/0[1-8].png "$folder/"
  cp "$WORK"/cards/*.md "$WORK"/cards/cards.html "$folder/" 2>/dev/null || true
  git add -A
  git diff --cached --quiet || git commit -q -m "이슈 #$ISSUE 카드뉴스"
  git push -q origin "$branch" && break
  [[ $try -lt 5 ]] || { echo "::error::이미지를 올리지 못했습니다."; exit 1; }
  sleep $((try * 3))
done

base="https://raw.githubusercontent.com/$GITHUB_REPOSITORY/$(git rev-parse HEAD)/$folder"
{
  echo "## 카드뉴스가 완성됐습니다"
  echo
  cat "$WORK/report.md"
  printf '\n| | | | |\n|---|---|---|---|\n'
  for row in "1 2 3 4" "5 6 7 8"; do
    for n in $row; do printf '| <a href="%s/0%s.png"><img src="%s/0%s.png" width="200" alt="카드 %s"></a> ' "$base" "$n" "$base" "$n" "$n"; done
    echo "|"
  done
  if [[ -s "$WORK/cards/caption.md" ]]; then
    printf '\n<details><summary>게시글 본문과 출처</summary>\n\n'
    cat "$WORK/cards/caption.md"
    printf '\n\n</details>\n'
  fi
  printf '\n[전체 내려받기(zip)](%s) · [자료조사·팩트체크 기록](https://github.com/%s/tree/%s/%s) · [실행 기록](%s)\n' \
    "$ZIP_URL" "$GITHUB_REPOSITORY" "$branch" "$folder" "$RUN_URL"
} > "$out/.git/comment.md"
gh issue comment "$ISSUE" -R "$GITHUB_REPOSITORY" --body-file "$out/.git/comment.md"

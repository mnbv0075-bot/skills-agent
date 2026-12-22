# skills-agent

직접 만든 Claude Code 스킬과 에이전트 모음입니다.

| 종류 | 이름 | 설명 |
|---|---|---|
| 스킬 | [it-news-report](skills/it-news-report/SKILL.md) | 오늘의 국내·해외 IT 뉴스를 모아 한국어 PDF 보고서로 저장합니다. |
| 스킬 | [card-news](skills/card-news/SKILL.md) | 주제를 조사하고 팩트체크해 카드뉴스 8장을 PNG로 만듭니다. |
| 에이전트 | [card-researcher](agents/card-researcher.md) | 카드뉴스 자료를 조사해 출처가 달린 사실 목록을 만듭니다. |
| 에이전트 | [card-fact-checker](agents/card-fact-checker.md) | 카드 문구를 출처 원문과 대조해 판정합니다. |
| 에이전트 | [skill-reviewer](agents/skill-reviewer.md) | Claude Code 스킬을 검토해 문제점과 수정안을 한국어로 보고합니다. 파일은 수정하지 않습니다. |

## 설치 (Windows PowerShell)

이 레포지토리 폴더에서 실행합니다. 같은 이름의 스킬이나 에이전트가 이미 있으면 덮어쓰니 주의하세요.

```powershell
New-Item -ItemType Directory -Force "$env:USERPROFILE\.claude\skills", "$env:USERPROFILE\.claude\agents" | Out-Null
Copy-Item -Recurse -Force skills\* "$env:USERPROFILE\.claude\skills\"
Copy-Item -Force agents\* "$env:USERPROFILE\.claude\agents\"
```

설치 후 `it-news-report/SKILL.md`에 있는 `C:\Users\DCU` 경로 두 곳을 자신의 사용자 폴더로 바꾸세요.

## 사용

- `오늘 IT 뉴스 보고서 만들어줘`: PDF를 바탕화면의 `IT뉴스보고서` 폴더에 저장합니다.
- `깃허브 액션을 주제로 카드뉴스 만들어줘`: 바탕화면의 `카드뉴스` 폴더에 저장합니다. Node 22 이상과 Chrome 또는 Edge가 필요합니다.
- `스킬 검토해줘`: skill-reviewer가 스킬을 검토합니다.

`it-news-report`는 Windows와 Microsoft Edge가 필요합니다. 매일 자동으로 실행하려면 `scripts/run-daily.ps1`을 Windows 작업 스케줄러에 등록하세요.

## 자동 검토

`main`에 푸시할 때 `skills/`나 `agents/`가 바뀌었으면 GitHub Actions가 Claude로 검토합니다. 결과는 **Actions** 탭의 실행 요약에 나옵니다. 파일은 수정하지 않습니다.

레포지토리 시크릿에 `CLAUDE_CODE_OAUTH_TOKEN`(`claude setup-token`으로 발급) 또는 `ANTHROPIC_API_KEY` 중 하나가 필요합니다. 검토 기준은 [.github/review-prompt.md](.github/review-prompt.md)에 있습니다.

## 이슈에서 Claude 부르기

레포지토리 소유자가 이슈나 댓글에 `@claude`를 붙여 요청하면 Claude가 댓글로 답하거나 별도 브랜치에서 파일을 고칩니다. 고친 내용은 확인한 뒤 `main`에 합치세요. 다른 사람이 부르면 실행되지 않습니다.

`CLAUDE_CODE_OAUTH_TOKEN` 시크릿과 [Claude GitHub 앱](https://github.com/apps/claude) 설치가 필요합니다.

## 이슈에서 카드뉴스 주문하기

**Issues → New issue → 카드뉴스 주문**에서 주제를 적어 등록하면 GitHub Actions가 자료조사, 핵심 메시지, 문구, 팩트체크, 디자인, 이미지 저장을 차례로 하고 완성된 카드 8장을 댓글로 답니다. 레포지토리 소유자의 주문만 실행됩니다. 이미지와 조사 기록은 `card-news-output` 브랜치에 모입니다.

카드에 쓰는 Pretendard 글꼴은 [SIL Open Font License 1.1](skills/card-news/assets/OFL.txt)을 따릅니다.

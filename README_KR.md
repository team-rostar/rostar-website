# ROSTAR WEBSITE v37

## v37 변경 사항
- MUSIC 플레이어의 남색 LCD를 최대 600px로 축소했습니다.
- LCD, 재생 조작부, 상태 문구를 같은 폭으로 맞춰 한 덩어리로 정렬했습니다.
- LCD 높이를 60px로 줄였습니다.
- `MP3 / 001` 표기를 HTML에서 삭제했습니다.
- 모바일에서는 LCD가 플레이어 내부 너비에 맞게 반응형으로 표시되도록 했습니다.

실행: `ROSTAR-WEBSITE/index.html`을 Live Server로 실행하세요.

메인 콘셉트 필름:
- 영상 파일 위치: assets/game-highlight.mp4
- 홈페이지의 GAME HIGHLIGHT 영역에서 PLAY MAIN FILM을 누르면 재생됩니다.


## 메인 영상 적용
- 업로드한 콘셉트 필름을 `assets/game-highlight.mp4`로 포함했습니다.
- 메인 페이지의 `GAME HIGHLIGHT`에서 `PLAY MAIN FILM`을 누르면 모달에서 재생됩니다.
- 영상이 로드되면 기본 안내 포스터가 숨겨지고 실제 영상이 보이도록 표시 오류도 수정했습니다.
- 배포할 때 `ROSTAR-WEBSITE` 폴더 안의 파일과 `assets` 폴더를 함께 올려 주세요.


메인 콘셉트 필름은 GAME HIGHLIGHT 영역 안에서 직접 재생됩니다. 중앙 재생 버튼을 누르면 같은 자리에서 재생되며, 하단 컨트롤로 일시정지·탐색·음량 조절을 할 수 있습니다.


[최근 수정] v38: 주요 액션 버튼을 참고 이미지와 같은 유광 캡슐형 블루 젤 버튼으로 통일했습니다. 삭제 버튼은 같은 형태의 로즈 컬러로 구분했습니다.

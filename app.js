/**
 * 『우리가 좋아했던 것들의 행방』 — Reader Engine v3 · Orb & Constellation Edition
 *
 * Page model: state.pages = [cover, (chapter, content...)×8, credits]
 *   type: 'cover' | 'chapter' | 'content' | 'credits'
 *   Only 'content' pages carry a folio number (pageNo) and reading progress.
 *
 * Navigation: no persistent bars. One orb (progress ring) toggles the deck:
 *   constellation scrubber (drag = scrub, star = jump to chapter) + 4 actions.
 * Audiobook: pre-rendered neural voices, one set per gender (audio/{m|f}/ch{N}.mp3 + cues.json),
 *   paragraph-synced highlighting and page following. Web Speech is the fallback.
 */
(function () {
  'use strict';

  const STORAGE_KEY_SETTINGS = 'whereabouts_settings_v1';
  const URL_PARAMS = new URLSearchParams(window.location.search);
  const RESTART_READING = URL_PARAMS.get('restart') === '1';
  // 서재 차례에서 장 제목을 누르면 ?ch=N 으로 들어온다
  const START_CHAPTER = parseInt(URL_PARAMS.get('ch') || '', 10) || 0;
  const libraryHref = () => { const a = document.querySelector('.library-back-link'); return (a && a.getAttribute('href')) || '/books/'; };
  const STORAGE_KEY_PROGRESS = 'whereabouts_progress_v1';
  const STORAGE_KEY_BOOKMARKS = 'whereabouts_bookmarks_v1';

  const FONT_MAP = {
    gowun: "'Gowun Batang', 'Noto Serif KR', serif",
    serif: "'Noto Serif KR', serif",
    myeongjo: "'Nanum Myeongjo', serif",
    sans: "'Pretendard', -apple-system, sans-serif"
  };

  const THEME_META_COLOR = { starlight: '#04060d', sepia: '#2e2520', paper: '#e6e8ee', dawn: '#2b2a3b' };

  const DECK_AUTOHIDE_MS = 5200;

  // Ending credits (그녀의 책) — edit freely.
  const CREDITS_CHAPTER_ID = 99;
  // 그녀의 책 — 작가의 말 자리. '*' = 장면 나눔
  const AFTERWORD_PARAS = [
    "나는 세 번이면 안다고 말하던 사람이다.",
    "그 숫자가 어디서 왔는지 그는 안다고 생각했을 것이다.",
    "*",
    "오 년을 만난 사람이 있었다. 처음 본 날 좋아졌다. 이유는 몰랐다. 몰라도 되는 줄 알았다.",
    "처음에는 그런 걸 바랐다. 일요일 밤 열 시에 이유 없이 전화하는 사람. 내가 고른 노래를 끝까지 듣고, 며칠 뒤에 혼자 흥얼거리는 사람. 늙어서도 말없이 나란히 서 있을 수 있는 사람.",
    "처음 몇 해는 그 사람이 내 말 끝에 바로 대답했다. 어느 해부터인가 대답이 조금씩 늦어졌다. 나는 피곤해서 그런 거라고 생각했다.",
    "서로 몰랐던 얼굴을 알아 가는 동안 우리는 편해졌다. 편해진 다음에는 조용해졌다.",
    "내가 고른 노래를 그 사람은 끝까지 듣지 않게 되었다. 내가 고른 식당에서는 휴대전화를 봤다. 나는 다음번엔 더 잘 고르면 된다고 생각했다.",
    "그렇게 오 년이 지났다. 끝은 누구 한 사람의 잘못으로 오지 않았다. 그냥 왔다.",
    "그 뒤로 오래, 내가 모자라서였다고 생각했다.",
    "*",
    "그해 봄에는 청첩장이 세 장 왔다. 나는 세 번 다 갔고, 세 번 다 웃었다.",
    "단체 대화방에 아기 사진이 올라오면 제일 먼저 하트를 눌렀다. 진심이었다.",
    "저녁을 같이 먹을 사람이 모자란 적은 없었다. 연락처에는 이름이 많았다. 일요일 밤 열 시에 전화할 사람이 없었을 뿐이다.",
    "*",
    "그래서 숫자를 정했다.",
    "한 번은 믿지 않는다. 처음 본 날의 마음이 얼마나 오래 틀릴 수 있는지 알았으니까.",
    "오래도 두지 않는다. 다시 그만큼 쓸 수는 없었으니까.",
    "세 번은 그 사이 어딘가였다. 정확한 숫자는 아니었다. 내가 감당할 수 있는 만큼이었다.",
    "하나 더 정했다. 편한 사람은 안 된다. 편해지는 건 조용해지기 시작했다는 뜻이었으니까.",
    "*",
    "그는 처음부터 편했다.",
    "두 번째 만난 날, 나는 그를 그 칸에 넣었다. 너무 빨랐다는 건 안다. 그가 나빠서가 아니었다. 처음부터 편한 사람이라면, 조용해지는 것도 그만큼 빠를 것 같았다.",
    "*",
    "어느 밤 그가 노래를 하나 보냈다. 설명은 없었다. 오래된 녹음이었고 좋았다.",
    "나도 하나 보내야 할 것 같았다. 사흘을 골랐다. 너무 쉬운 곡이면 아무 생각 없는 사람처럼 보일 것 같았고, 너무 아끼는 곡이면 끝까지 듣지 않을까 봐 무서웠다.",
    "결국 아끼는 곡을 보냈다. 그는 좋다고 답했다. 그 뒤로 우리는 가끔 노래를 주고받았다. 고를 때마다 조금씩 부담스러웠다. 그 말을 그에게 한 적은 없다.",
    "한번은 잘 지내냐고 물었더니 그가 똑같이 되물어 왔다. 답을 보내는 데 사십 초가 걸렸다. 그동안 세 문장을 썼다가 지웠다. 남은 건 저도 잘 지내요, 였다.",
    "*",
    "겨울에 그와 긴 영화를 봤다. 보는 내내 당신과 내 자리를 찾았다고 메모에 적었다.",
    "내가 찾은 건 크게 기쁘지도 슬프지도 않은 저녁에, 마주 앉아 밥을 먹는 둘이었다. 찾지 못했다. 영화 탓도 그의 탓도 아니었다. 누군가의 옆자리가 조용해지는 건 알았지만, 오래 따뜻한 자리는 본 적이 없었다.",
    "*",
    "떠나던 날 오후, 비 오는 카페에서 그를 만났다.",
    "봄에 소개받은 사람 이야기를 했다. 그는 고개를 끄덕이며 들었고, 묻지 않았다. 처음으로 세 번을 넘긴 만남이었다. 모르는 채로 한 번 더 앉아 있어 보고 싶었다.",
    "이야기를 하다 보면 내 팔꿈치가 자꾸 물잔을 밀었다. 그가 보고 있는 걸 알았다. 그런데 그는 손대지 않았다. 나는 잔을 직접 옆으로 밀었다. 이상하게 그게 편했다.",
    "그때 곡이 바뀌었다. 스피커 한쪽이 고장 나서 반쯤만 들렸다. 그래도 알았다. 사흘을 골라 그에게 보낸 곡이었다.",
    "나는 고개를 들었다. 그도 고개를 들었다. 나는 기다렸다. 그는 아무 말도 하지 않았다.",
    "그 침묵을 나는 알았다. 끝까지 듣지 않은 사람의 침묵이었다. 적어도 그때는 그렇게 들렸다.",
    "그래서 정말 좋은 사람이라고 말했다.",
    "좋은 사람은 이미 많았다. 나한테 필요한 건 좋은 사람이 아니었다. 그 말은 칭찬이었고, 작별이었다.",
    "*",
    "나고 자란 도시를 떠나는 데 십 년이 걸렸다. 떠나지 못할 이유는 해마다 하나씩 있었다. 그해 봄에는 이유가 떠오르지 않았다.",
    "언덕에서 그 말을 처음 꺼냈을 때 그는 가라고 했다. 그 말을 오래 가지고 다녔다.",
    "짐은 그 사람이 차로 실어 주겠다고 했었다. 나는 저녁 버스를 탔다.",
    "버스가 도시를 빠져나올 때 창밖으로 그 언덕이 지나갔다. 그는 저 불빛 어딘가에 남아 있을 것이다. 그가 왜 늘 불빛 쪽을 보고 있었는지, 그때는 묻지 않았다.",
    "*",
    "작은 마을에 닿은 건 밤이었다. 짐은 상자 몇 개였다.",
    "상자를 열다가 머그잔이 하나 나왔다. 오 년을 만난 사람이 처음 만난 해에 사 준 잔이었다. 버리려다 커피를 담았다.",
    "늦게까지 문을 연 가게에 들어갔다가 그 곡을 들었다. 이번에는 스피커가 양쪽 다 멀쩡했다. 처음으로 끝까지 들었다.",
    "그가 어떻게 지내는지 궁금해졌다. 돌아가고 싶어서가 아니었다. 떠나온 다음이라서 물을 수 있었다.",
    "아침에 짧게 보냈다. 잘 지내죠?",
    "*",
    "답장이 왔다.",
    "잘 지내요. 연락 고마워요. 당신도 잘 지내길 바라요.",
    "그다운 문장이었다. 틀린 말이 하나도 없는.",
    "그 아래 한 줄이 더 있었다.",
    "그 카페에서 곡이 바뀌었을 때, 나도 그 곡을 알았어요.",
    "나는 그 줄을 오래 보았다.",
    "카페에서 고개를 들던 그의 얼굴을 다시 떠올렸다. 그는 아무 말도 하지 않았었다. 나는 그 침묵을 한 가지로만 들었다.",
    "그렇다고 돌아갈 일은 아니었다. 다만 사흘 동안 곡을 고르던 내가 조금 덜 부끄러워졌다.",
    "나는 답장을 썼다. 괜찮다는 말도, 잘 지내라는 말도 아니었다.",
    "언제부터요?",
    "처음으로 그에게 물은 것이었다. 답은 오지 않았다. 그래도 괜찮았다.",
    "*",
    "식탁을 샀다. 2인용이었다. 가게 사람이 혼자 쓰시냐고 물었고, 나는 일단은요, 라고 대답했다. 의자 하나는 가방을 올려 두는 자리가 되었다.",
    "처음 장을 보러 간 시장에서 무청을 한 단 얻어 왔다. 다들 떼어 버리는 거라고 했다. 그날 저녁 그걸로 국을 끓였다. 2인분이었다. 혼자 다 먹었다.",
    "머그잔에는 매일 아침 커피를 담았다. 그 사람이 나를 처음 좋아한 것도 진심이었을 것이다. 식은 것도 진심이었을 것이다. 둘 중 하나가 거짓이어야 덜 아플 것 같아서, 오래 하나를 지우려고 했다.",
    "지금은 둘 다 둔다. 그 사람이 식은 건 그 사람의 계절이었다. 내가 모자라서가 아니었다.",
    "아까운 날도 있었다. 전부는 아니었다.",
    "봄에 소개받은 그 사람은 마을까지 두 번 와 주었다. 여섯 번째 만난 날, 정류장까지 바래다주겠다는 걸 사양하고 혼자 걸었다. 거기까지였다.",
    "아깝지 않았다. 모르는 채로 있었던 시간이 처음으로 아깝지 않았다.",
    "*",
    "저녁에 책장 맨 아래 칸에서 별자리 책을 꺼냈다. 몇 해 전에 사 두고 펴지 않은 책이었다.",
    "목록에는 별자리가 두 번 적혀 있었다. 위에는 별자리 공부. 맨 아래에는 혼자서는 할 수 없는 것으로, 둘이서 별자리 찾기.",
    "재미있을지는 여전히 몰랐다.",
    "베란다로 나갔다. 달이 밝아서 별이 잘 보이지 않았다.",
    "첫 장에는 누구나 처음 찾는다는 별자리가 있었다. 허리에 별 세 개가 나란히 박힌 별자리.",
    "세 개를 찾는 데 이십 분이 걸렸다. 세 번이면 안다던 사람이.",
    "책에는 그 빛이 여기까지 오는 데 천 년이 넘게 걸렸다고 적혀 있었다.",
    "옆집 베란다에 나이 든 부부가 나와 있었다. 둘은 아무 말 없이 나란히 서서 달을 보고 있었다. 조용했다. 그래도 식은 사람들의 조용함은 아니었다.",
    "할아버지가 먼저 들어갔다. 할머니는 조금 더 서 있다가, 안에서 불이 켜지는 걸 보고 따라 들어갔다.",
    "언덕에서 그에게 사랑이 뭐냐고 물은 적이 있다. 그는 농담으로 넘겼다. 나도 몰랐다. 지금도 모른다. 다만 불이 켜지는 걸 보고 따라 들어가는 걸, 오래 보았다.",
    "별 세 개를 찾는 데 쓴 이십 분은 아깝지 않았다.",
    "방으로 들어와 목록을 폈다. 위의 별자리 옆에 날짜를 적었다. 맨 아래 줄은 그대로 두었다.",
    "미완이라고는 적지 않았다. 오늘은 시작한 날이었다.",
  ];
  const AFTERWORD_SIGNATURE = '';

  // What inspired the story — listed after the afterword. 소설은 해설 영상, 영화는 예고편, 음악은 음원.
  const INSPIRATIONS = [
      {
          "kind": "소설",
          "by": "무라카미 하루키",
          "title": "도시와 그 불확실한 벽",
          "year": 2023,
          "url": "https://www.youtube.com/watch?v=y1kxdlxZTLo",
          "note": "높은 벽에 둘러싸인 도시, 문 앞에 떼어 두고 들어가는 그림자, 오래된 꿈을 읽는 도서관."
      },
      {
          "kind": "책",
          "by": "변학수",
          "title": "문학적 기억의 탄생",
          "year": 2008,
          "url": "https://www.yes24.com/24/AuthorFile/Author/134076",
          "note": "기억은 저장되는 것이 아니라 다시 쓰이는 것이라는 생각."
      },
      {
          "kind": "영화",
          "by": "이창동",
          "title": "가능한 사랑",
          "year": 2026,
          "url": "https://www.youtube.com/watch?v=XkBZf4ogtXU",
          "note": "해고 노동자 부부와 그들을 찍는 감독 부부. 서로 다른 두 삶이 마주친 자리에서 묻는, 사랑은 아직 가능한가."
      },
      {
          "kind": "영화",
          "by": "벨라 타르",
          "title": "파멸",
          "year": 1987,
          "url": "https://www.youtube.com/watch?v=x8LvUAdqkAE",
          "note": "그치지 않는 비, 낡은 술집, 떠난 여자 곁을 맴도는 남자의 흑백 롱테이크."
      },
      {
          "kind": "영화",
          "by": "이일하",
          "title": "호루몽",
          "year": 2025,
          "url": "https://www.youtube.com/watch?v=AB6sgYZ5jXs",
          "note": "‘버리는 것’이라는 뜻의 제목. 차별에 맞서 끝까지 싸운 재일교포 3세의 기록."
      },
      {
          "kind": "음악",
          "by": "기리보이",
          "title": "농담처럼",
          "year": 2020,
          "url": "https://www.youtube.com/watch?v=90lREWfo8Yk",
          "note": "농담 뒤에 숨겨 둔 고백, 늦게 알아차린 사랑."
      },
      {
          "kind": "음악",
          "by": "기리보이",
          "title": "별이지고있다",
          "year": 2019,
          "url": "https://www.youtube.com/watch?v=E22n0_btcqw",
          "note": "떠나는 사람을 미워하지 않으려 빛의 반대편에서 바라보는 마음."
      },
      {
          "kind": "음악",
          "by": "토일, 릴러말즈, 로꼬",
          "title": "시한부",
          "year": 2021,
          "url": "https://www.youtube.com/watch?v=CUepagh0jfE",
          "note": "끝을 알면서도 사랑하고, 떠난 뒤의 행복까지 빌어 주는 밤."
      },
      {
          "kind": "음악",
          "by": "기리보이, 유라",
          "title": "괴물",
          "year": 2025,
          "url": "https://www.youtube.com/watch?v=CLmhTi_4uFI",
          "note": "괴물이 휩쓴 도시에서 드러나는 사람들의 민낯과 내 안의 어두운 충동."
      },
      {
          "kind": "음악",
          "by": "기리보이, 헤이즈",
          "title": "교통정리",
          "year": 2019,
          "url": "https://www.youtube.com/watch?v=1x6pcgRXmPs",
          "note": "서로 부딪히는 관계에서 이제는 각자의 길을 정리하려는 마음."
      },
      {
          "kind": "음악",
          "by": "릴보이, 기리보이",
          "title": "시간이우리를바꿀수있다면",
          "year": 2022,
          "url": "https://www.youtube.com/watch?v=AxkkFqUmKe4",
          "note": "시간을 되돌리고 싶을 만큼 떠난 사람을 기다리는 마음."
      },
      {
          "kind": "음악",
          "by": "숀",
          "title": "닫힌엔딩",
          "year": 2021,
          "url": "https://www.youtube.com/watch?v=ElRzpodI8Ms",
          "note": "끝을 알면서도 덮지 못한 이야기, 혼자 걷는 길에 밟히는 어제."
      },
      {
          "kind": "음악",
          "by": "백예린, 모니카, 립제이",
          "title": "너머",
          "year": 2022,
          "url": "https://www.youtube.com/watch?v=pqfI3BmlOwE",
          "note": "서로 보이지 않고 들리지 않아도 각자의 자리에서 계속 노래하는 마음."
      }
  ];

  // Signs and inscriptions quoted in the text → bold
  const SIGN_TEXTS = ['별을 모으는 곳.', '버리는 거 팝니다.', '그날로 돌아갈 수 있다면.', '건너편으로 가는 사람은 돌아오는 길을 묻지 마시오.', '기억을 읽는 사람은 많지만, 마음을 읽는 사람은 없습니다.', '그날 나는 그녀가 나를 바라보기를 기다리고 있었다.', '함께 좋아하게 된 것들.', '내가 부족해서 선택받지 못했다.', '기다리지 않아도 별은 다시 뜬다.', '누구의 잘못도 아니다.', '기다림은 끝나지 않아도 시간이 끝날 수 있다.', '지나간 것은 수리하지 않습니다.'];
  function paraHtml(text) {
    let html = escapeHtml(text);
    for (const t of SIGN_TEXTS) if (text.includes(t)) html = html.replace(escapeHtml(t), `<strong class="sign">${escapeHtml(t)}</strong>`);
    return html;
  }

  // Line-art motif per chapter (64×64, stroke = currentColor)
  const CHAPTER_MOTIFS = {
    1: `<svg viewBox="0 0 64 64"><circle cx="32" cy="15" r="2.4" fill="currentColor" stroke="none"/><path d="M32 7v3.5M32 19.5V23M24 15h3.5M36.5 15H40"/><path d="M32 26v14" stroke-dasharray="1.5 3"/><ellipse cx="32" cy="47" rx="21" ry="6.5"/><ellipse cx="32" cy="47" rx="10" ry="3"/></svg>`,
    2: `<svg viewBox="0 0 64 64"><path d="M12 12l15 15"/><path d="M33 9l11 11"/><path d="M20 34l17 17"/><circle cx="29.5" cy="29.5" r="2.1" fill="currentColor" stroke="none"/><circle cx="46" cy="22" r="1.7" fill="currentColor" stroke="none"/><circle cx="39.5" cy="53.5" r="2.3" fill="currentColor" stroke="none"/></svg>`,
    3: `<svg viewBox="0 0 64 64"><circle cx="32" cy="37" r="18"/><circle cx="32" cy="37" r="13.5"/><path d="M32 37V27.5M32 37l6.5 4.5"/><path d="M28.5 13h7M32 13v6"/><circle cx="32" cy="37" r="1.3" fill="currentColor" stroke="none"/></svg>`,
    4: `<svg viewBox="0 0 64 64"><path d="M32 51V27"/><path d="M32 27c-9 0-14.5-6-14.5-12.5 0-5 5-8 9.5-6 1-5.5 9-5.5 10 0 4.5-2 9.5 1 9.5 6C46.5 21 41 27 32 27z"/><path d="M16 53h32"/><path d="M34 53c7 2 13 5.5 17 10" opacity=".5"/></svg>`,
    5: `<svg viewBox="0 0 64 64"><path d="M32 57V35"/><path d="M32 35c0-8.5-8-13-16.5-15"/><path d="M32 35c0-8.5 8-13 16.5-15"/><circle cx="13.5" cy="18.5" r="2.6"/><circle cx="50.5" cy="18.5" r="2.6"/><path d="M25 57h14"/></svg>`,
    6: `<svg viewBox="0 0 64 64"><path d="M32 11c6.5 6.5 9.5 13.5 9.5 21 0 8.5-4 14.5-9.5 21-5.5-6.5-9.5-12.5-9.5-21 0-7.5 3-14.5 9.5-21z"/><path d="M32 18v30" opacity=".45"/><path d="M22.5 31l-6.5-4.5M41.5 31l6.5-4.5" opacity=".55"/></svg>`,
    7: `<svg viewBox="0 0 64 64"><path d="M32 19c-6-4-13-5.5-20-4.5v32c7-1 14 .5 20 4.5 6-4 13-5.5 20-4.5v-32c-7-1-14 .5-20 4.5z"/><path d="M32 19v32"/><path d="M18 25c4-.5 8 0 11 1.5M18 33c4-.5 8 0 11 1.5M35 26.5c3-1.5 7-2 11-1.5M35 34.5c3-1.5 7-2 11-1.5" opacity=".55"/></svg>`,
    8: `<svg viewBox="0 0 64 64"><path d="M13 40h38l-6.5 8.5h-25z"/><path d="M32 40V19"/><path d="M32 19l12.5 14.5H32z"/><path d="M9 55c4-3 8-3 12 0s8 3 12 0 8-3 12 0 8 3 12 0" opacity=".55"/></svg>`,
    cover: `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="3" fill="currentColor" stroke="none"/><path d="M32 14v8M32 42v8M14 32h8M42 32h8M19.3 19.3l5.7 5.7M39 39l5.7 5.7M44.7 19.3L39 25M25 39l-5.7 5.7"/></svg>`,
    end: `<svg viewBox="0 0 64 64"><circle cx="32" cy="24" r="3" fill="currentColor" stroke="none"/><path d="M32 30v10" stroke-dasharray="1.5 3"/><ellipse cx="32" cy="46" rx="18" ry="5"/><path d="M16 14l4 4M48 14l-4 4" opacity=".5"/></svg>`
  };

  const MODE_ICONS = {
    flip: `<svg viewBox="0 0 24 24"><path d="M3 5h7a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H3zM21 5h-7a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h8z"/></svg>`,
    scroll: `<svg viewBox="0 0 24 24"><path d="M6 4h12M6 9h12M6 14h9M12 18v-3M9.5 18.5L12 21l2.5-2.5"/></svg>`
  };

  const state = {
    theme: 'starlight',
    fontKey: 'gowun',
    fontSize: 17,
    lineHeight: 1.95,
    mode: 'flip', // 'flip' | 'scroll'
    pages: [],
    chapterStartPages: {},
    contentTotal: 1,
    currentPageIndex: 0,
    isFlipping: false,
    deckOpen: false,
    bookmarks: [],
    ttsStatus: 'stopped', // 'stopped' | 'playing' | 'paused'
    ttsRate: 1.3,
    ttsParaOffset: 0,
    ttsVoice: 'm', // 'm' | 'f' — which pre-rendered voice set (audio/m, audio/f)
    seasonFx: true
  };

  // Season per chapter — the novel moves 봄 → 여름 → 가을 → 겨울 across its eight chapters
  const CHAPTER_SEASON = {
    1: { key: 'rain', density: 1 },        // 금요일의 비, 봄날의 기억
    2: { key: 'petals', density: 1 },      // 목련·벚꽃, 내려오는 별
    3: { key: 'fireflies', density: 1 },   // 햇빛 비치는 광장, 숲의 여름밤
    4: { key: 'fireflies', density: 1 },   // 숲 속의 연못, 그림자 — 아직 여름밤
    5: { key: 'leaves', density: 1 },      // 낙엽 쌓인 교차로
    6: { key: 'leaves', density: 0.45 },   // 마지막 잎, 겨울에 가까워진 도시
    7: { key: 'snow', density: 1 },        // 도서관 앞에 내리는 눈
    8: { key: 'snow', density: 0.55 }      // 겨울 강, 새벽
  };

  function seasonFor(chapterId, pageType) {
    if (pageType === 'cover' || chapterId === 0) return { key: 'none', density: 0 };
    if (chapterId === CREDITS_CHAPTER_ID) return { key: 'none', density: 0 }; // 그녀의 책 — 맑은 밤, 달
    return CHAPTER_SEASON[chapterId] || { key: 'none', density: 0 };
  }

  const $ = (id) => document.getElementById(id);
  const el = {
    html: document.documentElement,
    metaThemeColor: $('metaThemeColor'),
    starCanvas: $('starfieldCanvas'),
    bookViewport: $('bookViewport'),
    currentPage: $('currentPage'),
    pageRibbon: $('pageRibbon'),
    flipLayer: $('flipLayer'),
    flipCard: $('flipCard'),
    flipFront: $('flipFront'),
    flipBack: $('flipBack'),
    measureBox: $('measureBox'),
    scrollViewport: $('scrollViewport'),
    scrollContent: $('scrollContent'),
    zonePrev: $('zonePrev'),
    zoneCenter: $('zoneCenter'),
    zoneNext: $('zoneNext'),
    orb: $('orb'),
    orbRing: $('orbRing'),
    deck: $('deck'),
    deckChapter: $('deckChapter'),
    deckPage: $('deckPage'),
    constellation: $('constellation'),
    constDone: $('constDone'),
    constNodes: $('constNodes'),
    constThumb: $('constThumb'),
    constTip: $('constTip'),
    btnOpenToc: $('btnOpenToc'),
    btnCloseToc: $('btnCloseToc'),
    tocDrawer: $('tocDrawer'),
    drawerBackdrop: $('drawerBackdrop'),
    drawerProgressLabel: $('drawerProgressLabel'),
    drawerProgressFill: $('drawerProgressFill'),
    tabBtnToc: $('tabBtnToc'),
    tabBtnBookmarks: $('tabBtnBookmarks'),
    tabPanelToc: $('tabPanelToc'),
    tabPanelBookmarks: $('tabPanelBookmarks'),
    tocList: $('tocList'),
    bookmarkList: $('bookmarkList'),
    bookmarkEmptyState: $('bookmarkEmptyState'),
    bookmarkCountBadge: $('bookmarkCountBadge'),
    btnBookmarkPage: $('btnBookmarkPage'),
    btnOpenSettings: $('btnOpenSettings'),
    btnCloseSettings: $('btnCloseSettings'),
    settingsPanel: $('settingsPanel'),
    fontSizeVal: $('fontSizeVal'),
    lineHeightVal: $('lineHeightVal'),
    btnFontDec: $('btnFontDec'),
    btnFontInc: $('btnFontInc'),
    btnLineDec: $('btnLineDec'),
    btnLineInc: $('btnLineInc'),
    btnToggleMode: $('btnToggleMode'),
    modeIcon: $('modeIcon'),
    modeText: $('modeText'),
    btnOpenTts: $('btnOpenTts'),
    audioCapsule: $('audioCapsule'),
    ttsWaveDot: $('ttsWaveDot'),
    ttsStatusText: $('ttsStatusText'),
    btnTtsPlayPause: $('btnTtsPlayPause'),
    ttsPlayIcon: $('ttsPlayIcon'),
    btnTtsStop: $('btnTtsStop'),
    btnTtsSpeed: $('btnTtsSpeed'),
    btnTtsClose: $('btnTtsClose'),
    ttsVoiceNote: $('ttsVoiceNote'),
    seasonCanvas: $('seasonCanvas'),
    seasonToggle: $('seasonToggle'),
    resumeToast: $('resumeToast'),
    resumeToastMsg: $('resumeToastMsg'),
    btnResumeYes: $('btnResumeYes'),
    btnResumeClose: $('btnResumeClose')
  };

  function escapeHtml(str) {
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  const clamp01 = (v) => Math.max(0, Math.min(1, v));

  // =========================================================================
  // 1. Settings & storage
  // =========================================================================
  function loadSavedSettings() {
    // 리더에서 테마를 고른 적이 없으면 서재의 종이/먹색(없으면 기기 설정)을 따른다
    try {
      const lib = localStorage.getItem('library_theme_v1');
      const light = lib ? lib === 'paper' : !(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
      if (light) state.theme = 'paper';
    } catch (e) {}
    try {
      const raw = localStorage.getItem(STORAGE_KEY_SETTINGS);
      if (raw) {
        const p = JSON.parse(raw);
        if (p.theme && THEME_META_COLOR[p.theme]) state.theme = p.theme;
        if (p.fontKey && FONT_MAP[p.fontKey]) state.fontKey = p.fontKey;
        if (p.fontSize) state.fontSize = Math.min(26, Math.max(14, Number(p.fontSize)));
        if (p.lineHeight) state.lineHeight = Math.min(2.4, Math.max(1.5, Number(p.lineHeight)));
        if (p.mode === 'scroll' || p.mode === 'flip') state.mode = p.mode;
        if (p.ttsVoice === 'm' || p.ttsVoice === 'f') state.ttsVoice = p.ttsVoice;
        state.ttsRate = state.ttsVoice === 'm' ? 1.3 : 1.0;
        if (typeof p.seasonFx === 'boolean') state.seasonFx = p.seasonFx;
      }
      const bmRaw = localStorage.getItem(STORAGE_KEY_BOOKMARKS);
      if (bmRaw) state.bookmarks = JSON.parse(bmRaw) || [];
    } catch (e) {
      console.warn('Settings load skipped:', e);
    }
  }

  function saveSettings() {
    try {
      localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify({
        theme: state.theme, fontKey: state.fontKey, fontSize: state.fontSize,
        lineHeight: state.lineHeight, mode: state.mode, ttsVoice: state.ttsVoice, seasonFx: state.seasonFx
      }));
    } catch (e) {}
  }

  function saveReadingProgress() {
    const page = state.pages[state.currentPageIndex];
    if (!page) return;
    if (page.type === 'credits') {
      try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY_PROGRESS) || '{}');
        if (!saved.finishedAt) {
          saved.finishedAt = Date.now();
          localStorage.setItem(STORAGE_KEY_PROGRESS, JSON.stringify(saved));
        }
      } catch (e) {
        try { localStorage.setItem(STORAGE_KEY_PROGRESS, JSON.stringify({ finishedAt: Date.now(), updatedAt: Date.now() })); } catch (e2) {}
      }
      return;
    }
    if (page.type !== 'content') return;
    try {
      localStorage.setItem(STORAGE_KEY_PROGRESS, JSON.stringify({
        chapterId: page.chapterId, paraIndex: page.startParaIndex || 0, chapterTitle: page.chapterTitle,
        pageIndex: state.currentPageIndex, totalPages: state.pages.length, updatedAt: Date.now()
      }));
    } catch (e) {}
  }

  function applyVisualSettings() {
    el.html.setAttribute('data-theme', state.theme);
    if (el.metaThemeColor) el.metaThemeColor.setAttribute('content', THEME_META_COLOR[state.theme] || THEME_META_COLOR.starlight);
    el.html.style.setProperty('--font-reader', FONT_MAP[state.fontKey]);
    el.html.style.setProperty('--reader-font-size', state.fontSize + 'px');
    el.html.style.setProperty('--reader-line-height', String(state.lineHeight));
    el.fontSizeVal.textContent = state.fontSize + 'px';
    el.lineHeightVal.textContent = state.lineHeight.toFixed(2);
    document.querySelectorAll('[data-theme-select]').forEach((b) => b.classList.toggle('active', b.getAttribute('data-theme-select') === state.theme));
    document.querySelectorAll('[data-font-select]').forEach((b) => b.classList.toggle('active', b.getAttribute('data-font-select') === state.fontKey));
    document.querySelectorAll('[data-voice-select]').forEach((b) => b.classList.toggle('active', b.getAttribute('data-voice-select') === state.ttsVoice));
    if (el.seasonToggle) el.seasonToggle.setAttribute('aria-checked', String(state.seasonFx));
    if (window.SeasonFX) { window.SeasonFX.setTheme(state.theme === 'starlight'); window.SeasonFX.setEnabled(state.seasonFx); }
  }

  // =========================================================================
  // 2. Page builders & pagination
  // =========================================================================
  function coverStarsSvg() {
    let seed = 7;
    const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    let out = '';
    for (let i = 0; i < 58; i++) {
      const x = (rnd() * 400).toFixed(1), y = (rnd() * 700).toFixed(1), r = (0.45 + rnd() * 1.25).toFixed(2);
      const cls = i % 3 === 0 ? ' t2' : i % 3 === 1 ? ' t3' : '';
      out += `<circle class="cover-star-bg${cls}" cx="${x}" cy="${y}" r="${r}"/>`;
    }
    return out;
  }

  function buildCoverPageObject() {
    return {
      type: 'cover', chapterId: 0, chapterTitle: '표지', startParaIndex: 0, endParaIndex: -1,
      html: `
        <div class="cover">
          <svg class="cover-sky-svg" viewBox="0 0 400 700" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <defs><linearGradient id="cvSky" x1="0" y1="0" x2="0" y2="1"><stop class="cv-sky-a" offset="0"/><stop class="cv-sky-b" offset="1"/></linearGradient></defs>
            <rect width="400" height="700" fill="url(#cvSky)"/>
            ${coverStarsSvg()}
            <line class="cover-shooting" x1="262" y1="330" x2="304" y2="296"/>
          </svg>
          <div class="cover-frame-line" aria-hidden="true"></div>
          <span class="cover-genre">단편소설</span>
          <div class="cover-content">
            <div class="cover-head">
              <span class="cover-rule"></span>
              <h1 class="cover-title">우리가 좋아했던<br>것들의 행방</h1>
              <span class="cover-hanja">行 方</span>
            </div>
            <svg class="cover-pond-svg" viewBox="0 0 400 120" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
              <defs><radialGradient id="cvGlow" cx="50%" cy="60%" r="55%"><stop class="cv-glow-a" offset="0"/><stop class="cv-glow-b" offset="1"/></radialGradient></defs>
              <ellipse cx="200" cy="76" rx="210" ry="60" fill="url(#cvGlow)"/>
              <line class="cover-horizon" x1="30" y1="46" x2="370" y2="46"/>
              <ellipse class="cover-pond" cx="200" cy="80" rx="152" ry="27"/>
              <ellipse class="cover-ripple-ring" cx="200" cy="80" rx="60" ry="11"/>
              <ellipse class="cover-ripple-ring r2" cx="200" cy="80" rx="60" ry="11"/>
              <ellipse class="cover-ripple-ring r3" cx="200" cy="80" rx="60" ry="11"/>
              <circle class="cover-orb" cx="200" cy="20" r="4.5"/>
              <ellipse class="cover-orb-reflection" cx="200" cy="80" rx="9" ry="3"/>
            </svg>
            <p class="cover-epigraph">
              <span class="epigraph-line">“처음 걷는 길이었다.</span>
              <span class="epigraph-line epigraph-gap">아직 누구와도 함께</span>
              <span class="epigraph-line">좋아한 적 없는 길이었다.”</span>
            </p>
            <div class="cover-foot">
              <button type="button" class="btn-open-book" data-action="open-first-chapter">책 펼치기 →</button>
              <span class="cover-date-meta">2026년 11월. 펴냄.</span>
            </div>
          </div>
        </div>`
    };
  }

  function chapterHeadHtml(chapter) {
    const motif = CHAPTER_MOTIFS[chapter.id] || CHAPTER_MOTIFS.cover;
    const chars = chapter.paragraphs.reduce((n, p) => n + p.length, 0);
    const minutes = Math.max(1, Math.round(chars / 500)); // estimated reading time at 500 chars/min
    return `
      <div class="chapter-motif">${motif}</div>
      <span class="chapter-kicker">${escapeHtml(chapter.number)}</span>
      <h2 class="chapter-heading">${escapeHtml(chapter.subtitle)}</h2>
      <span class="chapter-rule"></span>
      <span class="chapter-paracount">약 ${minutes}분</span>`;
  }

  function buildChapterPageObject(chapter) {
    return {
      type: 'chapter', chapterId: chapter.id, chapterNumber: chapter.number, chapterSubtitle: chapter.subtitle,
      chapterTitle: chapter.fullTitle, startParaIndex: 0, endParaIndex: -1,
      html: `
        <div class="chapter-page">
          <span class="chapter-bignum" aria-hidden="true">${String(chapter.id).padStart(2, '0')}</span>
          <div class="chapter-page-inner">${chapterHeadHtml(chapter)}</div>
        </div>`
    };
  }

  const CREDITS_TOP_HTML = `
      <div class="credits-top">
                <div class="credits-star-wrap"><span class="credits-star"></span></div>
        <span class="chapter-kicker">에필로그</span>
        <h2 class="credits-title">그녀의 책</h2>
      </div>`;
  const creditsBottomHtml = (withButton) => `
      <div class="credits-bottom">
        <span class="credits-sign">우리가 좋아했던 것들의 행방 · 2026. 11. 11.</span>
        ${withButton ? '<button type="button" class="btn-open-book btn-back-cover" data-action="back-to-cover">처음으로 돌아가기</button>' : ''}
        <a class="btn-open-book btn-back-cover btn-to-library" href="${escapeHtml(libraryHref())}" data-action="back-to-library">서재로 돌아가기</a>
      </div>`;
  // Afterword blocks, each a paginatable item; the inspiration list is one block so it stays on a single page
  const AFTERWORD_ITEMS = AFTERWORD_PARAS.map((t) => t === '*' ? '<p class="novel-para credits-para credits-break">＊</p>' : `<p class="novel-para credits-para">${escapeHtml(t)}</p>`);
  const SIGNATURE_HTML = (AFTERWORD_SIGNATURE ? `<p class="novel-para credits-para credits-signature">${escapeHtml(AFTERWORD_SIGNATURE)}</p>` : '') + '<div class="credits-top credits-end-bottom"><span class="credits-end-mark">끝</span></div>';
  // One item per entry so a long list can run onto a second page; each entry may carry a one-line note
  const INSPIRATION_ITEMS = ['<p class="credits-ref-head">이 이야기에 영감을 준 것들</p>'].concat(
    INSPIRATIONS.map((r, i) => `<p class="credits-ref${r.note ? ' has-note' : ''}"><a href="${r.url}" target="_blank" rel="noopener"><span class="ref-no">${i + 1}.</span> <span class="ref-kind">(${r.kind})</span> ${escapeHtml(r.by)}, 〈${escapeHtml(r.title)}〉 ${r.year ? `<span class="ref-year">(${r.year})</span>` : ''}</a>${r.note ? `<span class="credits-ref-note">${escapeHtml(r.note)}</span>` : ''}</p>`));
  const INSPIRATIONS_HTML = '<div class="credits-refs">' + INSPIRATION_ITEMS.join('') + '</div>';
  const creditsItemHtml = (html) => html;

  // Each inspiration line stays on one line: shrink the font until it fits (phones are narrow)
  function fitRefLines(root) {
    root.querySelectorAll('.credits-ref').forEach((p) => {
      const link = p.querySelector('a') || p;
      let size = 13;
      p.style.fontSize = size + 'px';
      while (link.getBoundingClientRect().width > p.clientWidth && size > 9) { size -= 0.5; p.style.fontSize = size + 'px'; }
    });
  }

  const contentHeaderHtml = (title) => `<div class="page-header-strip"><span class="rh-left">우리가 좋아했던 것들의 행방</span><span class="rh-right">${escapeHtml(title)}</span></div>`;
  const contentFooterHtml = (pageNo) => `<div class="page-footer-strip"><span>${pageNo}</span></div>`;

  // Fill pages with as many paragraphs as fit. headHtml opens the first page; tailHtml must fit on the last
  // (falls to a new page with the final paragraph if it doesn't). Returns [{start, end, html}].
  function fillPages(measureBody, maxH, paras, renderPara, headHtml, tailHtml) {
    const out = [];
    let pIdx = 0;
    do {
      const start = pIdx, parts = [];
      measureBody.innerHTML = out.length ? '' : headHtml;
      while (pIdx < paras.length) {
        measureBody.insertAdjacentHTML('beforeend', renderPara(paras[pIdx], pIdx));
        if (measureBody.scrollHeight > maxH && parts.length) { measureBody.lastElementChild.remove(); break; }
        parts.push(measureBody.lastElementChild.outerHTML);
        pIdx++;
        if (measureBody.scrollHeight > maxH) break; // oversized single paragraph
      }
      out.push({ start, end: pIdx - 1, html: (out.length ? '' : headHtml) + parts.join('') });
    } while (pIdx < paras.length);
    if (tailHtml) {
      const last = out[out.length - 1];
      measureBody.innerHTML = last.html + tailHtml;
      if (measureBody.scrollHeight <= maxH) last.html += tailHtml;
      else {
        const movedPara = last.end > last.start ? renderPara(paras[last.end], last.end) : '';
        if (movedPara) { last.html = last.html.slice(0, last.html.lastIndexOf('<p')); last.end--; }
        out.push({ start: last.end + 1, end: last.end + (movedPara ? 1 : 0), html: movedPara + tailHtml });
      }
    }
    return out;
  }

  function paginateNovel() {
    const novel = window.NOVEL_DATA;
    if (!novel || !novel.chapters) return;

    const rect = el.bookViewport.getBoundingClientRect();
    el.measureBox.style.width = (rect.width || Math.min(560, window.innerWidth)) + 'px';
    el.measureBox.style.height = (rect.height || window.innerHeight) + 'px';

    const pages = [buildCoverPageObject()];
    const chapterStartPages = {};
    let pageNo = 0;

    el.measureBox.innerHTML = `${contentHeaderHtml('제1장')}<div class="page-body-content" id="measureBody"></div>${contentFooterHtml(1)}`;
    const measureBody = document.getElementById('measureBody');
    const maxBodyHeight = measureBody.clientHeight;

    const renderNovelPara = (t) => `<p class="novel-para">${paraHtml(t)}</p>`;
    novel.chapters.forEach((chapter) => {
      chapterStartPages[chapter.id] = pages.length;
      pages.push(buildChapterPageObject(chapter));
      fillPages(measureBody, maxBodyHeight, chapter.paragraphs, renderNovelPara, '<div class="chapter-sink"></div>', '').forEach((pg) => {
        pageNo++;
        pages.push({
          type: 'content', chapterId: chapter.id, chapterNumber: chapter.number, chapterSubtitle: chapter.subtitle,
          chapterTitle: chapter.fullTitle, startParaIndex: pg.start, endParaIndex: pg.end, pageNo,
          snippet: (chapter.paragraphs[pg.start] || chapter.fullTitle).slice(0, 68),
          bodyInnerHtml: pg.html
        });
      });
    });

    // 작가의 말 — paginated like a chapter so every paragraph is reachable
    chapterStartPages[CREDITS_CHAPTER_ID] = pages.length;
    measureBody.classList.add('credits-page'); // measure with the credits typography, same as the rendered page
    const pushCredits = (pg, offset) => pages.push({
      type: 'credits', chapterId: CREDITS_CHAPTER_ID, chapterTitle: '그녀의 책', startParaIndex: pg.start + offset, endParaIndex: pg.end + offset,
      html: `${contentHeaderHtml('그녀의 책')}<div class="page-body-content credits-page">${pg.html}</div>${contentFooterHtml('')}`
    });
    // Signature is the tail: it never sits alone, the last paragraph moves with it if needed
    fillPages(measureBody, maxBodyHeight, AFTERWORD_ITEMS, creditsItemHtml, CREDITS_TOP_HTML, SIGNATURE_HTML).forEach((pg) => pushCredits(pg, 0));
    // Inspirations always open a fresh page, with the back-to-cover button beneath
    fillPages(measureBody, maxBodyHeight, INSPIRATION_ITEMS, creditsItemHtml, '', creditsBottomHtml(true)).forEach((pg) => pushCredits(pg, AFTERWORD_ITEMS.length));
    measureBody.classList.remove('credits-page');
    state.pages = pages;
    state.chapterStartPages = chapterStartPages;
    state.contentTotal = Math.max(1, pageNo);
  }

  function buildFullPageHtml(pageIndex) {
    const page = state.pages[pageIndex];
    if (!page) return '';
    if (page.type !== 'content') return page.html;
    return `${contentHeaderHtml(page.chapterTitle)}<div class="page-body-content">${page.bodyInnerHtml}</div>${contentFooterHtml(page.pageNo)}`;
  }

  function pageLabel(page) {
    if (!page) return '';
    if (page.type === 'cover') return '표지';
    if (page.type === 'credits') return '끝';
    if (page.type === 'chapter') return page.chapterNumber;
    return `${page.pageNo} / ${state.contentTotal}쪽`;
  }

  function readPercent(pageIndex) {
    const page = state.pages[pageIndex];
    if (!page) return 0;
    if (page.type === 'credits') return 100;
    if (page.type === 'content') return Math.round((page.pageNo / state.contentTotal) * 100);
    if (page.type === 'chapter') {
      const next = state.pages[pageIndex + 1];
      return next && next.pageNo ? Math.round(((next.pageNo - 1) / state.contentTotal) * 100) : 0;
    }
    return 0;
  }

  // =========================================================================
  // 3. Rendering & flip
  // =========================================================================
  let renderedHtml = '';
  // animate=false lands the page in its settled state (used when flipping back to a page already seen)
  function renderCurrentPage(animate = true) {
    const page = state.pages[state.currentPageIndex];
    if (!page) return;
    const html = buildFullPageHtml(state.currentPageIndex);
    if (html !== renderedHtml) { // same markup → leave the DOM alone so entrance animations run only once
      renderedHtml = html;
      el.currentPage.innerHTML = html;
      el.currentPage.classList.toggle('no-enter', !animate);
      if (page.type === 'credits') fitRefLines(el.currentPage);

      const openBtn = el.currentPage.querySelector('[data-action="open-first-chapter"]');
      if (openBtn) openBtn.addEventListener('click', (e) => { e.stopPropagation(); turnToPage(1, 'forward'); });
      const backBtn = el.currentPage.querySelector('[data-action="back-to-cover"]');
      if (backBtn) backBtn.addEventListener('click', (e) => { e.stopPropagation(); turnToPage(0, 'backward'); });
    }

    updateIndicators();
    saveReadingProgress();
  }

  function turnToPage(targetIndex, directionOverride, onCompleteCallback) {
    if (state.isFlipping) return;
    const clamped = Math.max(0, Math.min(state.pages.length - 1, targetIndex));
    if (clamped === state.currentPageIndex) { if (onCompleteCallback) onCompleteCallback(); return; }

    const direction = directionOverride || (clamped > state.currentPageIndex ? 'forward' : 'backward');
    const isManualTurnDuringTts = !onCompleteCallback && state.ttsStatus === 'playing';
    if (isManualTurnDuringTts) ttsHold();

    const oldHtml = buildFullPageHtml(state.currentPageIndex);
    const newHtml = buildFullPageHtml(clamped);

    state.isFlipping = true;
    el.flipCard.classList.remove('anim-forward', 'anim-backward');
    el.flipLayer.classList.remove('hidden');

    if (direction === 'forward') {
      state.currentPageIndex = clamped;
      renderCurrentPage(); // new page animates in once, revealed under the lifting sheet
      el.flipFront.innerHTML = `<div class="book-page">${oldHtml}</div>`;
      el.flipBack.innerHTML = `<div class="book-page"></div>`;
      void el.flipCard.offsetWidth;
      el.flipCard.classList.add('anim-forward');
    } else {
      el.flipFront.innerHTML = `<div class="book-page">${newHtml}</div>`;
      el.flipBack.innerHTML = `<div class="book-page"></div>`;
      void el.flipCard.offsetWidth;
      el.flipCard.classList.add('anim-backward');
      state.currentPageIndex = clamped;
    }

    updateIndicators();
    saveReadingProgress();

    setTimeout(() => {
      renderCurrentPage(direction === 'forward'); // backward: the sheet already showed the page, land it settled
      el.flipLayer.classList.add('hidden');
      el.flipCard.classList.remove('anim-forward', 'anim-backward');
      state.isFlipping = false;
      if (onCompleteCallback) onCompleteCallback();
      else if (isManualTurnDuringTts) ttsResumeOnCurrentPage();
    }, 520);
  }

  const nextPage = () => { if (state.currentPageIndex < state.pages.length - 1) turnToPage(state.currentPageIndex + 1, 'forward'); };
  const prevPage = () => { if (state.currentPageIndex > 0) turnToPage(state.currentPageIndex - 1, 'backward'); };

  // =========================================================================
  // 4. Scroll mode
  // =========================================================================
  function renderScrollModeContent() {
    const novel = window.NOVEL_DATA;
    if (!novel) return;
    const parts = novel.chapters.map((chap) => `
      <section class="scroll-chapter-block" id="scroll-chap-${chap.id}" data-chapter-id="${chap.id}">
        <div class="scroll-chapter-head">${chapterHeadHtml(chap)}</div>
        ${chap.paragraphs.map((p) => `<p>${paraHtml(p)}</p>`).join('')}
      </section>`);
    parts.push(`<section class="scroll-credits-block credits-page" id="scroll-credits" data-chapter-id="${CREDITS_CHAPTER_ID}">${CREDITS_TOP_HTML}${AFTERWORD_ITEMS.join('')}${SIGNATURE_HTML}${INSPIRATIONS_HTML}${creditsBottomHtml(false)}</section>`);
    el.scrollContent.innerHTML = parts.join('');
    fitRefLines(el.scrollContent);
  }

  function scrollMax() {
    return Math.max(1, el.scrollViewport.scrollHeight - el.scrollViewport.clientHeight);
  }

  // Chapter whose block is at the reading line (35% down the viewport)
  function scrollCurrentChapter() {
    const y = el.scrollViewport.scrollTop + el.scrollViewport.clientHeight * 0.35;
    let cur = null;
    el.scrollContent.querySelectorAll('[data-chapter-id]').forEach((sec) => {
      if (sec.offsetTop <= y) cur = sec;
    });
    return cur ? Number(cur.getAttribute('data-chapter-id')) : 0;
  }

  function scrollToChapter(chapterId) {
    const node = document.getElementById(chapterId === CREDITS_CHAPTER_ID ? 'scroll-credits' : `scroll-chap-${chapterId}`);
    if (node) el.scrollViewport.scrollTo({ top: node.offsetTop - 24, behavior: 'smooth' });
  }

  // First visible paragraph in scroll mode → { chapterId, paraIndex }
  function scrollAnchorParagraph() {
    const top = el.scrollViewport.getBoundingClientRect().top + 60;
    const sections = el.scrollContent.querySelectorAll('.scroll-chapter-block');
    for (const sec of sections) {
      const ps = sec.querySelectorAll('p');
      for (let i = 0; i < ps.length; i++) {
        if (ps[i].getBoundingClientRect().bottom > top) return { chapterId: Number(sec.getAttribute('data-chapter-id')), paraIndex: i };
      }
    }
    return { chapterId: 1, paraIndex: -1 };
  }

  function updateModeView() {
    if (state.mode === 'scroll') {
      el.bookViewport.style.display = 'none';
      el.scrollViewport.classList.remove('hidden');
      el.modeIcon.innerHTML = MODE_ICONS.scroll;
      el.modeText.textContent = '스크롤';
      if (!el.scrollContent.innerHTML.trim()) renderScrollModeContent();
      const cur = state.pages[state.currentPageIndex];
      if (cur && cur.chapterId > 0) {
        const node = document.getElementById(cur.chapterId === CREDITS_CHAPTER_ID ? 'scroll-credits' : `scroll-chap-${cur.chapterId}`);
        if (node) el.scrollViewport.scrollTop = node.offsetTop - 24;
      }
    } else {
      el.scrollViewport.classList.add('hidden');
      el.bookViewport.style.display = 'block';
      el.modeIcon.innerHTML = MODE_ICONS.flip;
      el.modeText.textContent = '책넘김';
      paginateNovel();
      renderCurrentPage();
    }
    buildConstellation();
    updateIndicators();
  }

  // =========================================================================
  // 5. Orb, deck & constellation
  // =========================================================================
  let deckHideTimer = null;

  function showDeck() {
    state.deckOpen = true;
    el.deck.classList.remove('hidden');
    el.orb.classList.add('open');
    updateIndicators();
    armDeckAutoHide();
  }

  function hideDeck() {
    state.deckOpen = false;
    el.deck.classList.add('hidden');
    el.orb.classList.remove('open');
    clearTimeout(deckHideTimer);
  }

  function toggleDeck() { state.deckOpen ? hideDeck() : showDeck(); }

  function armDeckAutoHide() {
    clearTimeout(deckHideTimer);
    if (state.deckOpen) deckHideTimer = setTimeout(hideDeck, DECK_AUTOHIDE_MS);
  }

  // Current position as 0..1 in the active mode
  function currentRatio() {
    if (state.mode === 'scroll') return clamp01(el.scrollViewport.scrollTop / scrollMax());
    return state.pages.length > 1 ? state.currentPageIndex / (state.pages.length - 1) : 0;
  }

  function currentPercent() {
    if (state.mode === 'scroll') return Math.round(currentRatio() * 100);
    return readPercent(state.currentPageIndex);
  }

  // Build star nodes for cover / 8 chapters / credits at their positions in the active mode
  function buildConstellation() {
    const novel = window.NOVEL_DATA;
    if (!novel) return;
    const nodes = [];
    const ratioFor = (chapterId) => {
      if (chapterId === 0) return 0;
      if (chapterId === CREDITS_CHAPTER_ID && state.mode === 'scroll') return 1;
      if (state.mode === 'scroll') {
        const sec = document.getElementById(`scroll-chap-${chapterId}`);
        return sec ? clamp01((sec.offsetTop - 24) / scrollMax()) : 0;
      }
      return (state.chapterStartPages[chapterId] || 1) / Math.max(1, state.pages.length - 1);
    };
    const add = (chapterId, label, ep) => {
      const r = ratioFor(chapterId);
      nodes.push(`<button type="button" class="const-node${ep ? ' ep' : ''}" data-chapter="${chapterId}" data-ratio="${r.toFixed(4)}" style="left:${(r * 100).toFixed(2)}%" title="${escapeHtml(label)}"><span class="const-label">${escapeHtml(label)}</span><i></i></button>`);
    };
    add(0, '표지', true);
    novel.chapters.forEach((c) => add(c.id, String(c.id), false));
    add(CREDITS_CHAPTER_ID, '끝', true);
    el.constNodes.innerHTML = nodes.join('');
    el.constNodes.querySelectorAll('.const-node').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        jumpToChapter(Number(btn.getAttribute('data-chapter')));
        armDeckAutoHide();
      });
    });
  }

  function jumpToChapter(chapterId) {
    if (state.mode === 'scroll') {
      if (chapterId === 0) el.scrollViewport.scrollTo({ top: 0, behavior: 'smooth' });
      else scrollToChapter(chapterId);
      return;
    }
    if (chapterId === 0) turnToPage(0);
    else turnToPage(state.chapterStartPages[chapterId] || 1);
  }

  // Label for an arbitrary ratio (scrub preview)
  function labelAtRatio(ratio) {
    if (state.mode === 'scroll') {
      let title = '표지';
      el.constNodes.querySelectorAll('.const-node').forEach((n) => {
        if (Number(n.getAttribute('data-ratio')) <= ratio + 0.0001) {
          const id = Number(n.getAttribute('data-chapter'));
          const chap = (window.NOVEL_DATA.chapters || []).find((c) => c.id === id);
          title = id === CREDITS_CHAPTER_ID ? '그녀의 책' : chap ? chap.fullTitle : '표지';
        }
      });
      return `${title} · ${Math.round(ratio * 100)}%`;
    }
    const idx = Math.round(ratio * (state.pages.length - 1));
    const page = state.pages[idx];
    return page ? `${page.chapterTitle} · ${pageLabel(page)}` : '';
  }

  function commitRatio(ratio) {
    if (state.mode === 'scroll') {
      el.scrollViewport.scrollTo({ top: ratio * scrollMax(), behavior: 'auto' });
    } else {
      turnToPage(Math.round(ratio * (state.pages.length - 1)));
    }
  }

  function setThumb(ratio) {
    const pct = (ratio * 100).toFixed(2) + '%';
    el.constThumb.style.left = `calc(8px + (100% - 16px) * ${ratio.toFixed(4)})`;
    el.constDone.style.width = `calc((100% - 16px) * ${ratio.toFixed(4)})`;
    el.constNodes.querySelectorAll('.const-node').forEach((n) => {
      const r = Number(n.getAttribute('data-ratio'));
      n.classList.toggle('done', r < ratio - 0.0005);
    });
    void pct;
  }

  function bindScrubber() {
    let dragging = false;

    const ratioFromEvent = (e) => {
      const rect = el.constNodes.getBoundingClientRect();
      return clamp01((e.clientX - rect.left) / Math.max(1, rect.width));
    };

    el.constellation.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.const-node')) return; // node handles its own click
      dragging = true;
      el.constellation.classList.add('dragging');
      el.constellation.setPointerCapture(e.pointerId);
      const r = ratioFromEvent(e);
      setThumb(r);
      el.constTip.textContent = labelAtRatio(r);
      clearTimeout(deckHideTimer);
    });

    el.constellation.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const r = ratioFromEvent(e);
      setThumb(r);
      el.constTip.textContent = labelAtRatio(r);
    });

    const finish = (e) => {
      if (!dragging) return;
      dragging = false;
      el.constellation.classList.remove('dragging');
      commitRatio(ratioFromEvent(e));
      armDeckAutoHide();
    };
    el.constellation.addEventListener('pointerup', finish);
    el.constellation.addEventListener('pointercancel', finish);
  }

  // Everything that reflects position: deck labels, constellation, orb ring, ribbon, TOC highlight
  function updateIndicators() {
    const page = state.pages[state.currentPageIndex];
    const ratio = currentRatio();
    const pct = currentPercent();

    el.orbRing.style.setProperty('--p', pct);
    setThumb(ratio);

    let chapterId;
    if (state.mode === 'scroll') {
      chapterId = scrollCurrentChapter();
      const chap = (window.NOVEL_DATA.chapters || []).find((c) => c.id === chapterId);
      el.deckChapter.textContent = chapterId === CREDITS_CHAPTER_ID ? '그녀의 책' : chap ? chap.fullTitle : '표지';
      el.deckPage.textContent = `${pct}% 읽음`;
    } else if (page) {
      chapterId = page.chapterId;
      el.deckChapter.textContent = page.chapterTitle;
      el.deckPage.textContent = page.type === 'content' ? `${pageLabel(page)} · ${pct}%` : pageLabel(page);
    }

    el.constNodes.querySelectorAll('.const-node').forEach((n) => {
      n.classList.toggle('current', Number(n.getAttribute('data-chapter')) === chapterId);
    });

    if (window.SeasonFX) {
      const pageType = state.mode === 'scroll' ? (chapterId === 0 ? 'cover' : 'content') : (page ? page.type : 'cover');
      const s = seasonFor(chapterId, pageType);
      window.SeasonFX.setSeason(s.key, s.density);
    }

    const isMarked = state.mode === 'flip' && isPageBookmarked(state.currentPageIndex);
    el.btnBookmarkPage.classList.toggle('active', isMarked);
    el.pageRibbon.classList.toggle('hidden', !isMarked);

    document.querySelectorAll('.toc-item').forEach((item) => {
      item.classList.toggle('active', Number(item.getAttribute('data-chapter-id')) === chapterId);
    });
    el.drawerProgressLabel.textContent = `${pct}% 읽음`;
    el.drawerProgressFill.style.width = pct + '%';
  }

  // =========================================================================
  // 6. TOC & bookmarks
  // =========================================================================
  function tocItemHtml({ chapterId, motif, num, title, right }) {
    return `
      <li class="toc-item" data-chapter-id="${chapterId}">
        <span class="toc-motif">${motif}</span>
        <div class="toc-item-left"><span class="toc-chap-num">${num}</span><span class="toc-chap-title">${escapeHtml(title)}</span></div>
        <span class="toc-page-num">${right}</span>
      </li>`;
  }

  function renderTocList() {
    const novel = window.NOVEL_DATA;
    if (!novel) return;
    const items = [tocItemHtml({ chapterId: 0, motif: CHAPTER_MOTIFS.cover, num: 'COVER', title: '표지 — 우리가 좋아했던 것들의 행방', right: '표지' })];
    novel.chapters.forEach((chap) => {
      const firstContent = state.pages[(state.chapterStartPages[chap.id] || 0) + 1];
      items.push(tocItemHtml({
        chapterId: chap.id, motif: CHAPTER_MOTIFS[chap.id] || CHAPTER_MOTIFS.cover, num: chap.number, title: chap.subtitle,
        right: `${firstContent && firstContent.pageNo ? firstContent.pageNo : 1}쪽`
      }));
    });
    items.push(tocItemHtml({ chapterId: CREDITS_CHAPTER_ID, motif: CHAPTER_MOTIFS.end, num: 'EPILOGUE', title: '그녀의 책', right: '끝' }));
    el.tocList.innerHTML = items.join('');
    el.tocList.querySelectorAll('.toc-item').forEach((li) => {
      li.addEventListener('click', () => {
        closeOverlays();
        jumpToChapter(Number(li.getAttribute('data-chapter-id')));
      });
    });
  }

  function isPageBookmarked(pageIndex) {
    const page = state.pages[pageIndex];
    if (!page || page.type !== 'content') return false;
    return state.bookmarks.some((b) => b.chapterId === page.chapterId && b.paraIndex >= page.startParaIndex && b.paraIndex <= page.endParaIndex);
  }

  function toggleCurrentPageBookmark() {
    if (state.mode === 'scroll') return;
    const page = state.pages[state.currentPageIndex];
    if (!page || page.type !== 'content') return;
    const existing = state.bookmarks.findIndex((b) => b.chapterId === page.chapterId && b.paraIndex >= page.startParaIndex && b.paraIndex <= page.endParaIndex);
    if (existing >= 0) state.bookmarks.splice(existing, 1);
    else state.bookmarks.unshift({ chapterId: page.chapterId, paraIndex: page.startParaIndex, chapterTitle: page.chapterTitle, snippet: page.snippet, savedAt: new Date().toLocaleDateString('ko-KR') });
    try { localStorage.setItem(STORAGE_KEY_BOOKMARKS, JSON.stringify(state.bookmarks)); } catch (e) {}
    renderBookmarkList();
    updateIndicators();
  }

  function findPageForParagraph(chapterId, paraIndex) {
    for (let i = 1; i < state.pages.length; i++) {
      const p = state.pages[i];
      if (p.type !== 'content' && p.type !== 'credits') continue;
      if (p.chapterId === chapterId && paraIndex >= p.startParaIndex && paraIndex <= p.endParaIndex) return i;
    }
    return state.chapterStartPages[chapterId] || 1;
  }

  function renderBookmarkList() {
    el.bookmarkCountBadge.textContent = String(state.bookmarks.length);
    if (state.bookmarks.length === 0) {
      el.bookmarkList.innerHTML = '';
      el.bookmarkEmptyState.classList.remove('hidden');
      return;
    }
    el.bookmarkEmptyState.classList.add('hidden');
    el.bookmarkList.innerHTML = state.bookmarks.map((bm, i) => {
      const pageIdx = findPageForParagraph(bm.chapterId, bm.paraIndex);
      const folio = (state.pages[pageIdx] && state.pages[pageIdx].pageNo) || '';
      return `
        <li class="bookmark-item" data-bm-index="${i}" data-target-page="${pageIdx}">
          <div class="bookmark-item-top"><span>${escapeHtml(bm.chapterTitle)}</span><span>${folio ? folio + '쪽 · ' : ''}${bm.savedAt}</span></div>
          <p class="bookmark-snippet">${escapeHtml(bm.snippet)}…</p>
        </li>`;
    }).join('');
    el.bookmarkList.querySelectorAll('.bookmark-item').forEach((li) => {
      li.addEventListener('click', () => {
        closeOverlays();
        if (state.mode === 'scroll') { state.mode = 'flip'; saveSettings(); updateModeView(); }
        turnToPage(Number(li.getAttribute('data-target-page')));
      });
    });
  }

  // =========================================================================
  // 7. Audiobook (pre-rendered neural voice) with Web Speech fallback
  // =========================================================================
  const audiobook = { available: false, cues: null, audio: new Audio(), chapterId: 0, paraIndex: -1, ticking: false };
  audiobook.audio.preload = 'metadata'; // 장 파일 전체를 미리 받지 않고 재생할 때 받는다

  async function initAudiobook() {
    audiobook.available = false;
    audiobook.cues = null;
    try {
      const res = await fetch(`audio/${state.ttsVoice}/cues.json`, { cache: 'no-cache' });
      if (!res.ok) return;
      const cues = await res.json();
      if (!cues || !cues.chapters) return;
      // ponytail: audio built from an older text → paragraph cues misalign; use Web Speech until rebuilt
      const stale = (window.NOVEL_DATA.chapters || []).some((c) => ((cues.chapters[String(c.id)] || {}).starts || []).length !== c.paragraphs.length);
      if (stale) { if (el.ttsVoiceNote) el.ttsVoiceNote.textContent = '본문이 고쳐져 내장 오디오북을 다시 만드는 중입니다. 그동안은 브라우저 음성으로 낭독합니다.'; return; }
      audiobook.cues = cues;
      audiobook.available = true;
    } catch (e) {
      /* offline or audio not built: Web Speech fallback stays active */
    }
    if (!audiobook.available && !audiobook.cues && el.ttsVoiceNote && !/다시 만드는 중/.test(el.ttsVoiceNote.textContent)) {
      el.ttsVoiceNote.textContent = '내장 오디오북을 불러오지 못해 브라우저 음성으로 낭독합니다. 선택한 성별에 가장 가까운 한국어 음성을 씁니다.';
    }
  }

  // Switch voice set; a running audiobook resumes at the same paragraph in the new voice
  async function setTtsVoice(key) {
    if (key === state.ttsVoice) return;
    state.ttsVoice = key;
    state.ttsRate = key === 'm' ? 1.3 : 1.0;
    saveSettings();
    applyVisualSettings();
    const resume = audiobook.available && state.ttsStatus === 'playing' ? { c: audiobook.chapterId, p: audiobook.paraIndex } : null;
    if (resume) audiobook.audio.pause();
    audiobook.chapterId = 0;
    await initAudiobook();
    if (resume && audiobook.available) abPlay(resume.c, resume.p);
    else if (!audiobook.available && state.ttsStatus === 'playing') speakCurrentParagraph();
    updateTtsUi();
  }

  const chapterById = (id) => (window.NOVEL_DATA.chapters || []).find((c) => c.id === id);

  function abCue(chapterId) {
    return audiobook.cues && audiobook.cues.chapters[String(chapterId)];
  }

  function abPlay(chapterId, paraIndex) {
    const cue = abCue(chapterId);
    if (!cue) { ttsFinish(); return; }
    const a = audiobook.audio;
    const t = paraIndex < 0 ? 0 : (cue.starts[Math.min(paraIndex, cue.starts.length - 1)] || 0);
    // cues가 바뀌면(다시 녹음) 주소도 바뀌어 옛 음성 캐시를 쓰지 않는다
    const src = `audio/${state.ttsVoice}/ch${chapterId}.mp3?v=${cue.starts.length}-${Math.round((cue.starts[cue.starts.length - 1] || 0) * 1000)}`;
    const needLoad = audiobook.chapterId !== chapterId || !a.src || !a.src.endsWith(src);
    audiobook.chapterId = chapterId;
    audiobook.paraIndex = paraIndex;
    state.ttsStatus = 'playing';
    a.playbackRate = state.ttsRate;

    const seek = () => { try { a.currentTime = t; } catch (e) {} };
    const go = () => {
      seek();
      a.play().catch(() => {});
      // Some servers/browsers drop a seek issued at loadedmetadata; verify once playback actually starts
      if (t > 0.5) {
        a.addEventListener('playing', () => {
          if (audiobook.chapterId === chapterId && audiobook.paraIndex === paraIndex && Math.abs(a.currentTime - t) > 0.5) seek();
        }, { once: true });
      }
    };
    if (needLoad) {
      a.src = src;
      a.addEventListener('loadedmetadata', go, { once: true });
      a.load();
    } else {
      go();
    }
    highlightAudioParagraph(chapterId, paraIndex);
    updateTtsUi();
    if (!audiobook.ticking) { audiobook.ticking = true; requestAnimationFrame(abTick); }
  }

  function abTick() {
    if (!audiobook.available || state.ttsStatus !== 'playing') { audiobook.ticking = false; return; }
    const a = audiobook.audio;
    const cue = abCue(audiobook.chapterId);
    if (cue && !a.paused && !a.seeking) {
      const t = a.currentTime;
      let i = audiobook.paraIndex;
      while (i + 1 < cue.starts.length && t >= cue.starts[i + 1] - 0.015) i++;
      if (i !== audiobook.paraIndex) {
        // No pause/resume here: the rendered audio already holds ~1s of silence at each boundary,
        // and a pause/play cycle clips the first words after it (Bluetooth sinks drop up to a second).
        audiobook.paraIndex = i;
        highlightAudioParagraph(audiobook.chapterId, i);
        updateTtsUi();
      }
    }
    requestAnimationFrame(abTick);
  }

  audiobook.audio.addEventListener('ended', () => {
    if (state.ttsStatus !== 'playing') return;
    const next = audiobook.chapterId + 1;
    if (!abCue(next)) { ttsFinish(); return; }
    if (state.mode === 'flip') {
      turnToPage(state.chapterStartPages[next] || state.currentPageIndex + 1, 'forward', () => abPlay(next, -1));
    } else {
      scrollToChapter(next);
      abPlay(next, -1);
    }
  });

  audiobook.audio.addEventListener('error', () => {
    if (state.ttsStatus !== 'playing') return;
    audiobook.available = false; // fall back to Web Speech from here on
    el.ttsStatusText.textContent = '오디오를 불러오지 못해 브라우저 음성으로 전환';
    state.ttsStatus = 'stopped';
    setTimeout(ttsStartFromCurrentPage, 600);
  });

  function clearTtsHighlight() {
    document.querySelectorAll('.tts-reading-active').forEach((n) => n.classList.remove('tts-reading-active'));
  }

  // Highlight paragraph i of chapter; follows the reading across pages / scroll
  function highlightAudioParagraph(chapterId, i) {
    clearTtsHighlight();
    if (i < 0) return; // chapter title segment
    if (state.mode === 'scroll') {
      const sec = document.getElementById(`scroll-chap-${chapterId}`);
      const p = sec && sec.querySelectorAll('p')[i];
      if (!p) return;
      p.classList.add('tts-reading-active');
      const vr = el.scrollViewport.getBoundingClientRect();
      const pr = p.getBoundingClientRect();
      if (pr.top < vr.top + 90 || pr.bottom > vr.bottom - 160) p.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    const idx = findPageForParagraph(chapterId, i);
    const apply = () => {
      const page = state.pages[state.currentPageIndex];
      if (!page || page.type !== 'content') return;
      const node = el.currentPage.querySelectorAll('p.novel-para')[i - page.startParaIndex];
      if (node) node.classList.add('tts-reading-active');
    };
    if (idx === state.currentPageIndex) apply();
    else if (state.isFlipping) setTimeout(() => highlightAudioParagraph(chapterId, i), 560);
    else turnToPage(idx, idx > state.currentPageIndex ? 'forward' : 'backward', apply);
  }

  // ---- Web Speech fallback ----
  const synth = window.speechSynthesis || null;
  let cachedVoice = null; // { key: 'm'|'f', voice }
  let currentUtterance = null;
  const MALE_KEYWORDS = ['injoon', '인준', 'hyunsu', '현수', 'bongjin', '봉진', 'gookmin', '국민', 'male', '남성', '민수', '태민'];
  const NEURAL_RE = /natural|online|neural|premium|enhanced|wavenet|studio/i;

  function getKoreanVoices() {
    if (!synth) return [];
    return (synth.getVoices() || []).filter((v) => /^ko/i.test(v.lang || '') || /한국어|korean/i.test(v.name || ''));
  }
  const isLikelyMaleVoice = (v) => !!v && MALE_KEYWORDS.some((kw) => v.name.toLowerCase().includes(kw));
  // Prefer voices matching the chosen gender, then neural/online quality
  function scoreVoice(v) {
    const n = v.name.toLowerCase();
    const genderMatch = isLikelyMaleVoice(v) === (state.ttsVoice === 'm');
    return (genderMatch ? 100 : 0) + (NEURAL_RE.test(n) ? 50 : 0) + (n.includes('google') ? 20 : 0) + (v.localService === false ? 10 : 0);
  }
  function resolveTtsVoice() {
    if (!cachedVoice || cachedVoice.key !== state.ttsVoice) {
      const ko = getKoreanVoices();
      cachedVoice = { key: state.ttsVoice, voice: ko.length ? ko.slice().sort((a, b) => scoreVoice(b) - scoreVoice(a))[0] : null };
    }
    return cachedVoice.voice;
  }
  if (synth && typeof synth.onvoiceschanged !== 'undefined') {
    synth.onvoiceschanged = () => { cachedVoice = null; };
  }

  function cancelSpeechInternal() {
    currentUtterance = null;
    if (synth) { synth.cancel(); if (synth.paused) synth.resume(); }
  }

  // Split long text into ≤150-char sentence chunks: Chrome silently stops long utterances (~15 s) on network voices
  function chunkSentences(text) {
    const parts = text.match(/[^.!?。…”]+[.!?。…”]*\s*/g) || [text];
    const chunks = [];
    let cur = '';
    for (const p of parts) {
      if ((cur + p).length > 150 && cur) { chunks.push(cur.trim()); cur = p; } else cur += p;
    }
    if (cur.trim()) chunks.push(cur.trim());
    return chunks;
  }

  function speakText(text, onDone) {
    cancelSpeechInternal();
    const chunks = chunkSentences(text);
    let k = 0;
    const speakNext = () => {
      if (k >= chunks.length) { onDone(); return; }
      const utter = new SpeechSynthesisUtterance(chunks[k++]);
      utter.lang = 'ko-KR';
      const voice = resolveTtsVoice();
      if (voice) utter.voice = voice;
      // Male set reads low and slow; if only a female system voice exists for 'm', drop pitch to approximate
      utter.pitch = state.ttsVoice === 'm' ? (isLikelyMaleVoice(voice) ? 0.85 : 0.72) : 0.95;
      utter.rate = state.ttsRate * (state.ttsVoice === 'm' ? 0.85 : 0.92);
      const finish = () => { if (currentUtterance !== utter || state.ttsStatus !== 'playing') return; speakNext(); };
      utter.onend = finish;
      utter.onerror = (ev) => { if (currentUtterance !== utter) return; if (ev.error === 'interrupted' || ev.error === 'canceled') return; finish(); };
      currentUtterance = utter;
      // Chrome drops a speak() issued synchronously after cancel(); yield one tick
      setTimeout(() => { if (currentUtterance === utter) synth.speak(utter); }, 40);
    };
    speakNext();
  }

  function ttsAdvancePage() {
    clearTtsHighlight();
    if (state.currentPageIndex < state.pages.length - 1) {
      state.ttsParaOffset = 0;
      turnToPage(state.currentPageIndex + 1, 'forward', () => { if (state.ttsStatus === 'playing') speakCurrentParagraph(); });
    } else {
      ttsFinish();
    }
  }

  function speakCurrentParagraph() {
    if (!synth) { el.ttsStatusText.textContent = '이 브라우저는 음성 낭독을 지원하지 않습니다'; return; }
    if (state.mode === 'scroll') { state.mode = 'flip'; saveSettings(); updateModeView(); }
    const page = state.pages[state.currentPageIndex];
    if (!page) return;
    if (page.type === 'cover') { state.ttsStatus = 'playing'; state.ttsParaOffset = 0; updateTtsUi(); ttsAdvancePage(); return; }
    if (page.type === 'credits') { ttsFinish(); return; }
    if (page.type === 'chapter') { state.ttsStatus = 'playing'; updateTtsUi(); speakText(`${page.chapterNumber}. ${page.chapterSubtitle}.`, ttsAdvancePage); return; }

    const paraNodes = el.currentPage.querySelectorAll('p.novel-para');
    if (state.ttsParaOffset >= paraNodes.length) { ttsAdvancePage(); return; }
    const text = (paraNodes[state.ttsParaOffset].textContent || '').trim();
    if (!text) { state.ttsParaOffset++; speakCurrentParagraph(); return; }
    clearTtsHighlight();
    paraNodes[state.ttsParaOffset].classList.add('tts-reading-active');
    state.ttsStatus = 'playing';
    updateTtsUi();
    speakText(text, () => { state.ttsParaOffset++; speakCurrentParagraph(); });
  }

  // ---- Unified TTS controls ----
  function ttsOpenCapsule() {
    el.audioCapsule.classList.remove('hidden');
    el.scrollContent.classList.add('tts-open');
  }

  function ttsStartFromCurrentPage() {
    ttsOpenCapsule();
    if (audiobook.available) {
      if (state.mode === 'scroll') {
        const { chapterId, paraIndex } = scrollAnchorParagraph();
        abPlay(chapterId, paraIndex);
        return;
      }
      const page = state.pages[state.currentPageIndex];
      if (!page || page.type === 'cover') { turnToPage(1, 'forward', () => abPlay(1, -1)); state.ttsStatus = 'playing'; updateTtsUi(); return; }
      if (page.type === 'chapter') { abPlay(page.chapterId, -1); return; }
      if (page.type === 'credits') { ttsFinish(); return; }
      abPlay(page.chapterId, page.startParaIndex);
      return;
    }
    state.ttsStatus = 'playing';
    state.ttsParaOffset = 0;
    speakCurrentParagraph();
  }

  function ttsPause() {
    state.ttsStatus = 'paused';
    if (audiobook.available) audiobook.audio.pause();
    else if (synth && synth.speaking) synth.pause();
    updateTtsUi();
  }

  function ttsResume() {
    state.ttsStatus = 'playing';
    if (audiobook.available) {
      const a = audiobook.audio;
      try { a.currentTime = Math.max(0, a.currentTime - 0.8); } catch (e) {} // back up a little so nothing is lost on resume
      a.play().catch(() => {});
      if (!audiobook.ticking) { audiobook.ticking = true; requestAnimationFrame(abTick); }
    } else if (synth && synth.paused) {
      synth.resume();
    } else {
      speakCurrentParagraph();
    }
    updateTtsUi();
  }

  function ttsTogglePlay() {
    if (state.ttsStatus === 'playing') ttsPause();
    else if (state.ttsStatus === 'paused') ttsResume();
    else ttsStartFromCurrentPage();
  }

  // Silence without changing status (used while a manual page turn is in flight)
  function ttsHold() {
    if (audiobook.available) audiobook.audio.pause();
    else cancelSpeechInternal();
  }

  function ttsResumeOnCurrentPage() {
    if (state.ttsStatus !== 'playing') return;
    if (audiobook.available) {
      const page = state.pages[state.currentPageIndex];
      if (!page || page.type === 'cover') { abPlay(1, -1); return; }
      if (page.type === 'chapter') { abPlay(page.chapterId, -1); return; }
      if (page.type === 'credits') { ttsFinish(); return; }
      abPlay(page.chapterId, page.startParaIndex);
    } else {
      state.ttsParaOffset = 0;
      speakCurrentParagraph();
    }
  }

  function ttsStop() {
    state.ttsStatus = 'stopped';
    if (audiobook.available) { audiobook.audio.pause(); audiobook.paraIndex = -1; }
    cancelSpeechInternal();
    state.ttsParaOffset = 0;
    clearTtsHighlight();
    updateTtsUi();
  }

  function ttsFinish() {
    ttsStop();
    el.ttsStatusText.textContent = '완독 완료';
  }

  function ttsClose() {
    ttsStop();
    el.audioCapsule.classList.add('hidden');
    el.scrollContent.classList.remove('tts-open');
  }

  function ttsSetRate(rate) {
    state.ttsRate = rate;
    if (audiobook.available) audiobook.audio.playbackRate = rate;
    else if (state.ttsStatus === 'playing') speakCurrentParagraph();
    updateTtsUi();
  }

  function cycleTtsSpeed() {
    const speeds = [0.9, 1.0, 1.1, 1.25, 1.3];
    const idx = speeds.findIndex((s) => Math.abs(s - state.ttsRate) < 0.03);
    ttsSetRate(speeds[(idx + 1) % speeds.length]);
  }

  // Tap-to-read: paragraph `offset` on the current flip page
  function ttsFromPageParagraph(offset) {
    if (state.isFlipping) return;
    const page = state.pages[state.currentPageIndex];
    if (!page || page.type !== 'content') return;
    ttsOpenCapsule();
    if (audiobook.available) { abPlay(page.chapterId, page.startParaIndex + offset); return; }
    cancelSpeechInternal();
    state.ttsParaOffset = Math.max(0, offset);
    state.ttsStatus = 'playing';
    speakCurrentParagraph();
  }

  function paragraphUnderPointer(e) {
    if (el.audioCapsule.classList.contains('hidden')) return null;
    if (typeof e.clientX !== 'number') return null;
    const page = state.pages[state.currentPageIndex];
    if (!page || page.type !== 'content') return null;
    const stack = document.elementsFromPoint(e.clientX, e.clientY) || [];
    return stack.find((n) => n.matches && n.matches('#currentPage p.novel-para')) || null;
  }

  function updateTtsUi() {
    const isPlaying = state.ttsStatus === 'playing';
    const isPaused = state.ttsStatus === 'paused';
    el.btnOpenTts.classList.toggle('active', isPlaying || isPaused);
    el.ttsWaveDot.classList.toggle('speaking', isPlaying);
    el.orb.classList.toggle('playing', isPlaying);
    el.ttsPlayIcon.textContent = isPlaying ? '⏸' : '▶';
    const rateLabel = String(Math.round(state.ttsRate * 100) / 100);
    el.btnTtsSpeed.textContent = (rateLabel.includes('.') ? rateLabel : rateLabel + '.0') + '×';

    let chapLabel = '';
    if (audiobook.available && audiobook.chapterId) {
      const c = chapterById(audiobook.chapterId);
      chapLabel = c ? c.number : '';
    } else {
      const page = state.pages[state.currentPageIndex];
      chapLabel = (page && page.chapterNumber) || '';
    }
    const voiceTag = audiobook.available ? (state.ttsVoice === 'f' ? ' · 여성' : ' · 남성') : '';
    if (isPlaying) el.ttsStatusText.textContent = `${chapLabel} 낭독 중${voiceTag}`;
    else if (isPaused) el.ttsStatusText.textContent = `일시정지 · ${chapLabel}`;
    else el.ttsStatusText.textContent = '문단을 탭하면 그곳부터 읽어요';
  }

  // =========================================================================
  // 8. Starfield
  // =========================================================================
  function initStarfield() {
    const canvas = el.starCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let stars = [];
    let shoot = null;

    function resize() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      const count = Math.floor((canvas.width * canvas.height) / 13000);
      stars = Array.from({ length: Math.min(110, Math.max(30, count)) }, () => ({
        x: Math.random() * canvas.width, y: Math.random() * canvas.height,
        r: Math.random() * 1.4 + 0.35, phase: Math.random() * Math.PI * 2, speed: Math.random() * 0.016 + 0.004
      }));
    }
    resize();
    window.addEventListener('resize', resize);

    function draw() {
      if (state.theme === 'starlight') {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        for (const s of stars) {
          s.phase += s.speed;
          const alpha = 0.22 + 0.55 * Math.sin(s.phase);
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(216, 181, 106, ${Math.max(0.06, alpha)})`;
          ctx.fill();
        }
        if (!shoot && Math.random() < 0.0014) {
          shoot = { x: canvas.width * (0.3 + Math.random() * 0.65), y: canvas.height * Math.random() * 0.4, vx: -4.2, vy: 2.6, life: 1, len: 110 };
        }
        if (shoot) {
          const tx = shoot.x + shoot.len * 0.85, ty = shoot.y - shoot.len * 0.53;
          const grad = ctx.createLinearGradient(shoot.x, shoot.y, tx, ty);
          grad.addColorStop(0, `rgba(242, 220, 163, ${0.9 * shoot.life})`);
          grad.addColorStop(1, 'rgba(242, 220, 163, 0)');
          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(shoot.x, shoot.y); ctx.lineTo(tx, ty); ctx.stroke();
          shoot.x += shoot.vx; shoot.y += shoot.vy; shoot.life -= 0.018;
          if (shoot.life <= 0) shoot = null;
        }
      }
      requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  }

  // =========================================================================
  // 9. Events
  // =========================================================================
  // 목차 창의 제목은 한 줄: 글자 크기를 줄여 들어가게 하고, 그래도 넘치면 말줄임(...)
  function fitTocTitles() {
    document.querySelectorAll('#tocList .toc-chap-title').forEach((t) => {
      t.style.fontSize = '';
      t.title = t.textContent.trim();
      let size = parseFloat(getComputedStyle(t).fontSize);
      const floor = Math.min(size, 11);
      while (t.scrollWidth > t.clientWidth + 0.5 && size > floor) { size -= 0.5; t.style.fontSize = size + 'px'; }
    });
  }
  let overlayReturnFocus = null;
  function openOverlay(panel, focusEl) {
    overlayReturnFocus = document.activeElement;
    panel.classList.remove('hidden');
    el.drawerBackdrop.classList.remove('hidden');
    setTimeout(() => (focusEl || panel).focus(), 30);
  }
  function trapOverlayFocus(e) {
    if (e.key !== 'Tab') return;
    const panel = [el.settingsPanel, el.tocDrawer].find((p) => !p.classList.contains('hidden'));
    if (!panel) return;
    const items = Array.from(panel.querySelectorAll('button, a[href], input, [tabindex]:not([tabindex="-1"])')).filter((n) => n.offsetParent !== null && !n.closest('.hidden'));
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (!panel.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  function closeOverlays() {
    const wasOpen = !el.tocDrawer.classList.contains('hidden') || !el.settingsPanel.classList.contains('hidden');
    el.tocDrawer.classList.add('hidden');
    el.settingsPanel.classList.add('hidden');
    el.drawerBackdrop.classList.add('hidden');
    if (wasOpen) {
      // 여는 버튼은 덱과 함께 숨으므로, 보이지 않으면 덱을 여는 별 버튼으로 돌려보낸다
      const back = overlayReturnFocus && overlayReturnFocus.offsetParent !== null && !overlayReturnFocus.closest('.hidden') ? overlayReturnFocus : document.getElementById('orb');
      if (back && back.focus) back.focus();
      overlayReturnFocus = null;
    }
  }

  function checkSavedProgressToast() {
    if (RESTART_READING) return;
    try {
      const raw = localStorage.getItem(STORAGE_KEY_PROGRESS);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (!saved || !saved.chapterId) return;
      const targetPage = findPageForParagraph(saved.chapterId, saved.paraIndex || 0);
      const target = state.pages[targetPage];
      if (target && target.type === 'content' && target.pageNo > 1) {
        el.resumeToastMsg.textContent = `${saved.chapterTitle} · ${target.pageNo}쪽부터`;
        el.resumeToast.classList.remove('hidden');
        el.btnResumeYes.onclick = () => { el.resumeToast.classList.add('hidden'); turnToPage(targetPage, 'forward'); };
        el.btnResumeClose.onclick = () => el.resumeToast.classList.add('hidden');
        setTimeout(() => el.resumeToast.classList.add('hidden'), 8000);
      }
    } catch (e) {}
  }

  function preservePositionAndRepaginate() {
    const cur = state.pages[state.currentPageIndex];
    const type = cur ? cur.type : 'cover';
    const chapId = cur ? cur.chapterId : 0;
    const paraIdx = cur ? cur.startParaIndex : 0;
    paginateNovel();
    renderTocList();
    renderBookmarkList();
    if (type === 'cover') state.currentPageIndex = 0;
    else if (type === 'chapter') state.currentPageIndex = state.chapterStartPages[chapId] || 1;
    else state.currentPageIndex = findPageForParagraph(chapId, paraIdx);
    renderCurrentPage();
    buildConstellation();
    updateIndicators();
  }

  function bindEvents() {
    // Page zones — while the audiobook capsule is open, tapping a paragraph reads from there
    const zoneClick = (fallback) => (e) => {
      // The zone overlay sits above the page, so cover/credits buttons underneath get the tap forwarded
      const btn = (document.elementsFromPoint(e.clientX, e.clientY) || []).find((n) => n.matches && n.matches('#currentPage [data-action], #currentPage a[href]'));
      if (btn) { btn.click(); return; }
      const para = paragraphUnderPointer(e);
      if (para) {
        ttsFromPageParagraph(Array.from(el.currentPage.querySelectorAll('p.novel-para')).indexOf(para));
        return;
      }
      fallback();
    };
    el.zonePrev.addEventListener('click', zoneClick(prevPage));
    el.zoneNext.addEventListener('click', zoneClick(nextPage));
    el.zoneCenter.addEventListener('click', zoneClick(toggleDeck));

    // Scroll mode: paragraphs are directly tappable while the capsule is open
    el.scrollContent.addEventListener('click', (e) => {
      const p = e.target.closest('.scroll-chapter-block p');
      if (!p) { if (!e.target.closest('button, a')) toggleDeck(); return; }
      if (el.audioCapsule.classList.contains('hidden')) { toggleDeck(); return; }
      const sec = p.closest('.scroll-chapter-block');
      const idx = Array.from(sec.querySelectorAll('p')).indexOf(p);
      if (audiobook.available) abPlay(Number(sec.getAttribute('data-chapter-id')), idx);
    });

    // Swipe
    let tx = 0, ty = 0;
    el.bookViewport.addEventListener('touchstart', (e) => { if (e.touches.length === 1) { tx = e.touches[0].clientX; ty = e.touches[0].clientY; } }, { passive: true });
    el.bookViewport.addEventListener('touchend', (e) => {
      if (e.changedTouches.length !== 1) return;
      const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty;
      if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.4) { if (dx < 0) nextPage(); else prevPage(); }
    }, { passive: true });

    // Orb & deck
    el.orb.addEventListener('click', toggleDeck);
    el.deck.addEventListener('pointerdown', armDeckAutoHide);
    bindScrubber();

    // Scroll sync → orb ring, deck labels, thumb
    let scrollRaf = 0;
    el.scrollViewport.addEventListener('scroll', () => {
      if (scrollRaf) return;
      scrollRaf = requestAnimationFrame(() => { scrollRaf = 0; updateIndicators(); });
    }, { passive: true });

    // Keyboard
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { closeOverlays(); hideDeck(); return; }
      trapOverlayFocus(e);
      if (state.mode !== 'flip') return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); nextPage(); }
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); prevPage(); }
    });

    // TOC drawer
    el.btnOpenToc.addEventListener('click', () => {
      renderTocList(); renderBookmarkList(); updateIndicators();
      hideDeck();
      el.settingsPanel.classList.add('hidden');
      openOverlay(el.tocDrawer, el.btnCloseToc);
      fitTocTitles();
    });
    el.btnCloseToc.addEventListener('click', closeOverlays);
    el.drawerBackdrop.addEventListener('click', closeOverlays);
    el.tabBtnToc.addEventListener('click', () => {
      el.tabBtnToc.classList.add('active'); el.tabBtnBookmarks.classList.remove('active');
      el.tabPanelToc.classList.remove('hidden'); el.tabPanelBookmarks.classList.add('hidden');
    });
    el.tabBtnBookmarks.addEventListener('click', () => {
      el.tabBtnBookmarks.classList.add('active'); el.tabBtnToc.classList.remove('active');
      el.tabPanelBookmarks.classList.remove('hidden'); el.tabPanelToc.classList.add('hidden');
    });

    el.btnBookmarkPage.addEventListener('click', () => { toggleCurrentPageBookmark(); armDeckAutoHide(); });

    // Settings
    el.btnOpenSettings.addEventListener('click', () => {
      hideDeck();
      el.tocDrawer.classList.add('hidden');
      openOverlay(el.settingsPanel, el.btnCloseSettings);
    });
    el.btnCloseSettings.addEventListener('click', closeOverlays);

    if (el.seasonToggle) {
      el.seasonToggle.addEventListener('click', () => {
        state.seasonFx = !state.seasonFx;
        applyVisualSettings();
        saveSettings();
      });
    }

    document.querySelectorAll('[data-theme-select]').forEach((btn) => btn.addEventListener('click', () => {
      state.theme = btn.getAttribute('data-theme-select'); applyVisualSettings(); saveSettings();
    }));
    document.querySelectorAll('[data-font-select]').forEach((btn) => btn.addEventListener('click', () => {
      state.fontKey = btn.getAttribute('data-font-select'); applyVisualSettings(); saveSettings();
      if (state.mode === 'flip') preservePositionAndRepaginate(); else buildConstellation();
    }));
    const stepSetting = (apply) => () => {
      apply(); applyVisualSettings(); saveSettings();
      if (state.mode === 'flip') preservePositionAndRepaginate(); else { buildConstellation(); updateIndicators(); }
    };
    el.btnFontDec.addEventListener('click', stepSetting(() => { if (state.fontSize > 14) state.fontSize -= 1; }));
    el.btnFontInc.addEventListener('click', stepSetting(() => { if (state.fontSize < 26) state.fontSize += 1; }));
    el.btnLineDec.addEventListener('click', stepSetting(() => { if (state.lineHeight > 1.55) state.lineHeight = Number((state.lineHeight - 0.1).toFixed(2)); }));
    el.btnLineInc.addEventListener('click', stepSetting(() => { if (state.lineHeight < 2.35) state.lineHeight = Number((state.lineHeight + 0.1).toFixed(2)); }));

    // Mode toggle
    el.btnToggleMode.addEventListener('click', () => {
      state.mode = state.mode === 'flip' ? 'scroll' : 'flip';
      saveSettings();
      updateModeView();
      armDeckAutoHide();
    });

    // Audiobook
    el.btnOpenTts.addEventListener('click', () => {
      hideDeck();
      if (el.audioCapsule.classList.contains('hidden')) ttsStartFromCurrentPage();
      else ttsTogglePlay();
    });
    el.btnTtsPlayPause.addEventListener('click', ttsTogglePlay);
    el.btnTtsStop.addEventListener('click', ttsStop);
    el.btnTtsSpeed.addEventListener('click', cycleTtsSpeed);
    el.btnTtsClose.addEventListener('click', ttsClose);
    document.querySelectorAll('[data-voice-select]').forEach((btn) => btn.addEventListener('click', () => setTtsVoice(btn.getAttribute('data-voice-select'))));

    document.addEventListener('click', (e) => {
      if (e.target.closest('[data-action="back-to-library"]')) saveReadingProgress();
    });
    window.addEventListener('beforeunload', () => { cancelSpeechInternal(); });

    let resizeTimer = null;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (state.mode === 'flip') preservePositionAndRepaginate(); else { buildConstellation(); updateIndicators(); }
      }, 220);
    });
  }

  // =========================================================================
  // 10. Init
  // =========================================================================
  function init() {
    if (RESTART_READING) {
      const url = new URL(window.location.href);
      url.searchParams.delete('restart');
      history.replaceState(history.state, '', url.pathname + url.search + url.hash);
    }
    loadSavedSettings();
    if (window.SeasonFX && el.seasonCanvas) window.SeasonFX.init(el.seasonCanvas, document.getElementById('bookStage'));
    applyVisualSettings();
    el.modeIcon.innerHTML = MODE_ICONS.flip;
    initStarfield();
    paginateNovel();
    renderTocList();
    renderBookmarkList();
    renderCurrentPage();
    buildConstellation();
    if (state.mode === 'scroll') updateModeView();
    updateIndicators();
    bindEvents();
    initAudiobook();
    if (START_CHAPTER && state.chapterStartPages[START_CHAPTER] !== undefined) {
      if (state.mode === 'scroll') scrollToChapter(START_CHAPTER);
      else { state.currentPageIndex = state.chapterStartPages[START_CHAPTER]; renderCurrentPage(false); updateIndicators(); }
      const url = new URL(window.location.href);
      url.searchParams.delete('ch');
      history.replaceState(history.state, '', url.pathname + url.search + url.hash);
    } else checkSavedProgressToast();

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => { if (state.mode === 'flip') preservePositionAndRepaginate(); });
    }
  }

  // Debug/test handle (read-only use)
  window.__reader = { state, audiobook };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

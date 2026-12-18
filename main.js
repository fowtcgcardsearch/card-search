/**　詳細検索_初期値の設定（検索項目が増えた場合はここをメンテ） */
const INITIAL_FORM_VALUES = {
  'det-text-input': '',
  'chk-name': true,
  'chk-text': true,
  'chk-no': false,
  'chk-flavor': false,
  'chk-light': false,
  'chk-fire': false,
  'chk-water': false,
  'chk-wind': false,
  'chk-darkness': false,
  'chk-void': false,
  'color-single': false,
  'color-multi': false,
  'cost-odd': false,
  'cost-even': false,
  'chara-moon': false,
  'chara-time': false,
  'chara-void': false,
  'chara-x': false,
  'det-search-mode': 'fuzzy',
  'det-attri-mode': 'any',
  'det-type-mode': 'or',
  'det-race-mode': 'or',
  'det-cost-op': 'eq',
  'det-divinity-op': 'eq',
  'det-atk-op': 'eq',
  'det-def-op': 'eq',
  'det-total-cost': '',
  'det-divinity': '',
  'det-atk': '',
  'det-def': ''
};

let allCards = [];               // カード全量
let cardNameExactIndex = new Map();
let cardNameNormalizedIndex = new Map();
let latestCardMap = {};          // 最新のカードとカードNoのマップ
let cardReferenceMap = {};       // 逆引き参照マップ
let filteredCards = [];          // 各検索条件によりフィルターされたカード
let searchResultCards = [];      // フォーマット適用前の検索結果
let currentPage = 1;             // 現在のページ数
let raceMapping = {};            // 種族を英語名と日本語名でマッピングするための補助変数
let keywords = {};               // キーワード能力を管理しツールチップを作成するための補助変数
let expansionRelations = {};     // 収録弾の紐づけリスト
let currentCardsETag = null;     // 現在読み込んでいるJSONの識別子を保持する変数
let currentVersionKey = null;    // 現在読み込んでいるJSONの更新履歴を保持する変数
let activeKeywordTooltip = null; // 表示中のキーワードツールチップを保持する変数
let keywordTooltipTimer = null;  // キーワードにマウスオーバーした時間を計測する変数
const LIFE_ITEM_TYPES = [
  { symbol: '◆', name: '光の宝石', tone: 'light' },
  { symbol: '◆', name: '炎の宝石', tone: 'fire' },
  { symbol: '◆', name: '水の宝石', tone: 'water' },
  { symbol: '◆', name: '風の宝石', tone: 'wind' },
  { symbol: '◆', name: '闇の宝石', tone: 'dark' },
  { symbol: '◈', name: '光のクリスタル', tone: 'light' },
  { symbol: '◈', name: '闇のクリスタル', tone: 'dark' },
  { symbol: '◉', name: '水のクルー', tone: 'water' },
  { symbol: '✦', name: 'その他', tone: 'other' }
];
let lifeGameSettings = { playerCount: 2, startingLife: 4000 };
let lifePlayerTotals = [];
let lifePlayerCrystals = [];
let lifePlayerItems = [];
let activeLifeItemPlayer = null;
let lifeFeedbackTotals = [];
let lifeFeedbackTimers = [];
let lifeTextMeasureContext = null;
let lifeToolScrollY = null;
let lifeToolHistoryEntryActive = false;
let lifeToolHistoryDepth = 0;
let lifeToolHistoryState = null;
let lifeToolCurrentView = null;
let lifeToolSettingsTransitionPending = false;
let lifeToolExitConfirmed = false;
let lifePreviousViewportContent = null;
let lifeConfirmAction = null;
let lifeConfirmCancelAction = null;

// ------------------------------------------------------------------------------------------------------------------
// 初期表示用関数
// ------------------------------------------------------------------------------------------------------------------

/**
 * 画面の初期化処理
 */
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById("loading-overlay").style.display = "flex";
  
  // ヘッダータイトルのクリックイベント
  const headerLogo = document.getElementById('header-logo');
  if (headerLogo) {
    headerLogo.addEventListener('click', () => {
      resetToHomeScreen();
    });
  }

  document.addEventListener('click', event => {
    const menu = document.getElementById('header-tool-menu');
    if (menu && !menu.hidden && !event.target.closest('.header-menu-wrap')) {
      closeToolMenu();
    }
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      closeToolMenu();
      const confirmationDialog = document.getElementById('life-confirm-dialog');
      if (confirmationDialog?.open) return;
      if (!document.getElementById('life-item-manager').hidden) {
        closeLifeItemManager();
        return;
      }
      if (!document.getElementById('life-options').hidden) {
        closeLifeOptions();
        return;
      }
      confirmReturnToSearch();
    }
  });

  // スクロールするたびに位置を記憶（負荷軽減のためrequestAnimationFrame等の利用も可）
  window.addEventListener('scroll', () => {
    // モーダル表示中（bodyがfixedのとき）は保存しない
    if (document.body.style.position !== 'fixed') {
      sessionStorage.setItem('scrollY', window.scrollY || document.documentElement.scrollTop);
    }
  });

  window.addEventListener('resize', () => {
    document.querySelectorAll('#life-player-board .life-total').forEach(fitLifeTotal);
  });

  // JSONファイルからプルダウンとカードデータを作成
  loadInitialData();
  // 他に既存の初期化処理（最初のデータ読み込みなど）があればここに並べて記述してください
  const detailModal = document.getElementById("detail-modal");
  if (detailModal) {
    detailModal.addEventListener("click", function(event) {
      // モーダルの背景そのものをクリックした場合だけ閉じる
      if (event.target === detailModal) {
        closeModal();
      }
    });
  }
  const keywordModalContent = document.querySelector("#keyword-list-modal > div");
  if (keywordModalContent) {
    let lastTapTime = 0;
    keywordModalContent.addEventListener("touchend", (event) => {
      if (event.target.closest("button, a, input, select")) {
        return;
      }

      const currentTime = new Date().getTime();
      const tapLength = currentTime - lastTapTime;

      if (tapLength < 300 && tapLength > 0) {
        closeKeywordModal();
        event.preventDefault();
      }
      lastTapTime = currentTime;
    });
  }
  const modalContent = document.querySelector(".modal-content");
  if (modalContent) {
    modalContent.addEventListener("scroll", function() {
      hideKeywordTooltip();
    }, { passive: true });

    let touchStartX = 0;
    let touchStartY = 0;
    let lastTapTime = 0;

    // タッチ開始時の座標を取得
    modalContent.addEventListener("touchstart", (e) => {
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    }, { passive: true });

    modalContent.addEventListener("touchend", (e) => {
      // ボタンやリンク、テキストのタップ時は動作させない
      if (e.target.closest("button, a, input, select, .keyword-tooltip, .reprint-item")) {
        return;
      }

      const touchEndX = e.changedTouches[0].clientX;
      const touchEndY = e.changedTouches[0].clientY;

      const diffX = touchEndX - touchStartX;
      const diffY = touchEndY - touchStartY;

      // --- スワイプ判定 (横移動が50px以上かつ、縦移動より横移動が大きい場合) ---
      if (Math.abs(diffX) > 50 && Math.abs(diffX) > Math.abs(diffY)) {
        const btns = document.querySelectorAll('.modal-nav-btn');
        if (diffX > 0) {
          // 右スワイプ → 前のカードへ
          if (btns[0] && !btns[0].disabled) btns[0].click();
        } else {
          // 左スワイプ → 次のカードへ
          if (btns[1] && !btns[1].disabled) btns[1].click();
        }
        return;
      }

      const currentTime = new Date().getTime();
      const tapLength = currentTime - lastTapTime;

      // 300ms以内の連続タップをダブルタップと判定
      if (tapLength < 300 && tapLength > 0) {
        closeModal();
        e.preventDefault();
      }
      lastTapTime = currentTime;
    });
  }
  initAutoUpdateCheck();
});

/**
* 初期処理にてjsonファイルを読み込む
*/
function loadInitialData() {
  // 自ドメイン（GitHub Pages）内の JSON ファイルを相対パスで取得
  Promise.all([
    fetch('./data/cards.json').then(res => res.json()),
    fetch('./data/master.json').then(res => res.json())
  ])
  .then(([cardData, options]) => {
    console.log("GitHubからのデータ取得成功");
    if (options) {
      raceMapping = options.raceMap; // ここで保存
      keywords = options.keywords
      setupSearchDropdowns(options);
      expansionRelations = options.expRelations || {};
  
      // 色構成チェックの排他制御
      const singleChk = document.getElementById('color-single');
      const multiChk = document.getElementById('color-multi');
  
      // 単色のみがチェックされたら、多色のみを外す
      singleChk.addEventListener('change', () => {
        if (singleChk.checked) {
          multiChk.checked = false;
        }
      });
      // 多色のみがチェックされたら、単色のみを外す
      multiChk.addEventListener('change', () => {
        if (multiChk.checked) {
          singleChk.checked = false;
        }
      });

      const oddCostChk = document.getElementById('cost-odd');
      const evenCostChk = document.getElementById('cost-even');
      oddCostChk.addEventListener('change', () => {
        if (oddCostChk.checked) evenCostChk.checked = false;
      });
      evenCostChk.addEventListener('change', () => {
        if (evenCostChk.checked) oddCostChk.checked = false;
      });
    }
    if (cardData) loadCardData(cardData);
  })
  .catch(err => {
    console.error("データ読み込みエラー:", err);
    alert("データの読み込みに失敗しました。");
  });
}

/**
 * データベースからカードデータを取得する処理
 */
function loadCardData(data) {
  allCards = data.cards.filter(card => card.enName !== "カード名（英語）" && card.jpName !== "カード名（日本語）")
                  .map(card => ({
                    ...card,
                    // 文字列として "-" または 空文字の場合のみ "-" にし、数値の 0 はそのまま残す
                    totalCost: (card.totalCost === "-" || card.totalCost === "") ? "-" : parseInt(card.totalCost),
                    // divinity は文字列（"∞" など）も入るため parseInt を外してトリムのみ行う
                    divinity: (card.divinity === "-" || card.divinity === null || card.divinity === undefined) ? "-" : String(card.divinity).trim(),
                    atk: (card.atk === "-" || card.atk === "") ? "-" : parseInt(card.atk),
                    def: (card.def === "-" || card.def === "") ? "-" : parseInt(card.def)
                  }));
  allCards.sort((a, b) => new Date(b.releaseDate) - new Date(a.releaseDate));
  cardNameExactIndex = new Map();
  cardNameNormalizedIndex = new Map();
  allCards.forEach(card => {
    [card.enName, card.jpName].filter(Boolean).forEach(name => {
      const lowerName = name.toLowerCase();
      const normalizedName = normalizeSearchText(lowerName);
      [[cardNameExactIndex, lowerName], [cardNameNormalizedIndex, normalizedName]].forEach(([index, key]) => {
        if (!index.has(key)) index.set(key, new Map());
        index.get(key).set(card.uid, card);
      });
    });
  });
  filteredCards = [...allCards];
  latestCardMap = data.latestCardMap;
  cardReferenceMap = data.cardReferenceMap;
  document.getElementById("loading-overlay").style.display = "none";

  // データ準備完了後、保存されたセッション状態を復元して検索を実行
  restoreSearchSession();
  // URL直接アクセス時の状態判定を実行
  handleUrlState();
}

/**
 * GASから取得したデータに基づいて検索コンテナに選択肢をセットする関数
 */
function setupSearchDropdowns(options) {
  createCheckboxes("filter-container-cardtype", options.cardTypes, "chk-type");
  createCheckboxesWithObj("filter-container-race", options.races, "chk-race");
  createCheckboxesWithGroup("filter-container-expansion", options.expansions, "chk-exp");
  createCheckboxes("filter-container-rarity", options.rarities, "chk-rarity");
  createCheckboxes("filter-container-illustrator", options.illustrators, "chk-illustrator");
  ['chk-type', 'chk-race', 'chk-exp', 'chk-rarity', 'chk-illustrator'].forEach(prefix => {
    attachCheckboxListeners(prefix);
  });
}

/**
 * 検索コンテナ作成
 */
function createCheckboxes(containerId, list, prefix) {
  const container = document.getElementById(containerId);
  list.forEach(val => {
    const label = document.createElement("label");
    label.innerHTML = `<input type="checkbox" class="${prefix}" value="${escapeHtml(val)}"> ${val}`;
    container.appendChild(label);
  });
}

/**
 * 検索コンテナ作成(オブジェクト形式)
 */
function createCheckboxesWithObj(containerId, list, prefix) {
  const container = document.getElementById(containerId);
  list.forEach(item => {
    const label = document.createElement("label");
    label.innerHTML = `<input type="checkbox" class="${prefix}" value="${escapeHtml(item.value)}" data-text="${escapeHtml(item.text)}"> ${item.text}`;
    container.appendChild(label);
  });
}

/**
 * 検索コンテナ作成(グループ)
 */
function createCheckboxesWithGroup(containerId, groupedList, prefix) {
  const container = document.getElementById(containerId);
  if (!container) return;
  container.innerHTML = ""; // 初期化

  groupedList.forEach((group, index) => {
    const clusterId = `chk-cluster-${prefix}-${index}`;

    // 1. クラスタの見出し（全選択用チェックボックス付きの単一 label）
    const headerLabel = document.createElement("label");
    headerLabel.className = "cluster-group-header";
    headerLabel.style.display = "flex";
    headerLabel.style.alignItems = "center";
    headerLabel.style.gap = "6px";
    headerLabel.style.fontWeight = "bold";
    //headerLabel.style.color = "#475569";
    headerLabel.style.padding = "8px 4px 4px 4px";
    headerLabel.style.fontSize = "0.9em";
    headerLabel.style.borderBottom = "1px solid #cbd5e1";
    headerLabel.style.marginTop = "8px";
    headerLabel.style.cursor = "pointer";

    headerLabel.innerHTML = `
      <input type="checkbox" id="${clusterId}" class="chk-cluster-header ${prefix}-header" style="margin: 0;">
      <span>${escapeHtml(group.cluster)}</span>
    `;

    container.appendChild(headerLabel);

    const headerCheckbox = headerLabel.querySelector('input[type="checkbox"]');

    // 2. そのクラスタに属するアイテム群
    const itemContainer = document.createElement("div");
    itemContainer.className = "cluster-item-group";

    group.items.forEach(item => {
      const label = document.createElement("label");
      label.style.display = "block";
      label.style.padding = "4px 8px";
      
      label.innerHTML = `
        <input type="checkbox" class="${prefix}" value="${escapeHtml(item.value)}" data-text="${escapeHtml(item.text)}">
        ${escapeHtml(item.text)}
      `;
      itemContainer.appendChild(label);
    });

    container.appendChild(itemContainer);

    // 3. 見出しチェックボックス変更時の連動処理
    headerCheckbox.addEventListener('change', (e) => {
      const childCheckboxes = itemContainer.querySelectorAll(`.${prefix}`);
      childCheckboxes.forEach(cb => {
        cb.checked = e.target.checked;
      });
      // タグ表示・選択スタイルの更新
      updateSelectedTags(prefix);
    });
  });
}

/**
 * 初期読み込み時にETagを保存し、定期チェックを開始する
 */
function initAutoUpdateCheck() {
  // 初回データ取得時に ETag も一緒に記録しておく
  fetch('./data/cards.json', { method: 'HEAD' })
    .then(res => {
      currentCardsETag = res.headers.get('ETag');
      
      // 60秒（1分）ごとに更新がないかチェックを開始
      setInterval(checkForUpdates, 60000);
    });

    // スマホでアプリ画面に戻ってきた（復帰した）瞬間を検知して即座にチェック
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        console.log("アプリに復帰しました。更新をチェックします。");
        checkForUpdates();
      }
    });
}

/**
 * JSONの更新をチェックする関数（超軽量）
 */
function checkForUpdates() {
  // HEADリクエストでヘッダー情報（ETag）だけを取得（JSON本体はダウンロードしない）
  fetch('./data/cards.json', { method: 'HEAD', cache: 'no-cache' })
    .then(res => {
      const newETag = res.headers.get('ETag');
      
      // 初回とETagが変わっている ＝ GitHub上でJSONが更新された！
      if (currentCardsETag && newETag && currentCardsETag !== newETag) {
        console.log("新しいカードデータが検知されました。データを再読み込みします。");
        console.log("Debug_ETagチェック:", { currentCardsETag, newETag });
        currentCardsETag = newETag;
        
        // データを再取得して画面を再描画する関数を呼ぶ
        reloadAllData();
      }
    })
    .catch(err => console.warn("更新チェック失敗:", err));
}

/**
 * データを再取得して画面を更新する処理
 */
function reloadAllData() {
  Promise.all([
    fetch('./data/cards.json?t=' + Date.now()).then(res => res.json()),
    fetch('./data/master.json?t=' + Date.now()).then(res => res.json())
  ])
  .then(([cardData, masterData]) => {
    // 既存のグローバル変数を上書き
    window.cardData = cardData;
    window.masterData = masterData;
    
    // 画面のカード一覧やプルダウンを再描画（既存の描画関数を実行）
    loadCardData(cardData); 
    
    // ユーザーへトースト通知
    showToast("最新のカードデータに更新されました");
  });
}

/**
 * 画面の右下に自動で消える通知（トースト）を表示する関数
 */
function showToast(message) {
  // すでに古いトーストが残っている場合は先に削除
  const oldToast = document.getElementById("custom-toast");
  if (oldToast) oldToast.remove();

  // 1. トーストの親コンテナを作成
  const toast = document.createElement("div");
  toast.id = "custom-toast";
  
  // スタイルをJavaScriptで直接指定（右下に配置、背景緑、白文字、フワッと浮き出る影）
  Object.assign(toast.style, {
    position: "fixed",
    bottom: "20px",
    right: "20px",
    backgroundColor: "#2e7d32", // 安心感のあるグリーン
    color: "#ffffff",
    padding: "12px 20px",
    borderRadius: "4px",
    boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
    fontSize: "14px",
    fontWeight: "bold",
    zIndex: "10000", // オーバーレイよりも手前に表示
    display: "flex",
    alignItems: "center",
    gap: "15px",
    fontFamily: "sans-serif",
    opacity: "0",
    transition: "opacity 0.3s ease, transform 0.3s ease",
    transform: "translateY(20px)"
  });

  // 2. メッセージテキスト部分
  const textNode = document.createElement("span");
  textNode.innerText = message;
  toast.appendChild(textNode);

  // 3. ×ボタン（閉じるボタン）
  const closeBtn = document.createElement("span");
  closeBtn.innerHTML = "&times;"; // HTMLの×記号
  Object.assign(closeBtn.style, {
    cursor: "pointer",
    fontSize: "18px",
    lineHeight: "1",
    opacity: "0.7",
    padding: "0 2px"
  });
  // マウスを乗せたときに少し明るくする
  closeBtn.onmouseover = () => closeBtn.style.opacity = "1";
  closeBtn.onmouseout = () => closeBtn.style.opacity = "0.7";
  
  // ×ボタンを押した時の消去処理
  closeBtn.onclick = () => {
    fadeAndRemove(toast);
  };
  toast.appendChild(closeBtn);

  // 4. 画面（body）に追加
  document.body.appendChild(toast);

  // 5. アニメーション（ちょっと時間を置いてからフワッと表示）
  setTimeout(() => {
    toast.style.opacity = "1";
    toast.style.transform = "translateY(0)";
  }, 50);

  // 6. 3秒後に自動的に消去するタイマーを設定
  setTimeout(() => {
    if (document.getElementById("custom-toast")) {
      fadeAndRemove(toast);
    }
  }, 3000); // 3000ミリ秒 = 3秒
}

/**
 * トーストをフワッと消してから要素を削除するヘルパー関数
 */
function fadeAndRemove(element) {
  element.style.opacity = "0";
  element.style.transform = "translateY(20px)";
  // アニメーション（0.3s）が終わった後に要素を完全に消す
  setTimeout(() => {
    if (element.parentNode) {
      element.parentNode.removeChild(element);
    }
  }, 300);
}

/**
 * メニューバーを開く関数
 */
function toggleToolMenu() {
  const menu = document.getElementById('header-tool-menu');
  const button = document.getElementById('header-menu-button');
  const isOpen = !menu.hidden;
  menu.hidden = isOpen;
  button.setAttribute('aria-expanded', String(!isOpen));
}

/**
 * メニューバーを閉じる関数
 */
function closeToolMenu() {
  const menu = document.getElementById('header-tool-menu');
  const button = document.getElementById('header-menu-button');
  if (!menu || !button) return;
  menu.hidden = true;
  button.setAttribute('aria-expanded', 'false');
}

/**
 * ホーム画面（完全に初期化された状態）に戻す処理
 */
function resetToHomeScreen() {
  // 1. かんたん検索フォームの初期化
  const searchInput = document.getElementById('search-input');
  if (searchInput) searchInput.value = '';

  // 2. 詳細検索フォームの初期化（作成済みの関数を実行）
  if (typeof resetDetailedSearch === 'function') {
    resetDetailedSearch();
  }
  const importInput = document.getElementById('import-text-input'); // 実際のIDに合わせ変更してください
  if (importInput) importInput.value = '';

  // 3. 検索結果のクリア
  const controlBar = document.getElementById('controls-bar');
  if (controlBar) {
    controlBar.style.display = 'none';
  }
  const resultContainer = document.getElementById('card-list');
  if (resultContainer) {
    resultContainer.innerHTML = '<p class="info-msg">検索ワードを入力して「検索」ボタンを押してください。</p>';
  }
  const footerControlBar = document.getElementById('footer-controls-bar');
  if (footerControlBar) {
    footerControlBar.style.display = '';
  }

  // フォームの開閉を初期状態に
  const detailedForm = document.getElementById('detailed-inputs');
  if (detailedForm) {
    detailedForm.style.display = 'flex';
  }
  const importForm = document.getElementById('import-inputs');
  if (importForm) {
    importForm.style.display = 'flex';
  }

  // 4. デフォルトのタブへ切替
  switchTab('basic');

  // 5. URLパラメータをクリアして初期状態のURLへ更新
  const cleanUrl = window.location.pathname;
  window.history.pushState(null, '', cleanUrl);
}

// ------------------------------------------------------------------------------------------------------------------
// 検索フォーム操作用関数
// ------------------------------------------------------------------------------------------------------------------

/**
 * 検索タブの切り替え
 */
function switchTab(mode) {
  document.getElementById('tab-basic').className = mode === 'basic' ? 'tab active' : 'tab';
  document.getElementById('tab-detailed').className = mode === 'detailed' ? 'tab active' : 'tab';
  document.getElementById('tab-import').className = mode === 'import' ? 'tab active' : 'tab';
  document.getElementById('basic-search-form').style.display = mode === 'basic' ? 'flex' : 'none';
  document.getElementById('detailed-search-form').style.display = mode === 'detailed' ? 'flex' : 'none';
  document.getElementById('import-search-form').style.display = mode === 'import' ? 'flex' : 'none';
}

/**
 * 詳細検索フォームを折りたたみ/展開する関数
 */
function toggleDetailedForm() {
  const form = document.getElementById('detailed-inputs');
  form.style.display = (form.style.display === 'none') ? 'flex' : 'none';
}

/**
 * インポート検索フォームを折りたたみ/展開する関数
 */
function toggleImportForm() {
  const form = document.getElementById('import-inputs');
  form.style.display = (form.style.display === 'none') ? 'flex' : 'none';
}

/**
 * 検索コンテナの開閉関数
 */
function toggleAccordion(btn) {
  const filterGroup = btn.closest('.filter-group');
  const content = filterGroup?.querySelector('.accordion-content');
  if (!content) {
    console.error('Accordion content not found for the clicked header.', btn);
    return;
  }
  const isHidden = content.style.display === 'none';
  content.style.display = isHidden ? 'grid' : 'none';
  // ボタンの矢印方向を変えたい場合はここに処理を追加
  btn.innerText = isHidden ? btn.innerText.replace('▼', '▲') : btn.innerText.replace('▲', '▼');
}

/**
 * 選択状態を表示するエリアを更新する関数
 */
function updateSelectedTags(prefix) {
  const container = document.getElementById(`selected-tags-${prefix}`);
  if (!container) return;

  container.innerHTML = ""; // クリア
  
  // チェックされている要素を取得
  const checkedBoxes = document.querySelectorAll(`.${prefix}:checked`);
  
  checkedBoxes.forEach(cb => {
    const tag = document.createElement("span");
    tag.className = "selected-tag";

    // 表示名
    const displayText = cb.getAttribute('data-text') || cb.value;

    tag.innerHTML = `${displayText} <span class="remove-tag">×</span>`;
    
    // バッジをクリックで解除
    tag.onclick = () => {
      cb.checked = false;
      updateSelectedTags(prefix); // 再描画
    };
    container.appendChild(tag);
  });
}

/**
 * チェックボックス変更時に自動でバッジを更新するリスナーを設定
 */
function attachCheckboxListeners(prefix) {
  const checkboxes = document.querySelectorAll(`.${prefix}`);
  checkboxes.forEach(cb => {
    cb.addEventListener('change', () => {
      // 個別選択時、親（見出し）の状態も連動させる処理
      const itemGroup = cb.closest('.cluster-item-group');
      if (itemGroup) {
        const headerContainer = itemGroup.previousElementSibling;
        if (headerContainer && headerContainer.classList.contains('cluster-group-header')) {
          const headerCheckbox = headerContainer.querySelector('.chk-cluster-header');
          if (headerCheckbox) {
            const siblings = Array.from(itemGroup.querySelectorAll(`.${prefix}`));
            const allChecked = siblings.every(sibling => sibling.checked);
            headerCheckbox.checked = allChecked;
          }
        }
      }

      updateSelectedTags(prefix);
    });
  });
}

/**
 * 検索用に文字列を正規化する
 * @param {string} value - 正規化する文字列
 * @returns {string}
 */
function normalizeSearchText(value) {
  return value
    .toLowerCase()
    .replace(/æ/g, 'ae')
    .normalize('NFD')
    .replace(/([a-z])[\u0300-\u036f]+/g, '$1');
}

function prepareSearchText(value) {
  const lower = value.toLowerCase();
  return { lower, normalized: normalizeSearchText(lower) };
}

function createSearchMatcher(query) {
  const lowerQuery = query.toLowerCase();
  const normalizedQuery = normalizeSearchText(lowerQuery);
  const hasSpecialCharacter = normalizedQuery !== lowerQuery;

  if (hasSpecialCharacter) {
    return { matches: preparedText => preparedText.lower.includes(lowerQuery) };
  }
  return { matches: preparedText => preparedText.normalized.includes(normalizedQuery) };
}

/**
 * 特定のコンテナ内のチェックボックスをキーワードで絞り込む関数
 * @param {HTMLInputElement} input - 検索窓自身
 * @param {string} containerId - 絞り込む対象の親ID
 */
function filterCheckboxList(input, containerId) {
  const matcher = createSearchMatcher(input.value);
  const container = document.getElementById(containerId);
  const labels = container.getElementsByTagName('label');

  for (let i = 0; i < labels.length; i++) {
    const text = prepareSearchText(labels[i].textContent);
    // キーワードが含まれていれば表示、なければ非表示
    labels[i].style.display = matcher.matches(text) ? "" : "none";
  }
}

/**
 * 詳細検索の値をすべて初期値に戻す関数
 */
function resetDetailedSearch() {
  // 1. 基本的な入力項目（テキスト、数値、セレクトボックス）のクリア
  Object.keys(INITIAL_FORM_VALUES).forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;

    const val = INITIAL_FORM_VALUES[id];

    if (el.type === 'checkbox') {
      el.checked = val;
    } else if (el.tagName === 'SELECT') {
      // セレクトボックスの場合、valueを明示的にセット
      el.value = val;
      // もしvalueが反映されない場合はselectedIndexを0にするなどのフォールバック
      if (el.value !== val) el.selectedIndex = 0; 
    } else {
      // テキストや数値入力
      el.value = val;
    }
  });

  // 複数選択系（チェックボックスグループ）の全解除
  const checkboxClasses = ['.chk-type', '.chk-race', '.chk-exp', '.chk-rarity', '.chk-illustrator'];
  checkboxClasses.forEach(cls => {
    document.querySelectorAll(cls).forEach(el => el.checked = false);
  });

  // バッジ表示エリアのクリア
  const prefixes = ['chk-type', 'chk-race', 'chk-exp', 'chk-rarity', 'chk-illustrator'];
  prefixes.forEach(prefix => {
    const container = document.getElementById(`selected-tags-${prefix}`);
    if (container) {
      container.innerHTML = "";
    }
  });

  const filterInputs = [
    { inputId: 'filter-input-type', containerId: 'filter-container-cardtype' },
    { inputId: 'filter-input-race', containerId: 'filter-container-race' },
    { inputId: 'filter-input-exp', containerId: 'filter-container-expansion' },
    { inputId: 'filter-input-rarity', containerId: 'filter-container-rarity' },
    { inputId: 'filter-input-illustrator', containerId: 'filter-container-illustrator' }
  ];

  // 絞り込み検索用のテキストボックスと、非表示になった要素の復元
  filterInputs.forEach(item => {
    // 検索入力欄自体を空にする
    const inputEl = document.querySelector(`input[onkeyup*="${item.containerId}"]`);
    if (inputEl) inputEl.value = "";

    // 非表示になっていた label をすべて再表示する
    const container = document.getElementById(item.containerId);
    if (container) {
      const labels = container.getElementsByTagName('label');
      for (let label of labels) {
        label.style.display = ""; // 空文字でインラインスタイル（display:none）を解除
      }
    }
  });

  // クラスタヘッダの選択状態をすべて解除
  document.querySelectorAll('.chk-cluster-header').forEach(el => el.checked = false);
}

// ------------------------------------------------------------------------------------------------------------------
// 検索用関数
// ------------------------------------------------------------------------------------------------------------------

/**
 * 基本検索
 */
function searchCards(isRestoring = false) {
  initNavigation(isRestoring);

  const input = document.getElementById("search-input").value;
  if (!input.trim()) {
    filteredCards = [...allCards];
  } else {
    const keywords = input.trim().toLowerCase().split(/[\s ]+/).map(createSearchMatcher);
    filteredCards = allCards.filter(card => {
      // 検索対象の文字列を結合（名前＋テキスト）
      // 必要であればここに card.enFlavor や card.jpFlavor を足すことも可能です
      const target = `
        ${card.jpName || ''} 
        ${card.enName || ''} 
        ${card.jpText || ''} 
        ${card.enText || ''} 
      `;
      const preparedTarget = prepareSearchText(target);
      return keywords.every(matcher => matcher.matches(preparedTarget));
    });
  }
  searchResultCards = [...filteredCards];
  applyFormatFilter();
  displayCards(isRestoring);
}

/**
 * 詳細検索
 */
function searchDetailedCards(isRestoring = false) {
  initNavigation(isRestoring);

  // HTML要素が存在するかチェックし、無ければ空文字にする（エラー防止）
  const detTextInputEl = document.getElementById('det-text-input');
  const textInput = detTextInputEl ? detTextInputEl.value.toLowerCase().trim() : '';
  
  // 入力値をキーワード配列に分解
  const textKeywords = detTextInputEl
    ? detTextInputEl.value.toLowerCase().split(/[\s ]+/).filter(Boolean).map(createSearchMatcher)
    : [];
  const exactTextMatcher = createSearchMatcher(textInput);
  const hasTextSearch = textKeywords.length > 0 && textKeywords[0] !== "";
  const searchMode = document.getElementById('det-search-mode')?.value || 'fuzzy';

  // テキスト入力欄の検索対象チェックボックス
  const chkName = document.getElementById('chk-name')?.checked || false;
  const chkText = document.getElementById('chk-text')?.checked || false;
  const chkNo = document.getElementById('chk-no')?.checked || false;
  const chkFlavor = document.getElementById('chk-flavor')?.checked || false;

  // 属性
  const attris = Array.from(document.querySelectorAll('.chk-attri:checked')).map(el => el.value);
  const attriMode = document.getElementById('det-attri-mode')?.value || 'any';
  const isSingleOnly = document.getElementById('color-single')?.checked || false;
  const isMultiOnly = document.getElementById('color-multi')?.checked || false;
  const characteristics = Array.from(document.querySelectorAll('.chk-chara:checked')).map(el => el.value);
  const cost = document.getElementById('det-total-cost')?.value || '';
  const costOp = document.getElementById('det-cost-op')?.value || 'eq';
  const isOddCostOnly = document.getElementById('cost-odd')?.checked || false;
  const isEvenCostOnly = document.getElementById('cost-even')?.checked || false;
  let div = document.getElementById('det-divinity')?.value || '';
  div = div.replace(/[０-９]/g, s => String.fromCharCode(s.charCodeAt(0) - 0xfee0));
  const divOp = document.getElementById('det-divinity-op')?.value || 'eq';
  const atk = document.getElementById('det-atk')?.value || '';
  const atkOp = document.getElementById('det-atk-op')?.value || 'eq';
  const def = document.getElementById('det-def')?.value || '';
  const defOp = document.getElementById('det-def-op')?.value || 'eq';

  // 複数選択された値を取得するヘルパー関数
  const getCheckedValues = (cls) => {
    return Array.from(document.querySelectorAll(`.${cls}:checked`)).map(el => el.value);
  };
  const types = getCheckedValues('chk-type');
  const races = getCheckedValues('chk-race');
  const typeMatches = createSelectionMatcher(
    types,
    document.getElementById('det-type-mode')?.value || 'or'
  );
  const raceMatches = createSelectionMatcher(
    races,
    document.getElementById('det-race-mode')?.value || 'or'
  );
  const exps = getCheckedValues('chk-exp');
  const rarities = getCheckedValues('chk-rarity');
  const illustrators = getCheckedValues('chk-illustrator');

  // 選択されたコードに紐づく「おまけパックのコード」も含めた検索用配列を作る
  let expandedExps = [];
  exps.forEach(code => {
    if (expansionRelations[code]) {
      // expansionRelations['MP03'] は ['MP03', 'MC10'] なので、両方追加される
      expandedExps = expandedExps.concat(expansionRelations[code]);
    } else {
      expandedExps.push(code);
    }
  });

  filteredCards = allCards.filter(card => {
    if (!card) return false;

    if (hasTextSearch) {
      // 指定された検索対象カテゴリ(名前, テキスト等)ごとに値を安全に取り出す
      const targets = [];
      if (chkName) {
        if (card.jpName) targets.push(card.jpName);
        if (card.enName) targets.push(card.enName);
      }
      if (chkText) {
        if (card.jpText) targets.push(card.jpText);
        if (card.enText) targets.push(card.enText);
      }
      if (chkNo && card.id) {
        targets.push(card.id);
      }
      if (chkFlavor) {
        if (card.jpFlavor) targets.push(card.jpFlavor);
        if (card.enFlavor) targets.push(card.enFlavor);
      }
      const preparedTargets = targets.map(prepareSearchText);

      // 対象項目のいずれかがキーワードマッチ条件を満たしているか検証
      if (searchMode === 'exact') {
        // 1. 入力した通りの文字列をそのまま含むか (完全/フレーズ一致)
        const isMatch = preparedTargets.some(target => exactTextMatcher.matches(target));
        if (!isMatch) return false;
      } else if (searchMode === 'fuzzy') {
        // 2. 入力したすべての単語を、順不同で含むか (AND検索)
        const isMatch = textKeywords.every(matcher => {
          return preparedTargets.some(target => matcher.matches(target));
        });
        if (!isMatch) return false;
      } else if (searchMode === 'partial') {
        // 3. 入力した単語のうち、いずれか1つ以上を含むか (OR検索)
        const isMatch = textKeywords.some(matcher => {
          return preparedTargets.some(target => matcher.matches(target));
        });
        if (!isMatch) return false;
      }
    }

    if (attris.length > 0) {
      // card.attris が配列でない場合（空の場合）に備えて空配列をデフォルトにする
      const cardAttris = card.attris || [];
      if (!filterByAttributes(cardAttris, attris, attriMode)) return false;
    }
    // 単色のみチェック時：属性が1つではないカードを除外
    if (isSingleOnly) {
      if (!card.attris || card.attris.length !== 1) {
        return false; // または continue; (既存のループ形式に合わせてください)
      }
    }
    // 多色のみチェック時：属性が2つ未満のカードを除外
    if (isMultiOnly) {
      if (!card.attris || card.attris.length < 2) {
        return false; // または continue;
      }
    }

    if (characteristics.length > 0 && !characteristics.some(chara => card.cost.includes(chara))) return false;
    if (cost !== "" && !checkStatus(card.totalCost, costOp, cost)) return false;
    if (isOddCostOnly && (!Number.isInteger(card.totalCost) || card.totalCost % 2 === 0)) return false;
    if (isEvenCostOnly && (!Number.isInteger(card.totalCost) || card.totalCost % 2 !== 0)) return false;
    if (div !== "" && !checkStatus(card.divinity, divOp, div)) return false;
    if (atk !== "" && !checkStatus(card.atk, atkOp, atk)) return false;
    if (def !== "" && !checkStatus(card.def, defOp, def)) return false;

    if (!typeMatches(card.types)) return false;
    if (!raceMatches(card.races)) return false;
    if (expandedExps.length > 0 && (!card.expansionCode || !expandedExps.includes(card.expansionCode))) return false;
    if (rarities.length > 0 && (!card.rarity || !rarities.includes(card.rarity))) return false;
    if (illustrators.length > 0 && (!card.illustrators || !card.illustrators.some(r => illustrators.some(fr => r.toLowerCase() === fr.toLowerCase())))) return false;
    
    return true;
  });
  
  // 最後に検索フォームを閉じる
  document.getElementById('detailed-inputs').style.display = 'none';
  searchResultCards = [...filteredCards];
  applyFormatFilter();
  displayCards(isRestoring);
}

/**
 * リストからインポートして検索
 */
function searchImportedCards(isRestoring = false) {
  initNavigation(isRestoring);

  const rawText = document.getElementById('import-text-input').value;
  const lines = rawText.split('\n');
  const targetNames = [];
  lines.forEach(line => {
    const trimmedLine = line.trim();
    if (trimmedLine === "" || trimmedLine.startsWith('//')) return;
    const match = trimmedLine.match(/^(\d+)\s+(.+)/);
    if (match && match[2]) targetNames.push(match[2].trim());
  });

  const warningArea = document.getElementById('import-warning-area');
  warningArea.innerText = "";

  if (targetNames.length === 0) return;

  const foundNames = new Set();

  // 未ヒットのカード名を特定
  const primaryCards = [];
  const extraCards = [];
  const addedCardUids = new Set();
  const processedNames = new Set();

  targetNames.forEach(name => {
    const lowerName = name.toLowerCase();
    const normalizedName = normalizeSearchText(lowerName);
    const hasSpecialCharacter = lowerName !== normalizedName;
    const lookupKey = hasSpecialCharacter ? lowerName : normalizedName;
    const nameKey = `${hasSpecialCharacter ? 'exact' : 'normalized'}:${lookupKey}`;
    if (processedNames.has(nameKey)) return;
    processedNames.add(nameKey);

    const matches = Array.from(
      (hasSpecialCharacter ? cardNameExactIndex : cardNameNormalizedIndex).get(lookupKey)?.values() || []
    );
    if (matches.length === 0) return;

    foundNames.add(name);
    matches.sort((a, b) => new Date(a.releaseDate) - new Date(b.releaseDate));
    const latestMatch = matches.pop();
    if (!addedCardUids.has(latestMatch.uid)) {
      primaryCards.push(latestMatch);
      addedCardUids.add(latestMatch.uid);
    }
    matches.forEach(card => {
      if (addedCardUids.has(card.uid)) return;
      extraCards.push(card);
      addedCardUids.add(card.uid);
    });
  });

  const notFoundNames = targetNames.filter(name => !foundNames.has(name));
  if (notFoundNames.length > 0) {
    warningArea.innerText = "以下のカードは見つかりませんでした: " + notFoundNames.join(", ");
  }

  filteredCards = [...primaryCards, ...extraCards];
  searchResultCards = [...filteredCards];
  applyFormatFilter();
  displayCards(isRestoring);
}

function applyFormatFilter() {
  const formatSelect = document.getElementById('format-select');
  const formatWrapper = document.getElementById('format-select-wrapper');
  const hasParadoxCards = searchResultCards.some(card => String(card.paradox ?? '').trim() === 'p' || String(card.paradox ?? '').trim() === 'c');
  const hasClusterCards = searchResultCards.some(card => String(card.paradox ?? '').trim() === 'c');

  if (formatWrapper) formatWrapper.hidden = !hasParadoxCards;
  const clusterOption = formatSelect?.querySelector('option[value="cluster"]');
  if (clusterOption) clusterOption.disabled = !hasClusterCards;

  if (!hasParadoxCards || (formatSelect?.value === 'cluster' && !hasClusterCards)) {
    if (formatSelect) formatSelect.value = 'all';
  }

  const format = formatSelect?.value || 'all';
  if (format === 'paradox') {
    filteredCards = searchResultCards.filter(card => String(card.paradox ?? '').trim() === 'p' || String(card.paradox ?? '').trim() === 'c');
  } else if (format === 'cluster') {
    filteredCards = searchResultCards.filter(card => String(card.paradox ?? '').trim() === 'c');
  } else {
    filteredCards = [...searchResultCards];
  }
}

function changeFormat() {
  currentPage = 1;
  applyFormatFilter();
  applySort();
}

/**
 * 手動検索時に表示件数とソートをリセットする関数
 */
function initNavigation(isRestoring){
  if(!isRestoring){
    // 表示件数とソートをリセット
    const sizeSelect = document.getElementById("page-size-select");
    if (sizeSelect) sizeSelect.value = "30";
    const sortSelect = document.getElementById("sort-select");
    if (sortSelect) sortSelect.value = "date-desc";
    // const enCardText = document.getElementById("toggle-card-en-text");
    // if (enCardText) enCardText.checked = false;
    // const jpCardText = document.getElementById("toggle-card-jp-text");
    // if (jpCardText) jpCardText.checked = false;
    currentPage = 1;
  }
}

/**
 * 属性検索のフィルター条件
 */
function filterByAttributes(cardAttributes, checkedAttris, mode) {
  if (checkedAttris.length === 0) return true; // 未選択なら全対象

  switch (mode) {
    case 'any':
      // どれか一つでも含まれているか
      return checkedAttris.some(attr => cardAttributes.includes(attr));

    case 'all':
      // 選択したすべてが含まれているか（余分な属性があってもOK）
      return checkedAttris.every(attr => cardAttributes.includes(attr));

    case 'only':
      // カードの全属性が、選択した属性の範囲内に収まっているか
      return cardAttributes.length > 0 && 
             cardAttributes.every(attr => checkedAttris.includes(attr));      
    case 'strict':
      // 属性の数が一致し、かつすべて含まれているか
      return cardAttributes.length === checkedAttris.length && 
             checkedAttris.every(attr => cardAttributes.includes(attr));

    default:
      return true;
  }
}

function createSelectionMatcher(selectedValues, mode) {
  const selected = new Set(selectedValues.map(value => String(value).toLowerCase()));
  if (selected.size === 0) return () => true;

  return values => {
    const available = new Set((values || []).map(value => String(value).toLowerCase()));
    const includesAll = Array.from(selected).every(value => available.has(value));
    const includesAny = Array.from(selected).some(value => available.has(value));

    switch (mode) {
      case 'and':
        return includesAll;
      case 'not-and':
        return !includesAll;
      case 'not-or':
        return !includesAny;
      case 'or':
      default:
        return includesAny;
    }
  };
}

/**
 * 数値検索の比較演算子判定
 */
function checkStatus(val, op, target) {
  // 1. 検索対象の値が空なら無視
  if (target === "") return true;

  // 2. ステータスを正規化して判定（「-」や空文字、nullを完全に弾く）
  const cleanVal = String(val).trim();
  if (cleanVal === "" || cleanVal === "-" || cleanVal === "null" || cleanVal === "undefined") {
    return false;
  }
  

  // 3. 数値に変換（"∞" や "Infinity" は JavaScript の Infinity に変換）
  let v;
  if (cleanVal === "∞" || cleanVal.toLowerCase() === "infinity") {
    v = Infinity;
  } else {
    v = Number(cleanVal);
  }
  const t = Number(target);

  // 4. 数字として無効な場合も弾く
  if (isNaN(v) || isNaN(t)) return false;

  // 5. 比較
  switch (op) {
    case 'eq': return v === t;
    case 'gt': return v > t;
    case 'lt': return v < t;
    case 'ge': return v >= t; // 以上
    case 'le': return v <= t; // 以下
    default: return true;
  }
}

// ------------------------------------------------------------------------------------------------------------------
// 検索結果表示用関数
// ------------------------------------------------------------------------------------------------------------------

/** 
 * カード一覧表示
 */
function displayCards(skipHistory = false) {
  try {
    const container = document.getElementById("card-list");
    container.innerHTML = "";

    const sizeSelect = document.getElementById("page-size-select");
    const sizeSelectorWrapper = document.getElementById("page-size-select-wrapper"); // プルダウンの親

    // 検索結果数に基づいたプルダウンの表示制御
    if (sizeSelectorWrapper) {
      sizeSelectorWrapper.style.display = (filteredCards.length < 30) ? "none" : "";
    }

    const sizeValue = sizeSelect ? sizeSelect.value : "30";
    const limit = (sizeValue === 'all') ? filteredCards.length : parseInt(sizeValue, 10);

    if (filteredCards.length === 0) {
      container.innerHTML = "<p class='info-msg'>該当するカードが見つかりません。</p>";
      document.getElementById("controls-bar").style.display = "none";
      document.getElementById("footer-controls-bar").style.display = "none";
      return;
    }
    document.getElementById("controls-bar").style.display = "flex";
    document.getElementById("footer-controls-bar").style.display = "flex";

    // 現在の検索ヒット件数を画面に反映
    document.getElementById("search-count").innerText = `検索結果: ${filteredCards.length}件`;

    const start = (currentPage - 1) * limit;
    const pagedCards = filteredCards.slice(start, start + limit);

    pagedCards.forEach(card => {
      // タイプと種族の結合表示ロジック
      const typesHtml = card.types && card.types.length ? card.types.join("・") : "";
      const racesHtml = card.races && card.races.length ? card.races.map(race => {
        const enName = race.trim();
        const jpName = raceMapping[enName];
        return jpName ? `${enName}(${jpName})` : enName;
      }).join("・") : "";
      // 表示用HTMLを生成
      let typeAndRaceHtml = "";
      if (typesHtml && racesHtml) {
        typeAndRaceHtml = `<strong>${typesHtml}</strong> - ${racesHtml}`;
      } else {
        typeAndRaceHtml = typesHtml ? `<strong>${typesHtml}</strong>` : (racesHtml || "-");
      }

      const cardEl = document.createElement("div");
      cardEl.className = "card-item";

      // 神力の表示（神力がない場合は非表示）
      const divinityHtml = (card.divinity !== "-" && card.divinity !== "") ? `
        <div style="font-weight: bold; font-size: 14px; margin-bottom: 2px;">神力: ${card.divinity}</div>
      ` : "";

      // ウィルパワーの表示（神力がない場合は非表示）
      const willpowerHtml = (card.willpower !== "-" && card.willpower !== "") ? `
        <div style="font-weight: bold; font-size: 14px; margin-bottom: 2px;">ウィルパワー: ${card.willpower}</div>
      ` : "";

      // ATK/DEFの表示ロジック
      const statusHtml = (card.atk !== "-" || card.def !== "-") ? `
        <div style="font-weight: bold; font-size: 15px; margin-bottom: 4px;">
          ${card.atk !== "-" ? `${card.atk}` : ""}
          ${(card.atk !== "-" && card.def !== "-") ? " / " : ""}
          ${card.def !== "-" ? `${card.def}` : ""}
        </div>
      ` : "";

      // イラストレーターの表示（値がある場合のみ）
      const illusHtml = (card.illustrators && card.illustrators !== "-") ? `
        <div style="font-size: 13px; margin-top: 4px;"><strong>イラストレーター:</strong> ${card.illustrators}</div>
      ` : "";

      cardEl.innerHTML = `
        <div class="card-header">
          <h3>${card.enName || 'No Name'}<br><small>${card.jpName || ''}</small></h3>
          <div class="header-attris">${getAttriBadgeHtml(card.attris)}</div>
        </div>
        
        <div class="card-body">
          <div style="font-weight: bold; margin-bottom: 6px;">
            コスト: ${getCostBadgeHtml(card.cost)}
          </div>
          <div style="font-size: 13px; margin-bottom: 8px; color: #475569;">${typeAndRaceHtml}</div>
          <div class="card-text-en-content" style="margin-bottom: 8px; color: #475569; display: none">${renderKeywordTooltips(escapeHtml(card.enText))}</div>
          <div class="card-text-jp-content" style="margin-bottom: 8px; color: #475569; display: none">${renderKeywordTooltips(escapeHtml(card.jpText))}</div>
          ${divinityHtml}
          ${willpowerHtml}
          ${statusHtml}
        </div>

        <div class="card-footer-info">
          <div style="font-size: 13px;">
            <strong>No:</strong> ${card.id || '-'} ${card.rarity || '-'}
            ${illusHtml}
          </div>
        </div>
        
        <button onclick="openDetail('${card.uid}')" class="detail-btn">詳細を見る</button>
      `;

      container.appendChild(cardEl);
    });
    
    setupPagination(limit);
    toggleTextVisibility();
  } finally {
    updateUrlParams(skipHistory);
  }
}

/**
 * ページ数切り替え用のナビゲーションバー表示関数
 */
function setupPagination(limit) {
  const containers = [document.getElementById("pagination"), document.getElementById("footer-pagination")];
  const totalPages = Math.ceil(filteredCards.length / limit);
  
  if (totalPages <= 1) {
    containers.forEach(c => c.innerHTML = "");
    document.getElementById("footer-controls-bar").style.display = "none";
    return;
  }

  // ページボタン生成用のヘルパー（変更なし）
  const createBtn = (text, page, isActive = false, isDisabled = false) => {
    const btn = document.createElement("button");
    btn.className = "page-btn" + (isActive ? " active" : "");
    if (isDisabled) btn.disabled = true;
    btn.innerText = text;
    btn.onclick = () => {
      currentPage = page;
      displayCards();
      window.scrollTo(0, 0);
    };
    return btn;
  };

  containers.forEach(container => {
    container.innerHTML = "";

    // 「前へ」ボタン
    container.appendChild(createBtn("‹ 前へ", currentPage - 1, false, currentPage === 1));

    // --- 修正箇所: ページ番号のロジック ---
    const pageNumbers = [];
    // 常に1ページ目を追加
    pageNumbers.push(1);
    
    // 現在位置の前後2ページを計算
    let start = Math.max(2, currentPage - 1);
    let end = Math.min(totalPages - 1, currentPage + 1);

    // 省略記号が必要なら追加（1とstartの間に隙間がある場合）
    if (start > 2) pageNumbers.push("...");
    
    for (let i = start; i <= end; i++) {
      pageNumbers.push(i);
    }
    
    // 省略記号が必要なら追加（endとtotalPagesの間に隙間がある場合）
    if (end < totalPages - 1) pageNumbers.push("...");
    
    // 常に最後のページを追加（totalPagesが1より大きい場合）
    if (totalPages > 1) pageNumbers.push(totalPages);

    // ボタンの描画
    pageNumbers.forEach(p => {
      if (p === "...") {
        container.appendChild(document.createTextNode("..."));
      } else {
        container.appendChild(createBtn(p, p, p === currentPage));
      }
    });

    // 「次へ」ボタン
    container.appendChild(createBtn("次へ ›", currentPage + 1, false, currentPage === totalPages));
  });
}

/**
 * 1ページ当たりの表示件数を変更
 */
function changePageSize() {
  currentPage = 1;
  displayCards();
}

/**
 * テキスト表示用関数
 */
function toggleTextVisibility() {
  const isEnChecked = document.getElementById('toggle-card-en-text').checked;
  const isJpChecked = document.getElementById('toggle-card-jp-text').checked;
  const enTextElements = document.getElementsByClassName('card-text-en-content');
  const jpTextElements = document.getElementsByClassName('card-text-jp-content');

  // セッションに保存
  sessionStorage.setItem('toggleCardEnText', isEnChecked);
  sessionStorage.setItem('toggleCardJpText', isJpChecked);

  // NodeListではなくHTMLCollectionなのでArray.fromで回すか、単純なfor文で回す
  for (let i = 0; i < enTextElements.length; i++) {
    enTextElements[i].style.display = isEnChecked ? "block" : "none";
    jpTextElements[i].style.display = isJpChecked ? "block" : "none";
  }
}

/**
 * ソートを実行して表示を更新
 */
function applySort() {
  const sortValue = document.getElementById("sort-select").value;
  const currentIds = new Set(filteredCards.map(c => c.uid));
  filteredCards = allCards.filter(c => currentIds.has(c.uid));

  filteredCards.sort((a, b) => {
    switch (sortValue) {
      case 'date-desc': return new Date(b.releaseDate) - new Date(a.releaseDate);
      case 'date-asc':  return new Date(a.releaseDate) - new Date(b.releaseDate);
      case 'name-asc':  return (a.enName || "").localeCompare(b.enName || "");
      case 'name-desc': return (b.enName || "").localeCompare(a.enName || "");
      
      // 数値ソート用ヘルパー（"-" は最後に回す）
      case 'cost-asc':  return compareNumeric(a.totalCost, b.totalCost);
      case 'cost-desc': return compareNumeric(b.totalCost, a.totalCost);
      case 'atk-asc':   return compareNumeric(a.atk, b.atk);
      case 'atk-desc':  return compareNumeric(b.atk, a.atk);
      case 'def-asc':   return compareNumeric(a.def, b.def);
      case 'def-desc':  return compareNumeric(b.def, a.def);
      default: return 0;
    }
  });

  currentPage = 1;
  displayCards();
}

/**
 * 数値比較用ヘルパー（"-"を考慮）
 */
function compareNumeric(valA, valB) {
  const numA = (valA === "-" || valA === "") ? Infinity : valA;
  const numB = (valB === "-" || valB === "") ? Infinity : valB;
  return numA - numB;
}

/**
 * 属性部分をバッジ表示に変換
 */
function getAttriBadgeHtml(attriArray) {
  if (!attriArray || !attriArray.length) return "";
  return attriArray.map(a => {
    const cleanA = a.trim();
    const attriClass = ["光", "炎", "水", "風", "闇"].includes(cleanA) ? `attri-${cleanA}` : 'attri-default';
    return `<span class="badge ${attriClass}">${cleanA}</span>`;
  }).join("");
}

/**
 * コストをバッジ形式に変換する共通関数
 */
function getCostBadgeHtml(costStr) {
  if (!costStr || costStr === "-") return "-";

  // 正規表現: 属性のいずれか1文字 または 連続する数字
  const parts = costStr.match(/光|炎|水|風|闇|月|時|無|X|\d+/g) || costStr.split('');

  return parts.map(part => {
    // 属性リスト（コストの種類）
    const costTypes = ["光", "炎", "水", "風", "闇", "月", "時", "無", "X"];
    const costClass = costTypes.includes(part) ? `cost-${part}` : 'cost-default';

    return `<span class="badge-cost ${costClass}">${part}</span>`;
  }).join('');
}

/**
 * マウスオーバーされたキーワードの表示
 */
function renderKeywordTooltips(cardText) {
  if (!cardText || !keywords || keywords.length === 0) return cardText || "";
  
  let processedText = cardText;
  const placeholderMap = {};
  let placeholderCounter = 0;

  // 1. キーワード一覧を、名前（name）の文字数が長い順にソートする
  // (長いキーワード「Force Resonance」を「Force」より先に処理して誤爆を防ぐため)
  const sortedKeywords = [...keywords].sort((a, b) => {
    const lenA = a.name ? a.name.length : 0;
    const lenB = b.name ? b.name.length : 0;
    return lenB - lenA;
  });

  // 2. 各キーワードごとに置換処理を実行
  sortedKeywords.forEach((kw) => {
    if (!kw.name) return;

    // --- ① 英語名称の抽出 ---
    const bracketMatchEn = kw.name.match(/^(\[[^\]]+\])/);
    if (!bracketMatchEn) return; 
    const baseNameEn = bracketMatchEn[1]; // 例: "[Consensus]"

    // 画面側のcardTextは既にescapeHtmlされているため、比較するキーワード名もエスケープする（2点目の対策）
    const escapedEn = escapeHtml(baseNameEn);
    
    // ツールチップ内の説明文と、置換後のテキスト（match）を安全にエスケープ
    const escapedDesc = escapeHtml(kw.description);

    // 正規表現の特殊文字をエスケープして安全なパターンを作成
    const safePatternEn = escapedEn.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
    const regexEn = new RegExp(safePatternEn, 'g');

    // マッチした場合、ダミータグに一時退避させる（多重置換によるHTML破壊の防止）
    if (regexEn.test(processedText)) {
      processedText = processedText.replace(regexEn, (match) => {
        const placeholder = `__KW_EN_TT_${placeholderCounter}__`;
        placeholderMap[placeholder] = `<span class="keyword-tooltip" data-tooltip="${escapedDesc}">${match}</span>`;
        placeholderCounter++;
        return placeholder;
      });
    }

    // --- ② 日本語名称の抽出と置換処理 ---
    if (kw.jp) {
      const bracketMatchJp = kw.jp.trim().match(/^(\[[^\]]+\])/);
      const baseNameJp = bracketMatchJp ? bracketMatchJp[1] : kw.jp.trim();
      
      const escapedJp = escapeHtml(baseNameJp);
      const safePatternJp = escapedJp.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
      const regexJp = new RegExp(safePatternJp, 'g');

      if (regexJp.test(processedText)) {
        processedText = processedText.replace(regexJp, (match) => {
          const placeholder = `__KW_JP_TT_${placeholderCounter}__`;
          placeholderMap[placeholder] = `<span class="keyword-tooltip" data-tooltip="${escapedDesc}">${match}</span>`;
          placeholderCounter++;
          return placeholder;
        });
      }
    }
  });

  // 3. すべてのキーワード走査が終わった後、退避していたHTMLを一斉に復元する
  Object.keys(placeholderMap).forEach(placeholder => {
    processedText = processedText.replace(new RegExp(placeholder, 'g'), placeholderMap[placeholder]);
  });

  return processedText;
}

/**
 * HTML特殊文字をエスケープする関数
 */
function escapeHtml(str) {
  if (typeof str !== 'string') return str;
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * HTMLエスケープ文字を元に戻す関数
 */
function unescapeHtml(str) {
  if (typeof str !== 'string') return str;
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'");
}

// ------------------------------------------------------------------------------------------------------------------
// カード詳細表示用関数
// ------------------------------------------------------------------------------------------------------------------

function getCardSiblings(cardNo) {
  return allCards
    .filter(card => card.id === cardNo)
    .sort((a, b) => String(a.uid).localeCompare(String(b.uid), 'ja', { numeric: true }));
}

/**
 * カード詳細画面のモジュール表示
 * @param {string} cardId 
 * @param {boolean} isNavClick ナビゲーション移動時のフラグ
 * @param {boolean} isFromUrl URL直接読み込み時のフラグ */
function openDetail(cardId, isNavClick = false, isFromUrl = false) {
  // セッションにカードIDを保存
  const targetCard = allCards.find(c => c.uid === cardId);
  if (!targetCard) return;
  const siblings = getCardSiblings(targetCard.id);
  const siblingIndex = siblings.findIndex(card => card.uid === targetCard.uid);
  const cardParam = siblingIndex > 0 ? `${targetCard.id}_${siblingIndex + 1}` : targetCard.id;

  // --- URLへのカードNo反映 ---
  if (!isFromUrl) {
    const url = new URL(window.location.href);
    url.searchParams.set('card', cardParam);
    history.pushState(null, '', url.toString());
  }

  // --- 前後のカードナビゲーション処理 ---
  const navContainer = document.getElementById("modal-nav");

  let currentIndex = filteredCards.findIndex(c => c.uid === cardId);
  let targetList = filteredCards;
  
  // 2. filteredCards に含まれていない場合は allCards 全体をベースにする（フォールバック）
  if (currentIndex === -1) {
    currentIndex = allCards.findIndex(c => c.uid === cardId);
    targetList = allCards;
  }

  if (currentIndex !== -1 && targetList.length > 1) {
    const prevCard = targetList[currentIndex - 1];
    const nextCard = targetList[currentIndex + 1];

    const prevBtnHtml = prevCard 
      ? `<button class="modal-nav-btn" onclick="openDetail('${prevCard.uid}')">← ${prevCard.id}</button>`
      : `<button class="modal-nav-btn" disabled>← </button>`;

    const nextBtnHtml = nextCard 
      ? `<button class="modal-nav-btn" onclick="openDetail('${nextCard.uid}')">${nextCard.id} →</button>`
      : `<button class="modal-nav-btn" disabled>次のカード →</button>`;

    const counterHtml = `<span class="modal-nav-counter">${currentIndex + 1} / ${targetList.length}</span>`;

    navContainer.innerHTML = `
      <div class="modal-nav-bar">
        ${prevBtnHtml}
        ${counterHtml}
        ${nextBtnHtml}
      </div>
    `;
    navContainer.style.display = "block";
  } else {
    navContainer.innerHTML = "";
    navContainer.style.display = "none";
  }

  // 同じNo（id）を持つカードをすべて抽出する
  siblings.sort((a, b) => {
    if (a.uid === cardId) return -1; // aを先に持ってくる
    if (b.uid === cardId) return 1;  // bを先に持ってくる
    return 0; // それ以外は順序維持
  });

  const detailSiblings = siblings.filter((card, index) =>
    !card.enName || siblings.findIndex(sibling => sibling.enName === card.enName) === index
  );
  let modalContent = "";
  detailSiblings.forEach(card => {
    // バッジ作成用
    const typesHtml = card.types && card.types.length ? card.types.map(t => `<span>${t}</span>`).join("・") : "";

    const racesHtml = card.races && card.races.length ? card.races.map(race => {
      const enName = race.trim();
      const jpName = raceMapping[enName];
      // リンクボタンの表示名: 日本語があれば「英語(日本語)」とする
      const displayName = jpName ? `${enName}(${jpName})` : enName;
      // createSearchLinkを使ってリンクボタン化
      return createSearchLink('race', enName, displayName);
    }).join(" ・ ") : ""; // 区切り文字として「・」を配置

    const attrisHtml = getAttriBadgeHtml(card.attris) || "-";
    
    // カードタイプ・種族の結合表示
    let typeAndRace = "";
    if (typesHtml && racesHtml) {
      typeAndRace = `${typesHtml} - ${racesHtml}`;
    } else {
      typeAndRace = typesHtml || racesHtml || "-";
    }

    // ステータス欄の判定ロジック
    const isInvalid = (val) => {
      // 数値の0、または文字列の'0'なら即座に「有効（false）」と判定する
      if (val === 0 || val === '0') return false; 
      return !val || String(val).trim() === "" || String(val).trim() === "-";
    };
    let statusSectionHtml = "";
    if (!isInvalid(card.divinity) || !isInvalid(card.willpower) || !isInvalid(card.atk) || !isInvalid(card.def)) {
      let boxesHtml = "";
      if (!isInvalid(card.divinity)) boxesHtml += `<div class="status-box"><div>神力</div><div class="status-val">${card.divinity}</div></div>`;
      if (!isInvalid(card.willpower)) boxesHtml += `<div class="status-box"><div>ウィルパワー</div><div class="status-val">${card.willpower}</div></div>`;
      if (!isInvalid(card.atk)) boxesHtml += `<div class="status-box"><div>ATK</div><div class="status-val">${card.atk}</div></div>`;
      if (!isInvalid(card.def)) boxesHtml += `<div class="status-box"><div>DEF</div><div class="status-val">${card.def}</div></div>`;
      statusSectionHtml = `
        <div class="modal-section">
          <div class="modal-section-title">ステータス</div>
          <div class="grid-status">${boxesHtml}</div>
        </div>
      `;
    }

    // フレイバーテキストのセクションを動的に生成
    let flavorSectionHtml = "";
    const hasEn = card.enFlavor && card.enFlavor.trim() !== "" && card.enFlavor.trim() !== "-";
    const hasJp = card.jpFlavor && card.jpFlavor.trim() !== "" && card.jpFlavor.trim() !== "-";
    const hasTrans = card.transFlavor && card.transFlavor.trim() !== "";

    if (hasEn || hasJp) {
      let transHtml = "";
      
      // 日本語版がなく、自動意訳が存在する場合はツールチップ化
      if (!hasJp && hasTrans) {
        const escapedTrans = escapeHtml(card.transFlavor);
        transHtml = `
          <div style="margin-top: 6px; font-size: 12px; color: #0284c7;">
            <span class="keyword-tooltip" data-tooltip="${escapedTrans}" style="cursor: pointer; text-decoration: underline dotted;">
              💡 自動翻訳を表示
            </span>
          </div>
        `;
      }

      flavorSectionHtml = `
        <div class="modal-section">
          <div class="modal-section-title">フレイバーテキスト</div>
          ${hasEn ? `<div class="flavor-block" style="color:#64748b;">${card.enFlavor}</div>` : ''}
          ${hasJp ? `<div class="flavor-block">${card.jpFlavor}</div>` : ''}
          ${transHtml}
        </div>
      `;
    }

    // --- 逆引きリファレンス（カード名キーでのチェック） ---
    // キーを card.uid から すべてのカードで一意に存在する card.enName に変更
    const referenceDataList = cardReferenceMap[card.enName] || [];

    const referenceItems = referenceDataList
      .map(refInfo => {
        // GAS側で格納した、参照元カードのUIDを直接使って最新カード情報を取得
        // ※最新版のみに遷移させたい場合は、latestCardMap[refInfo.enName] を使うやり方でも大丈夫です
        const refCardId = latestCardMap[refInfo.enName];
        if (!refCardId) return "";

        const refCard = allCards.find(c => c.uid === refCardId);
        if (!refCard) return "";

        // 表示は日本語名があれば併記
        const displayName = refCard.jpName ? `${refCard.enName} (${refCard.jpName})` : refCard.enName;

        return `
          <div class="reprint-item" 
              onclick="openDetail('${refCard.uid}')" 
              style="cursor: pointer; padding: 6px 8px; border-bottom: 1px solid #f1f5f9; transition: background 0.2s;">
            <span style="color: #3b82f6; font-size: 13px;">${displayName}</span>
          </div>`;
      })
      .join("");

    const referenceSection = referenceItems ? `
      <div class="modal-section">
        <div class="modal-section-title">このカードを参照しているカード</div>
        <div style="border: 1px solid #e2e8f0; border-radius: 4px; overflow: hidden; max-height: 150px; overflow-y: auto;">
          ${referenceItems}
        </div>
      </div>
    ` : "";

    // 再録情報のセクションを動的に生成
    const reprints = allCards
    .filter(c => c.enName === card.enName && c.uid !== card.uid)
    .map(c => {
      // クリック時にこのカードのモーダルを開く関数を定義
      // onclickの中で openDetail(c.uid) を呼び出します
      return `
        <div class="reprint-item" 
            onclick="openDetail('${c.uid}')" 
            style="cursor: pointer; padding: 4px 8px; border-bottom: 1px solid #f1f5f9; transition: background 0.2s;">
          <span style="color: #3b82f6;">${c.expansion} : ${c.id}</span>
        </div>`;
    })
    .join("");
    const reprintSection = reprints ? `
      <div class="modal-section">
        <div class="modal-section-title">再録情報 (他の収録弾)</div>
        <div style="border: 1px solid #e2e8f0; border-radius: 4px; overflow: hidden;">
          ${reprints}
        </div>
      </div>
    ` : "";

    // 禁止カード情報のセクションを動的に生成
    let banSectionHtml = "";
    if (card.bans && card.bans.length > 0) {
      const banItems = card.bans.map(b => {
        let label = `<span class="ban-badge ban-type-${b.type}">${b.type}</span> <strong>${b.format}</strong>`;
        if (b.type === "コンビ禁止" && b.pair) {
          // ペアカードが存在する場合は詳細画面へのリンクボタン化
          const pairUid = latestCardMap[b.pair];
          const pairHtml = pairUid ? `<button class="link-btn" onclick="openDetail('${pairUid}')">${b.pair}</button>` : b.pair;
          label += ` (コンビ先: ${pairHtml})`;
        }
        return `<div style="padding: 4px 0; border-bottom: 1px dashed #e2e8f0; font-size: 13px;">${label}</div>`;
      }).join("");

      banSectionHtml = `
        <div class="modal-section" style="border-left: 3px solid #ef4444;">
          <div class="modal-section-title" style="color: #dc2626;">禁止情報</div>
          <div>${banItems}</div>
        </div>
      `;
    }

    // 外部サイトへのリンクボタンを生成
    const officialLink = getOfficialLink(card.id);

    const renderDetailText = (text, fallback, textStyle = '') => {
      const source = text || fallback;
      const soloModeIndex = source.search(/\[Solo Mode\]/i);
      const renderText = value => renderCardLinks(renderKeywordTooltips(escapeHtml(value)));
      const styleAttribute = textStyle ? ` style="${textStyle}"` : '';

      if (soloModeIndex === -1) {
        return `<div class="text-block"${styleAttribute}>${renderText(source)}</div>`;
      }

      const regularText = source.slice(0, soloModeIndex).trimEnd();
      const soloModeText = source.slice(soloModeIndex + '[Solo Mode]'.length).trim();
      return `${regularText ? `<div class="text-block"${styleAttribute}>${renderText(regularText)}</div>` : ''}
        <div style="display:flex; align-items:stretch; overflow:hidden; margin-bottom:8px; border:3px solid #D3D3D3; background:#D3D3D3;">
          <div style="display:flex; align-items:center; justify-content:center; flex:0 0 24px; padding:6px 2px; background:#171717; color:#fff; font-size:11px; font-weight:bold; writing-mode:vertical-rl; transform:rotate(180deg);">Solo Mode</div>
          <div class="text-block" style="flex:1; margin:0; border:0; border-radius:0; background:transparent;${textStyle ? ` ${textStyle};` : ''}">${renderText(soloModeText)}</div>
        </div>`;
    };

    modalContent += `
      <div class="modal-title">
        <h2 style="margin: 0; font-size: 20px; color: #1e293b;">${card.enName || '（No English Name）'}
          <button type="button" class="copy-url-btn" onclick="copyCardUrl(${escapeHtml(JSON.stringify(card.id))}, ${escapeHtml(JSON.stringify(card.uid))})" title="カードの個別URLをコピー">
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path>
              <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>
            </svg>
            <span class="copy-tooltip">URLをコピー</span>
          </button>
        </h2>
        <p style="margin: 4px 0 0 0; color: #64748b; font-size: 14px; font-weight: bold;">${card.jpName || ''}</p>
      </div>

      <div class="modal-section">
        <div style="font-size: 14px; margin-bottom: 10px;">
          <div style="margin-bottom: 4px;"><strong>属性:</strong> ${attrisHtml}</div>
          <div style="margin-bottom: 4px;"><strong>コスト:</strong> ${getCostBadgeHtml(card.cost)}</div>
          <div><strong>カードタイプ - 種族:</strong> ${typeAndRace}</div>
        </div>
      </div>

      ${statusSectionHtml}

      <div class="modal-section">
        <div class="modal-section-title">テキスト</div>
        ${renderDetailText(card.enText, '(No text available)', 'color:#475569; font-size:12px;')}
        ${renderDetailText(card.jpText, '（効果テキストなし）', 'color:#0f172a; font-weight:500;')}
      </div>

      ${flavorSectionHtml}

      <div class="modal-section">
        <div class="modal-section-title">収録弾情報</div>
        <div style="font-size: 13px; line-height: 1.8;">
          <div><strong>収録弾:</strong> ${createSearchLink('exp', card.expansionCode, card.expansion)}</div>
          ${card.expansionJp ? `<div><strong>日本語名称:</strong> ${card.expansionJp}</div>` : ''}
          <div><strong>No:</strong> ${card.id || '-'}</div>
          <div><strong>レアリティ:</strong> ${card.rarity || '-'}</div>
          <div><strong>イラストレーター:</strong> ${card.illustrators.map(illustrator => {return createSearchLink('illustrator', illustrator, illustrator)})}</div>
        </div>
      </div>

      ${referenceSection}

      ${reprintSection}

      ${banSectionHtml}

      <div class="modal-section">
        <div class="modal-section-title">外部サイト</div>
        <div style="margin-top: 20px;">
          <a href="${officialLink}" target="_blank" class="external-link-btn">
            Force of Windで画像を確認する
          </a>
        </div>
      </div>
    `;
  });
  const modalBody = document.getElementById("modal-body");
  modalBody.innerHTML = modalContent;

  // すでにモーダルが開いている（bodyがfixedになっている）場合は、元の位置を維持するためtopを更新しない
  if (document.body.style.position !== 'fixed') {
    const scrollY = window.scrollY;
    document.body.style.position = 'fixed';
    document.body.style.top = `-${scrollY}px`;
    document.body.style.width = '100%';
  }

  // モーダルを表示する処理
  document.getElementById("detail-modal").style.display = "flex";
  // スクロールをトップに戻す
  document.querySelector(".modal-content").scrollTop = 0; 
}

/**
 * カード単体用URLをクリップボードにコピーする関数
 * @param {string} cardId - カードID (例: 'QSK-002')
 * @param {string} cardUid - 個別面を特定するUID
 */
function copyCardUrl(cardId, cardUid) {
  const baseUrl = window.location.origin + window.location.pathname.replace(/\/[^\/]*$/, '');
  const siblings = getCardSiblings(cardId);
  const faceIndex = siblings.findIndex(card => card.uid === cardUid);
  const numberedCardId = faceIndex > 0 ? `${cardId}_${faceIndex + 1}` : cardId;
  const shareUrl = `${baseUrl}/card/${encodeURIComponent(numberedCardId)}.html`;

  // 1. モダンブラウザ（標準API）を試行
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(shareUrl)
      .then(() => {
        showToast('カードの個別URLをコピーしました！');
      })
      .catch(() => {
        // 失敗した場合は古い手法（execCommand）にフォールバック
        fallbackCopyTextToClipboard(shareUrl);
      });
  } else {
    // APIが非対応の環境用フォールバック
    fallbackCopyTextToClipboard(shareUrl);
  }
}

/**
 * スマホ古めのブラウザ用フォールバック処理
 */
function fallbackCopyTextToClipboard(text) {
  const textArea = document.createElement('textarea');
  textArea.value = text;
  
  // 画面外に配置しつつ選択可能にする
  textArea.style.position = 'fixed';
  textArea.style.top = '0';
  textArea.style.left = '0';
  textArea.style.opacity = '0';
  
  document.body.appendChild(textArea);
  textArea.focus();
  textArea.select();

  // iOS Safari 対策 (全選択の確実化)
  textArea.setSelectionRange(0, 99999);

  try {
    const successful = document.execCommand('copy');
    if (successful) {
      showToast('カードの個別URLをコピーしました！');
    } else {
      alert('コピーに失敗しました。手動でコピーしてください:\n' + text);
    }
  } catch (err) {
    alert('コピーに失敗しました。手動でコピーしてください:\n' + text);
  }

  document.body.removeChild(textArea);
}

/**
 * リンク検索用のボタンHTMLを生成（クォート対策版）
 */
function createSearchLink(type, value, displayName) {
  const display = displayName || value;
  
  // 1. 引数となる value を JSON文字列化する (" や ' を含む文字列が安全になる)
  //    例: "Crimson Moon's" -> "\"Crimson Moon's\""
  const jsonValue = JSON.stringify(value);
  
  // 2. HTML属性として安全にするため、ダブルクォートをエスケープする
  //    HTML上では onclick="..." となるため、中のダブルクォートを &quot; に変える
  const escapedHtmlValue = jsonValue.replace(/"/g, "&quot;");
  
  // 3. onclick内ではエスケープ済みの値を渡す
  return `<button class="link-btn" onclick="searchByProperty('${type}', ${escapedHtmlValue})">
            ${display}
          </button>`;
}

/**
 * テキスト内の「カード名」や "カード名"、『カード名』を、詳細画面を開くリンクに置換する関数
 */
function renderCardLinks(text) {
  if (!text) return "";
  let processedText = text;

  // 1. カギかっこ（「」）と 二重カギかっこ（『』）の処理（変更なし）
  const regexBracket = /(「([^「」『』]+)」|『([^「」『』]+)』)/g;
  processedText = processedText.replace(regexBracket, (match, fullMatch, nameJp1, nameJp2) => {
    const rawMatchedName = (nameJp1 || nameJp2 || "").trim();
    const matchedName = unescapeHtml(rawMatchedName);
    const targetUid = latestCardMap[matchedName];
    if (targetUid) {
      const btn = `<button class="link-btn" onclick="openDetail('${targetUid}')" title="カード詳細を見る">${rawMatchedName}</button>`;
      return match.startsWith("「") ? `「${btn}」` : `『${btn}』`;
    }
    return match;
  });

  // 2. ダブルクォーテーション（&quot;）のすべての区間（1-2, 2-3, 3-4...）を連鎖判定する処理
  // 全角クォーテーション（“ や ”）を一時的に &quot; に統一して統一処理
  processedText = processedText.replace(/[“”]/g, "&quot;");

  // &quot; でテキストを分解（区切り文字自体も保持するため正規表現グループ化）
  const parts = processedText.split(/(&quot;)/g);

  // parts のイメージ: ["文章0", "&quot;", "文章1", "&quot;", "文章2", "&quot;", ...]
  let result = "";
  let i = 0;

  while (i < parts.length) {
    // クォーテーションでない部分はそのまま結合
    if (parts[i] !== "&quot;") {
      result += parts[i];
      i++;
      continue;
    }

    // parts[i] が "&quot;" の場合、次のクォーテーション（parts[j]）を探す
    let foundMatch = false;

    for (let j = i + 2; j < parts.length; j += 2) {
      // i と j の間のテキストを取り出す
      const betweenText = parts.slice(i + 1, j).join("");
      const trimmedName = betweenText.trim();
      const matchedName = unescapeHtml(trimmedName);

      // マップにカード名が存在するかチェック
      if (matchedName && latestCardMap[matchedName]) {
        const targetUid = latestCardMap[matchedName];
        const btn = `<button class="link-btn" onclick="openDetail('${targetUid}')" title="カード詳細を見る">${trimmedName}</button>`;
        
        // ヒットした場合：開始クォート + ボタン + 終了クォート を結合
        result += `&quot;${btn}`;
        
        // 次の検索開始位置を、この終点クォーテーション（j）の位置にセット
        i = j;
        foundMatch = true;
        break;
      }
    }

    // どの区間でもカード名にヒットしなかった場合、この &quot; は通常の文字として出力して次へ
    if (!foundMatch) {
      result += parts[i];
      i++;
    }
  }
  return result;
}

/**
 * 汎用的な絞り込み検索関数
 * @param {string} propertyName - 検索対象のプロパティ名 (exp, race, illustrator など)
 * @param {string} value - 検索したい値
 */
function searchByProperty(propertyName, value) {
  // 詳細検索の入力値をすべてクリア（既存の関数を利用）
  resetDetailedSearch();
  
  // 詳細検索へ切り替え
  switchTab('detailed');
  
  // 今回の対象項目だけにチェックを入れる
  const prefixMap = {
    'exp': 'chk-exp',
    'race': 'chk-race',
    'illustrator': 'chk-illustrator',
    'type': 'chk-type'
  };

  const className = prefixMap[propertyName];
  const checkboxes = document.querySelectorAll(`.${className}`);
  
  checkboxes.forEach(cb => {
    if (cb.value === value) cb.checked = true;
  });
  
  // 該当するプレフィックスのバッジを明示的に更新する
  if (prefixMap[propertyName]) {
    updateSelectedTags(prefixMap[propertyName]);
  }

  // 検索を実行
  initNavigation(); // 履歴処理との兼ね合いでこのタイミングでナビゲーションバーを初期化する
  searchDetailedCards(true);
  
  // モーダルを閉じる
  closeModal();
  
  // 背景の固定を解除（※closeDetailで行っている処理と同じものを実行）
  document.body.style.position = '';
  document.body.style.top = '';
  document.body.style.width = '';

  // 検索結果トップへスクロール
  window.scrollTo(0, 0);
}

/**
 * No.から外部サイトのURLを生成する関数
 */
function getOfficialLink(cardNo) {
  // 外部サイトのURL構造に合わせる（例: 公式DBの場合）
  const baseUrl = "https://www.forceofwind.online/card/";
  return `${baseUrl}${cardNo}`;
}

/**
 * 詳細画面を閉じる
 * @param {boolean} skipUrlUpdate URL操作をスキップするかどうか
 */
function closeModal(skipUrlUpdate = false) {
  document.getElementById("detail-modal").style.display = "none";
  // 元の画面のスクロールを許可する
  // 1. bodyの固定を解除
  const scrollY = document.body.style.top;
  document.body.style.position = '';
  document.body.style.top = '';
  document.body.style.width = '';
  // 2. 元のスクロール位置に戻す
  window.scrollTo(0, parseInt(scrollY || '0') * -1);

  // URLから card パラメータを除去して履歴追加
  if (!skipUrlUpdate) {
    const url = new URL(window.location.href);
    if (url.searchParams.has('card')) {
      url.searchParams.delete('card');
      history.pushState(null, '', url.toString());
    }
  }
}

/**
 * カード詳細のキーダウン操作用イベントリスナー
 * キーボード（Escキー）でモーダルを閉じる
 * 右矢印で次のカード
 * 左矢印で前のカード
 */
document.addEventListener('keydown', (e) => {
  const detailModal = document.getElementById("detail-modal");
  const keywordModal = document.getElementById('keyword-list-modal');
  
  // モーダルが表示されていない場合は処理しない
  if ((!detailModal || detailModal.style.display !== "flex") && (!keywordModal || keywordModal.style.display !== "flex")) return;

  // テキスト入力中などはキーボードショートカットを無効化
  const activeEl = document.activeElement;
  if (activeEl && ['INPUT', 'TEXTAREA', 'SELECT'].includes(activeEl.tagName)) return;

  if (e.key === 'Escape') {
    const detailModal = document.getElementById("detail-modal");
    if (detailModal && detailModal.style.display === "flex") {
      closeModal();
    }
    const keywordModal = document.getElementById('keyword-list-modal');
    if (keywordModal && keywordModal.style.display === "flex") {
      closeKeywordModal();
    }
  }

  // 左右矢印キー：カード移動
  if (e.key === 'ArrowLeft') {
    const prevBtn = document.querySelector('.modal-nav-btn:not(:disabled)');
    // 「前のカード」ボタンが存在し、かつ活性状態であれば実行
    const btns = document.querySelectorAll('.modal-nav-btn');
    if (btns[0] && !btns[0].disabled) {
      btns[0].click();
    }
  } else if (e.key === 'ArrowRight') {
    const btns = document.querySelectorAll('.modal-nav-btn');
    if (btns[1] && !btns[1].disabled) {
      btns[1].click();
    }
  }
});

// ------------------------------------------------------------------------------------------------------------------
// キーワードツールチップ表示用関数
// ------------------------------------------------------------------------------------------------------------------

/**
 * ツールチップ要素を取得・生成
 */
function getKeywordTooltipPopup() {
  let popup = document.getElementById("keyword-tooltip-popup");

  if (!popup) {
    popup = document.createElement("div");
    popup.id = "keyword-tooltip-popup";
    document.body.appendChild(popup);
  }
  return popup;
}

/**
 * ツールチップを表示
 */
function showKeywordTooltip(keywordElement) {
  if (!keywordElement) return;

  const description = keywordElement.dataset.tooltip;
  if (!description) return;

  const popup = getKeywordTooltipPopup();

  popup.textContent = description;

  // 一旦表示可能な状態にしてサイズを取得
  popup.classList.add("is-visible");

  // キーワードのviewport上の位置
  const rect = keywordElement.getBoundingClientRect();

  // ツールチップのサイズ
  const popupRect = popup.getBoundingClientRect();

  const margin = 12;
  const gap = 8;

  const viewportWidth = document.documentElement.clientWidth;
  const viewportHeight = window.innerHeight;

  // X方向
  // 基本はキーワードの左端に合わせる。
  let left = rect.left;
  // 右にはみ出すなら左へずらす
  if (left + popupRect.width > viewportWidth - margin) {
    left = viewportWidth - popupRect.width - margin;
  }
  // 左にはみ出すことも防止
  left = Math.max(margin, left);

  // Y方向
  // 基本はキーワードの上側に表示
  let top = rect.top - popupRect.height - gap;
  // 上に収まらないなら下側へ
  if (top < margin) {
    top = rect.bottom + gap;
  }
  // 下側にも収まらない場合、画面内に収まる位置まで強制的に調整
  if (top + popupRect.height > viewportHeight - margin) {
    top = viewportHeight - popupRect.height - margin;
  }
  // 最終的なY座標も画面内に収める
  top = Math.max(margin, top);

  // 位置を適用
  popup.style.left = `${left}px`;
  popup.style.top = `${top}px`;

  activeKeywordTooltip = keywordElement;
}

/**
 * ツールチップを閉じる
 */
function hideKeywordTooltip() {
  const popup = document.getElementById("keyword-tooltip-popup");
  if (popup) {
    popup.classList.remove("is-visible");
  }
  activeKeywordTooltip = null;
}

/**
 * キーワードツールチップのイベント設定
 * イベントデリゲーションを使うことで、
 * displayCards() や openDetail() で後から生成された
 * keyword-tooltip にも自動的に対応する。
 */
document.addEventListener("pointerover", function(event) {

  const keywordElement = event.target.closest(".keyword-tooltip");

  if (!keywordElement) return;

  //タッチ端末では pointerover を使ったホバー表示を行わない。
  if (event.pointerType === "touch") return;

  clearTimeout(keywordTooltipTimer);

  keywordTooltipTimer = setTimeout(() => {
    showKeywordTooltip(keywordElement);
  }, 80);
});

/**
 * PCのマウスがキーワードから離れたら閉じる
 */
document.addEventListener("pointerout", function(event) {

  const keywordElement = event.target.closest(".keyword-tooltip");

  if (!keywordElement) return;

  if (event.pointerType === "touch") return;

  // 子要素へ移動しただけの場合は無視
  if (event.relatedTarget &&
      keywordElement.contains(event.relatedTarget)) {
    return;
  }

  clearTimeout(keywordTooltipTimer);
  hideKeywordTooltip();
});

/**
 * タップ・クリック
 * スマホではこちらがメイン
 */
document.addEventListener("click", function(event) {
  const keywordElement = event.target.closest(".keyword-tooltip");

  if (keywordElement) {
    // 同じキーワードをもう一度タップしたら閉じる
    if (activeKeywordTooltip === keywordElement) {
      hideKeywordTooltip();
    } else {
      showKeywordTooltip(keywordElement);
    }
    return;
  }
  //キーワード以外をクリックしたら閉じる
  hideKeywordTooltip();
});

/**
 * スクロールしたらツールチップを閉じる
 * スマホでスクロール中にツールチップだけ取り残されるのを防ぐ
 */
window.addEventListener("scroll", function() {
  hideKeywordTooltip();
}, { passive: true });

/**
 * 画面サイズ変更時も閉じる
 */
window.addEventListener("resize", function() {
  hideKeywordTooltip();
});

// ------------------------------------------------------------------------------------------------------------------
// キーワード一覧表示用関数
// ------------------------------------------------------------------------------------------------------------------

/**
 * キーワードモーダルを開く関数
 */
function openKeywordModal() {
  const contentDiv = document.getElementById('keyword-modal-content');
  if (!contentDiv) return;

  if (keywords.length === 0) {
    contentDiv.innerHTML = "<p style='color: #666;'>キーワードデータがありません。</p>";
  } else {
    // マスタの内容からHTMLを生成
    let html = '<ul style="list-style: none; padding-left: 0; margin: 0;">';
    for(let kw of keywords) {
      html += `
        <li style="margin-bottom: 12px; padding-bottom: 12px; border-bottom: 1px dashed #eee;">
          <strong style="font-size: 14px; color: #333; background: #f0f0f0; padding: 2px 6px; border-radius: 4px;">${escapeHtml(kw.name)}</strong> 
          ${kw.jp ? `<span style="color: #666; font-size: 12px;">(${escapeHtml(kw.jp)})</span>` : ''}
          <div style="font-size: 13px; color: #444; margin-top: 4px; padding-left: 6px; border-left: 3px solid #ccc;">${escapeHtml(kw.description)}</div>
        </li>
      `;
    };
    html += '</ul>';
    contentDiv.innerHTML = html;
  }
  // モーダルを表示
  document.getElementById('keyword-list-modal').style.display = 'flex';
}

// キーワードモーダルを閉じる関数
function closeKeywordModal() {
  document.getElementById('keyword-list-modal').style.display = 'none';
}

// モーダルの外側をクリックしたときも閉じるようにする設定
window.addEventListener('click', function(event) {
  const modal = document.getElementById('keyword-list-modal');
  if (event.target === modal) {
    closeKeywordModal();
  }
});

// ------------------------------------------------------------------------------------------------------------------
// セッション管理用関数
// ------------------------------------------------------------------------------------------------------------------

/**
 * セッション情報を読み込んで状態と検索を復元する関数
 */
function restoreSearchSession() {
  // セッションから英語/日本語テキストの表示状態を復元
  if (document.getElementById('toggle-card-en-text') && sessionStorage.getItem('toggleCardEnText') !== undefined) {
    document.getElementById('toggle-card-en-text').checked = sessionStorage.getItem('toggleCardEnText') === "true";
  }
  if (document.getElementById('toggle-card-jp-text') && sessionStorage.getItem('toggleCardJpText') !== undefined) {
    document.getElementById('toggle-card-jp-text').checked = sessionStorage.getItem('toggleCardJpText') === "true";
  }
  // ブラウザの描画準備が完了したフレームでスクロールとモーダル展開を一括実行
  requestAnimationFrame(() => {
    // スクロール位置の復元
    const savedScrollY = sessionStorage.getItem('scrollY');
    if (savedScrollY) {
      window.scrollTo(0, parseInt(savedScrollY, 10));
    }
  });
}

// ------------------------------------------------------------------------------------------------------------------
// URL & History API 管理用関数
// ------------------------------------------------------------------------------------------------------------------

/**
 * 現在の検索条件・タブ・ソート・ページ数を圧縮してURLに反映
 */
function updateUrlParams(skipHistory = false) {
  const params = new URLSearchParams();

  // 1. URLに乗せたい状態オブジェクトを作成
  const state = {
    tab: document.querySelector('.tab.active')?.id.replace('tab-', '') || 'basic',
    size: document.getElementById("page-size-select")?.value || '30',
    format: document.getElementById('format-select')?.value || 'all',
    sort: document.getElementById("sort-select")?.value || 'date-desc',
    p: currentPage
  };
  if (state.format === 'all') delete state.format;

  if (state.tab === 'basic') {
    state.q = document.getElementById("search-input")?.value || '';
  } else if (state.tab === 'detailed') {
    // 1. テキスト入力
    const dq = document.getElementById('det-text-input')?.value || '';
    if (dq !== INITIAL_FORM_VALUES['det-text-input']) state.dq = dq;

    // 2. 検索モード（初期値以外なら保存）
    const sm = document.getElementById('det-search-mode')?.value;
    if (sm && sm !== INITIAL_FORM_VALUES['det-search-mode']) state.sm = sm;
    
    // 3. 検索対象ターゲット（初期値と差分がある場合のみ保存）
    const targets = [];
    if (document.getElementById('chk-name')?.checked !== INITIAL_FORM_VALUES['chk-name']) {
      if (document.getElementById('chk-name')?.checked) targets.push('name');
    }
    // ...必要に応じてチェック判定
    // あるいは、初期値(name: true, text: true)と異なる設定になっている場合のみ配列で保存:
    const currentTargets = [
      document.getElementById('chk-name')?.checked ? 'name' : '',
      document.getElementById('chk-text')?.checked ? 'text' : '',
      document.getElementById('chk-no')?.checked ? 'no' : '',
      document.getElementById('chk-flavor')?.checked ? 'flavor' : ''
    ].filter(Boolean);
    
    // デフォルトの組み合わせ（['name', 'text']）と違う場合のみ持たせる
    if (JSON.stringify(currentTargets) !== JSON.stringify(['name', 'text'])) {
      state.targets = currentTargets;
    }

    // 4. 属性・色
    const attri = Array.from(document.querySelectorAll('.chk-attri:checked')).map(el => el.value);
    if (attri.length > 0) state.attri = attri;

    const am = document.getElementById('det-attri-mode')?.value;
    if (am && am !== INITIAL_FORM_VALUES['det-attri-mode']) state.am = am;

    if (document.getElementById('color-single')?.checked !== INITIAL_FORM_VALUES['color-single']) {
      if (document.getElementById('color-single')?.checked) state.color = 'single';
    }
    if (document.getElementById('color-multi')?.checked !== INITIAL_FORM_VALUES['color-multi']) {
      if (document.getElementById('color-multi')?.checked) state.color = 'multi';
    }

    // 5. コスト・数値項目（空文字や初期値と異なる場合のみ）
    if (document.getElementById('cost-odd')?.checked) state.costParity = 'odd';
    if (document.getElementById('cost-even')?.checked) state.costParity = 'even';

    const chara = Array.from(document.querySelectorAll('.chk-chara:checked')).map(el => el.value);
    if (chara.length > 0) state.chara = chara;

    const cost = document.getElementById('det-total-cost')?.value || '';
    if (cost !== INITIAL_FORM_VALUES['det-total-cost']) {
      state.cost = cost;
      const costOp = document.getElementById('det-cost-op')?.value;
      if (costOp !== INITIAL_FORM_VALUES['det-cost-op']) state.costOp = costOp;
    }

    const div = document.getElementById('det-divinity')?.value || '';
    if (div !== INITIAL_FORM_VALUES['det-divinity']) {
      state.div = div;
      const divOp = document.getElementById('det-divinity-op')?.value;
      if (divOp !== INITIAL_FORM_VALUES['det-divinity-op']) state.divOp = divOp;
    }

    const atk = document.getElementById('det-atk')?.value || '';
    if (atk !== INITIAL_FORM_VALUES['det-atk']) {
      state.atk = atk;
      const atkOp = document.getElementById('det-atk-op')?.value;
      if (atkOp !== INITIAL_FORM_VALUES['det-atk-op']) state.atkOp = atkOp;
    }

    const def = document.getElementById('det-def')?.value || '';
    if (def !== INITIAL_FORM_VALUES['det-def']) {
      state.def = def;
      const defOp = document.getElementById('det-def-op')?.value;
      if (defOp !== INITIAL_FORM_VALUES['det-def-op']) state.defOp = defOp;
    }

    // 6. 複数選択チェックボックス群（要素がある時だけ持たせる）
    const getChecked = (cls) => Array.from(document.querySelectorAll(`.${cls}:checked`)).map(el => el.value);
    const types = getChecked('chk-type');
    if (types.length > 0) state.types = types;
    const typeMode = document.getElementById('det-type-mode')?.value || 'or';
    if (typeMode !== INITIAL_FORM_VALUES['det-type-mode']) state.typeMode = typeMode;

    const races = getChecked('chk-race');
    if (races.length > 0) state.races = races;
    const raceMode = document.getElementById('det-race-mode')?.value || 'or';
    if (raceMode !== INITIAL_FORM_VALUES['det-race-mode']) state.raceMode = raceMode;

    const exps = getChecked('chk-exp');
    if (exps.length > 0) state.exps = exps;

    const rarities = getChecked('chk-rarity');
    if (rarities.length > 0) state.rarities = rarities;

    const illus = getChecked('chk-illustrator');
    if (illus.length > 0) state.illus = illus;

  } else if (state.tab === 'import') {
    state.import = document.getElementById('import-text-input')?.value || '';
  }

  // 2. JSON化 ➔ LZStringでURL安全な圧縮文字列に変換
  const jsonString = JSON.stringify(state);
  // compressToEncodedURIComponent を使うとURLで安全に使用できる形式になります
  const compressed = LZString.compressToEncodedURIComponent(jsonString);

  params.set('d', compressed);

  // モーダルで開いているカードがあれば単体で付与（人間が読めるように外出しを推奨）
  const currentCardParam = new URLSearchParams(window.location.search).get('card');
  if (currentCardParam) {
    params.set('card', currentCardParam);
  }

  // 3. 履歴更新
  const newUrl = `${window.location.pathname}?${params.toString()}`;
  if (!skipHistory) {
    history.pushState(null, '', newUrl);
  } else {
    history.replaceState(null, '', newUrl);
  }
}

/**
 * URLパラメータを解析して検索フォーム状態を読み込み・検索を実行
 */
function handleUrlState() {
  const params = new URLSearchParams(window.location.search);
  const compressedData = params.get('d');
  const formatSelect = document.getElementById('format-select');
  if (formatSelect) formatSelect.value = 'all';
  if (!compressedData) {
    const property = params.get('property');
    const value = params.get('value');
    if (property && value && ['exp', 'race', 'illustrator', 'type'].includes(property)) {
      searchByProperty(property, value);
      return;
    }

    // パラメータがない場合は初期設定（必要に応じて記述）
    switchTab('basic');
    // カード詳細モーダルの制御
    openDetailByUrl(params);
    return;
  }

  let state = null;
  try {
    // 1. デコード・解凍 ➔ JSONパース
    const jsonString = LZString.decompressFromEncodedURIComponent(compressedData);
    if (jsonString) {
      state = JSON.parse(jsonString);
    }
  } catch (e) {
    console.error("URLデータの復元に失敗しました:", e);
    return;
  }

  if (!state) return;

  // 2. 基本項目の復元
  switchTab(state.tab || 'basic');
  if (formatSelect) {
    formatSelect.value = ['all', 'paradox', 'cluster'].includes(state.format)
      ? state.format
      : (state.paradox === 1 ? 'paradox' : 'all');
  }
  if (state.size && document.getElementById("page-size-select")) {
    document.getElementById("page-size-select").value = state.size;
  }
  if (state.sort && document.getElementById("sort-select")) {
    document.getElementById("sort-select").value = state.sort;
  }
  currentPage = state.p || 1;

  // 3. タブごとの詳細復元
  if (state.tab === 'basic') {
    document.getElementById("search-input").value = state.q || '';
    searchCards(true);

  } else if (state.tab === 'detailed') {
    // まずフォーム全体を初期値にリセット
    resetDetailedSearch();

    // URLに値が存在するものだけ上書き復元
    if (state.dq !== undefined) document.getElementById('det-text-input').value = state.dq;
    if (state.sm !== undefined) document.getElementById('det-search-mode').value = state.sm;

    // ターゲット復元（state.targets がある場合のみ上書き、無ければ初期値のまま）
    if (state.targets !== undefined) {
      document.getElementById('chk-name').checked = state.targets.includes('name');
      document.getElementById('chk-text').checked = state.targets.includes('text');
      document.getElementById('chk-no').checked = state.targets.includes('no');
      document.getElementById('chk-flavor').checked = state.targets.includes('flavor');
    }

    // 属性・色
    if (state.attri !== undefined) {
      document.querySelectorAll('.chk-attri').forEach(cb => cb.checked = state.attri.includes(cb.value));
    }
    if (state.am !== undefined) document.getElementById('det-attri-mode').value = state.am;

    if (state.color !== undefined) {
      document.getElementById('color-single').checked = (state.color === 'single');
      document.getElementById('color-multi').checked = (state.color === 'multi');
    }

    // ステータス・数値項目
    if (state.chara !== undefined) {
      document.querySelectorAll('.chk-chara').forEach(cb => cb.checked = state.chara.includes(cb.value));
    }

    if (state.cost !== undefined) document.getElementById('det-total-cost').value = state.cost;
    if (state.costOp !== undefined) document.getElementById('det-cost-op').value = state.costOp;
    if (state.costParity !== undefined) {
      document.getElementById('cost-odd').checked = state.costParity === 'odd';
      document.getElementById('cost-even').checked = state.costParity === 'even';
    }

    if (state.div !== undefined) document.getElementById('det-divinity').value = state.div;
    if (state.divOp !== undefined) document.getElementById('det-divinity-op').value = state.divOp;

    if (state.atk !== undefined) document.getElementById('det-atk').value = state.atk;
    if (state.atkOp !== undefined) document.getElementById('det-atk-op').value = state.atkOp;

    if (state.def !== undefined) document.getElementById('det-def').value = state.def;
    if (state.defOp !== undefined) document.getElementById('det-def-op').value = state.defOp;

    // チェックボックスグループの復元関数
    const restoreCheckboxes = (vals, cls, prefix) => {
      if (vals === undefined) return;
      document.querySelectorAll(`.${cls}`).forEach(cb => {
        cb.checked = vals.includes(cb.value);
      });
      updateSelectedTags(prefix);
    };

    restoreCheckboxes(state.types, 'chk-type', 'chk-type');
    restoreCheckboxes(state.races, 'chk-race', 'chk-race');
    const selectionModes = ['or', 'and', 'not-and', 'not-or'];
    if (selectionModes.includes(state.typeMode)) {
      document.getElementById('det-type-mode').value = state.typeMode;
    }
    if (selectionModes.includes(state.raceMode)) {
      document.getElementById('det-race-mode').value = state.raceMode;
    }
    restoreCheckboxes(state.exps, 'chk-exp', 'chk-exp');
    restoreCheckboxes(state.rarities, 'chk-rarity', 'chk-rarity');
    restoreCheckboxes(state.illus, 'chk-illustrator', 'chk-illustrator');

    searchDetailedCards(true);

  } else if (state.tab === 'import') {
    document.getElementById('import-text-input').value = state.import || '';
    searchImportedCards(true);
  }

  // 再描画（ソート適用等）
  if (filteredCards.length > 0 && state.tab !== 'import') {
    applySortWithoutUrlUpdate();
  }

  // カード詳細モーダルの制御
  openDetailByUrl(params);
}


/**
 * URLのパラメータからカード詳細を開く内部関数
 */
function openDetailByUrl(params) {
  // カード詳細モーダルの制御
  const cardNo = params.get('card');
  if (cardNo) {
    let targetCard = allCards.find(c => c.id === cardNo || c.uid === cardNo);
    if (!targetCard) {
      const numberedCardNo = cardNo.match(/^(.*)_(\d+)$/);
      if (numberedCardNo) {
        const siblingIndex = Number(numberedCardNo[2]) - 1;
        targetCard = getCardSiblings(numberedCardNo[1])[siblingIndex] || null;
      }
    }
    if (targetCard) {
      openDetail(targetCard.uid, false, true);
    }
  } else {
    const detailModal = document.getElementById("detail-modal");
    if (detailModal && detailModal.style.display === "flex") {
      closeModal(true);
    }
  }
}

/**
 * URL書き換えを発生させずにソートのみ適用する内部関数
 */
function applySortWithoutUrlUpdate() {
  const sortValue = document.getElementById("sort-select").value;
  const currentIds = new Set(filteredCards.map(c => c.uid));
  filteredCards = allCards.filter(c => currentIds.has(c.uid));

  filteredCards.sort((a, b) => {
    switch (sortValue) {
      case 'date-desc': return new Date(b.releaseDate) - new Date(a.releaseDate);
      case 'date-asc':  return new Date(a.releaseDate) - new Date(b.releaseDate);
      case 'name-asc':  return (a.enName || "").localeCompare(b.enName || "");
      case 'name-desc': return (b.enName || "").localeCompare(a.enName || "");
      case 'cost-asc':  return compareNumeric(a.totalCost, b.totalCost);
      case 'cost-desc': return compareNumeric(b.totalCost, a.totalCost);
      case 'atk-asc':   return compareNumeric(a.atk, b.atk);
      case 'atk-desc':  return compareNumeric(b.atk, a.atk);
      case 'def-asc':   return compareNumeric(a.def, b.def);
      case 'def-desc':  return compareNumeric(b.def, a.def);
      default: return 0;
    }
  });
  displayCards(true); // スキップフラグを渡す
}

// ブラウザの「戻る」「進む」ボタン押下時のイベントリスナー
window.addEventListener('popstate', event => {
  if (lifeToolExitConfirmed) {
    lifeToolExitConfirmed = false;
    closeLifeTool();
    return;
  }
  if (lifeToolSettingsTransitionPending) {
    lifeToolSettingsTransitionPending = false;
    const settingsState = {
      ...(event.state?.lifeTool ? event.state : {}),
      lifeTool: true,
      lifeView: 'settings',
      lifeToolStep: 0
    };
    history.replaceState(settingsState, '', window.location.href);
    lifeToolHistoryDepth = 1;
    lifeToolHistoryState = settingsState;
    showLifeToolView(settingsState);
    return;
  }
  if (event.state?.lifeTool) {
    if (!lifeToolHistoryEntryActive) {
      openLifeTool(true, event.state);
    } else {
      lifeToolHistoryDepth = (event.state.lifeToolStep || 0) + 1;
      lifeToolHistoryState = event.state;
      showLifeToolView(event.state);
    }
    return;
  }
  if (lifeToolHistoryEntryActive) {
    requestLifeConfirmation(
      'ゲームを終了して検索画面に戻ってよろしいですか？',
      closeLifeTool,
      restoreLifeToolHistory
    );
    return;
  }
  handleUrlState();
});

// ------------------------------------------------------------------------------------------------------------------
// 初期表示用関数
// ------------------------------------------------------------------------------------------------------------------

/**
 * ライフ計算ツールを開く関数
 */
function openLifeTool(fromHistory = false, historyState = null) {
  const overlay = document.getElementById('life-tool-overlay');
  if (!overlay.hidden) return;
  closeToolMenu();
  const nextState = historyState || {
    ...(history.state || {}),
    lifeTool: true,
    lifeView: 'settings',
    lifeToolStep: 0
  };
  if (!fromHistory) {
    history.pushState(nextState, '', window.location.href);
  }
  lifeToolHistoryEntryActive = true;
  lifeToolHistoryDepth = (nextState.lifeToolStep || 0) + 1;
  lifeToolHistoryState = nextState;
  lifeToolScrollY = window.scrollY;
  document.body.style.position = 'fixed';
  document.body.style.top = `-${lifeToolScrollY}px`;
  document.body.style.width = '100%';
  document.documentElement.classList.add('life-tool-open');
  document.body.classList.add('life-tool-open');
  const viewportMeta = document.querySelector('meta[name="viewport"]');
  if (viewportMeta && lifePreviousViewportContent === null) {
    lifePreviousViewportContent = viewportMeta.content;
    viewportMeta.content = `${lifePreviousViewportContent}, maximum-scale=1, user-scalable=no`;
  }
  overlay.hidden = false;
  showLifeToolView(nextState);
}

/**
 * ライフ計算ツールを閉じる関数
 */
function closeLifeTool() {
  lifeToolHistoryEntryActive = false;
  lifeToolHistoryDepth = 0;
  lifeToolHistoryState = null;
  lifeToolCurrentView = null;
  const overlay = document.getElementById('life-tool-overlay');
  if (overlay) overlay.hidden = true;
  document.getElementById('life-options').hidden = true;
  document.getElementById('life-item-manager').hidden = true;
  activeLifeItemPlayer = null;
  if (lifeToolScrollY !== null) {
    document.body.style.position = '';
    document.body.style.top = '';
    document.body.style.width = '';
    document.documentElement.classList.remove('life-tool-open');
    document.body.classList.remove('life-tool-open');
    window.scrollTo(0, lifeToolScrollY);
    lifeToolScrollY = null;
  }
  if (lifePreviousViewportContent !== null) {
    document.querySelector('meta[name="viewport"]').content = lifePreviousViewportContent;
    lifePreviousViewportContent = null;
  }
}

function openLifeOptions() {
  pushLifeToolView('options');
  document.getElementById('life-dice-result').hidden = true;
}

function closeLifeOptions() {
  if (lifeToolCurrentView === 'options' && history.state?.lifeTool) {
    history.back();
    return;
  }
  showLifeToolView({ lifeTool: true, lifeView: 'game', lifeToolStep: Math.max(0, lifeToolHistoryDepth - 1) });
}

function openLifeItemManager(playerIndex) {
  pushLifeToolView('items', { lifePlayerIndex: playerIndex });
}

function closeLifeItemManager() {
  if (lifeToolCurrentView === 'items' && history.state?.lifeTool) {
    history.back();
    return;
  }
  showLifeToolView({ lifeTool: true, lifeView: 'game', lifeToolStep: Math.max(0, lifeToolHistoryDepth - 1) });
}

function pushLifeToolView(view, extraState = {}) {
  const nextState = {
    ...(history.state?.lifeTool ? history.state : {}),
    lifeTool: true,
    lifeView: view,
    lifeToolStep: lifeToolHistoryDepth,
    ...extraState
  };
  history.pushState(nextState, '', window.location.href);
  lifeToolHistoryDepth++;
  lifeToolHistoryState = nextState;
  showLifeToolView(nextState);
}

function replaceLifeToolView(view, extraState = {}) {
  const nextState = {
    ...(history.state?.lifeTool ? history.state : lifeToolHistoryState || {}),
    lifeTool: true,
    lifeView: view,
    lifeToolStep: Math.max(0, lifeToolHistoryDepth - 1),
    ...extraState
  };
  history.replaceState(nextState, '', window.location.href);
  lifeToolHistoryState = nextState;
  showLifeToolView(nextState);
}

function showLifeToolView(state) {
  const view = state.lifeView || 'settings';
  const settings = document.getElementById('life-settings');
  const game = document.getElementById('life-game');
  const options = document.getElementById('life-options');
  const itemManager = document.getElementById('life-item-manager');
  const header = document.querySelector('.life-tool-header');

  lifeToolCurrentView = view;
  options.hidden = view !== 'options';
  itemManager.hidden = view !== 'items';
  settings.hidden = view !== 'settings';
  game.hidden = view !== 'game';
  header.hidden = view === 'game' || view === 'options' || view === 'items';

  if (view === 'items') {
    activeLifeItemPlayer = state.lifePlayerIndex || 0;
    document.getElementById('life-item-manager-title').textContent = `PLAYER ${activeLifeItemPlayer + 1} アイテム`;
    renderLifeItemManager();
  } else {
    activeLifeItemPlayer = null;
  }

  if (view === 'game') {
    requestAnimationFrame(() => {
      document.querySelectorAll('#life-player-board .life-total').forEach(fitLifeTotal);
    });
  }
}

function restoreLifeToolHistory() {
  if (!lifeToolHistoryState) return;
  history.pushState(lifeToolHistoryState, '', window.location.href);
  lifeToolHistoryDepth = (lifeToolHistoryState.lifeToolStep || 0) + 1;
}

function renderLifeItemManager() {
  const list = document.getElementById('life-item-list');
  list.replaceChildren();

  LIFE_ITEM_TYPES.forEach((item, itemIndex) => {
    const row = document.createElement('div');
    row.className = 'life-item-row';

    const identity = document.createElement('div');
    identity.className = 'life-item-identity';
    const symbol = document.createElement('span');
    symbol.className = `life-item-symbol life-item-tone-${item.tone}`;
    symbol.setAttribute('aria-hidden', 'true');
    symbol.textContent = item.symbol;
    const name = document.createElement('span');
    name.className = 'life-item-name';
    name.textContent = item.name;
    identity.append(symbol, name);

    const count = document.createElement('input');
    count.type = 'number';
    count.inputMode = 'numeric';
    count.min = '0';
    count.step = '1';
    count.className = 'life-item-count';
    count.setAttribute('aria-label', `${item.name}の所持数`);
    count.value = String(lifePlayerItems[activeLifeItemPlayer][itemIndex]);
    count.addEventListener('input', () => {
      if (count.value === '') return;
      const nextCount = Number(count.value);
      if (Number.isSafeInteger(nextCount) && nextCount >= 0) {
        setLifeItemCount(itemIndex, nextCount, count);
      }
    });
    count.addEventListener('change', () => {
      const enteredCount = Number(count.value);
      const currentCount = lifePlayerItems[activeLifeItemPlayer][itemIndex];
      const nextCount = count.value !== '' && Number.isSafeInteger(enteredCount) && enteredCount >= 0
        ? enteredCount
        : currentCount;
      setLifeItemCount(itemIndex, nextCount, count);
    });

    const decrement = document.createElement('button');
    decrement.type = 'button';
    decrement.className = 'life-item-stepper';
    decrement.textContent = '−';
    decrement.setAttribute('aria-label', `${item.name}を1個減らす`);
    decrement.addEventListener('click', () => changeLifeItemCount(itemIndex, -1, count));

    const increment = document.createElement('button');
    increment.type = 'button';
    increment.className = 'life-item-stepper';
    increment.textContent = '+';
    increment.setAttribute('aria-label', `${item.name}を1個増やす`);
    increment.addEventListener('click', () => changeLifeItemCount(itemIndex, 1, count));

    row.append(identity, decrement, count, increment);
    list.appendChild(row);
  });
}

function changeLifeItemCount(itemIndex, amount, countInput) {
  const playerIndex = activeLifeItemPlayer;
  const currentCount = lifePlayerItems[playerIndex][itemIndex];
  const nextCount = Math.max(0, currentCount + amount);
  setLifeItemCount(itemIndex, nextCount, countInput);
}

function setLifeItemCount(itemIndex, nextCount, countInput) {
  const playerIndex = activeLifeItemPlayer;
  lifePlayerItems[playerIndex][itemIndex] = nextCount;
  countInput.value = String(nextCount);
  updateLifeItemDisplay(playerIndex);
}

function updateLifeItemDisplay(playerIndex) {
  const display = document.querySelector(`.life-player-${playerIndex + 1} .life-item-display`);
  if (!display) return;
  display.replaceChildren();

  LIFE_ITEM_TYPES.forEach((item, itemIndex) => {
    const count = lifePlayerItems[playerIndex][itemIndex];
    if (count === 0) return;

    const badge = document.createElement('span');
    badge.className = `life-item-owned life-item-tone-${item.tone}`;
    badge.setAttribute('aria-label', `${item.name} ${count}個`);
    badge.title = `${item.name}: ${count}`;
    badge.textContent = `${item.symbol}${count}`;
    display.appendChild(badge);
  });
  display.classList.toggle('has-items', display.childElementCount > 0);
}

function rollLifeDice() {
  const sides = Number(document.getElementById('life-dice-sides').value);
  const count = Number(document.getElementById('life-dice-count').value);
  const results = Array.from({ length: count }, () => Math.floor(Math.random() * sides) + 1);
  const result = document.getElementById('life-dice-result');
  const values = document.createElement('span');
  values.textContent = results.join('  /  ');
  const total = document.createElement('span');
  total.className = 'life-dice-total';
  total.textContent = `合計: ${results.reduce((sum, value) => sum + value, 0)}`;
  result.replaceChildren(values, total);
  result.hidden = false;
}

/**
 * ライフ計算を開始する関数
 */
function startLifeGame() {
  lifeGameSettings = {
    playerCount: Number(document.querySelector('input[name="life-player-count"]:checked').value),
    startingLife: Number(document.querySelector('input[name="life-starting-total"]:checked').value)
  };
  lifePlayerTotals = Array(lifeGameSettings.playerCount).fill(lifeGameSettings.startingLife);
  lifePlayerCrystals = Array(lifeGameSettings.playerCount).fill(0);
  lifePlayerItems = Array.from({ length: lifeGameSettings.playerCount }, () => LIFE_ITEM_TYPES.map(() => 0));
  renderLifeGame();
  replaceLifeToolView('game');
  requestAnimationFrame(() => {
    document.querySelectorAll('#life-player-board .life-total').forEach(fitLifeTotal);
  });
}

/**
 * ライフ計算のプレイヤー情報やボタンを描画する関数
 */
function renderLifeGame() {
  lifeFeedbackTimers.forEach(playerTimers => {
    if (playerTimers) clearTimeout(playerTimers);
  });
  lifeFeedbackTotals = lifePlayerTotals.map(() => 0);
  lifeFeedbackTimers = lifePlayerTotals.map(() => null);

  const board = document.getElementById('life-player-board');
  board.className = `life-player-board life-player-count-${lifeGameSettings.playerCount}`;
  board.replaceChildren();

  lifePlayerTotals.forEach((total, index) => {
    const player = document.createElement('section');
    player.className = `life-player life-player-${index + 1}`;

    const heading = document.createElement('h3');
    heading.textContent = `PLAYER ${index + 1}`;
    const value = document.createElement('output');
    value.className = 'life-total';
    value.classList.toggle('life-total-at-start', total === lifeGameSettings.startingLife);
    value.classList.toggle('life-total-low', total <= 1000);
    value.setAttribute('aria-label', `プレイヤー${index + 1}のライフ`);
    value.textContent = total.toLocaleString('ja-JP');

    const tapHints = document.createElement('div');
    tapHints.className = 'life-tap-hints';
    const decreaseHint = document.createElement('span');
    decreaseHint.className = 'life-tap-hint life-tap-hint-left';
    decreaseHint.textContent = '-100';
    const increaseHint = document.createElement('span');
    increaseHint.className = 'life-tap-hint life-tap-hint-right';
    increaseHint.textContent = '+100';
    tapHints.append(decreaseHint, increaseHint);

    const increaseFeedback = document.createElement('output');
    increaseFeedback.className = 'life-delta-feedback life-delta-positive';
    increaseFeedback.hidden = true;
    const decreaseFeedback = document.createElement('output');
    decreaseFeedback.className = 'life-delta-feedback life-delta-negative';
    decreaseFeedback.hidden = true;

    const crystalCounter = document.createElement('div');
    crystalCounter.className = 'life-crystal-counter';
    const crystalButton = document.createElement('button');
    crystalButton.type = 'button';
    crystalButton.className = 'life-crystal-button';
    crystalButton.setAttribute('aria-label', `プレイヤー${index + 1} Winning Crystal 0/3`);
    const crystalGem = document.createElement('span');
    crystalGem.className = 'life-crystal-gem';
    crystalGem.setAttribute('aria-hidden', 'true');
    crystalGem.textContent = '◇';
    const crystalCount = document.createElement('span');
    crystalCount.className = 'life-crystal-count';
    crystalCount.setAttribute('aria-hidden', 'true');
    crystalCount.textContent = '0';
    crystalButton.append(crystalGem, crystalCount);
    crystalButton.addEventListener('click', () => {
      lifePlayerCrystals[index] = ((lifePlayerCrystals[index] || 0) + 1) % 4;
      updateLifeCrystalButton();
    });
    crystalCounter.appendChild(crystalButton);

    const updateLifeCrystalButton = () => {
      const count = lifePlayerCrystals[index] || 0;
      crystalButton.classList.toggle('is-earned', count > 0);
      crystalButton.setAttribute('aria-label', `プレイヤー${index + 1} Winning Crystal ${count}/3`);
      crystalCount.textContent = String(count);
    };
    updateLifeCrystalButton();

    const itemTools = document.createElement('div');
    itemTools.className = 'life-item-tools';
    const itemButton = document.createElement('button');
    itemButton.type = 'button';
    itemButton.className = 'life-item-open-button';
    itemButton.textContent = '▤';
    itemButton.setAttribute('aria-label', `プレイヤー${index + 1}のアイテムを管理`);
    itemButton.title = 'アイテム';
    itemButton.addEventListener('click', () => openLifeItemManager(index));
    const itemDisplay = document.createElement('div');
    itemDisplay.className = 'life-item-display';
    itemDisplay.setAttribute('aria-label', '所持アイテム');
    itemTools.append(itemButton, itemDisplay);

    [-100, 100].forEach(amount => {
      const tapZone = document.createElement('button');
      tapZone.type = 'button';
      tapZone.className = amount < 0 ? 'life-tap-zone life-tap-left' : 'life-tap-zone life-tap-right';
      tapZone.setAttribute('aria-label', `プレイヤー${index + 1}のライフを${Math.abs(amount)} ${amount < 0 ? '減らす' : '増やす'}`);
      tapZone.addEventListener('click', () => changeLifeTotal(index, amount));
      player.appendChild(tapZone);
    });

    const controls = document.createElement('div');
    controls.className = 'life-controls';
    [-500, 500, -1000, 1000].forEach(amount => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = amount < 0 ? 'life-change-button life-decrease' : 'life-change-button life-increase';
      button.textContent = `${amount > 0 ? '+' : ''}${amount.toLocaleString('ja-JP')}`;
      button.setAttribute('aria-label', `プレイヤー${index + 1}のライフを${Math.abs(amount).toLocaleString('ja-JP')} ${amount > 0 ? '増やす' : '減らす'}`);
      button.addEventListener('click', () => changeLifeTotal(index, amount));
      controls.appendChild(button);
    });

    player.append(heading, value, tapHints, controls, crystalCounter, itemTools, increaseFeedback, decreaseFeedback);
    board.appendChild(player);
    updateLifeItemDisplay(index);
    fitLifeTotal(value);
  });
}

/**
 * 表示ライフを変更する関数
 */
function changeLifeTotal(playerIndex, amount) {
  lifePlayerTotals[playerIndex] += amount;
  const player = document.querySelectorAll('#life-player-board .life-player')[playerIndex];
  const value = player.querySelector('.life-total');
  value.textContent = lifePlayerTotals[playerIndex].toLocaleString('ja-JP');
  value.classList.toggle('life-total-at-start', lifePlayerTotals[playerIndex] === lifeGameSettings.startingLife);
  value.classList.toggle('life-total-low', lifePlayerTotals[playerIndex] <= 1000);
  fitLifeTotal(value);
  showLifeDelta(playerIndex, player, amount);
}


/**
 * ライフの変動値を表示する関数
 */
function fitLifeTotal(value) {
  const player = value.closest('.life-player');
  if (!player || player.clientWidth === 0) return;

  if (!lifeTextMeasureContext) {
    lifeTextMeasureContext = document.createElement('canvas').getContext('2d');
  }

  const styles = window.getComputedStyle(value);
  const baseSize = parseFloat(styles.getPropertyValue('--life-total-base-size')) || 104;
  lifeTextMeasureContext.font = `${styles.fontWeight} ${baseSize}px ${styles.fontFamily}`;
  const textWidth = lifeTextMeasureContext.measureText(value.textContent).width;
  const availableWidth = Math.max(1, player.clientWidth - 104);
  const fittedSize = Math.max(16, baseSize * Math.min(1, availableWidth / textWidth));
  value.style.fontSize = `${fittedSize}px`;
}

/**
 * 表示ライフを最新の値に変更する関数
 */
function showLifeDelta(playerIndex, player, amount) {
  const previousTotal = lifeFeedbackTotals[playerIndex];
  const nextTotal = previousTotal + amount;
  const sign = nextTotal < 0 ? 'negative' : nextTotal > 0 ? 'positive' : previousTotal < 0 ? 'negative' : 'positive';
  lifeFeedbackTotals[playerIndex] = nextTotal;

  const otherSign = sign === 'positive' ? 'negative' : 'positive';
  player.querySelector(`.life-delta-${otherSign}`).hidden = true;
  const feedback = player.querySelector(`.life-delta-${sign}`);
  feedback.textContent = `${sign === 'positive' ? '+' : '-'}${Math.abs(nextTotal).toLocaleString('ja-JP')}`;
  feedback.hidden = false;

  clearTimeout(lifeFeedbackTimers[playerIndex]);
  lifeFeedbackTimers[playerIndex] = setTimeout(() => {
    player.querySelector('.life-delta-positive').hidden = true;
    player.querySelector('.life-delta-negative').hidden = true;
    lifeFeedbackTotals[playerIndex] = 0;
    lifeFeedbackTimers[playerIndex] = null;
  }, 1600);
}

/**
 * ライフ計算ツールの設定を開く関数
 */
function showLifeSettings() {
  if (lifeToolCurrentView === 'options' && lifeToolHistoryDepth > 1) {
    lifeToolSettingsTransitionPending = true;
    history.back();
    return;
  }
  lifeToolHistoryDepth = 1;
  replaceLifeToolView('settings', { lifeToolStep: 0 });
}

/**
 * ライフツールの確認ダイアログを開く関数
 */
function requestLifeConfirmation(message, action, cancelAction = null) {
  document.getElementById('life-confirm-message').textContent = message;
  lifeConfirmAction = action;
  lifeConfirmCancelAction = cancelAction;
  document.getElementById('life-confirm-dialog').showModal();
}

/**
 * 確認ダイアログで「はい」を選択したときの処理
 */
function confirmLifeAction() {
  const action = lifeConfirmAction;
  lifeConfirmAction = null;
  lifeConfirmCancelAction = null;
  document.getElementById('life-confirm-dialog').close();
  if (action) action();
}

/**
 * 確認ダイアログをキャンセルする関数
 */
function cancelLifeConfirmation() {
  const cancelAction = lifeConfirmCancelAction;
  lifeConfirmAction = null;
  lifeConfirmCancelAction = null;
  document.getElementById('life-confirm-dialog').close();
  if (cancelAction) cancelAction();
}

/**
 * 確認後にライフ計算ツールの設定を開く関数
 */
function confirmShowLifeSettings() {
  requestLifeConfirmation('ゲームを中断して設定画面に戻ってよろしいですか？', showLifeSettings);
}

/**
 * 確認後にライフ計算ツールを閉じ検索画面に戻る関数
 */
function confirmReturnToSearch() {
  requestLifeConfirmation('ゲームを終了して検索画面に戻ってよろしいですか？', returnLifeToolToSearch);
}

function returnLifeToolToSearch() {
  if (!lifeToolHistoryEntryActive) {
    closeLifeTool();
    return;
  }
  lifeToolExitConfirmed = true;
  history.go(-lifeToolHistoryDepth);
}

/**
 * ライフを初期状態にリセットする関数
 */
function resetLifeGame() {
  requestLifeConfirmation('全プレイヤーのライフを初期値にリセットしてよろしいですか？', () => {
    lifePlayerTotals = Array(lifeGameSettings.playerCount).fill(lifeGameSettings.startingLife);
    lifePlayerCrystals = Array(lifeGameSettings.playerCount).fill(0);
    lifePlayerItems = Array.from({ length: lifeGameSettings.playerCount }, () => LIFE_ITEM_TYPES.map(() => 0));
    renderLifeGame();
    closeLifeOptions();
  });
}

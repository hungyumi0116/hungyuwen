/* &&Cafe 咖啡網站：靜態示範版
   原專案是 Next.js 前台 + Express / MySQL 後台。這個版本把前台與後台的畫面搬成純靜態網頁：
   商品資料取自原專案的資料庫匯出檔，購物車存在瀏覽器的 localStorage，後台的刪除只在這個頁面裡生效，
   訂單為示範用的假資料。不需要任何伺服器，放在 GitHub Pages 就能運作。 */
(function () {
  'use strict';
  var P = window.PRODUCTS || [];
  var app = document.getElementById('app');
  var toastEl = document.getElementById('toast');

  /* ---------- 小工具 ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var toastTimer = 0;
  function toast(msg) { toastEl.textContent = msg; toastEl.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(function () { toastEl.classList.remove('on'); }, 2200); }
  function byId(id) { for (var i = 0; i < P.length; i++) { if (P[i].id === id) { return P[i]; } } return null; }
  function img(n) { return 'img/' + n; }
  function pic(p) { return img(p.pics[0]); }

  /* 設計稿寬度 1440px：視窗比這窄時整體等比例縮小，這樣在較小的瀏覽器視窗裡也看得到完整版面 */
  var rwdMode = false, homeMode = false;
  function applyZoom() {
    /* 首頁在手機寬度（760px 以下）改用真正的手機版排版，更寬的視窗仍是整體縮放 */
    var r = rwdMode || (homeMode && window.innerWidth <= 760);
    /* 放在作品集的手機框裡時，頂端讓出手機狀態列的位置 */
    document.documentElement.classList.toggle('in-phone', window.self !== window.top && window.innerWidth <= 520);
    document.body.classList.toggle('rwd', r);
    var z = r ? 1 : Math.min(1, window.innerWidth / 1440);
    var d = document.documentElement.style;
    d.zoom = z < 1 ? String(z) : '';
    d.setProperty('--z', String(z));
    d.width = z < 1 ? (window.innerWidth / z) + 'px' : '';
  }

  /* ---------- 購物車（localStorage） ---------- */
  var CART_KEY = 'cafe-demo-cart';
  function getCart() { try { return JSON.parse(localStorage.getItem(CART_KEY)) || []; } catch (e) { return []; } }
  function saveCart(c) { try { localStorage.setItem(CART_KEY, JSON.stringify(c)); } catch (e) { /* 無痕模式等情況不處理 */ } }
  function cartQty() { return getCart().reduce(function (a, b) { return a + b.qty; }, 0); }
  function addToCart(p, qty) {
    var c = getCart(), f = null, i;
    for (i = 0; i < c.length; i++) { if (c[i].id === p.id) { f = c[i]; } }
    if (f) { f.qty = Math.min(10, f.qty + qty); } else { c.push({ id: p.id, qty: qty }); }
    saveCart(c);
  }

  /* ---------- 共用區塊 ---------- */
  function navbar() {
    var q = cartQty(), u = curUser();
    var mlinks = '<a href="#/product/list">購物商城</a><a href="' + (u ? '#/member/member' : '#/member/login') + '">會員中心</a><a href="#/store">門市預約</a><a href="#/aboutus">關於我們</a>' + (u ? '<button type="button" id="logout-m">會員登出</button>' : '');
    return '<div class="nv-container"><nav class="nv-nav">' +
      '<a class="nv-link" href="#/"><li class="nv-logo"><img src="img/logo.svg" alt="Logo" width="40" height="40"></li></a>' +
      '<button type="button" class="nv-burger" id="burger" aria-label="選單" aria-expanded="false"><span></span><span></span><span></span></button>' +
      '<ul class="nv-ul">' +
      '<a class="nv-link" href="#/product/list"><li class="nv-li">購物商城 <div class="nv-little">shop</div></li></a>' +
      '<a class="nv-link" href="' + (u ? '#/member/member' : '#/member/login') + '"><li class="nv-li">會員中心 <div class="nv-little">center</div></li></a>' +
      '<a class="nv-link" href="#/store"><li class="nv-li">門市預約 <div class="nv-little">store</div></li></a>' +
      '<a class="nv-link" href="#/aboutus"><li class="nv-li">關於我們 <div class="nv-little">about &amp;&amp;</div></li></a>' +
      (u ? '<li class="nv-li"><button class="nv-logoutButton" id="logout">會員登出 <div class="nv-little">logout</div></button></li>' : '') +
      '<a class="nv-link" href="#/addcart"><li class="nv-cartIcon"><div style="position:relative"><img src="img/cart.png" alt="Cart Icon" width="40" height="40">' +
      (q > 0 ? '<span class="nv-cartQty">' + q + '</span>' : '') + '</div></li></a>' +
      '</ul><div class="nv-mobile" id="nvm">' + mlinks + '</div></nav></div>';
  }
  function footer() { return '<footer class="ft-footer"><p>© 2024 AND Cafe</p><button class="ft-scrollToTopButton" id="totop" style="display:none" aria-label="回到頂端">↑</button></footer>'; }
  function beNavbar(active) {
    function l(h, t, k) { return '<li class="nav-item"><a class="nav-link' + (active === k ? ' active' : '') + '" href="' + h + '">' + t + '</a></li>'; }
    return '<div class="container be-wrap"><nav class="navbar navbar-expand-lg bg-body-tertiary"><div class="container-fluid">' +
      '<a class="navbar-brand" href="#/backend">商品後台</a><ul class="navbar-nav me-auto mb-2 mb-lg-0" style="flex-direction:row;gap:1rem">' +
      l('#/backend', '首頁', 'home') + l('#/backend/add', '新增商品', 'add') + l('#/backend/orders', '查看訂單', 'orders') +
      '</ul></div></nav></div>';
  }

  /* ---------- 推薦商品輪播（原本用 react-slick） ---------- */
  var RECOMMEND = [[1, 'product7.jpg'], [2, 'product2.jpg'], [3, 'product5.jpg'], [4, 'product13.jpg'], [5, 'product5.jpg'], [6, 'product5.jpg'], [7, 'product6.jpg'], [8, 'product9.jpg'], [9, 'product5.jpg']];
  var RECOMMEND_NAME = ['祕魯 阿拉比卡 半日曬處理', '哥斯大黎加 卡杜拉', '衣索比亞 卡杜拉', '台灣 卡杜拉 半日曬處理', '台灣 藝妓 葡萄乾蜜處理', '巴西 卡杜拉 半水洗處理', '哥倫比亞 帝比卡 半水洗', '哥斯大黎加 帝比卡', '台灣 卡杜拉 半日曬處理'];
  var RECOMMEND_PRICE = [1800, 800, 950, 790, 300, 1700, 2600, 2504, 2760];
  function recommend() {
    var cards = RECOMMEND.map(function (r, i) {
      return '<div class="cd-slide"><a class="ix-link" href="#/product/' + r[0] + '"><div class="cd-card"><div class="cd-productcard"><div class="cd-img"><img class="cd-imgsize" src="img/' + r[1] + '" alt="' + esc(RECOMMEND_NAME[i]) + '" loading="lazy"></div>' +
        '<div class="cd-cardtext"><p>' + esc(RECOMMEND_NAME[i]) + '</p><p>NT' + RECOMMEND_PRICE[i] + '</p></div></div></div></a></div>';
    }).join('');
    return '<div class="cd-wrap"><div class="cd-text"><div class="cd-h3"><h3>探索咖啡的所有可能</h3></div><div class="cd-h2"><h2>推薦商品</h2></div></div>' +
      '<div class="cd-recommend"><img class="cd-storycontainerimg2" src="img/barista-bg.jpg" alt=""><div class="cd-card"><div class="cd-scroller" id="rc">' + cards + '</div></div></div></div>';
  }
  function initRc() {
    var sc = document.getElementById('rc');
    if (!sc) { return; }
    /* 用手指或滑鼠左右拖曳；放開後會停在整張卡片的位置 */
    var down = false, moved = false, x0 = 0, l0 = 0, pid = null;
    function zoom() { return parseFloat(document.documentElement.style.zoom) || 1; }
    sc.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'touch' || e.button !== 0) { return; }
      down = true; moved = false; x0 = e.clientX; l0 = sc.scrollLeft; pid = e.pointerId;
    });
    sc.addEventListener('pointermove', function (e) {
      if (!down) { return; }
      var dx = (e.clientX - x0) / zoom();
      if (!moved && Math.abs(dx) > 5) { moved = true; sc.classList.add('rc-drag'); try { sc.setPointerCapture(pid); } catch (er) {} }
      if (moved) { sc.scrollLeft = l0 - dx; }
    });
    function end() {
      if (!down) { return; }
      down = false;
      if (moved) {
        var c0 = sc.children[0], c1 = sc.children[1], w = c0 && c1 ? (c1.offsetLeft - c0.offsetLeft) : 264, to = Math.round(sc.scrollLeft / w) * w;
        sc.classList.remove('rc-drag');
        sc.scrollTo({ left: to, behavior: 'smooth' });
        setTimeout(function () { moved = false; }, 0);
      }
    }
    sc.addEventListener('pointerup', end);
    sc.addEventListener('pointercancel', end);
    sc.addEventListener('click', function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); } }, true);
    sc.addEventListener('dragstart', function (e) { e.preventDefault(); });
  }
  /* 首頁門市預約：滑鼠移到右邊小圖，左邊大圖跟著換 */
  function initReserve() {
    var big = document.querySelectorAll('.ix-reserveimg img'), th = document.querySelectorAll('.ix-photo');
    function show(i) {
      Array.prototype.forEach.call(big, function (im, k) { im.classList.toggle('on', k === i); });
      Array.prototype.forEach.call(th, function (t, k) { t.classList.toggle('on', k === i); });
    }
    Array.prototype.forEach.call(th, function (t, i) {
      t.onmouseenter = function () { show(i); };
      t.onfocus = function () { show(i); };
      t.onclick = function () { show(i); };
    });
    show(0);
  }
  /* ---------- 首頁 ---------- */
  var BRAND_A = '在 &amp;&amp;Cafe，我們相信每一杯咖啡都不僅僅是一種飲品，而是傳遞熱情與匠心的橋樑。我們的品牌名中的 &amp;&amp; 象徵著兩個不可或缺的連結：自然與人，品質與細節，咖啡與生活。這些連結緊密相扣，讓每一杯咖啡都成為美好體驗的縮影。';
  var BRAND_B = '我們精選全球各地的優質咖啡豆，尊重每一片土地的獨特風味，並以精湛的手工技藝進行烘焙，讓每一顆咖啡豆都能展現它的最佳狀態。我們的每一步都堅持著對品質的承諾，從農場到您的咖啡杯，&amp;&amp;Cafe 都力求將這份匠心呈現給每位愛好者，我們提倡的是一種細緻的生活態度。希望每一位品味咖啡的人，不僅能感受到咖啡豆的純粹與濃郁，還能在每一口咖啡中找到自然與工藝的完美交融。每一杯 &amp;&amp;Cafe，都是對美好生活的致敬，都是屬於您的精彩時刻。';
  function home() {
    return '<div class="ix-storybackground"><div><img src="img/banner.jpg" class="ix-bannerFadeIn d-block w-100" alt="&amp;&amp;Cafe"></div></div>' +
      '<div class="ix-storycontainer"><img class="ix-storycontainerimg" src="img/city-bg.jpg" alt=""><div class="ix-textcontainer">' +
      '<img data-fade="ix-visible" class="ix-img" src="img/coffee.svg" alt="咖啡">' +
      '<div class="ix-text"><div class="ix-story"><img src="img/title-dark.svg" class="ix-title" alt="..."><span data-fade="ix-textVisible" class="ix-textRight">what is &amp;&amp; ?</span></div>' +
      '<p>' + BRAND_A + '</p><p>' + BRAND_B + '</p><div class="ix-buttondiv"><a href="#/aboutus"><button class="ix-button"><span>關於我們</span></button></a></div></div>' +
      '<img data-fade="ix-visibleRight" class="ix-imageRight" src="img/person.jpg" alt="右側咖啡"></div></div>' +
      '<div class="ix-productcontainer"><div class="ix-textcontainer2"><div class="ix-text2"><div class="ix-story"><img src="img/title-white.svg" class="ix-title" alt="..."><span data-fade="ix-textVisible" class="ix-textRight">Go shopping!</span></div>' +
      '<p>' + BRAND_A + '</p><p>' + BRAND_B + '</p><div class="ix-buttondiv"><a href="#/product/list"><button class="ix-button2"><span>前往購物</span></button></a></div></div>' +
      '<div class="ix-item"><div class="ix-item1"><img data-fade="ix-pro" class="ix-fadeIn" src="img/hero1.jpg" alt="產品圖1"></div><div class="ix-item1"><img data-fade="ix-pro" class="ix-fadeIn2" src="img/hero2.jpg" alt="產品圖2"></div><div class="ix-item1"><img data-fade="ix-pro" class="ix-fadeIn3" src="img/hero3.jpg" alt="產品圖3"></div></div></div></div>' +
      recommend() +
      '<div class="ix-reserve"><div class="ix-reserveimg">' + [1, 2, 3, 4].map(function (n) { return '<img src="img/reserve' + n + '.jpg" alt="門市預約 ' + n + '" class="ix-resimg">'; }).join('') + '</div>' +
      '<div class="ix-reservetextcontainer"><div class="ix-reservetext"><h2>門市預約</h2><br><p>&amp;&amp;Cafe 不僅是品味咖啡的好地方，更是放鬆心靈的最佳選擇。我們的店內設計融合了現代簡約與自然元素，營造出舒適、愜意的氛圍。無論是與朋友相聚，還是享受一個人的靜謐時光，我們都期待為您打造一段美好的咖啡時光。</p><br><p>我們相信，每一杯咖啡背後都有一段故事，邀請您一起來 &amp;&amp;Cafe 品味這一杯咖啡中的心意。</p>' +
      '<div class="ix-buttondiv"><a href="#/store"><button class="ix-button"><span>前往預約</span></button></a></div></div></div>' +
      '<div class="ix-storephoto">' + [1, 2, 3, 4].map(function (n) { return '<div class="ix-photo" tabindex="0"><img src="img/store' + n + '.jpg" class="d-block" alt="門市小圖 ' + n + '"></div>'; }).join('') + '</div></div>';
  }

  /* 捲動到畫面裡才淡入（原專案用 scroll 事件，這裡用 IntersectionObserver，效果相同） */
  var io = null;
  function initFade() {
    if (io) { io.disconnect(); io = null; }
    var els = document.querySelectorAll('[data-fade]');
    if (!els.length) { return; }
    if (!('IntersectionObserver' in window)) { for (var i = 0; i < els.length; i++) { els[i].classList.add(els[i].getAttribute('data-fade')); } return; }
    io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add(e.target.getAttribute('data-fade')); io.unobserve(e.target); } });
    }, { threshold: 0.25 });
    for (var j = 0; j < els.length; j++) { io.observe(els[j]); }
  }

  /* ---------- 商品列表 ---------- */
  var COUNTRY = ['台灣', '衣索比亞', '肯亞', '巴拿馬', '哥斯大黎加', '瓜地馬拉', '哥倫比亞', '巴西', '祕魯'];
  var BREED = ['阿拉比卡', '卡杜拉', '藝妓', '帝比卡'];
  var PROCESS = ['水洗處理', '日曬處理', '半水洗處理', '半日曬處理', '葡萄乾蜜處理'];
  var ROAST = ['深烘焙', '中烘焙', '淺烘焙'];
  var BANNERS = { '精選咖啡': 'pro333banner.jpg', '推薦送禮': 'pro222banner.jpg', '季節限定': 'pro111banner.jpg' };
  var PER = 16;
  var F = { name: '', country: [], breed: [], process: [], roast: [], sort: 'id,asc', page: 1, open: { sort: true } };
  var PLUS = '<svg class="pl-filter_icon" width="16" height="16" viewBox="0 0 448 512" fill="currentColor" aria-hidden="true"><path d="M416 208H272V64c0-17.7-14.3-32-32-32h-32c-17.7 0-32 14.3-32 32v144H32c-17.7 0-32 14.3-32 32v32c0 17.7 14.3 32 32 32h144v144c0 17.7 14.3 32 32 32h32c17.7 0 32-14.3 32-32V304h144c17.7 0 32-14.3 32-32v-32c0-17.7-14.3-32-32-32z"/></svg>';
  function card(p) {
    var sale = p.disc < p.price;
    return '<a class="pl-card" href="#/product/' + p.id + '"><div>' + (sale ? '<div><img class="pl-saletag" src="img/sale.png" alt=""></div>' : '') +
      '<img class="pl-cardimg" src="' + pic(p) + '" alt="' + esc(p.name) + '" loading="lazy"><div class="pl-cardtitle"><p>' + esc(p.name) + '</p>' +
      (sale ? '<div class="pl-price_block"><p class="pl-price_ori">(NT.' + p.price + ')</p><p class="pl-price_sale">NT.' + p.disc + '</p></div>' : '<p>NT.' + p.price + '</p>') + '</div></div></a>';
  }
  function filtered(type) {
    var l = P.filter(function (p) {
      if (type && p.type !== type) { return false; }
      if (F.name && p.name.indexOf(F.name) < 0) { return false; }
      if (F.country.length && F.country.indexOf(p.country) < 0) { return false; }
      if (F.breed.length && F.breed.indexOf(p.breed) < 0) { return false; }
      if (F.process.length && F.process.indexOf(p.process) < 0) { return false; }
      if (F.roast.length && F.roast.indexOf(p.roast) < 0) { return false; }
      return true;
    });
    var k = F.sort.split(','), key = { id: 'id', disc: 'disc', sold: 'sold', date: 'date' }[k[0]], dir = k[1] === 'desc' ? -1 : 1;
    return l.sort(function (a, b) { return (a[key] > b[key] ? 1 : a[key] < b[key] ? -1 : 0) * dir; });
  }
  function pagination(page, count) {
    if (count <= 1) { return ''; }
    var items = [], i, last = 0;
    function li(c, label, p) { return '<li class="' + c + '"><a href="#" data-page="' + p + '">' + label + '</a></li>'; }
    items.push(li('page-item', '上一頁', Math.max(1, page - 1)));
    for (i = 1; i <= count; i++) {
      if (i <= 2 || i > count - 2 || (i >= page - 1 && i <= page + 1)) {
        if (last && i - last > 1) { items.push('<li class="page-item"><a class="pagination" href="#" data-page="' + (last + 1) + '">...</a></li>'); }
        items.push(li('pl-pagenation' + (i === page ? ' pl-pageactive' : ''), i, i)); last = i;
      }
    }
    items.push(li('page-item', '下一頁', Math.min(count, page + 1)));
    return '<ul class="pagination" style="margin:0">' + items.join('') + '</ul>';
  }
  function group(title, key, opts) {
    var open = !!F.open[key];
    return '<div class="sb-group"><div class="acc-head sb-row" data-acc="' + key + '"><span class="sb-label">' + title + '</span>' + PLUS + '</div>' +
      '<div class="acc-panel"' + (open ? '' : ' hidden') + '>' + opts.map(function (v) {
        return '<label class="pl-filter_opt"><input type="checkbox" data-f="' + key + '" value="' + v + '"' + (F[key].indexOf(v) >= 0 ? ' checked' : '') + '><span class="pl-filter_mark"></span>' + v + '</label>';
      }).join('') + '</div></div>';
  }
  var SORTS = [['disc,asc', '價格由低至高'], ['disc,desc', '價格由高至低'], ['sold,desc', '銷量由高至低'], ['date,desc', '上架日期由新至舊'], ['date,asc', '上架日期由舊至新']];
  function sortGroup() {
    var open = !!F.open.sort;
    return '<div class="sb-group"><div class="acc-head sb-row" data-acc="sort"><span class="sb-label">排序</span>' + PLUS + '</div>' +
      '<div class="acc-panel"' + (open ? '' : ' hidden') + '>' + SORTS.map(function (o) {
        return '<label class="pl-filter_opt"><input type="radio" name="sort" data-sort="' + o[0] + '"' + (F.sort === o[0] ? ' checked' : '') + '><span class="pl-filter_mark"></span>' + o[1] + '</label>';
      }).join('') + '</div></div>';
  }
  var listType = '';
  function listPage(type) {
    var items = filtered(type), count = Math.max(1, Math.ceil(items.length / PER)), page = Math.min(F.page, count);
    F.page = page;
    var cats = ['精選咖啡', '季節限定', '推薦送禮'];
    var side = '<div class="pl-sidebar"><div class="sb-cats"><a href="#/product/list" class="sb-row sb-cat' + (type ? '' : ' on') + '">所有商品</a>' +
      cats.map(function (c) { return '<a class="sb-row sb-cat' + (type === c ? ' on' : '') + '" href="#/product/list?type=' + encodeURIComponent(c) + '">' + c + '</a>'; }).join('') + '</div>' +
      '<div class="sb-row sb-search"><svg class="sb-icon" width="20" height="20" viewBox="0 0 512 512" fill="none" stroke="currentColor" stroke-width="32" aria-hidden="true"><circle cx="221" cy="221" r="150"/><path d="M338 338l130 130" stroke-linecap="round"/></svg>' +
      '<input class="pl-searchbox" id="q" type="text" value="' + esc(F.name) + '" placeholder="輸入查詢名稱"></div>' +
      '<div class="pl-filter">' + sortGroup() +
      group('國家', 'country', COUNTRY) + group('品種', 'breed', BREED) + group('處理法', 'process', PROCESS) + group('烘焙程度', 'roast', ROAST) + '</div>' +
      '<button class="search-go sb-row" id="go" type="button">搜尋</button></div>';
    var body = items.length ? '<div class="pl-context">' + items.slice((page - 1) * PER, page * PER).map(card).join('') + '</div>' :
      '<div class="pl-context1"><p class="pl-wrong_msg">很抱歉，無此查詢結果</p><p class="pl-wrong_msg">或許您會喜歡：</p><div class="pl-context2">' + P.slice().sort(function (a, b) { return b.sold - a.sold; }).slice(0, 5).map(card).join('') + '</div></div>';
    return '<div class="pl-alldiv"><img class="pl-banner" src="img/' + (BANNERS[type] || 'pro000banner.jpg') + '" alt=""><div class="pl-all"><div class="pl-container">' + side +
      '<div>' +
      body + '<div class="pl-pagenation" id="pg">' + pagination(page, count) + '</div></div></div></div></div>';
  }
  function bindList(type) {
    function rerender(keepFocus) { var y = window.scrollY; render(keepFocus); window.scrollTo(0, y); }
    function render(keepFocus) {
      var mv = document.getElementById('view'); mv.innerHTML = listPage(type); bind();
      if (keepFocus) { var q = document.getElementById('q'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
    }
    function bind() {
      var q = document.getElementById('q');
      q.addEventListener('input', function () { F.name = q.value; F.page = 1; rerender(true); });
      Array.prototype.forEach.call(document.querySelectorAll('input[data-sort]'), function (r) {
        r.addEventListener('click', function () { var v = r.getAttribute('data-sort'); F.sort = F.sort === v ? 'id,asc' : v; F.page = 1; rerender(); });
      });
      document.getElementById('go').addEventListener('click', function () { F.page = 1; rerender(); });
      Array.prototype.forEach.call(document.querySelectorAll('[data-acc]'), function (h) {
        h.addEventListener('click', function () { var k = h.getAttribute('data-acc'); F.open[k] = !F.open[k]; h.nextSibling.hidden = !F.open[k]; });
      });
      Array.prototype.forEach.call(document.querySelectorAll('input[data-f]'), function (c) {
        c.addEventListener('change', function () {
          var k = c.getAttribute('data-f'), i = F[k].indexOf(c.value);
          if (c.checked && i < 0) { F[k].push(c.value); } else if (!c.checked && i >= 0) { F[k].splice(i, 1); }
        });
      });
      document.getElementById('pg').addEventListener('click', function (e) {
        var a = e.target.closest('a[data-page]'); if (!a) { return; } e.preventDefault(); F.page = Number(a.getAttribute('data-page')); rerender(); window.scrollTo(0, 0);
      });
    }
    bind();
  }

  /* ---------- 商品詳情 ---------- */
  var carTimer = 0;
  function detail(id) {
    var p = byId(id);
    if (!p) { return '<div class="empty-cart">找不到這個商品</div>'; }
    var thumbs = p.pics.map(function (n, i) { return '<img src="' + img(n) + '" data-i="' + i + '" class="' + (i === 0 ? 'on' : '') + '" alt="">'; }).join('');
    return '<div class="pd-productbackgrond"><div class="pd-product"><div class="pd-productcarousel"><div class="pc"><div class="pc-main"><img id="pcimg" src="' + pic(p) + '" alt="' + esc(p.name) + '"><p class="pc-legend">' + esc(p.name) + '</p>' +
      '</div><div class="pc-thumbs">' + thumbs + '</div></div></div>' +
      '<div class="pd-producttext"><h2>' + esc(p.name) + '</h2><p>原價: ' + p.price + '</p><p>優惠價：' + p.disc + '</p><p>處理法:' + p.process + '</p><p>烘焙程度:' + p.roast + '</p><p></p>' +
      '<p>已售:' + p.sold + '　庫存:' + p.stock + '</p><p style="max-height:12rem;overflow:auto">商品介紹:' + esc(p.intro) + '</p>' +
      '<div class="pd-buttonbigdiv"><div class="pd-buttonbigdiv1">購買數量 :</div><div class="pd-buttondiv"><button class="pd-button" id="dec">-</button></div><div class="pd-buttondiv" id="qty">1</div><div class="pd-buttondiv"><button class="pd-button" id="inc">+</button></div>' +
      '<div class="pd-buttondiv"><button class="pd-button2" id="add">加入購物車</button></div><div class="pd-buttondiv"><a href="#/product/list"><button class="pd-button2">繼續購物</button></a></div></div></div></div></div>' + recommend();
  }
  function bindDetail(id) {
    var p = byId(id); if (!p) { return; }
    var i = 0, im = document.getElementById('pcimg'), ths = document.querySelectorAll('.pc-thumbs img');
    function show(n) { i = (n + p.pics.length) % p.pics.length; im.src = img(p.pics[i]); Array.prototype.forEach.call(ths, function (t, k) { t.className = k === i ? 'on' : ''; }); }
    Array.prototype.forEach.call(ths, function (t, k) { t.onclick = function () { show(k); }; });
    clearInterval(carTimer); carTimer = setInterval(function () { show(i + 1); }, 5000);
    var q = 1, qe = document.getElementById('qty');
    document.getElementById('dec').onclick = function () { if (q > 1) { q--; qe.textContent = q; } };
    document.getElementById('inc').onclick = function () { q++; qe.textContent = q; };
    document.getElementById('add').onclick = function () { addToCart(p, q); toast('已經成功加入購物車'); var cq = document.querySelector('.nv-cartIcon > div'); if (cq) { var b = cq.querySelector('.nv-cartQty'); if (!b) { b = document.createElement('span'); b.className = 'nv-cartQty'; cq.appendChild(b); } b.textContent = cartQty(); } };
  }

  /* ---------- 購物車 ---------- */
  function cartPage() {
    var c = getCart(), total = 0, qty = 0;
    var rows = c.map(function (it) {
      var p = byId(it.id); if (!p) { return ''; }
      total += p.disc * it.qty; qty += it.qty;
      return '<li class="ac-list"><div class="ac-listdiv"><img src="' + pic(p) + '" alt="' + esc(p.name) + '"></div><div class="ac-listdiv">' + esc(p.name) + '</div>' +
        '<div class="ac-listdiv"><button class="ac-buybutton" data-dec="' + p.id + '">-</button><div class="ac-listdiv">' + it.qty + '</div><button class="ac-buybutton" data-inc="' + p.id + '">+</button></div>' +
        '<div class="ac-listdiv">' + p.disc + '</div><button class="ac-buybutton" data-rm="' + p.id + '">x</button></li>';
    }).join('');
    return '<div class="ac-containerback"><div class="ac-little1"><div class="ac-line"></div><div class="ac-circlebigdiv">' +
      '<div class="ac-circlediv"><div class="ac-circlealive">1</div><p class="ac-ptext">購物車</p></div><div class="ac-circlediv"><div class="ac-circle2">2</div><p class="ac-ptext">填寫資料</p></div><div class="ac-circlediv"><div class="ac-circle3">3</div><p class="ac-ptext">完成訂單</p></div></div></div>' +
      '<div class="mq-bigdiv"><div class="mq-marqueecontainer"><div class="mq-marqueecontent">優惠通知：台灣 藝妓 葡萄乾蜜處理、哥斯大黎加 卡杜拉、衣索比亞 卡杜拉以及祕魯 阿拉比卡 半日曬處理正在特價中！詳情請至購物商城搜尋，歡迎採購，&amp;&amp;Cafe祝福您找到生活中美好的時刻。</div></div></div>' +
      '<div class="ac-container"><div class="ac-cart"><div class="ac-little"><p>購物車目前共有' + qty + '件商品</p></div><div class="ac-sort"><div class="ac-sorttext1">商品</div><div class="ac-sorttext2">品名</div><div class="ac-sorttext3">數量</div><div class="ac-sorttext4">價格</div><div class="ac-sorttext5">操作</div></div>' +
      '<div><ul class="ac-ul">' + (rows || '<li class="empty-cart">購物車還是空的，先去<a href="#/product/list" style="text-decoration:underline">逛逛商品</a>吧</li>') + '</ul></div></div>' +
      '<div class="ac-subtotal"><div class="ac-little"><p>小計明細</p></div><div class="ac-subtotaldiv"><div class="ac-subtotaltext"><div> 商品數量: ' + qty + '</div><div> 小計: ' + total + '</div></div><hr>' +
      '<div class="ac-forbutton"><div class="ac-buttondiv"><a href="#/product/list"><button class="ac-button"><span>返回商品頁面</span></button></a></div>' +
      (qty ? '<div class="ac-buttondiv"><button class="ac-button" id="info"><span>填寫訂單資料</span></button></div>' : '') + '</div>' +
      '<p>🔸【超商取貨】若有選購禮盒類商品，有可能材積會超過，若不需要外盒，可備註在訂單留言喔!!</p><p>🔸【急件】若您急需送禮/出國/飯店代收…等，請下單前/後，一定要與線上客服聯絡確定可到貨日期喔!!!</p>' +
      '<p>🔸『 LINE Pay 付款』本店支援 LINE Pay 付款，歡迎使用 LINE Pay 進行結帳。</p><p>🔸【手機戴具無法開立統編】若同時填寫「統編」及「手機條碼戴具」二個欄位，系統會直接開立手機條碼戴具!!</p><p>🔸【包裝】若您不需任何禮盒等包裝，請在填寫資料頁「訂單備註」欄留言「不需任何禮盒/紙盒包裝」即可。</p></div></div></div></div>' +
      recommend();
  }
  function bindCart() {
    var v = document.getElementById('view');
    v.addEventListener('click', function (e) {
      var t = e.target, c = getCart(), id, it, k;
      function find(i) { for (k = 0; k < c.length; k++) { if (c[k].id === i) { return c[k]; } } return null; }
      if (t.id === 'info' || (t.parentNode && t.parentNode.id === 'info')) { go('#/addcart/information'); return; }
      if (t.hasAttribute('data-inc')) { id = Number(t.getAttribute('data-inc')); it = find(id); if (it.qty >= 10) { toast('最多只能購買的數量為10'); return; } it.qty++; }
      else if (t.hasAttribute('data-dec')) { id = Number(t.getAttribute('data-dec')); it = find(id); if (it.qty <= 1) { c = c.filter(function (x) { return x.id !== id; }); } else { it.qty--; } }
      else if (t.hasAttribute('data-rm')) { id = Number(t.getAttribute('data-rm')); c = c.filter(function (x) { return x.id !== id; }); }
      else { return; }
      saveCart(c); route(true);
    });
  }

  /* ---------- 後台 ---------- */
  var deleted = {};
  var BE_PER = 16;
  var bePage = 1, orderPage = 1;
  function bePager(page, count, cls) {
    var s = '<ul class="pagination" data-pager="' + cls + '">', i;
    s += '<li class="page-item' + (page === 1 ? ' disabled' : '') + '"><a class="page-link" href="#" data-page="' + (page - 1) + '">上一頁</a></li>';
    var from = Math.max(1, page - 3), to = Math.min(count, page + 3);
    if (from > 1) { s += '<li class="page-item"><a class="page-link" href="#" data-page="1">1</a></li><li class="page-item disabled"><span class="page-link">...</span></li>'; }
    for (i = from; i <= to; i++) { s += '<li class="page-item' + (i === page ? ' active' : '') + '"><a class="page-link" href="#" data-page="' + i + '">' + i + '</a></li>'; }
    if (to < count) { s += '<li class="page-item disabled"><span class="page-link">...</span></li><li class="page-item"><a class="page-link" href="#" data-page="' + count + '">' + count + '</a></li>'; }
    return s + '<li class="page-item' + (page === count ? ' disabled' : '') + '"><a class="page-link" href="#" data-page="' + (page + 1) + '">下一頁</a></li></ul>';
  }
  var ICON_TRASH = '<svg width="16" height="16" viewBox="0 0 448 512" fill="currentColor" aria-hidden="true"><path d="M135.2 17.7L128 32H32C14.3 32 0 46.3 0 64S14.3 96 32 96H416c17.7 0 32-14.3 32-32s-14.3-32-32-32H320l-7.2-14.3C307.4 6.8 296.3 0 284.2 0H163.8c-12.1 0-23.2 6.8-28.6 17.7zM416 128H32L53.2 467c1.6 25.3 22.6 45 47.9 45H346.9c25.3 0 46.3-19.7 47.9-45L416 128z"/></svg>';
  var ICON_PEN = '<svg width="16" height="16" viewBox="0 0 512 512" fill="currentColor" aria-hidden="true"><path d="M410.3 231l11.3-11.3-33.9-33.9-62.1-62.1L291.7 89.8l-11.3 11.3-22.6 22.6L58.6 322.9c-10.4 10.4-18 23.3-22.2 37.4L1 480.7c-2.5 8.4-.2 17.5 6.1 23.7s15.3 8.5 23.7 6.1l120.3-35.4c14.1-4.2 27-11.8 37.4-22.2L387.7 253.7 410.3 231zM160 399.4l-9.1 22.7c-4 3.1-8.5 5.4-13.3 6.9L59.4 452l23-78.1c1.4-4.9 3.8-9.4 6.9-13.3l22.7-9.1v32c0 8.8 7.2 16 16 16h32zM362.7 18.7L348.3 33.2 325.7 55.8 314.3 67.1l33.9 33.9 62.1 62.1 33.9 33.9 11.3-11.3 22.6-22.6 14.5-14.5c25-25 25-65.5 0-90.5L453.3 18.7c-25-25-65.5-25-90.5 0z"/></svg>';
  function backendHome() {
    var items = P.filter(function (p) { return !deleted[p.id]; }), count = Math.max(1, Math.ceil(items.length / BE_PER));
    bePage = Math.min(bePage, count);
    var rows = items.slice((bePage - 1) * BE_PER, bePage * BE_PER).map(function (r) {
      return '<tr><td><a href="#" data-del="' + r.id + '">' + ICON_TRASH + '</a></td><td><a href="#/backend/edit/' + r.id + '">' + ICON_PEN + '</a></td><td>' + r.id + '</td><td class="pb-td">' + esc(r.name) + '</td><td>' + r.price + '</td><td>' + r.disc + '</td><td>' + r.type + '</td><td>' + r.country + '</td><td>' + r.breed + '</td><td>' + r.process + '</td><td>' + r.roast + '</td>' +
        '<td><p class="pb-intro">' + esc(r.intro) + '</p></td><td>' + r.stock + '</td><td>' + r.sold + '</td><td><img width="150" src="' + pic(r) + '" alt="" loading="lazy"></td><td>' + r.date + '</td></tr>';
    }).join('');
    return beNavbar('home') + '<div class="container be-wrap"><div>' + bePager(bePage, count, 'prod') + '<p>筆數' + items.length + '</p></div><div style="overflow-x:auto"><table class="table table-bordered table-striped"><thead><tr><th>' + ICON_TRASH + '</th><th>編輯</th><th>編號</th><th>名稱</th><th>原價</th><th>折價後價格</th><th>分類</th><th>產地</th><th>品種</th><th>處理法</th><th>烘焙法</th><th>介紹</th><th>庫存</th><th>銷量</th><th>商品照片</th><th>上架日期</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>';
  }
  /* 訂單：示範用的假資料（原專案的訂單在 MySQL 資料庫裡，這裡不含任何真實顧客資料） */
  var ORDERS = (function () {
    var names = ['王小明', '陳怡君', '林佳穎', '張志豪', '李雅婷', '黃建宏', '吳淑芬', '劉俊傑', '蔡宜庭', '鄭雅文', '許家豪', '楊淑惠'];
    var addrs = ['台北市信義區松壽路 12 號', '新北市板橋區文化路一段 309 號', '台中市西區五權路 88 號', '高雄市前鎮區中山三路 21 號', '台南市中西區永華路二段 705 號', '桃園市中壢區中正路 150 號'];
    var st = ['包貨中', '已出貨', '已完成', '已完成', '已出貨'];
    var out = [], i, seed = 7;
    function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
    for (i = 0; i < 38; i++) {
      var d = new Date(2024, 9, 20 - Math.floor(i * 0.7), 9 + Math.floor(rnd() * 10), Math.floor(rnd() * 60));
      var paid = rnd() > 0.2, ship = rnd() > 0.5 ? 0 : 60;
      out.push({ id: 38 - i, date: d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2) + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2), name: names[Math.floor(rnd() * names.length)], pay: paid ? '是' : '否', tax: ship, total: Math.round((600 + rnd() * 4200) / 10) * 10 + ship, status: paid ? st[Math.floor(rnd() * st.length)] : '包貨中', addr: addrs[Math.floor(rnd() * addrs.length)], detail: 100 + 38 - i });
    }
    return out;
  })();
  var delOrders = {};
  function backendOrders() {
    var items = allOrders().filter(function (o) { return !delOrders[o.id]; }), count = Math.max(1, Math.ceil(items.length / BE_PER));
    orderPage = Math.min(orderPage, count);
    var rows = items.slice((orderPage - 1) * BE_PER, orderPage * BE_PER).map(function (o) {
      return '<tr><td>' + o.id + '</td><td>' + o.date + '</td><td>' + o.name + '</td><td>' + o.pay + '</td><td>' + o.tax + '</td><td>' + o.total + '</td><td>' + o.status + '</td><td>' + o.addr + '</td><td>' + o.detail + '</td><td><a href="#/backend/editOrder/' + o.id + '"><button class="btn btn-warning">編輯</button></a> <button class="btn btn-danger" data-delo="' + o.id + '">刪除</button></td></tr>';
    }).join('');
    return beNavbar('orders') + '<div class="container be-wrap">' + bePager(orderPage, count, 'order') + '<p>筆數 ' + items.length + '</p><div style="overflow-x:auto"><table class="table table-bordered table-striped"><thead><tr><th>訂單編號</th><th>下訂日期</th><th>收件人姓名</th><th>是否付款</th><th>運費</th><th>總金額</th><th>訂單狀態</th><th>地址</th><th>明細</th><th>操作</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>';
  }
  function bindBackend() {
    var v = document.getElementById('view');
    v.addEventListener('click', function (e) {
      var a = e.target.closest('a[data-page]'), d = e.target.closest('[data-del]'), o = e.target.closest('[data-delo]');
      if (a) {
        e.preventDefault(); var pg = a.parentNode.className.indexOf('disabled') >= 0 ? 0 : Number(a.getAttribute('data-page'));
        if (!pg) { return; }
        if (a.closest('[data-pager]').getAttribute('data-pager') === 'order') { orderPage = pg; } else { bePage = pg; }
        route(); window.scrollTo(0, 0);
      } else if (d) {
        e.preventDefault(); ask('這是示範版：刪除只會在這個頁面裡生效，重新整理就會復原。確定要刪除嗎？', function () { deleted[d.getAttribute('data-del')] = 1; deleted[Number(d.getAttribute('data-del'))] = 1; route(true); });
      } else if (o) {
        ask('您確定要取消' + o.getAttribute('data-delo') + '號的訂單嗎？（示範版：重新整理後會復原）', function () { delOrders[o.getAttribute('data-delo')] = 1; delOrders[Number(o.getAttribute('data-delo'))] = 1; toast('訂單刪除成功'); route(true); });
      }
    });
  }

  /* ---------- 自訂確認視窗（示範頁面放在 iframe 裡，瀏覽器內建的 confirm 可能被擋住） ---------- */
  function ask(msg, yes) {
    var d = document.createElement('div');
    d.className = 'dlg-mask';
    d.innerHTML = '<div class="dlg"><p>' + esc(msg) + '</p><div><button class="dlg-no">取消</button><button class="dlg-yes">確定</button></div></div>';
    document.body.appendChild(d);
    function close() { d.parentNode.removeChild(d); }
    d.querySelector('.dlg-no').onclick = close;
    d.querySelector('.dlg-yes').onclick = function () { close(); yes(); };
  }
  function go(h) { if (location.hash === h) { route(); } else { location.hash = h; } }
  function jget(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function jset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 略過 */ } }
  var EYE = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M1.5 12S5.5 5 12 5s10.5 7 10.5 7-4 7-10.5 7S1.5 12 1.5 12z"/><circle cx="12" cy="12" r="3"/></svg>';

  /* ---------- 會員（資料存在瀏覽器的 localStorage，沒有後端） ---------- */
  var USER_KEY = 'cafe-demo-user', MEM_KEY = 'cafe-demo-members';
  var DEMO_MEMBER = { member_name: '示範會員', email: 'demo@example.com', password: 'demo1234', address: '台北市信義區示範路 1 號', birthday: '1995-01-01', mobile: '0900000000' };
  function members() { var m = jget(MEM_KEY, null); if (!m || !m.length) { m = [DEMO_MEMBER]; jset(MEM_KEY, m); } return m; }
  function curUser() { var e = jget(USER_KEY, null); if (!e) { return null; } var m = members(); for (var i = 0; i < m.length; i++) { if (m[i].email === e) { return m[i]; } } return null; }
  function saveMember(u) { var m = members(); for (var i = 0; i < m.length; i++) { if (m[i].email === u.email) { m[i] = u; } } jset(MEM_KEY, m); }
  function pwToggle() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-pw]'), function (b) {
      b.onclick = function () { var i = document.getElementById(b.getAttribute('data-pw')); i.type = i.type === 'password' ? 'text' : 'password'; };
    });
  }
  function loginPage() {
    return '<main class="lf-container"><div class="lf-imageSection"><img src="img/member2.jpg" alt="Coffee Shop" class="lf-image"></div><div class="lf-formContainer">' +
      '<h2 class="lf-title">會員登入</h2><p class="lf-greeting">你好，歡迎來到&amp;&amp; Cafe</p><form class="lf-form" id="loginf">' +
      '<label for="email" class="lf-label">帳號(E-mail)</label><input type="email" id="email" placeholder="E-mail" class="lf-inputField">' +
      '<label for="password" class="lf-label">密碼</label><div class="lf-passwordContainer"><input type="password" id="password" placeholder="Password" class="lf-inputField lf-passwordInput">' +
      '<span class="lf-togglePassword" data-pw="password">' + EYE + '</span></div>' +
      '<div class="lf-rememberMe"><input type="checkbox" id="rememberMe"><label for="rememberMe" class="lf-rememberLabel">記住我</label></div>' +
      '<button type="submit" class="lf-submitButton">登入</button></form><div class="lf-links"><a href="#/member/sigin">註冊帳號</a></div>' +
      '<p class="demo-hint">示範帳號：demo@example.com<br>密碼：demo1234</p></div></main>';
  }
  function bindLogin() {
    pwToggle();
    document.getElementById('loginf').onsubmit = function (e) {
      e.preventDefault();
      var em = document.getElementById('email').value, pw = document.getElementById('password').value, m = members(), ok = null;
      for (var i = 0; i < m.length; i++) { if (m[i].email === em && m[i].password === pw) { ok = m[i]; } }
      if (ok) { jset(USER_KEY, ok.email); toast('登入成功！'); go('#/member/member'); } else { toast('帳號或密碼錯誤'); }
    };
  }
  function siginPage() {
    function f(id, label, type, ph) { return '<label for="' + id + '" class="sg-label">' + label + '</label><input type="' + type + '" id="' + id + '"' + (ph ? ' placeholder="' + ph + '"' : '') + ' class="sg-inputField" required>'; }
    return '<main class="sg-container"><div class="sg-formContainer"><form class="sg-form" id="sigf">' + f('name', '姓名', 'text', '姓名') + f('email', '帳號 (E-mail)', 'email', 'E-mail') + f('password', '密碼', 'password', 'Password') +
      f('address', '地址', 'text', '地址') + f('birthday', '生日', 'date') + f('mobile', '手機號碼', 'text', '手機號碼') + '<button type="submit" class="sg-submitButton">註冊</button></form></div>' +
      '<div class="sg-imageSection"><img src="img/member1.jpg" alt="Coffee Shop" class="sg-image"></div></main>';
  }
  function bindSigin() {
    document.getElementById('sigf').onsubmit = function (e) {
      e.preventDefault();
      var v = function (i) { return document.getElementById(i).value; }, m = members(), i;
      for (i = 0; i < m.length; i++) { if (m[i].email === v('email')) { toast('這個 E-mail 已經註冊過了'); return; } }
      m.push({ member_name: v('name'), email: v('email'), password: v('password'), address: v('address'), birthday: v('birthday'), mobile: v('mobile') });
      jset(MEM_KEY, m); toast('註冊成功！請重新登入'); go('#/member/login');
    };
  }
  function sidebar(u) {
    return '<div class="sb-sidebar"><div class="sb-userInfo"><div class="sb-avatarPlaceholder"></div><p class="sb-username">' + esc(u.member_name) + '</p><a href="#/member/member" class="sb-membershipLink" data-na="1">會員等級說明</a></div>' +
      '<hr class="sb-divider"><ul class="sb-navList"><li><a href="#/member/member" class="sb-profileLink">個人檔案</a></li><li><a href="#/member/change-password" class="sb-profileLink">更改密碼</a></li>' +
      '<li><a href="#/addcart/orderread" class="sb-profileLink">檢視訂單資訊</a></li></ul></div>';
  }
  function memberField(id, label, val, on) {
    return '<div class="mb-formGroup"><label for="' + id + '" class="mb-label">' + label + '</label><input type="text" id="' + id + '" class="mb-textInput" value="' + esc(val) + '"' + (on ? '' : ' disabled') + '></div>';
  }
  var editing = false;
  function memberPage(u) {
    return '<div class="mb-profilePageContainer">' + sidebar(u) + '<div class="mb-profileContent"><div class="mb-leftSection"><h2 class="mb-sectionTitle">我的檔案</h2><p class="mb-sectionSubtitle">管理你的檔案以保護你的帳戶</p><hr class="mb-divider">' +
      memberField('member_name', '使用者姓名:', u.member_name, false) + memberField('email', '電子郵件:', u.email, false) + memberField('address', '地址:', u.address, editing) +
      memberField('birthday', '生日:', u.birthday, false) + memberField('mobile', '手機號碼:', u.mobile, editing) +
      (editing ? '<button class="mb-submitButton" id="msave">儲存變更</button>' : '<a href="#" class="mb-editProfileLink" id="medit">變更個人資料</a>') + '</div></div></div>';
  }
  function bindMember(u) {
    var ed = document.getElementById('medit'), sv = document.getElementById('msave');
    if (ed) { ed.onclick = function (e) { e.preventDefault(); editing = true; route(true); }; }
    if (sv) { sv.onclick = function () { u.address = document.getElementById('address').value; u.mobile = document.getElementById('mobile').value; saveMember(u); editing = false; toast('會員資料更新成功'); route(true); }; }
  }
  function pwdPage(u) {
    function g(id, label) { return '<div class="mb-formGroup"><label for="' + id + '" class="mb-label">' + label + '</label><div class="mb-passwordContainer"><input type="password" id="' + id + '" class="mb-textInputWithIcon"><span class="mb-togglePasswordIcon" data-pw="' + id + '">' + EYE + '</span></div></div>'; }
    return '<div class="mb-profilePageContainer">' + sidebar(u) + '<div class="mb-profileContent"><div class="mb-leftSection"><h2 class="mb-sectionTitle">更改密碼</h2><p class="mb-sectionSubtitle">為了保護你的帳戶，請定期更改密碼</p><hr class="mb-divider">' +
      g('oldPassword', '舊密碼:') + g('newPassword', '新密碼:') + g('confirmPassword', '確認新密碼:') + '<button class="mb-submitButton" id="pwsave">更改密碼</button></div></div></div>';
  }
  function bindPwd(u) {
    pwToggle();
    document.getElementById('pwsave').onclick = function () {
      var o = document.getElementById('oldPassword').value, n = document.getElementById('newPassword').value, c = document.getElementById('confirmPassword').value;
      if (n !== c) { toast('新密碼與確認密碼不相符'); return; }
      if (o !== u.password || !n) { toast('更改密碼失敗，請輸入正確密碼'); return; }
      u.password = n; saveMember(u); toast('密碼更改成功'); go('#/member/member');
    };
  }

  /* ---------- 訂單（新下的訂單存在瀏覽器；後台另外附有示範用的假訂單） ---------- */
  var ORD_KEY = 'cafe-demo-orders';
  var SEND = [{ id: 1, way: '宅配到府', cost: 100 }, { id: 2, way: '超商取貨', cost: 60 }, { id: 3, way: '門市自取', cost: 0 }];
  var PAY = ['綠界支付', '超商取貨付款', '網銀轉帳付款', '貨到付款'];
  var ordEdit = {};
  function userOrders() { return jget(ORD_KEY, []); }
  function allOrders() {
    return userOrders().concat(ORDERS).map(function (o) { var e = ordEdit[o.id]; if (e) { var c = {}, k; for (k in o) { c[k] = o[k]; } for (k in e) { c[k] = e[k]; } return c; } return o; }).sort(function (a, b) { return b.id - a.id; });
  }
  function orderById(id) { var l = allOrders(); for (var i = 0; i < l.length; i++) { if (l[i].id === id) { return l[i]; } } return null; }
  function infoPage() {
    var c = getCart(), total = 0, qty = 0;
    var rows = c.map(function (it) {
      var p = byId(it.id); if (!p) { return ''; }
      total += p.disc * it.qty; qty += it.qty;
      return '<li class="ac-list"><div class="ac-listdiv"><img src="' + pic(p) + '" alt="' + esc(p.name) + '"></div><div class="ac-listdiv">' + esc(p.name) + '</div><div class="ac-listdiv">' + it.qty + '</div><div class="ac-listdiv">' + p.disc + '</div><button class="ac-buybutton" data-rm="' + p.id + '">x</button></li>';
    }).join('');
    var u = curUser() || {};
    function inp(id, label, ph, val) { return '<div class="ac-inputdiv">' + label + '：<input class="ac-inputtext" id="' + id + '" placeholder="' + ph + '" value="' + esc(val || '') + '"><div class="ac-errordiv" id="e-' + id + '"></div></div>'; }
    return '<div class="ac-containerback"><div class="ac-little1"><div class="ac-line"></div><div class="ac-circlebigdiv"><div class="ac-circlediv"><div class="ac-circle2">1</div><p class="ac-ptext">購物車</p></div><div class="ac-circlediv"><div class="ac-circlealive">2</div><p class="ac-ptext">填寫資料</p></div><div class="ac-circlediv"><div class="ac-circle3">3</div><p class="ac-ptext">完成訂單</p></div></div></div>' +
      '<div class="mq-bigdiv"><div class="mq-marqueecontainer"><div class="mq-marqueecontent">優惠通知：台灣 藝妓 葡萄乾蜜處理、哥斯大黎加 卡杜拉、衣索比亞 卡杜拉以及祕魯 阿拉比卡 半日曬處理正在特價中！詳情請至購物商城搜尋，歡迎採購，&amp;&amp;Cafe祝福您找到生活中美好的時刻。</div></div></div>' +
      '<div class="ac-container"><div class="ac-cart"><div class="ac-little"><p>購物車目前共有' + qty + '件商品</p></div><div class="ac-sort"><div class="ac-sorttext1">商品</div><div class="ac-sorttext2">品名</div><div class="ac-sorttext3">數量</div><div class="ac-sorttext4">價格</div><div class="ac-sorttext5">操作</div></div><div><ul class="ac-ul">' + (rows || '<li class="empty-cart">購物車還是空的，先去<a href="#/product/list" style="text-decoration:underline">逛逛商品</a>吧</li>') + '</ul></div>' +
      '<div class="ac-little"><p>收件人基本資料</p></div><div class="ac-inputcontainer">' + inp('f-name', '姓名', '請輸入收件人姓名', u.member_name) + inp('f-address', '地址', '請輸入收件人地址', u.address) + '</div>' +
      '<div class="ac-inputcontainer">' + inp('f-phone', '手機', '請輸入收件人電話', u.mobile) + inp('f-email', '信箱', '請輸入收件人信箱', u.email) + '</div>' +
      '<div class="ac-inputcontainer"><div class="ac-inputdiv">付款方式：<select class="ac-inputtext2" id="f-pay"><option value="">請選擇付款方式：</option>' + PAY.map(function (w) { return '<option>' + w + '</option>'; }).join('') + '</select><div class="ac-errordiv" id="e-f-pay"></div></div>' +
      '<div class="ac-inputdiv">備註：<input class="ac-inputtext" id="f-remark" placeholder="填寫備註事項"></div></div></div>' +
      '<div class="ac-subtotal"><div class="ac-little"><p>小計明細</p></div><div class="ac-subtotaldiv"><div class="ac-subtotaltext"><div> 商品數量: ' + qty + '</div><div> 小計: ' + total + '</div>' +
      '<div class="ac-sendway"><p>請選擇運送方式：</p><div><select id="f-send"><option value="">請選擇運送方式：</option>' + SEND.map(function (s) { return '<option value="' + s.id + '">' + s.way + s.cost + '元</option>'; }).join('') + '</select></div></div><div id="f-total">總計: ' + total + '元</div></div><hr>' +
      '<div class="ac-forbutton"><div class="ac-buttondiv"><a href="#/addcart"><button class="ac-button"><span>返回購物車</span></button></a></div>' + (qty ? '<div class="ac-buttondiv"><button class="ac-button" id="sendOrder"><span>下訂單！</span></button></div>' : '') + '</div>' +
      '<p>🔸【超商取貨】若有選購禮盒類商品，有可能材積會超過，若不需要外盒，可備註在訂單留言喔!!</p><p>🔸【包裝】若您不需任何禮盒等包裝，請在填寫資料頁「訂單備註」欄留言「不需任何禮盒/紙盒包裝」即可。</p></div></div></div></div>' +
      recommend();
  }
  function bindInfo() {
    var c = getCart(), total = 0, qty = 0;
    c.forEach(function (it) { var p = byId(it.id); if (p) { total += p.disc * it.qty; qty += it.qty; } });
    var send = document.getElementById('f-send'), cost = 0;
    if (send) { send.onchange = function () { var s = SEND.filter(function (x) { return String(x.id) === send.value; })[0]; cost = s ? s.cost : 0; document.getElementById('f-total').textContent = '總計: ' + (total + cost) + '元'; }; }
    document.getElementById('view').addEventListener('click', function (e) {
      var t = e.target.closest('[data-rm]'); if (!t) { return; }
      var id = Number(t.getAttribute('data-rm')); ask('你確定嗎？你將無法回復這個操作！', function () { saveCart(getCart().filter(function (x) { return x.id !== id; })); route(true); });
    });
    var so = document.getElementById('sendOrder'); if (!so) { return; }
    so.onclick = function () {
      var v = function (i) { return document.getElementById(i).value.trim(); }, err = {}, ok = true;
      if (!v('f-name')) { err['f-name'] = '姓名為必填項'; }
      if (!v('f-address')) { err['f-address'] = '地址為必填項'; }
      if (!v('f-phone')) { err['f-phone'] = '手機號碼為必填項，請輸入10位數字'; } else if (!/^[0-9]{10}$/.test(v('f-phone'))) { err['f-phone'] = '手機號碼格式錯誤，請輸入10位數字'; }
      if (!v('f-email')) { err['f-email'] = '信箱為必填項，需有信箱地址'; } else if (!/^[\w\-.]+@([\w-]+\.)+[\w-]{2,4}$/.test(v('f-email'))) { err['f-email'] = '信箱格式不正確'; }
      if (PAY.indexOf(v('f-pay')) < 0) { err['f-pay'] = '請選擇有效的付款方式'; }
      ['f-name', 'f-address', 'f-phone', 'f-email', 'f-pay'].forEach(function (k) { var e = document.getElementById('e-' + k); e.innerHTML = err[k] ? '<p class="ac-error">' + err[k] + '</p>' : ''; if (err[k]) { ok = false; } });
      if (!ok) { return; }
      var s = SEND.filter(function (x) { return String(x.id) === send.value; })[0];
      var list = userOrders(), id = 39 + list.length, d = new Date();
      list.unshift({ id: id, date: d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2), name: v('f-name'), pay: '是', tax: s ? s.cost : 0, total: total + (s ? s.cost : 0), status: '包貨中', addr: v('f-address'), detail: 500 + id, mobile: v('f-phone'), email: v('f-email'), remark: v('f-remark'), payway: v('f-pay'), mine: curUser() ? curUser().email : '' });
      jset(ORD_KEY, list); saveCart([]); toast('訂單成功送出！訂單編號為：' + id); go('#/addcart/finish/' + id);
    };
  }
  function finishPage(id) {
    var o = orderById(id);
    if (!o) { return '<div class="empty-cart">找不到這筆訂單</div>'; }
    function r(k, v) { return '<tr><td class="of-statustitle">' + k + '：</td><td class="of-statustitle">' + esc(v) + '</td></tr>'; }
    return '<div class="ac-containerback"><div class="ac-little1"><div class="ac-line"></div><div class="ac-circlebigdiv"><div class="ac-circlediv"><div class="ac-circle2">1</div><p class="ac-ptext">購物車</p></div><div class="ac-circlediv"><div class="ac-circle2">2</div><p class="ac-ptext">填寫資料</p></div><div class="ac-circlediv"><div class="ac-circlealive">3</div><p class="ac-ptext">完成訂單</p></div></div></div>' +
      '<div class="of-title">訂單完成</div><div class="of-title2">訂單狀態：' + esc(o.status) + '</div><div class="ac-container"><div class="ac-cart"><div class="ac-little"><p>訂單已送出!</p></div><div><ul class="ac-ul"><table class="of-table"><tbody class="of-table">' +
      r('訂單編號', o.id) + r('訂單日期', o.date) + r('收件人姓名', o.name) + r('收件人手機', o.mobile || '') + r('電子郵件', o.email || '') + r('付款狀態', o.pay) + r('總金額', o.total + '元') + r('收件地址', o.addr) + r('備註', o.remark || '') + r('訂單詳情', o.detail) +
      '</tbody></table></ul></div></div><div class="ac-subtotal"><div class="ac-little"><p>返回列表</p></div><div class="ac-subtotaldiv"><div class="ac-subtotaltext"></div><div class="ac-forbutton"><div class="ac-buttondiv"><a href="#/product/list"><button class="ac-button"><span>返回商品頁面</span></button></a></div>' +
      '<div class="ac-buttondiv"><a href="#/addcart/orderread"><button class="of-button"><span>查看詳細資料</span></button></a></div></div>' +
      '<p>🔸【超商取貨】若有選購禮盒類商品，有可能材積會超過，若不需要外盒，可備註在訂單留言喔!!</p></div></div></div></div>';
  }
  var orderTab = '目前訂單';
  function orderReadPage(u) {
    var mine = userOrders().filter(function (o) { return o.mine === u.email; }), o = mine.length ? orderById(mine[0].id) : null, h;
    if (orderTab === '目前訂單' && o) {
      function t(k, v) { return '<div class="or-titlediv">' + k + '：' + esc(v) + '</div>'; }
      h = t('訂單編號', o.id) + t('下訂日期', o.date) + t('收件人姓名', o.name || '無資料') + t('是否付款', o.pay || '無資料') + t('運費', o.tax + '元') + t('總金額', o.total + '元') + t('訂單狀態', o.status) + t('收件地址', o.addr || '無資料') + t('明細', o.detail) +
        '<div class="or-titlediv">操作： <button class="or-button" id="cancelOrder" data-id="' + o.id + '"><span>申請取消訂單</span></button></div>';
    } else { h = '<p class="or-ptext2">' + (orderTab === '目前訂單' ? '訂單資料加載中或無訂單資料' : '目前無訂單資料') + '</p>'; }
    function tab(n) { return '<button class="or-navbartext" data-tab="' + n + '"' + (orderTab === n ? ' style="background:#000;color:#fff;border-radius:5px"' : '') + '>' + n + '</button>'; }
    return '<div class="mb-profilePageContainer">' + sidebar(u) + '<div class="mb-profileContent"><div class="mb-leftSection" style="position:relative;min-height:760px"><h2 class="mb-sectionTitle">訂單管理</h2><p class="mb-sectionSubtitle">檢視並管理的商品訂單</p><hr>' +
      memberField('member_name', '訂購人姓名:', u.member_name, false) + memberField('email', '電子郵件:', u.email, false) + memberField('address', '地址:', u.address, false) + memberField('birthday', '生日:', u.birthday, false) + memberField('mobile', '手機號碼:', u.mobile, false) +
      '<div class="or-navbar" style="position:static;margin-top:1.5rem">' + tab('目前訂單') + tab('已完成') + tab('已取消') + '</div><div class="or-thead" style="position:static;margin:1rem 10px">' + h + '</div></div></div></div>';
  }
  function bindOrderRead() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-tab]'), function (b) { b.onclick = function () { orderTab = b.getAttribute('data-tab'); route(true); }; });
    var c = document.getElementById('cancelOrder');
    if (c) { c.onclick = function () { var id = Number(c.getAttribute('data-id')); ask('您確定要申請取消這個訂單嗎？', function () { jset(ORD_KEY, userOrders().filter(function (o) { return o.id !== id; })); toast('訂單刪除成功'); route(true); }); }; }
  }

  /* ---------- 門市預約 ---------- */
  var STORES = window.STORES || [];
  var TYPE_LABEL = { 1: ['📶', '免費提供wifi', '提供wifi'], 2: ['☕', '手沖體驗門市', '手沖體驗門市'], 3: ['🔌', '免費提供插座', '提供插座'], 4: ['🐾', '寵物友善門市', '寵物友善門市'], 5: ['🧊', '冰滴咖啡販售門市', '冰滴咖啡販售門市'] };
  var SF = { region: '' };
  function typeBtns(s, cls) { return s.type.split(',').map(function (t) { var l = TYPE_LABEL[t]; return l ? '<button class="' + cls + ' rounded-3 fw-normal small">' + l[0] + ' ' + l[2] + '</button>' : ''; }).join(''); }
  var REGIONS = [['北部', ['台北市', '新北市', '基隆市', '桃園市', '新竹市', '新竹縣', '宜蘭縣']], ['中部', ['苗栗縣', '台中市', '彰化縣', '南投縣', '雲林縣']], ['南部', ['嘉義市', '嘉義縣', '台南市', '高雄市', '屏東縣']], ['東部與離島', ['花蓮縣', '台東縣', '澎湖縣', '金門縣', '連江縣']]];
  function regionOf(city) { for (var i = 0; i < REGIONS.length; i++) { if (REGIONS[i][1].indexOf(city) >= 0) { return REGIONS[i][0]; } } return '其他'; }
  function storeItems() { return STORES.filter(function (s) { return SF.region === '' || regionOf(s.city) === SF.region; }); }
  function tagIcons(s) {
    return s.type.split(',').map(function (t) { var l = TYPE_LABEL[t]; return l ? '<span class="sp-tag">' + l[0] + ' ' + l[2] + '</span>' : ''; }).join('');
  }
  function storeTile(s) {
    var tags = s.type.split(',').map(function (t) { var l = TYPE_LABEL[t]; return l ? '<span title="' + esc(l[2]) + '">' + l[0] + '</span>' : ''; }).join('');
    return '<a class="sx-tile" href="#/store/detail?ID=' + s.id + '"><div class="sx-tile-img"><img src="img/store' + s.pics[0] + '" alt="' + esc(s.name) + '" loading="lazy"><span class="sx-tile-city">' + esc(s.city) + ' / ' + esc(s.area) + '</span></div>' +
      '<div class="sx-tile-body"><h2>' + esc(s.name) + '</h2><p class="sx-tile-addr">' + esc(s.city + s.area + s.addr) + '</p><p class="sx-tile-desc">' + esc(s.desc) + '</p>' +
      '<div class="sx-tile-foot"><span class="sx-tile-tags">' + tags + '</span><span class="sx-tile-go">查看門市</span></div></div></a>';
  }
  function storePage() {
    var items = storeItems(), have = {};
    STORES.forEach(function (s) { have[regionOf(s.city)] = true; });
    var names = REGIONS.map(function (r) { return r[0]; }).concat(['其他']).filter(function (n) { return have[n]; });
    var chips = [''].concat(names).map(function (n) { return '<button type="button" class="sx-chip' + (SF.region === n ? ' on' : '') + '" data-region="' + n + '">' + (n || '全部') + '</button>'; }).join('');
    return '<div class="sp"><div class="sp-banner"><img src="img/bn.jpg" alt="門市預約"></div>' +
      '<section class="sx-list"><div class="sx-head"><div><h2>選擇門市</h2><p>點選任一間門市，查看門市資訊與照片，並預約座位</p></div><div class="sx-chips" role="group" aria-label="依地區分類">' + chips + '</div></div>' +
      '<div class="sx-grid">' + items.map(storeTile).join('') + '</div>' +
      (items.length ? '' : '<div class="st-error">找不到資料！無適合門市，請重新查詢☺️。</div>') + '</section></div>';
  }
  function bindStore() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-region]'), function (c) {
      c.onclick = function () { SF.region = c.getAttribute('data-region'); route(true); };
    });
  }
  function reserveModal() {
    var d = document.createElement('div');
    d.className = 'rm-overlay';
    var hours = ''; for (var h = 9; h <= 21; h++) { hours += '<option value="' + h + ':00">' + h + ':00</option>'; }
    function f(label, input) { return '<div><p class="my-2 mx-5">' + label + '</p>' + input + '</div>'; }
    d.innerHTML = '<div class="rm-contentALL"><h2 class="rm-h2">確認預約與新增聯絡資料</h2><form class="rm-modalshape" id="rsv">' +
      f('預約日期：', '<input class="rm-inputbutton" type="date" name="d" required>') + f('預約時間：', '<select class="rm-inputbutton" name="t" required><option value="">選擇時間</option>' + hours + '</select>') +
      f('姓名：', '<input class="rm-inputbutton" type="text" name="n" required>') + f('電話：', '<input class="rm-inputbutton" type="tel" name="p" required>') +
      f('人數：', '<input class="rm-inputbutton" type="number" min="1" name="c" required>') + f('電子郵件：', '<input class="rm-inputbutton" type="email" name="e" required>') +
      '<button class="rm-submitbtn" type="submit">確認送出</button></form></div>';
    document.body.appendChild(d);
    function close() { d.parentNode.removeChild(d); }
    d.onclick = function (e) { if (e.target === d) { close(); } };
    d.querySelector('#rsv').onsubmit = function (e) { e.preventDefault(); close(); toast('預約成功（示範版不會真的送出）'); };
  }
  function storeDetail(id) {
    var s = STORES.filter(function (x) { return x.id === id; })[0];
    if (!s) { return '<div class="sp"><div class="sd-error" style="padding:80px 20px;text-align:center">參數錯誤，<a href="#/store" style="border-bottom:1px solid">回到門市列表</a></div></div>'; }
    var idx = STORES.indexOf(s), prev = STORES[(idx + STORES.length - 1) % STORES.length], next = STORES[(idx + 1) % STORES.length];
    return '<div class="sp sx-detail"><div class="sx-wrap"><nav class="sx-crumb"><a href="#/store">所有門市</a><span>/</span><b>' + esc(s.name) + '</b></nav>' +
      '<div class="sx-hero"><div class="sx-gallery"><div class="sx-main"><img id="sx-big" src="img/store' + s.pics[0] + '" alt="' + esc(s.name) + '">' +
      '<button type="button" class="sx-arrow sx-prev" aria-label="上一張">上一張</button><button type="button" class="sx-arrow sx-next" aria-label="下一張">下一張</button><span class="sx-num" id="sx-num">1 / ' + s.pics.length + '</span></div>' +
      '<div class="sx-thumbs">' + s.pics.map(function (p, i) { return '<button type="button" class="sx-th' + (i === 0 ? ' on' : '') + '" data-i="' + i + '" aria-label="第 ' + (i + 1) + ' 張照片"><img src="img/store' + p + '" alt=""></button>'; }).join('') + '</div></div>' +
      '<aside class="sx-info"><div class="sp-titlerow"><h1>' + esc(s.name) + '</h1></div><div class="sp-tags"><span class="sp-pill">' + esc(s.city) + ' / ' + esc(s.area) + '</span>' + tagIcons(s) + '</div>' +
      '<p class="sp-desc">' + esc(s.desc) + '</p>' +
      '<dl class="sx-dl"><div><dt>營業時間</dt><dd>' + esc(s.time) + '</dd></div><div><dt>公休日</dt><dd>' + esc(s.close) + '</dd></div><div><dt>TEL</dt><dd>' + esc(s.phone) + '</dd></div><div class="sx-wide"><dt>地址</dt><dd>' + esc(s.city + s.area + s.addr) + '</dd></div></dl>' +
      '<div class="sp-btns"><button type="button" class="sp-btn" id="sx-reserve">我要預約</button><a href="' + esc(s.map) + '" target="_blank" rel="noopener" class="sp-btn sp-btn2">GOOGLE MAPS</a><a href="' + esc(s.ig) + '" target="_blank" rel="noopener" class="sp-btn sp-btn2">INSTAGRAM</a></div></aside></div>' +
      '<div class="sx-pn"><a href="#/store/detail?ID=' + prev.id + '"><small>上一間</small>' + esc(prev.name) + '</a><a href="#/store/detail?ID=' + next.id + '" class="sx-pn-r"><small>下一間</small>' + esc(next.name) + '</a></div></div></div>';
  }
  function bindStoreDetail(id) {
    var s = STORES.filter(function (x) { return x.id === id; })[0];
    if (!s) { return; }
    var cur = 0, big = document.getElementById('sx-big'), ths = document.querySelectorAll('.sx-th'), num = document.getElementById('sx-num');
    function show(i) {
      cur = (i + s.pics.length) % s.pics.length;
      big.style.opacity = 0;
      setTimeout(function () { big.src = 'img/store' + s.pics[cur]; big.style.opacity = 1; }, 140);
      Array.prototype.forEach.call(ths, function (t, k) { t.classList.toggle('on', k === cur); });
      num.textContent = (cur + 1) + ' / ' + s.pics.length;
    }
    Array.prototype.forEach.call(ths, function (t, k) { t.onclick = function () { show(k); }; });
    document.querySelector('.sx-prev').onclick = function () { show(cur - 1); };
    document.querySelector('.sx-next').onclick = function () { show(cur + 1); };
    document.getElementById('sx-reserve').onclick = function () { reserveModal(); };
  }

  /* ---------- 後台：新增 / 編輯商品、編輯訂單 ---------- */
  var OPT = {
    type: ['精選咖啡', '季節限定', '推薦送禮'], country: ['台灣', '衣索比亞', '肯亞', '巴拿馬', '哥斯大黎加', '瓜地馬拉', '哥倫比亞', '巴西', '祕魯'],
    breed: ['阿拉比卡', '卡杜拉', '藝妓', '帝比卡'], process: ['水洗處理', '日曬處理', '半水洗處理', '半日曬處理', '葡萄乾蜜處理'], roast: ['深烘焙', '中烘焙', '淺烘焙']
  };
  function productForm(p, title) {
    p = p || { name: '', price: 0, disc: 0, type: OPT.type[0], country: OPT.country[0], breed: OPT.breed[0], process: OPT.process[0], roast: OPT.roast[0], intro: '', stock: 0, sold: 0 };
    function t(k, label, type) { return '<div class="mb-3"><label class="form-label"><p>' + label + '</p></label><input type="' + type + '" class="form-control" id="p-' + k + '" value="' + esc(p[k]) + '"></div>'; }
    function s(k, label) { return '<div class="mb-3"><label class="form-label"><p>' + label + '</p></label><select class="form-control" id="p-' + k + '">' + OPT[k].map(function (o) { return '<option' + (p[k] === o ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select></div>'; }
    return beNavbar(title === '新增商品' ? 'add' : 'home') + '<div class="bk-editbackground"><form class="bk-backedit" id="pform" novalidate><div class="bk-forsort"><div class="bk-inputbigdiv"><h5>' + title + '</h5><div class="bk-inputdiv">' +
      t('name', '商品名稱(必填)', 'text') + t('price', '商品價格(必填)', 'number') + t('disc', '折價後價格(必填)', 'number') + s('type', '商品分類(必填)') + s('country', '咖啡產地(必填)') + s('breed', '咖啡品種(必填)') + s('process', '處理法(必填)') + '</div></div>' +
      '<div class="bk-inputbigdiv"><div class="bk-inputdiv">' + s('roast', '烘焙程度(必填)') + t('intro', '商品介紹(選填)', 'text') + t('stock', '商品庫存(必填)', 'number') + t('sold', '商品銷量(必填)', 'number') +
      '<div class="mb-3"><label class="form-label"><p>商品照片1(必填)</p></label><input type="file" class="form-control" disabled></div><p style="font-size:12px;color:#888">示範版不會上傳圖片，新增的商品會使用預設圖片。</p>' +
      '<button type="submit" class="bk-classbutton">' + (title === '新增商品' ? '新增' : '修改') + '</button></div></div></div></form></div>';
  }
  function bindProductForm(p) {
    document.getElementById('pform').onsubmit = function (e) {
      e.preventDefault();
      var v = function (k) { return document.getElementById('p-' + k).value; };
      if (!v('name').trim() || !(Number(v('price')) > 0)) { toast('請填寫商品名稱與價格'); return; }
      var d = new Date(), ds = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2) + ' 00:00:00';
      var o = p || { id: P.reduce(function (m, x) { return Math.max(m, x.id); }, 0) + 1, date: ds, pics: ['product1.jpg', 'intro1.jpg', 'intro2.jpg', 'intro3.jpg', 'intro4.jpg'] };
      o.name = v('name'); o.price = Number(v('price')); o.disc = Number(v('disc')) || o.price; o.type = v('type'); o.country = v('country'); o.breed = v('breed'); o.process = v('process'); o.roast = v('roast'); o.intro = v('intro'); o.stock = Number(v('stock')) || 0; o.sold = Number(v('sold')) || 0;
      if (!p) { P.push(o); }
      toast((p ? '商品已修改' : '商品已新增') + '（示範版：重新整理後復原）'); go('#/backend');
    };
  }
  function editOrderPage(id) {
    var o = orderById(id);
    if (!o) { return beNavbar('orders') + '<div class="empty-cart">找不到這筆訂單</div>'; }
    function f(k, label, val, dis) { return '<div class="mb-3"><label class="form-label"><p>' + label + '</p></label><input type="text" class="form-control" id="o-' + k + '" value="' + esc(val) + '"' + (dis ? ' disabled' : '') + '></div>'; }
    return beNavbar('orders') + '<div class="bk-editbackground"><form class="bk-backedit" id="oform" novalidate><div class="bk-forsort"><div class="bk-inputbigdiv"><h5>修改：' + esc(o.name) + '的訂單資料</h5><div class="bk-inputdiv">' +
      f('id', '訂單編號', o.id, true) + f('date', '下訂日期', o.date, true) + f('name', '收件人姓名', o.name) + f('pay', '是否付款', o.pay) + '</div></div><div class="bk-inputbigdiv"><div class="bk-inputdiv">' +
      f('tax', '運費', o.tax) + f('total', '總金額', o.total) + f('status', '訂單狀態', o.status) + f('addr', '收件地址', o.addr) + f('detail', '明細', o.detail, true) + '<button type="submit" class="bk-classbutton">修改</button></div></div></div></form></div>';
  }
  function bindEditOrder(id) {
    document.getElementById('oform').onsubmit = function (e) {
      e.preventDefault(); var v = function (k) { return document.getElementById('o-' + k).value; };
      ordEdit[id] = { name: v('name'), pay: v('pay'), tax: Number(v('tax')) || 0, total: Number(v('total')) || 0, status: v('status'), addr: v('addr') };
      toast('訂單已修改（示範版：重新整理後復原）'); go('#/backend/orders');
    };
  }

  /* ---------- 路由 ---------- */
  function route(keep) {
    var h = location.hash.replace(/^#/, '') || '/', qi = h.indexOf('?'), path = qi >= 0 ? h.slice(0, qi) : h, qs = new URLSearchParams(qi >= 0 ? h.slice(qi + 1) : ''), m;
    var sl = document.getElementById('sl'); if (sl && sl._cleanup) { sl._cleanup(); }
    clearInterval(carTimer);
    var isBe = path.indexOf('/backend') === 0, html = '', after = null, u = curUser();
    rwdMode = path === '/store' || path === '/store/detail';
    homeMode = path === '/' || path === '/aboutus';
    applyZoom();
    var needLogin = /^\/(member\/(member|change-password)|addcart\/orderread)$/.test(path);
    if (needLogin && !u) { toast('請先登入會員'); location.hash = '#/member/login'; return; }
    if (path === '/member/login' && u) { location.hash = '#/member/member'; return; }
    if (path !== '/member/member') { editing = false; }
    if (path === '/' || path === '/aboutus') { html = home(); after = function () { initRc(); initReserve(); initFade(); }; }
    else if (path === '/product/list') { var t = qs.get('type') || ''; if (t !== listType) { listType = t; F.page = 1; } html = listPage(t); after = function () { bindList(t); }; }
    else if ((m = path.match(/^\/product\/(\d+)$/))) { html = detail(Number(m[1])); after = function () { bindDetail(Number(m[1])); initRc(); initFade(); }; }
    else if (path === '/addcart') { html = cartPage(); after = function () { bindCart(); initRc(); }; }
    else if (path === '/addcart/information') { html = infoPage(); after = function () { bindInfo(); initRc(); }; }
    else if ((m = path.match(/^\/addcart\/finish\/(\d+)$/))) { html = finishPage(Number(m[1])); }
    else if (path === '/addcart/orderread') { html = orderReadPage(u); after = bindOrderRead; }
    else if (path === '/member/login') { html = loginPage(); after = bindLogin; }
    else if (path === '/member/sigin') { html = siginPage(); after = bindSigin; }
    else if (path === '/member/member') { html = memberPage(u); after = function () { bindMember(u); }; }
    else if (path === '/member/change-password') { html = pwdPage(u); after = function () { bindPwd(u); }; }
    else if (path === '/store') { html = storePage(); after = bindStore; }
    else if (path === '/store/detail') { var sid = Number(qs.get('ID')); html = storeDetail(sid); after = function () { bindStoreDetail(sid); }; }
    else if (path === '/backend') { html = backendHome(); after = bindBackend; }
    else if (path === '/backend/orders') { html = backendOrders(); after = bindBackend; }
    else if (path === '/backend/add') { html = productForm(null, '新增商品'); after = function () { bindProductForm(null); }; }
    else if ((m = path.match(/^\/backend\/edit\/(\d+)$/))) { var ep = byId(Number(m[1])); html = ep ? productForm(ep, '修改：' + ep.name) : '<div class="empty-cart">找不到這個商品</div>'; after = function () { if (ep) { bindProductForm(ep); } }; }
    else if ((m = path.match(/^\/backend\/editOrder\/(\d+)$/))) { var eid = Number(m[1]); html = editOrderPage(eid); after = function () { if (orderById(eid)) { bindEditOrder(eid); } }; }
    else { html = '<div class="empty-cart">找不到頁面</div>'; }
    app.innerHTML = (isBe ? '' : navbar()) + '<main class="main-view" id="view">' + html + '</main>' + (isBe ? '' : footer()) +
      '<div class="demo-note">靜態示範版' + (isBe ? '' : ' · <a href="#/backend">進入商品後台</a>') + '</div>';
    if (after) { after(); }
    var bg = document.getElementById('burger'), nvm = document.getElementById('nvm');
    if (bg && nvm) { bg.onclick = function () { var o = nvm.classList.toggle('open'); bg.classList.toggle('open', o); bg.setAttribute('aria-expanded', o ? 'true' : 'false'); }; }
    var lom = document.getElementById('logout-m');
    if (lom) { lom.onclick = function () { var l = document.getElementById('logout'); if (l) { l.click(); } }; }
    var lo = document.getElementById('logout');
    if (lo) { lo.onclick = function () { var n = curUser() ? curUser().member_name : ''; try { localStorage.removeItem(USER_KEY); } catch (e) { /* 略過 */ } toast(n + '，您已成功登出'); go('#/member/login'); }; }
    var tt = document.getElementById('totop');
    if (tt) { tt.onclick = function () { window.scrollTo({ top: 0, behavior: 'smooth' }); }; }
    if (keep !== true) { window.scrollTo(0, 0); }
  }
  window.addEventListener('scroll', function () {
    var tt = document.getElementById('totop');
    if (tt) { tt.style.display = window.scrollY > 300 ? 'flex' : 'none'; }
  }, { passive: true });
  /* 示範版不提供的小功能（例如「會員等級說明」）：點了只顯示提示 */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-na]');
    if (a) { e.preventDefault(); toast('這個功能在示範版中未開放'); }
  });
  window.addEventListener('hashchange', function () { route(); });
  window.addEventListener('resize', applyZoom);
  applyZoom();
  route();
})();

(function () {
  'use strict';
  var EVIDENCE = { official: '實線・官方文件證實', alleged: '虛線・起訴／爆料指控', unknown: '灰色點線・同黨／派系／政策關聯待查' };
  var RESPONSIBILITY = { direct: '直接涉案／直接行為', appointment: '任命與監督責任', policy: '政策決策責任', party: '同黨／同派系', none: '無直接責任推論' };
  var TYPE_LABEL = { person: '人物', event: '事件／案件', org: '組織／公司', media: '媒體' };
  var MOBILE = window.matchMedia('(max-width: 900px)').matches;
  var state = { data: null, cy: null, expanded: new Set(['lai-ching-te', 'tsai-ing-wen']), manual: new Set(), selectedNode: null, selectedEdge: null, typeFilter: 'all', evidenceFilter: 'all', expandAll: false };
  function $(s) { return document.querySelector(s); }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]; }); }
  function sourceLinks(sources) {
    if (!sources || !sources.length) return '<span class="badge warn">待查證</span>';
    return sources.map(function (source) {
      return source.url ? '<a href="' + esc(source.url) + '" target="_blank" rel="noopener">' + esc(source.name) + '</a>' : '<span class="badge warn">' + esc(source.name || '待查證') + '</span>';
    }).join('、');
  }
  function nodeById(id) { return state.data.nodes.find(function (n) { return n.id === id; }); }
  function neighborsOf(id) {
    var result = new Set();
    state.data.edges.forEach(function (e) {
      if (e.source === id) result.add(e.target);
      if (e.target === id) result.add(e.source);
    });
    return result;
  }
  function baseVisibleNodeIds() {
    var visible = new Set();
    state.data.nodes.forEach(function (n) {
      if (n.core || state.manual.has(n.id) || state.expandAll) visible.add(n.id);
    });
    state.expanded.forEach(function (id) {
      visible.add(id);
      neighborsOf(id).forEach(function (id2) {
        var n = nodeById(id2);
        // 在野對照節點不因中心展開自動出現，避免與執政責任鏈等量齊觀；手動點選/展開全部才顯示
        if (n && n.cluster === 'opposition' && !state.expandAll && !state.manual.has(id2) && state.selectedNode !== id2) return;
        visible.add(id2);
      });
    });
    if (state.selectedNode) {
      visible.add(state.selectedNode);
      neighborsOf(state.selectedNode).forEach(function (id2) { visible.add(id2); });
    }
    return visible;
  }
  function fitVisible(animate) {
    if (!state.cy) return;
    var visible = state.cy.elements(':not(.hidden)');
    if (!visible.length) return;
    if (animate) state.cy.animate({ fit: { eles: visible, padding: MOBILE ? 18 : 42 } }, { duration: 420, easing: 'ease-out-cubic' });
    else state.cy.fit(visible, MOBILE ? 18 : 42);
  }
  function applyVisibility(fitAfter) {
    if (!state.cy) return;
    var base = baseVisibleNodeIds(), visibleNodes = new Set();
    state.data.nodes.forEach(function (n) {
      if (base.has(n.id) && (state.typeFilter === 'all' || n.type === state.typeFilter || n.core)) visibleNodes.add(n.id);
    });
    state.cy.batch(function () {
      state.cy.nodes().forEach(function (ele) { ele.toggleClass('hidden', !visibleNodes.has(ele.id())); });
      state.cy.edges().forEach(function (ele) {
        var e = ele.data('raw');
        ele.toggleClass('hidden', !((state.evidenceFilter === 'all' || e.evidence === state.evidenceFilter) && visibleNodes.has(e.source) && visibleNodes.has(e.target)));
      });
    });
    $('#networkStatus').textContent = '顯示 ' + visibleNodes.size + '／' + state.data.nodes.length + ' 個節點・' + state.cy.edges(':not(.hidden)').length + ' 條關係';
    if (fitAfter) fitVisible(false);
  }
  function clearHighlight() {
    if (!state.cy) return;
    state.cy.elements().removeClass('dim selected-neighbor selected-edge show-label');
    state.cy.nodes().unselect(); state.cy.edges().unselect();
  }
  function highlightNode(id) {
    clearHighlight();
    var node = state.cy.getElementById(id), hood = node.closedNeighborhood();
    state.cy.elements(':not(.hidden)').difference(hood).addClass('dim');
    hood.nodes().addClass('selected-neighbor'); hood.edges().addClass('show-label'); node.select();
  }
  function highlightEdge(id) {
    clearHighlight();
    var edge = state.cy.getElementById(id), keep = edge.union(edge.source()).union(edge.target());
    state.cy.elements(':not(.hidden)').difference(keep).addClass('dim');
    edge.addClass('selected-edge show-label');
    edge.source().addClass('selected-neighbor'); edge.target().addClass('selected-neighbor'); edge.select();
  }
  function relationList(id) {
    var rank = { direct: 0, appointment: 1, policy: 2, party: 3, none: 4 };
    var rows = state.data.edges.filter(function (e) { return e.source === id || e.target === id; })
      .sort(function (a, b) { return (rank[a.responsibility] - rank[b.responsibility]); }).map(function (e) {
      var other = nodeById(e.source === id ? e.target : e.source);
      return '<li><button type="button" class="relation-jump" data-edge-id="' + esc(e.id) + '">' + esc(other ? other.label : '') + '：' + esc(e.label) + '</button> <span class="badge">' + esc(EVIDENCE[e.evidence]) + '</span> <span class="badge">' + esc(RESPONSIBILITY[e.responsibility]) + '</span></li>';
    }).join('');
    return rows ? '<h4>相連關係</h4><ul class="relation-list">' + rows + '</ul>' : '';
  }
  function bindRelationJumps() {
    document.querySelectorAll('.relation-jump').forEach(function (b) {
      b.addEventListener('click', function () { selectEdge(b.dataset.edgeId, true); });
    });
  }
  function showNodeDetail(node) {
    $('#networkDetail').innerHTML = '<h3>' + esc(node.label) + '</h3><p><span class="badge">' + esc(TYPE_LABEL[node.type] || node.type) + '</span> <span class="badge">' + esc(node.subtitle || '') + '</span></p><p>' + esc(node.summary || '') + '</p><div class="detail-grid"><div><h4>責任判讀</h4><p>' + esc(node.responsibility_note || '只依每條邊的性質判讀；相連不代表指揮、涉案或有罪。') + '</p></div><div><h4>節點來源</h4><p>' + sourceLinks(node.sources) + '</p></div></div>' + relationList(node.id);
    bindRelationJumps();
  }
  function showEdgeDetail(edge) {
    var from = nodeById(edge.source), to = nodeById(edge.target);
    $('#networkDetail').innerHTML = '<h3>' + esc(from.label) + ' → ' + esc(to.label) + '</h3><p><span class="badge">' + esc(edge.label) + '</span> <span class="badge">' + esc(EVIDENCE[edge.evidence]) + '</span> <span class="badge">' + esc(RESPONSIBILITY[edge.responsibility]) + '</span></p><p>' + esc(edge.description) + '</p><p class="muted">判讀底線：這條線只證明上面寫明的關係性質。沒有來源明載時，不能擴大解讀成指揮、收賄、共犯或黨部付費。</p><p><strong>來源：</strong>' + sourceLinks(edge.sources) + '</p><p class="muted">資料更新：' + esc(edge.updated_at || '待查證') + '</p>';
  }
  function selectNode(id, center) {
    var node = nodeById(id); if (!node) return;
    state.selectedNode = id; state.selectedEdge = null; state.expanded.add(id); state.manual.add(id);
    applyVisibility(false); highlightNode(id); showNodeDetail(node);
    if (center) state.cy.animate({ center: { eles: state.cy.getElementById(id) }, zoom: Math.max(state.cy.zoom(), window.innerWidth < 640 ? 0.82 : 0.95) }, { duration: 420, easing: 'ease-out-cubic' });
  }
  function selectEdge(id, center) {
    var edge = state.data.edges.find(function (e) { return e.id === id; }); if (!edge) return;
    state.selectedEdge = id; state.selectedNode = null; state.manual.add(edge.source); state.manual.add(edge.target);
    applyVisibility(false); highlightEdge(id); showEdgeDetail(edge);
    if (center) {
      var ele = state.cy.getElementById(id);
      state.cy.animate({ center: { eles: ele.source().union(ele.target()) }, zoom: Math.max(state.cy.zoom(), window.innerWidth < 640 ? 0.78 : 0.9) }, { duration: 420, easing: 'ease-out-cubic' });
    }
  }
  function syncFilterButtons() {
    document.querySelectorAll('[data-type-filter]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.typeFilter === state.typeFilter)); });
    document.querySelectorAll('[data-evidence-filter]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.evidenceFilter === state.evidenceFilter)); });
  }
  function locateNode(id) {
    state.typeFilter = 'all'; state.evidenceFilter = 'all'; syncFilterButtons(); selectNode(id, true);
    $('#networkStage').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  function renderNodeList(query) {
    var q = String(query || '').trim().toLowerCase();
    var clusterRank = { center: 0, 'lai-policy': 1, 'tsai-policy': 2, solar: 3, 'tsai-cases': 4, 'lai-party': 5, shared: 6, media: 7, culture: 8, thesis: 9, opposition: 10 };
    var nodes = state.data.nodes.filter(function (n) { return !q || (n.label + ' ' + n.subtitle + ' ' + n.summary).toLowerCase().indexOf(q) !== -1; })
      .sort(function (a, b) { return ((clusterRank[a.cluster] == null ? 6 : clusterRank[a.cluster]) - (clusterRank[b.cluster] == null ? 6 : clusterRank[b.cluster])) || (a.layer - b.layer) || a.label.localeCompare(b.label, 'zh-Hant'); });
    $('#nodeList').innerHTML = nodes.length ? nodes.map(function (n) {
      return '<button type="button" data-node-id="' + esc(n.id) + '"><span>' + esc(n.label) + '<br><small>' + esc(n.subtitle || '') + '</small></span><small>' + esc(TYPE_LABEL[n.type]) + '</small></button>';
    }).join('') : '<div class="network-empty">找不到符合的節點，請換關鍵字。</div>';
    document.querySelectorAll('#nodeList [data-node-id]').forEach(function (b) { b.addEventListener('click', function () { locateNode(b.dataset.nodeId); }); });
  }
  function buildGraph() {
    var elements = [];
    state.data.nodes.forEach(function (n) {
      elements.push({ group: 'nodes', data: { id: n.id, label: n.label, type: n.type, layer: n.layer, size: MOBILE ? (n.core ? 104 : (n.layer <= 1 ? 76 : 62)) : (n.core ? 92 : (n.layer <= 1 ? 62 : 50)), raw: n }, position: { x: n.x, y: n.y }, classes: 'type-' + n.type + (n.core ? ' core' : '') });
    });
    state.data.edges.forEach(function (e) {
      elements.push({ group: 'edges', data: { id: e.id, source: e.source, target: e.target, label: e.label, evidence: e.evidence, responsibility: e.responsibility, raw: e }, classes: 'evidence-' + e.evidence + ' responsibility-' + e.responsibility });
    });
    state.cy = cytoscape({
      container: $('#networkCy'), elements: elements,
      layout: { name: 'preset', fit: false, padding: 42 },
      minZoom: MOBILE ? 0.42 : 0.16, maxZoom: 2.8, wheelSensitivity: 0.18,
      boxSelectionEnabled: false, autoungrabify: true, selectionType: 'single',
      style: [
        { selector: 'node', style: { 'width': 'data(size)', 'height': 'data(size)', 'background-color': '#2563eb', 'border-width': 3, 'border-color': '#ffffff', 'label': 'data(label)', 'font-family': '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif', 'font-size': MOBILE ? 26 : 15, 'font-weight': 800, 'color': '#0b1220','text-background-color':'#ffffff','text-background-opacity':0.88,'text-background-padding':3, 'text-valign': 'bottom', 'text-halign': 'center', 'text-margin-y': 7, 'text-wrap': 'wrap', 'text-max-width': MOBILE ? 132 : 118, 'text-outline-width': 4, 'text-outline-color': '#ffffff', 'overlay-opacity': 0, 'transition-property': 'opacity, border-width, border-color', 'transition-duration': '160ms' } },
        { selector: 'node.type-event', style: { 'background-color': '#b45309', 'shape': 'round-rectangle' } },
        { selector: 'node.type-org', style: { 'background-color': '#0f766e', 'shape': 'round-rectangle' } },
        { selector: 'node.type-media', style: { 'background-color': '#7c3aed', 'shape': 'round-diamond' } },
        { selector: 'node.core', style: { 'background-color': '#123f3a', 'border-width': 5, 'border-color': '#f4c95d', 'font-size': MOBILE ? 36 : 25, 'text-max-width': MOBILE ? 160 : 150 } },
        { selector: '#tsai-ing-wen', style: { 'background-color': '#5b2746' } },
        { selector: 'edge', style: { 'curve-style': 'bezier', 'control-point-step-size': 42, 'width': 3, 'line-color': '#263241', 'target-arrow-color': '#263241', 'target-arrow-shape': 'triangle', 'arrow-scale': 0.82, 'label': '', 'font-family': '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif', 'font-size': MOBILE ? 15 : 12, 'font-weight': 700, 'color': '#263241', 'text-rotation': 'autorotate', 'text-background-color': '#ffffff', 'text-background-opacity': 0.92, 'text-background-padding': 3, 'overlay-opacity': 0, 'transition-property': 'opacity, width, line-color', 'transition-duration': '160ms' } },
        { selector: 'edge.evidence-alleged', style: { 'line-style': 'dashed', 'line-dash-pattern': [10, 7], 'line-color': '#b45309', 'target-arrow-color': '#b45309' } },
        { selector: 'edge.evidence-unknown', style: { 'line-style': 'dotted', 'line-dash-pattern': [2, 7], 'width': 2.6, 'line-color': '#98a2b3', 'target-arrow-color': '#98a2b3' } },
        { selector: 'edge.show-label', style: { 'label': 'data(label)' } },
        { selector: '.dim', style: { 'opacity': 0.1 } },
        { selector: 'node.selected-neighbor', style: { 'border-color': '#f4c95d', 'border-width': 4 } },
        { selector: 'node:selected', style: { 'border-color': '#b42318', 'border-width': 6 } },
        { selector: 'edge:selected, edge.selected-edge', style: { 'width': 5.5, 'line-color': '#b42318', 'target-arrow-color': '#b42318', 'z-index': 20 } },
        { selector: '.hidden', style: { 'display': 'none' } }
      ]
    });
    state.cy.on('tap', 'node', function (event) { selectNode(event.target.id(), false); });
    state.cy.on('tap', 'edge', function (event) { selectEdge(event.target.id(), false); });
    state.cy.on('tap', function (event) {
      if (event.target === state.cy) { state.selectedNode = null; state.selectedEdge = null; clearHighlight(); }
    });
  }
  function bindControls() {
    document.querySelectorAll('[data-type-filter]').forEach(function (b) {
      b.addEventListener('click', function () { state.typeFilter = b.dataset.typeFilter; syncFilterButtons(); applyVisibility(true); });
    });
    document.querySelectorAll('[data-evidence-filter]').forEach(function (b) {
      b.addEventListener('click', function () { state.evidenceFilter = b.dataset.evidenceFilter; syncFilterButtons(); applyVisibility(true); });
    });
    $('#expandAll').addEventListener('click', function () { state.expandAll = true; applyVisibility(true); });
    $('#resetNetwork').addEventListener('click', function () {
      state.expandAll = false; state.expanded = new Set(['lai-ching-te', 'tsai-ing-wen']); state.manual.clear();
      state.selectedNode = null; state.selectedEdge = null; state.typeFilter = 'all'; state.evidenceFilter = 'all';
      syncFilterButtons(); clearHighlight(); applyVisibility(true);
      $('#networkDetail').innerHTML = '<h3>先點一個節點</h3><p>賴清德與蔡英文是兩任執政責任鏈的中心；先點他們的政策邊看承諾與決策責任，再點案件邊看責任層級。在野節點是對照，從清單點入。</p>';
    });
    var search = $('#networkSearch');
    search.addEventListener('input', function () { renderNodeList(search.value); });
    function doSearch() {
      var q = search.value.trim().toLowerCase(); if (!q) return;
      var found = state.data.nodes.find(function (n) { return n.label.toLowerCase() === q; }) ||
        state.data.nodes.find(function (n) { return (n.label + ' ' + n.subtitle + ' ' + n.summary).toLowerCase().indexOf(q) !== -1; });
      if (found) locateNode(found.id); else $('#networkStatus').textContent = '找不到「' + search.value.trim() + '」';
    }
    $('#networkSearchBtn').addEventListener('click', doSearch);
    search.addEventListener('keydown', function (event) { if (event.key === 'Enter') doSearch(); });
    document.querySelectorAll('[data-zoom]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.dataset.zoom === 'fit') { fitVisible(true); return; }
        var rect = $('#networkCy').getBoundingClientRect();
        var next = Math.min(state.cy.maxZoom(), Math.max(state.cy.minZoom(), state.cy.zoom() * Number(b.dataset.zoom)));
        state.cy.animate({ zoom: { level: next, renderedPosition: { x: rect.width / 2, y: rect.height / 2 } } }, { duration: 240, easing: 'ease-out-cubic' });
      });
    });
    $('#networkCy').addEventListener('keydown', function (event) {
      if (event.key === '+' || event.key === '=') document.querySelector('[data-zoom="1.25"]').click();
      if (event.key === '-') document.querySelector('[data-zoom="0.8"]').click();
      if (event.key === '0') fitVisible(true);
    });
    window.addEventListener('resize', function () { if (state.cy) state.cy.resize(); });
    window.addEventListener('load', function () { if (state.cy) { state.cy.resize(); fitVisible(false); } });
    setTimeout(function () { if (state.cy) { state.cy.resize(); fitVisible(false); } }, 600);
  }
  function init(data) {
    state.data = data;
    var counts = { official: 0, alleged: 0, unknown: 0 };
    data.edges.forEach(function (e) { counts[e.evidence] += 1; });
    $('#networkCounts').textContent = '目前收錄 ' + data.nodes.length + ' 個節點、' + data.edges.length + ' 條關係：實線 ' + counts.official + '、虛線 ' + counts.alleged + '、灰色點線 ' + counts.unknown + '。更新：' + data.meta.updated_at + '。';
    if (MOBILE) { var list = $('#nodeList'), toolbar = document.querySelector('.network-toolbar');
      if (list && toolbar) { var head = list.previousElementSibling, note = head && head.previousElementSibling;
        [note, head, list].forEach(function (el) { if (el) toolbar.parentNode.insertBefore(el, toolbar); }); } }
    buildGraph(); bindControls(); renderNodeList(''); applyVisibility(true);
  }
  fetch('data/network.json').then(function (r) {
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }).then(init).catch(function (error) {
    $('#networkStatus').textContent = '關係網資料載入失敗';
    $('#networkDetail').innerHTML = '<h3>載入失敗</h3><p>請用本機 HTTP 伺服器開啟此頁，不要直接用 file://。錯誤：' + esc(error.message) + '</p>';
  });
})();

// 瀏覽計數（hits.dwyl.com）：不顯示數字，僅供站長私下監測
(function () {
  var page = location.pathname.split("/").pop() || "index.html";
  var name = page.replace(/\.html$/, "") || "index";
  var base = "https://hits.dwyl.com/realtaiwan/realtaiwan-web";
  [base + ".svg", base + "/" + name + ".svg"].forEach(function (src) {
    var img = new Image();
    img.alt = "";
    img.width = 1; img.height = 1;
    img.style.cssText = "position:absolute;width:1px;height:1px;opacity:0;pointer-events:none";
    img.src = src;
    document.body.appendChild(img);
  });
})();

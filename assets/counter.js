// 免註冊瀏覽計數（hits.dwyl.com）：全站總量 + 本頁量，顯示於頁尾
(function () {
  var page = location.pathname.split("/").pop() || "index.html";
  var name = page.replace(/\.html$/, "") || "index";
  var base = "https://hits.dwyl.com/realtaiwan/realtaiwan-web";
  var wrap = document.createElement("div");
  wrap.style.cssText = "text-align:center;padding:12px 0 20px;font-size:12px;color:#888";
  wrap.innerHTML =
    '全站瀏覽 <img alt="全站瀏覽次數" src="' + base + '.svg" style="vertical-align:middle;height:18px"> ' +
    '本頁瀏覽 <img alt="本頁瀏覽次數" src="' + base + "/" + name + '.svg" style="vertical-align:middle;height:18px">';
  document.body.appendChild(wrap);
})();

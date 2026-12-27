const report = document.getElementById('report')
try {
  report.textContent = localStorage.getItem('orbrun:offline-diagnostic:v1')
    ?? '暂无记录。请在从这个网址启动游戏的同一浏览器中打开此页面。'
} catch {
  report.textContent = '浏览器不允许读取本地记录。'
}

(function () {
  function retryAddress() {
    var next = new URL(location.href)
    next.searchParams.set('open', Date.now().toString())
    return next.href
  }
  function onReady() {
    var retry = document.getElementById('boot-retry')
    if (retry) retry.addEventListener('click', function (event) {
      event.preventDefault()
      location.replace(retryAddress())
    })
    setTimeout(function () {
      if (document.documentElement.getAttribute('data-gongjung-ready') === 'true') return
      var warning = document.getElementById('boot-error')
      if (warning) warning.hidden = false
    }, 7500)
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', onReady)
  else onReady()
})()

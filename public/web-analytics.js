(() => {
  // Keep local development, previews and other deployments out of live metrics.
  if (location.protocol !== 'https:' || !['maptelabridge.com', 'www.maptelabridge.com'].includes(location.hostname)) return

  const source = 'https://static.cloudflareinsights.com/beacon.min.js'
  if (document.querySelector(`script[src="${source}"]`)) return

  const beacon = document.createElement('script')
  beacon.type = 'module'
  beacon.src = source
  beacon.setAttribute('data-cf-beacon', JSON.stringify({ token: '370dfa0602174ed280564c1f06cedfe9' }))
  document.body.append(beacon)
})()

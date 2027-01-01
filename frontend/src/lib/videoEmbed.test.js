import test from 'node:test'
import assert from 'node:assert/strict'
import { canPause, embedUrl } from './videoEmbed.js'

const YT = 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'

test('every shape of a YouTube link becomes its embed', () => {
  for (const url of ['https://youtu.be/dQw4w9WgXcQ?t=3', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'https://m.youtube.com/watch?v=dQw4w9WgXcQ&list=x',
    'https://youtube.com/shorts/dQw4w9WgXcQ', 'https://www.youtube.com/live/dQw4w9WgXcQ?feature=share', 'https://www.youtube.com/embed/dQw4w9WgXcQ'])
    assert.equal(embedUrl(url), YT, url)
})

test('Vimeo keeps the code of an unlisted video', () => {
  assert.equal(embedUrl('https://vimeo.com/76979871'), 'https://player.vimeo.com/video/76979871')
  assert.equal(embedUrl('https://vimeo.com/76979871/abcdef1234'), 'https://player.vimeo.com/video/76979871?h=abcdef1234')
  assert.equal(embedUrl('https://player.vimeo.com/video/76979871?h=abcdef1234'), 'https://player.vimeo.com/video/76979871?h=abcdef1234')
})

test('files, lookalike hosts and broken links are not embeds', () => {
  for (const url of ['https://cdn.example.com/a.mp4', 'https://notyoutube.com/watch?v=dQw4w9WgXcQ', 'https://www.youtube.com/@channel', 'nope', '', null])
    assert.equal(embedUrl(url), null)
})

test('only a video in our own player can stop at a second', () => {
  assert.equal(canPause({ type: 'VIDEO', videoAssetId: 4 }), true)
  assert.equal(canPause({ type: 'VIDEO', url: '/videos/demo.mp4' }), true)
  assert.equal(canPause({ type: 'VIDEO', url: 'https://cdn.example.com/a.mp4' }), true)
  assert.equal(canPause({ type: 'VIDEO', url: 'https://youtu.be/dQw4w9WgXcQ' }), false)
  assert.equal(canPause({ type: 'VIDEO', url: 'https://player.vdocipher.com/v2/?video=abc' }), false)
  assert.equal(canPause({ type: 'PDF', fileKey: 'x' }), false)
})

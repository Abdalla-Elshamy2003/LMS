import { PlayCircle } from 'lucide-react'
import { Modal } from '../../components/ui'
import { embedUrl } from '../../lib/videoEmbed'
import '../../components/bundles/bundles.css'

/** Plays one preview video in a dialog: an embed for YouTube/Vimeo links, the file itself otherwise. */
export default function VideoDialog({ video, onClose }) {
  const embed = video ? embedUrl(video.url) : null
  return (
    <Modal open={Boolean(video)} onClose={onClose} title={video?.title || ''} icon={PlayCircle} size="lg">
      {video && (
        <>
          <div className="bx-modal-video">
            {embed
              ? <iframe src={embed} referrerPolicy="strict-origin-when-cross-origin" title={video.title} allow="accelerometer; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
              : <video src={video.url} controls autoPlay playsInline poster={video.poster || undefined} />}
          </div>
          {video.description && <p className="mt-4 leading-relaxed text-ink-700">{video.description}</p>}
        </>
      )}
    </Modal>
  )
}

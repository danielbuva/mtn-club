import Image from 'next/image'
import type { Cover } from '@/components/home/covers'

export function CoverBackground({
  cover,
  preload,
  onLoad,
  isMd,
}: {
  cover: Cover
  preload: boolean
  onLoad: () => void
  isMd: boolean
}) {
  return (
    <Image
      src={cover.src}
      alt={cover.alt}
      fill
      preload={preload}
      onLoad={onLoad}
      sizes="100vw"
      className="object-cover"
      style={{
        objectPosition: isMd ? cover.posDesktop : cover.posMobile,
        transform: `scale(${isMd ? cover.scaleDesktop : cover.scaleMobile})`,
        transformOrigin: isMd ? cover.originDesktop : cover.originMobile,
      }}
    />
  )
}

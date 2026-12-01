'use client'

import { type CSSProperties, useState } from 'react'
import { CoverBackground } from '@/components/home/cover-background'
import { coverFrameStyle } from '@/components/home/cover-frame'
import { CoverPager } from '@/components/home/cover-pager'
import { covers } from '@/components/home/covers'
import type { HomeCoverClientProps } from '@/components/home/HomeCoverClient'
import useIsMd from '@/hooks/use-is-md'
import { cn } from '@/lib/utils'

export function CoverRotation({
  transitionDurationMs,
  initialIndex = 0,
}: HomeCoverClientProps) {
  const transitionStyle: CSSProperties & { '--cover-duration': string } = {
    '--cover-duration': `${transitionDurationMs}ms`,
  }
  const first = ((initialIndex % covers.length) + covers.length) % covers.length
  const [rotation, setRotation] = useState<{
    requested: number
    visible: number
    loaded: number[]
  }>({ requested: first, visible: first, loaded: [] })
  const isMd = useIsMd()
  const changeCover = (direction: number) => {
    setRotation(current => {
      const requested =
        (current.requested + direction + covers.length) % covers.length
      const visible = current.loaded.includes(requested)
        ? requested
        : current.visible
      return { ...current, requested, visible }
    })
  }

  const coverLoaded = (index: number) => {
    setRotation(current => {
      if (current.loaded.includes(index)) return current
      return {
        ...current,
        visible: current.requested === index ? index : current.visible,
        loaded: [...current.loaded, index],
      }
    })
  }

  return (
    <>
      {covers.map((edition, editionIndex) => {
        if (
          editionIndex !== rotation.requested &&
          editionIndex !== rotation.visible &&
          !rotation.loaded.includes(editionIndex)
        )
          return null
        const visible = editionIndex === rotation.visible
        return (
          <div
            key={edition.src.src}
            aria-hidden={!visible}
            className={cn(
              'pointer-events-none absolute inset-0 overflow-hidden motion-safe:transition-opacity motion-safe:duration-[var(--cover-duration)]',
              visible ? 'opacity-100' : 'opacity-0',
            )}
            style={transitionStyle}
          >
            <CoverBackground
              cover={edition}
              preload={editionIndex === first}
              onLoad={() => coverLoaded(editionIndex)}
              isMd={isMd}
            />
          </div>
        )
      })}
      <div
        aria-hidden="true"
        className="absolute inset-0 z-20"
        onPointerUp={event => {
          if (!event.isPrimary || event.button !== 0) return
          const bounds = event.currentTarget.getBoundingClientRect()
          changeCover(event.clientX - bounds.left < bounds.width / 2 ? -1 : 1)
        }}
      />
      <div
        className="pointer-events-none absolute z-30"
        style={coverFrameStyle}
      >
        <CoverPager
          index={rotation.requested}
          count={covers.length}
          previous={() => changeCover(-1)}
          next={() => changeCover(1)}
        />
      </div>
    </>
  )
}

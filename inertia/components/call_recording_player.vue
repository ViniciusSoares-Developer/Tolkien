<script setup lang="ts">
import { t } from '~/i18n'
import { reactive, ref } from 'vue'

/**
 * Player de uma ligação gravada. O áudio (WAV) é o relógio: os vídeos de
 * cada lado (MP4 sem som) seguem o tempo dele, deslocados pelo `offsetMs`
 * em que a primeira imagem de cada lado chegou.
 */
type Track = { url: string; offsetMs: number }

const props = defineProps<{
  audioUrl: string
  peer?: Track | null
  local?: Track | null
}>()

const audio = ref<HTMLAudioElement | null>(null)
const peerVideo = ref<HTMLVideoElement | null>(null)
const localVideo = ref<HTMLVideoElement | null>(null)
/** Cada lado tem imagem neste momento da gravação. */
const showing = reactive({ peer: false, local: false })

/** Distância tolerada entre vídeo e áudio antes de reposicionar o vídeo. */
const MAX_DRIFT = 0.3

function follow(side: 'peer' | 'local', force: boolean) {
  const track = props[side]
  const video = side === 'peer' ? peerVideo.value : localVideo.value
  const clock = audio.value
  if (!track || !video || !clock) return

  const target = clock.currentTime - track.offsetMs / 1000
  const duration = Number.isFinite(video.duration) ? video.duration : Infinity
  if (target < 0 || target > duration + 0.5) {
    showing[side] = false
    if (!video.paused) video.pause()
    return
  }
  showing[side] = true
  if (force || Math.abs(video.currentTime - target) > MAX_DRIFT) video.currentTime = target
  video.playbackRate = clock.playbackRate
  if (clock.paused) {
    if (!video.paused) video.pause()
  } else if (video.paused) {
    video.play().catch(() => {})
  }
}

function sync(force = false) {
  follow('peer', force)
  follow('local', force)
}
</script>

<template>
  <div class="space-y-2">
    <div
      v-if="peer || local"
      class="relative aspect-video w-full overflow-hidden rounded-md bg-black"
    >
      <video
        v-if="peer"
        ref="peerVideo"
        :src="peer.url"
        muted
        playsinline
        preload="auto"
        class="size-full object-contain"
        :class="{ invisible: !showing.peer }"
        @loadedmetadata="sync(true)"
      />
      <div
        v-if="!peer || !showing.peer"
        class="absolute inset-0 grid place-items-center text-sm text-white/60"
      >
        {{ t('calls.peerCameraOff') }}
      </div>
      <video
        v-if="local"
        ref="localVideo"
        :src="local.url"
        muted
        playsinline
        preload="auto"
        class="absolute right-2 bottom-2 w-1/4 rounded border border-white/20 bg-black object-contain"
        :class="{ invisible: !showing.local }"
        @loadedmetadata="sync(true)"
      />
    </div>
    <audio
      ref="audio"
      :src="audioUrl"
      controls
      preload="metadata"
      class="w-full"
      @play="sync(true)"
      @pause="sync()"
      @seeked="sync(true)"
      @timeupdate="sync()"
      @ratechange="sync()"
      @ended="sync()"
    />
  </div>
</template>

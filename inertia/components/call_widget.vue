<script setup lang="ts">
/**
 * Ligações de voz e vídeo: avisos de chamadas recebidas, a chamada em curso
 * (vídeo do outro lado, prévia da câmera, controles) e chamadas que seguem
 * no servidor sem esta aba. Fica no layout, então sobrevive à navegação.
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useToast } from '@nuxt/ui/composables'
import {
  acceptVideoUpgrade,
  answerCall,
  callState,
  declineVideoUpgrade,
  dismiss,
  hangup,
  hangupOther,
  initCalls,
  rejectCall,
  rejoinCall,
  setRemoteCanvas,
  toggleCamera,
  toggleMute,
  type RingingCall,
} from '~/lib/calls/store'
import { videoSupported } from '~/lib/calls/media'
import { t } from '~/i18n'

const toast = useToast()
const expanded = ref(false)
const now = ref(Date.now())
let clock: ReturnType<typeof setInterval> | undefined

onMounted(() => {
  initCalls()
  clock = setInterval(() => (now.value = Date.now()), 1000)
})
onBeforeUnmount(() => {
  clearInterval(clock)
  stopRing()
  setRemoteCanvas(null)
})

const current = computed(() => callState.current)
const canVideo = videoSupported()

/* ------------------------------ Vídeo ------------------------------ */

const localVideo = ref<HTMLVideoElement | null>(null)
watch(
  () => [current.value?.localStream, localVideo.value] as const,
  ([stream, element]) => {
    if (element && element.srcObject !== (stream ?? null)) element.srcObject = stream ?? null
  }
)

/** O canvas do vídeo recebido fica sempre montado: o decodificador desenha nele. */
function bindCanvas(element: unknown) {
  setRemoteCanvas((element as HTMLCanvasElement | null) ?? null)
}

const showVideo = computed(
  () =>
    !!current.value &&
    current.value.phase === 'live' &&
    (current.value.remoteVideo || current.value.cameraOn)
)

/* ------------------------------ Textos ------------------------------ */

const STATUS_LABELS = ['offering', 'ringing', 'waiting', 'connecting'] as const
type StatusLabel = (typeof STATUS_LABELS)[number]

function formatDuration(seconds: number) {
  const s = Math.max(0, Math.floor(seconds))
  const h = Math.floor(s / 3600)
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0')
  const ss = String(s % 60).padStart(2, '0')
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}

const statusText = computed(() => {
  const call = current.value
  if (!call) return ''
  if (call.phase === 'ended') {
    const duration = call.durationSeconds ? ` · ${formatDuration(call.durationSeconds)}` : ''
    return `${call.endedReason ?? t('calls.ended.default')}${duration}`
  }
  if (call.phase === 'starting' || !call.info) return t('calls.status.starting')
  if (call.info.status === 'active' && call.info.activeAt) {
    return formatDuration((now.value - new Date(call.info.activeAt).getTime()) / 1000)
  }
  const status = call.info.status as StatusLabel
  return t(`calls.status.${STATUS_LABELS.includes(status) ? status : 'connecting'}`)
})

/* ------------------------------ Ações ------------------------------ */

function run(action: () => Promise<unknown>) {
  action().catch((error: Error) =>
    toast.add({ title: t('calls.call'), description: error.message, color: 'error' })
  )
}

function answer(ringing: RingingCall, video: boolean) {
  stopRing()
  run(() => answerCall(ringing, { video }))
}

function reject(ringing: RingingCall) {
  run(() => rejectCall(ringing))
}

watch(
  () => current.value?.error,
  (error) => {
    if (error) toast.add({ title: t('calls.call'), description: error, color: 'error' })
  }
)

/* ----------------------------- Toque ----------------------------- */

let ringContext: AudioContext | null = null
let ringTimer: ReturnType<typeof setInterval> | undefined

function beep() {
  if (!ringContext) return
  const start = ringContext.currentTime
  for (const [offset, frequency] of [
    [0, 440],
    [0.45, 480],
  ] as const) {
    const osc = ringContext.createOscillator()
    const gain = ringContext.createGain()
    osc.frequency.value = frequency
    gain.gain.setValueAtTime(0.0001, start + offset)
    gain.gain.exponentialRampToValueAtTime(0.15, start + offset + 0.05)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + offset + 0.4)
    osc.connect(gain).connect(ringContext.destination)
    osc.start(start + offset)
    osc.stop(start + offset + 0.42)
  }
}

function startRing() {
  if (ringTimer) return
  try {
    ringContext ??= new AudioContext()
    void ringContext.resume()
    beep()
    ringTimer = setInterval(beep, 2500)
  } catch {
    // O navegador bloqueou o som sem interação: fica só o aviso visual.
  }
}

function stopRing() {
  clearInterval(ringTimer)
  ringTimer = undefined
}

watch(
  () => callState.ringing.length > 0 && !current.value,
  (shouldRing) => (shouldRing ? startRing() : stopRing()),
  { immediate: true }
)
</script>

<template>
  <div
    class="pointer-events-none fixed right-4 bottom-4 z-50 flex flex-col items-end gap-3"
    aria-live="polite"
  >
    <!-- Chamadas recebidas -->
    <div
      v-for="r in callState.ringing"
      :key="r.id"
      class="pointer-events-auto w-80 rounded-xl border border-default bg-default p-4 shadow-xl"
      role="alertdialog"
      :aria-label="t('calls.callFrom', { name: r.peerName })"
    >
      <div class="flex items-center gap-3">
        <span class="relative flex size-11 shrink-0">
          <span class="absolute inline-flex size-full animate-ping rounded-full bg-primary/40" />
          <UAvatar :alt="r.peerName" size="lg" class="relative" />
        </span>
        <div class="min-w-0 flex-1">
          <p class="truncate font-semibold text-highlighted">{{ r.peerName }}</p>
          <p class="truncate text-sm text-muted">
            {{
              r.isGroup
                ? r.isVideo
                  ? t('calls.groupVideoCall')
                  : t('calls.groupVoiceCall')
                : r.isVideo
                  ? t('calls.videoCall')
                  : t('calls.voiceCall')
            }}
          </p>
        </div>
      </div>
      <div class="mt-4 flex gap-2">
        <UButton
          icon="i-lucide-phone-off"
          color="error"
          variant="soft"
          class="flex-1 justify-center"
          :label="t('calls.decline')"
          @click="reject(r)"
        />
        <UButton
          icon="i-lucide-phone"
          color="success"
          class="flex-1 justify-center"
          :label="r.isVideo ? t('calls.voice') : t('calls.answer')"
          @click="answer(r, false)"
        />
        <UButton
          v-if="r.isVideo && !r.isGroup && canVideo"
          icon="i-lucide-video"
          color="success"
          class="flex-1 justify-center"
          :label="t('calls.video')"
          @click="answer(r, true)"
        />
      </div>
    </div>

    <!-- Chamadas em andamento no servidor, fora desta aba -->
    <div
      v-for="c in current ? [] : callState.others"
      :key="c.id"
      class="pointer-events-auto flex w-80 items-center gap-3 rounded-xl border border-default bg-default p-3 shadow-lg"
    >
      <UIcon name="i-lucide-phone-call" class="size-5 shrink-0 text-primary" />
      <div class="min-w-0 flex-1">
        <p class="truncate text-sm font-medium text-highlighted">{{ c.peerName }}</p>
        <p class="text-xs text-muted">
          {{ c.attached ? t('calls.otherTab') : t('calls.inProgress') }}
        </p>
      </div>
      <UButton size="xs" :label="t('calls.rejoin')" @click="run(() => rejoinCall(c))" />
      <UButton
        size="xs"
        color="error"
        variant="soft"
        icon="i-lucide-phone-off"
        :aria-label="t('calls.end')"
        @click="run(() => hangupOther(c))"
      />
    </div>

    <!-- Chamada em curso -->
    <div
      v-if="current"
      class="pointer-events-auto overflow-hidden rounded-2xl border border-default bg-default shadow-2xl transition-[width]"
      :class="showVideo && expanded ? 'w-[min(92vw,48rem)]' : 'w-80'"
    >
      <div v-show="showVideo" class="relative aspect-video bg-black">
        <canvas
          :ref="bindCanvas"
          class="size-full object-contain"
          :style="{ transform: `rotate(${current.rotation}deg)` }"
        />
        <div
          v-if="!current.remoteVideo"
          class="absolute inset-0 grid place-items-center text-sm text-white/70"
        >
          {{ t('calls.waitingVideo', { name: current.peerName }) }}
        </div>
        <video
          v-show="current.cameraOn"
          ref="localVideo"
          autoplay
          muted
          playsinline
          class="absolute right-2 bottom-2 w-1/4 min-w-24 -scale-x-100 rounded-lg border border-white/30 shadow"
        />
        <UButton
          :icon="expanded ? 'i-lucide-minimize-2' : 'i-lucide-maximize-2'"
          color="neutral"
          variant="soft"
          size="xs"
          class="absolute top-2 right-2"
          :aria-label="expanded ? t('calls.shrink') : t('calls.expand')"
          @click="expanded = !expanded"
        />
      </div>

      <div class="p-4">
        <div class="flex items-center gap-3">
          <UAvatar v-if="!showVideo" :alt="current.peerName" size="lg" />
          <div class="min-w-0 flex-1">
            <p class="truncate font-semibold text-highlighted">{{ current.peerName }}</p>
            <p
              class="truncate text-sm"
              :class="current.phase === 'ended' ? 'text-muted' : 'text-primary'"
            >
              {{ statusText }}
            </p>
            <p
              v-if="current.phase !== 'ended' && current.info?.recording"
              class="flex items-center gap-1 text-xs text-error"
            >
              <span class="size-2 animate-pulse rounded-full bg-error" />
              {{ t('calls.recording') }}
            </p>
          </div>
        </div>

        <div
          v-if="current.upgradeRequest"
          class="mt-3 flex items-center gap-2 rounded-lg bg-primary/10 p-2 text-sm"
        >
          <UIcon name="i-lucide-video" class="size-4 text-primary" />
          <span class="flex-1">{{ t('calls.upgradeRequest', { name: current.peerName }) }}</span>
          <UButton size="xs" :label="t('calls.turnOn')" @click="run(acceptVideoUpgrade)" />
          <UButton
            size="xs"
            color="neutral"
            variant="ghost"
            :label="t('calls.notNow')"
            @click="declineVideoUpgrade"
          />
        </div>

        <div v-if="current.phase !== 'ended'" class="mt-4 flex items-center justify-center gap-3">
          <UTooltip :text="current.muted ? t('calls.unmute') : t('calls.mute')">
            <UButton
              :icon="current.muted ? 'i-lucide-mic-off' : 'i-lucide-mic'"
              :color="current.muted ? 'warning' : 'neutral'"
              variant="soft"
              size="lg"
              class="rounded-full"
              :disabled="current.phase !== 'live'"
              :aria-label="current.muted ? t('calls.unmute') : t('calls.mute')"
              @click="toggleMute"
            />
          </UTooltip>
          <UTooltip
            v-if="canVideo && !current.isGroup"
            :text="current.cameraOn ? t('calls.cameraOff') : t('calls.cameraOn')"
          >
            <UButton
              :icon="current.cameraOn ? 'i-lucide-video' : 'i-lucide-video-off'"
              :color="current.cameraOn ? 'primary' : 'neutral'"
              variant="soft"
              size="lg"
              class="rounded-full"
              :disabled="current.phase !== 'live' || current.info?.status !== 'active'"
              :aria-label="current.cameraOn ? t('calls.cameraOff') : t('calls.cameraOn')"
              @click="run(toggleCamera)"
            />
          </UTooltip>
          <UTooltip :text="t('calls.hangUp')">
            <UButton
              icon="i-lucide-phone-off"
              color="error"
              size="lg"
              class="rounded-full"
              :aria-label="t('calls.hangUp')"
              @click="hangup"
            />
          </UTooltip>
        </div>
        <div v-else class="mt-3 flex justify-end">
          <UButton
            size="xs"
            color="neutral"
            variant="ghost"
            :label="t('common.close')"
            @click="dismiss"
          />
        </div>

        <p
          v-if="current.phase === 'live' && current.info?.status === 'active'"
          class="mt-3 text-center text-xs text-dimmed"
        >
          {{ t('calls.headphones') }}
        </p>
      </div>
    </div>
  </div>
</template>

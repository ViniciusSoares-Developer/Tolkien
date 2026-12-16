<script setup lang="ts">
/** Translated text where `backtick` segments are shown as inline code. */
import { computed } from 'vue'

const props = defineProps<{ text: string }>()

const parts = computed(() =>
  props.text.split('`').map((value, index) => ({ value, code: index % 2 === 1 }))
)
</script>

<template>
  <template v-for="(part, index) in parts" :key="index">
    <code v-if="part.code" class="font-mono text-highlighted">{{ part.value }}</code>
    <template v-else>{{ part.value }}</template>
  </template>
</template>

<script setup lang="ts">
  import { IntRange } from '@/types/range';

  import { PropType, onMounted, useTemplateRef } from 'vue';

  type Variant = IntRange<1, 26>;

  const props = defineProps({
    variant: { type: Number as PropType<Variant>, required: true },
    height: { type: Number, required: true },
  });

  const ladderRef = useTemplateRef('ladderRef');

  onMounted(() => {
    ladderRef.value?.style.setProperty('--variant', String(props.variant));
  });
</script>

<template>
  <div ref="ladderRef" class="ladder" :style="`height: ${height * 16}px !important`"></div>
</template>

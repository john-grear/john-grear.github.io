<script setup lang="ts">
  import { useGame } from '@/megaman/composables/useGame';

  import { computed, onMounted, onUnmounted } from 'vue';

  const { start, stop, megaMan } = useGame();

  const spawning = computed(() => megaMan.value?.spawning);
  const spawned = computed(() => megaMan.value?.spawned);
  const blinking = computed(() => megaMan.value?.blinking);
  const walking = computed(() => megaMan.value?.walking);
  const wasWalking = computed(() => megaMan.value?.wasWalking);
  const jumping = computed(() => !megaMan.value?.grounded && !spawning.value);
  const sliding = computed(() => megaMan.value?.sliding);
  const climbing = computed(() => megaMan.value?.climbing);
  const rightHandClimbing = computed(() => megaMan.value?.rightHandClimbing);
  const leftHandClimbing = computed(() => megaMan.value?.leftHandClimbing);
  const topLadderClimbing = computed(() => megaMan.value?.topLadderClimbing);
  const attacking = computed(() => megaMan.value?.attacking);
  const lowCharging = computed(() => megaMan.value?.lowCharging);
  const maxCharging = computed(() => megaMan.value?.maxCharging);

  defineProps<{ debug?: boolean }>();

  // Slow down the start function to let styling position everything first
  // Removing RAF's breaks the positioning of everything except MegaMan
  // Only an issue because spawn is using margin instead of a fixed position from absolute and top
  onMounted(() => {
    setTimeout(start, 10);
  });

  onUnmounted(stop);

  // Stop spacebar from scrolling page
  window.addEventListener('keydown', (e) => {
    // Check if the pressed key is the spacebar
    if (e.key !== ' ') return;

    // Check there is a target
    const target = e.target as HTMLElement | null;
    if (!target) return;

    // Check if the event target is not an input, textarea, or a content-editable element
    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      return;

    e.preventDefault();
  });
</script>

<template>
  <div id="game-container">
    <div
      id="mega-man"
      class="mega-man"
      :spawning="spawning"
      :spawned="spawned"
      :blinking="blinking"
      :walking="walking"
      :stopped-walking="wasWalking"
      :jumping="jumping"
      :sliding="sliding"
      :climbing="climbing"
      :right-hand-climbing="rightHandClimbing"
      :left-hand-climbing="leftHandClimbing"
      :top-ladder-climbing="topLadderClimbing"
      :attacking="attacking"
      :low-charging="lowCharging"
      :max-charging="maxCharging"
    >
      <div
        id="mega-man-collision"
        class="mega-man-collision"
        :class="{ 'border border-pink-500': debug }"
      ></div>
      <div id="mega-man-charge-state" class="mega-man-charge-state"></div>
    </div>
  </div>
</template>

<style lang="css" scoped>
  @import url('@/megaman/assets/styles/main.css');
</style>

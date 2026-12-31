import { computed, ref, watch } from 'vue';

import { useBounds } from './useBounds';
import { useBullets } from './useBullet';
import { useDeathParticles } from './useDeathParticle';
import { useInput } from './useInput';
import { MegaManAnimation, useMegaManAnimation } from './useMegaManAnimation';
import { MegaManCollision, useMegaManCollision } from './useMegaManCollision';
import { MegaManTransform, useMegaManTransform } from './useMegaManTransform';
import { useTime } from './useTime';
import { useWindow } from './useWindow';

const { activeKeys, resetActiveKeys } = useInput();
const { deltaTime } = useTime();
const { createBounds } = useBounds();

export type MegaMan = ReturnType<typeof useMegaMan>;

// constants
export const spawnSpeed = 20;
export const respawnTime = 5000;
export const walkingSpeed = 500;
export const slideSpeed = 650;
export const slideTimeLimit = 300;
export const jumpingSpeed = 650;
export const jumpTimeLimit = 300;
export const climbingSpeed = 300;
export const climbGrappleDistance = 40;
export const climbLadderTopShiftOffset = 30;
export const climbLadderTopOffset = 20;
export const gravity = 1500;
export const fallTimeLimit = 150;
export const minChargeValue = 250;
export const lowChargeValue = 500;
export const maxChargeValue = 1000;
export const chargeIntervalRate = 20 / 1000;
export const chargeRate = 2000;

export const useMegaMan = (windowService: ReturnType<typeof useWindow>) => {
  // reactive state
  const spawning = ref(true);
  const spawned = ref(false);
  const walking = ref(false);
  const wasWalking = ref(false);
  const slideLocked = ref(false);
  const sliding = ref(false);
  const slideTime = ref(0);
  const jumpButtonReleased = ref(false);
  const jumping = ref(false);
  const jumpTime = ref(0);
  const fallTime = ref(0);
  const grounded = ref(false);
  const climbing = ref(false);
  const rightHandClimbing = ref(false);
  const leftHandClimbing = ref(false);
  const topLadderClimbing = ref(false);
  const attacking = ref(false);
  const chargeInterval = ref(0);
  const charge = ref(0);
  const charging = ref(false);
  const lowCharging = computed(() => charge.value > lowChargeValue && !maxCharging.value);
  const maxCharging = computed(() => charge.value > maxChargeValue);

  const element = ref<HTMLElement | null>();
  const gameContainerElement = ref<HTMLElement | null>();
  const collisionBoxElement = ref<HTMLElement | null>();
  const spawnElement = ref<HTMLElement | null>();

  const { isOffScreen, isOffScreenX, resizeWindow } = windowService;

  // DOM elements
  element.value = document.getElementById('mega-man') as HTMLElement | null;
  gameContainerElement.value = document.getElementById('game-container') as HTMLElement | null;
  collisionBoxElement.value = document.getElementById('mega-man-collision') as HTMLElement | null;
  spawnElement.value = document.getElementById('spawn') as HTMLElement | null;

  if (!element.value) throw Error('Mega Man not created.');
  if (!gameContainerElement.value) throw Error('Game container not created.');
  if (!collisionBoxElement.value) throw Error('Mega Man collision box not created.');
  if (!spawnElement.value) throw Error('No spawn point to spawn Mega Man.');

  // controllers
  const animation: MegaManAnimation = useMegaManAnimation(
    element.value,
    spawning,
    spawned,
    walking,
    sliding,
    jumping,
    climbing,
    rightHandClimbing,
    leftHandClimbing,
    grounded,
    attacking
  );
  const transform: MegaManTransform = useMegaManTransform(element.value, animation);
  const collision: MegaManCollision = useMegaManCollision(
    collisionBoxElement.value,
    transform,
    windowService
  );

  const bullets = useBullets(gameContainerElement.value, collision.bounds.value, windowService);
  const deathParticles = useDeathParticles(gameContainerElement.value, collision.bounds.value);

  animation.updateVisibility();
  collision.updateCollisionBounds();

  /**
   * Resizes the screens and updates bounds. If mega man is off screen, starts the death sequence,
   * otherwise enables falling.
   */
  const recalculateScreen = () => {
    resetActiveKeys();

    resizeWindow();

    if (!element.value) return;

    // Update bounds after window resize
    collision.updateCollisionBounds();

    if (spawning.value) return;

    // Kill mega man if off screen, otherwise set into fall state
    // TODO: Need to check if there is even possible ground below him to stop him from falling forever
    // or have some form of death plane
    if (isOffScreenX(collision.bounds.value)) {
      die();
    } else {
      if (!climbing.value) enableFalling();
    }

    resetActiveKeys();
  };

  window.addEventListener('resize', recalculateScreen);

  window.addEventListener('scrollend', recalculateScreen);

  // TODO: Cool concept, but not for my portfolio because you can't scroll without him being on screen
  // window.addEventListener('scroll', () => {
  //   if (isOffScreenY(collision.bounds.value)) {
  //     window.scrollTo({ top: collision.bounds.value.top });
  //   }
  // });

  /**
   * Shortcut for coordinate access
   */
  const coords = computed(() => transform.coords);

  /**
   * Shortcut for direction access
   */
  const direction = computed(() => transform.direction.value);

  watch(climbing, (v) => {
    if (v) return;

    rightHandClimbing.value = false;
    leftHandClimbing.value = false;
    topLadderClimbing.value = false;
  });

  watch(walking, (v) => {
    wasWalking.value = !((v as boolean | undefined) ?? false);
  });

  watch(spawned, (v) => {
    if (!v) return;
    wasWalking.value = false;
  });

  /**
   * Move Mega Man in spawn noodle animation down until they reach spawn area,
   * then update the spawn animation until time is up, and disable spawn animation
   */
  const spawn = () => {
    if (!spawnElement.value) throw Error('Cannot spawn Mega Man.');

    const rect = spawnElement.value.getBoundingClientRect();
    const spawnCenter = (rect.left + rect.right) / 2;

    const bounds = collision.bounds.value;
    const collisionCenterOffset = (bounds.left + bounds.right) / -2;

    const screenX = collisionCenterOffset + spawnCenter;

    collision.updateHorizontalBounds(screenX);
    collision.updateVerticalBounds(-Math.abs(bounds.bottom));

    animation.updateVisibility();

    const spawnBottom = window.scrollY + rect.bottom;

    const updatePosition = () => {
      if (bounds.bottom + spawnSpeed <= spawnBottom) {
        collision.updateVerticalBounds(spawnSpeed);
        requestAnimationFrame(updatePosition);
      } else {
        collision.attemptUpdateVerticalBounds(spawnSpeed);

        animation.triggerSpawnAnimation();
      }
    };

    requestAnimationFrame(updatePosition);
  };

  /**
   * Disable functionality and visibility, spawn death particles, and set a timer to respawn
   */
  const die = () => {
    spawning.value = true;
    spawned.value = false;
    animation.updateVisibility(true);
    transform.updateDirection(false);

    deathParticles.spawnDeathParticles();

    setRespawnTimer();
  };

  /**
   * Set timer to respawn Mega Man, checking if Mega Man can fit on screen before spawning
   * If still off screen, reattempt every 0.5 second after that
   * TODO: Detect window resizing / moving and restart timer.
   *
   * @param {number} [newRespawnTime=respawnTime] - Respawn time to use.
   */
  const setRespawnTimer = (newRespawnTime: number = respawnTime) => {
    setTimeout(() => {
      const spawnBounds = createBounds(spawnElement.value!);
      if (isOffScreen(spawnBounds)) {
        setRespawnTimer(1000);
        return;
      }

      collision.updateCollisionBounds();
      animation.updateVisibility();
      spawn();
    }, newRespawnTime);
  };

  /**
   * Main control function that runs every frame to handle all functionality
   */
  const update = () => {
    if (spawning.value) return;

    blink();
    walk();
    slide();
    jump();
    climb();
    applyGravity();
    buildUpCharge();
  };

  /**
   * Attempts to blink if there are no other active states.
   */
  const blink = () => {
    animation.updateIdle();
  };

  /**
   * Walk left or right, check for collisions, and update direction, horizontal position, and animation
   *
   * Variables update translate call in mega-man.css
   */
  const walk = () => {
    const leftPressed = activeKeys.left;
    const rightPressed = activeKeys.right;

    if ((!leftPressed && !rightPressed) || (leftPressed && rightPressed)) {
      if (walking.value) {
        walking.value = false;
      }
      return;
    }

    if (sliding.value || climbing.value) return;

    walking.value = true;
    transform.updateDirection(leftPressed);

    const velocity = walkingSpeed * direction.value * deltaTime.value;
    if (!collision.isInsideLadder() || !collision.checkHorizontalCollision())
      collision.attemptUpdateHorizontalBounds(velocity);

    if (!jumping.value && !collision.checkOnGround() && !collision.checkOnLadder()) {
      enableFalling();
    }
  };

  /**
   * Attempt to trigger a slide if not already sliding, otherwise continue sliding
   */
  const slide = () => {
    if (sliding.value) {
      updateSlide();
    } else {
      triggerSlide();
    }
  };

  /**
   * First attempt to unlock the slide if buttons are released, then attempt to initiate a slide if
   * the buttons were released before, and currently on the ground, pressing both down and jump
   */
  const triggerSlide = () => {
    unlockSlide();

    if (slideLocked.value) return;

    if (!grounded.value || !activeKeys.down || !activeKeys.jump) return;

    if (collision.checkHorizontalCollision(true)) return;

    sliding.value = true;
    slideLocked.value = true;
    slideTime.value = 0;
    updateSlide();
  };

  /**
   * Slide in the direction facing at a slightly faster speed than walking, check for collisions,
   * and horizontal position and animation
   */
  const updateSlide = () => {
    unlockSlide();
    slideTime.value += slideSpeed * deltaTime.value;

    const isHittingCeiling = collision.checkHitCeiling();

    // Disable slide when time limit passed and not locked into slide under ceiling
    if (slideTime.value >= slideTimeLimit && !isHittingCeiling) {
      disableSlide(isHittingCeiling);
      return;
    }

    const leftPressed = activeKeys.left;
    const rightPressed = activeKeys.right;

    const changingLeft = transform.isWalkingRight.value && leftPressed;
    const changingRight = !transform.isWalkingRight.value && rightPressed;
    const changingDirection = changingLeft || changingRight;

    // Disable slide when changing direction and not locked into a slide under ceiling
    if (changingDirection && !isHittingCeiling) {
      disableSlide(isHittingCeiling);
      return;
    }

    // Only update direction when pressing a button
    if (changingDirection) {
      transform.updateDirection(leftPressed || !rightPressed);
    }

    const velocity = slideSpeed * direction.value * deltaTime.value;

    collision.attemptUpdateHorizontalBounds(velocity, true);

    // Disable slide when colliding
    if (collision.checkHorizontalCollision(true)) {
      disableSlide(isHittingCeiling);
      return;
    }

    // Disable slide and start falling when no longer on ground
    if (!collision.checkOnGround()) {
      disableGravity();
      disableSlide(isHittingCeiling);
      enableFalling();
      return;
    }
  };

  /**
   * Allows Mega Man to slide again only when both the down and jump buttons are released or
   * one button is released, but the time has been reset, meaning the slide was completed
   */
  const unlockSlide = () => {
    const downButtonPressed = activeKeys.down;
    const jumpButtonPressed = activeKeys.jump;
    const bothButtonsReleased = !downButtonPressed && !jumpButtonPressed;
    const timeWasReset = slideTime.value === 0;

    if (bothButtonsReleased || (!jumpButtonPressed && timeWasReset)) {
      slideLocked.value = false;
    }
  };

  /**
   * Reset slide conditions and animation
   */
  const disableSlide = (isHittingCeiling: boolean) => {
    if (isHittingCeiling) return;

    sliding.value = false;
    slideTime.value = 0;
  };

  /**
   * Jump, check for collisions, and update vertical position and animation
   */
  const jump = () => {
    if (!activeKeys.jump) {
      jumping.value = false;
      jumpButtonReleased.value = true;
      return;
    }

    // Stop climbing when attempting to jump, even if not on ground
    if (climbing.value) {
      if (jumpButtonReleased.value) {
        climbing.value = false;
        enableFalling();
      }

      return;
    }

    // Don't allow jumping when sliding with a ceiling above
    if (!jumping.value && jumpButtonReleased.value) {
      const willHitCeiling = collision.checkHitCeiling();

      if (willHitCeiling) return;

      if (grounded.value) enableJumping();
    }

    if (!jumping.value) return;

    if (jumpTime.value >= jumpTimeLimit) {
      jumping.value = false;
      return;
    }

    let velocity = jumpingSpeed * deltaTime.value;
    jumpTime.value = Math.min(jumpTime.value + velocity, jumpTimeLimit);

    const jumpRatio = (jumpTimeLimit - jumpTime.value) / jumpTimeLimit;

    velocity *= jumpRatio > 0.5 ? 1 : jumpRatio;

    const newTop = collision.bounds.value.top - velocity;

    if (collision.checkHitCeiling(newTop)) {
      jumping.value = false;
      collision.attemptUpdateVerticalBounds(-velocity);
      return;
    }

    collision.attemptUpdateVerticalBounds(-velocity);
    enableFalling();
  };

  /**
   * Climb, center on ladder, check for collisions, and update vertical position and animation.
   */
  const climb = () => {
    if (sliding.value) return;

    const ladder = collision.getCollidedLadder();

    if (!ladder) {
      climbing.value = false;
      return;
    }

    const leftPressed = activeKeys.left;
    const rightPressed = activeKeys.right;
    if (leftPressed || rightPressed) transform.updateDirection(leftPressed ?? !rightPressed);

    const goingUp = activeKeys.up;
    const goingDown = activeKeys.down;

    if (!goingUp && !goingDown) return;

    const onGround = collision.checkOnGround();

    const ladderTop = ladder.bounds.top;
    const top = collision.bounds.value.top;
    const diffInTopHeight = ladderTop - top;
    const belowLadderTop = diffInTopHeight < 0;
    const aboveLadderTop = diffInTopHeight >= 0;

    if (goingDown && onGround && belowLadderTop) {
      climbing.value = false;
      return;
    }

    // Start climbing if not already
    if (!climbing.value) {
      const leftDistance = collision.bounds.value.left - ladder.bounds.left;
      const rightDistance = collision.bounds.value.right - ladder.bounds.right;

      const distance = (leftDistance + rightDistance) / 2;

      if (Math.abs(distance) > climbGrappleDistance) return;

      // Grapple to center of ladder
      if ((goingDown && aboveLadderTop) || (goingUp && belowLadderTop))
        collision.attemptUpdateHorizontalBounds(-distance, false, true);

      // Disable all actions and climb up / down
      sliding.value = false;
      walking.value = false;
      disableGravity();

      climbing.value = true;

      // Shift below top of ladder to only show ladder top animation briefly
      if (goingDown && aboveLadderTop)
        collision.updateVerticalBounds(diffInTopHeight - climbLadderTopShiftOffset);
    }

    // Move up / down
    const direction = goingUp ? -1 : 1;
    const velocity = climbingSpeed * deltaTime.value * direction;

    collision.attemptUpdateVerticalBounds(velocity);

    if (aboveLadderTop) {
      rightHandClimbing.value = false;
      leftHandClimbing.value = false;
      topLadderClimbing.value = true;

      // Shift to top of ladder to only show ladder top animation briefly
      if (goingUp && diffInTopHeight > climbLadderTopShiftOffset) {
        const bottom = collision.bounds.value.bottom;
        const distanceToReachLadderTop = ladderTop - bottom;

        collision.attemptUpdateVerticalBounds(distanceToReachLadderTop);
        climbing.value = false;
        return;
      }
    } else {
      topLadderClimbing.value = false;
      animation.updateClimb();
    }

    // Stop climbing at end of the ladder and fall to the ground (if not already on the ground)
    if (goingDown && !onGround && !collision.isInsideLadder()) {
      climbing.value = false;
      enableFalling();
    }
  };

  /**
   * Set jump conditions and animation
   */
  const enableJumping = () => {
    if (activeKeys.down || slideLocked.value) return;

    if (sliding.value) {
      sliding.value = false;
      slideTime.value = 0;
    }

    enableFalling();
    jumping.value = true;
    jumpButtonReleased.value = false;
  };

  /**
   * Set fall conditions and animation
   */
  const enableFalling = () => {
    grounded.value = false;
    slideLocked.value = true;
  };

  /**
   * Fall until ground is reached
   */
  const applyGravity = () => {
    if (jumping.value || climbing.value || grounded.value) return;

    if (collision.checkOnGround()) {
      disableGravity();
      return;
    }

    if (collision.checkOnLadder()) {
      const ladder = collision.getCollidedLadder();

      // Snap to top of ladder, then disable gravity
      collision.attemptUpdateVerticalBounds(ladder!.bounds.top - collision.bounds.value.bottom);
      disableGravity();
      return;
    }

    let velocity = gravity * deltaTime.value;

    fallTime.value = Math.min(fallTime.value + velocity, fallTimeLimit);

    const fallRatio = (fallTimeLimit - (fallTimeLimit - fallTime.value)) / fallTimeLimit;

    velocity *= fallRatio;

    collision.attemptUpdateVerticalBounds(velocity);
  };

  /**
   * Reset grounded conditions and disable jump animation
   */
  const disableGravity = () => {
    jumping.value = false;
    grounded.value = true;
    jumpTime.value = 0;
    fallTime.value = 0;
  };

  /**
   * Update attack animation, shoot a bullet, and reset charge
   */
  const attack = (force = false) => {
    if (!element || sliding.value) return;

    charging.value = force;
    if (charge.value < minChargeValue && !force) return;

    if (direction.value === undefined) return;

    attacking.value = true;
    bullets.createBullet(charge.value, direction.value, !grounded.value || climbing.value);
    charge.value = 0;
  };

  /**
   * Increment charge for Mega Man based on attack button duration
   */
  const buildUpCharge = () => {
    if (!activeKeys.attack) {
      if (charging.value) attack();
      return;
    }

    if (!charging.value) attack(true);
    charging.value = true;

    const deltaTimeState = deltaTime.value;
    chargeInterval.value += deltaTimeState;

    if (chargeInterval.value < chargeIntervalRate) return;

    chargeInterval.value = 0;
    charge.value += chargeRate * deltaTimeState;
  };

  return {
    spawning,
    spawned,
    blinking: animation.blinking,
    walking,
    wasWalking,
    sliding,
    climbing,
    rightHandClimbing,
    leftHandClimbing,
    topLadderClimbing,
    jumping,
    attacking,
    grounded,
    charge,
    charging,
    lowCharging,
    maxCharging,
    coords,
    direction,
    lowChargeValue,
    minChargeValue,
    maxChargeValue,
    bullets,
    deathParticles,
    spawn,
    die,
    setRespawnTimer,
    update,
    walk,
    slide,
    triggerSlide,
    updateSlide,
    unlockSlide,
    disableSlide,
    jump,
    enableJumping,
    enableFalling,
    applyGravity,
    disableGravity,
    attack,
    buildUpCharge,
  };
};

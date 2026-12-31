import { ref } from 'vue';

import { useMenuStore } from '../stores/menu';
import { Bullets } from './useBullet';
import { useCollisionObjects } from './useCollisionObject';
import { DeathParticles } from './useDeathParticle';
import { useInput } from './useInput';
import { useLadders } from './useLadder';
import { MegaMan, useMegaMan } from './useMegaMan';
import { useTime } from './useTime';
import { useWindow } from './useWindow';

const running = ref(false);

const menu = useMenuStore();

const megaMan = ref<MegaMan>();
const bullets = ref<Bullets>();
const deathParticles = ref<DeathParticles>();
const collisionObjects = useCollisionObjects();
const ladders = useLadders();

const windowService = useWindow();
const { resizeWindow } = windowService;
const Time = useTime();
useInput();

/**
 * Starts the megaman game loop and all other necessary startup steps.
 */
const start = () => {
  megaMan.value = useMegaMan(windowService);
  bullets.value = megaMan.value.bullets;
  deathParticles.value = megaMan.value.deathParticles;

  if (!megaMan.value || !bullets.value || !deathParticles.value)
    throw Error(
      'Could not start game. Mega man, bullets, or death particle composables not defined.'
    );

  // markDivsAsGround();

  findCollisionObjects();

  findLadders();

  resizeWindow();

  running.value = true;

  megaMan.value.spawn();

  gameLoop();
};

/**
 * Stops the megaman game loop and clears all cache lists.
 */
const stop = () => {
  running.value = false;

  bullets.value?.deleteAll();

  deathParticles.value?.deleteAll();
};

/**
 * Run the whole interactive every frame
 */
const gameLoop = () => {
  // Update delta time to be used in other classes
  Time.update();

  // Break game loop if not running
  if (!running.value) return;

  // Skip game loop if menu is open
  if (menu.isOpen) {
    requestAnimationFrame(gameLoop);
    return;
  }

  // Handle all functionality for Mega Man
  megaMan.value?.update();

  // Handle all bullet movement
  bullets.value?.updateAll();

  // Handle all death particle movement
  deathParticles.value?.updateAll();

  requestAnimationFrame(gameLoop);
};

/**
 * Finds all divs and adds the ground class to have them used as collision objects.
 */
const markDivsAsGround = () => {
  const allDivs = document.getElementsByTagName('div');

  for (const div of allDivs) {
    if (!checkValidGround(div)) continue;

    div.classList.add('ground');
  }
};

/**
 * Checks if the div element is considered valid ground or not.
 *
 * @param div - Div element to check.
 * @returns `true` if the div element is considered valid ground, otherwise `false`.
 */
const checkValidGround = (div: HTMLDivElement) => {
  const style = window.getComputedStyle(div);
  const rect = div.getBoundingClientRect();
  const excludedClasses = new Set(['passable', 'spawn', 'mega-man']);

  // Explicit opt-outs always win
  if (div.classList.values().some((divClass) => excludedClasses.has(divClass))) return false;

  // Not visually present
  if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0')
    return false;

  // Has no physical presence
  if (rect.width === 0 || rect.height === 0) return false;

  return true;
};

/**
 * Find all elements tagged as ground and adds them as CollisionObject's to an array
 *
 * TODO: Change this later to default to all divs in document unless config section toggled
 */
const findCollisionObjects = () => {
  var groundTagElements = Array.from(document.getElementsByClassName('ground')) as HTMLElement[];

  groundTagElements.forEach((element) => collisionObjects.createCollisionObject(element));
};

/**
 * Find all elements tagged as ground and adds them as Ladder's to an array
 */
const findLadders = () => {
  var ladderTagElements = Array.from(document.getElementsByClassName('ladder')) as HTMLElement[];

  ladderTagElements.forEach((element) => ladders.createLadder(element));
};

export const useGame = () => {
  return { megaMan, start, stop };
};

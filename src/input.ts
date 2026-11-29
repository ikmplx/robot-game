const movementKeys: Readonly<Record<string, [number, number]>> = {
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
  KeyW: [0, 1],
  ArrowUp: [0, 1],
  KeyS: [0, -1],
  ArrowDown: [0, -1],
};

const gamepadDeadZone = 0.2;
const gamepadJumpButton = 0; // A on Xbox
const gamepadAttackButton = 2; // X on Xbox
const gamepadInteractButton = 3; // Y on Xbox
const gamepadRestartButton = 9; // Menu on Xbox

export function createInput(
  canvas: HTMLCanvasElement,
  stick: HTMLElement,
  jump: HTMLButtonElement,
  attack: HTMLButtonElement,
  interact: HTMLButtonElement,
  restart: HTMLButtonElement,
) {
  const listeners = new AbortController();
  const { signal } = listeners;
  const keys = new Set<string>();
  const knob = stick.querySelector("span")!;
  let stickPointer: number | null = null;
  let stickX = 0;
  let stickZ = 0;
  let gamepadX = 0;
  let gamepadZ = 0;
  let jumpHeld = false;
  let attackHeld = false;
  let interactHeld = false;
  let restartHeld = false;
  let syncGamepadButtons = false;
  let readGamepads: (() => (Gamepad | null)[]) | undefined = navigator.getGamepads?.bind(navigator);
  let jumpRequested = false;
  let attackRequested = false;
  let interactRequested = false;
  let restartRequested = false;
  let cameraPointer: number | null = null;
  let cameraPointerType = "";
  let cameraLastX = 0;
  let cameraLastY = 0;
  let cameraDeltaX = 0;
  let cameraDeltaY = 0;
  let gamepadLookX = 0;
  let gamepadLookY = 0;

  function releaseCamera() {
    const pointer = cameraPointer;
    cameraPointer = null;
    if (pointer !== null && canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer);
  }

  function releaseStick() {
    const pointer = stickPointer;
    stickPointer = null;
    if (pointer !== null && stick.hasPointerCapture(pointer)) stick.releasePointerCapture(pointer);
    stickX = 0;
    stickZ = 0;
    knob.style.transform = "";
  }

  function reset() {
    keys.clear();
    releaseStick();
    gamepadX = 0;
    gamepadZ = 0;
    syncGamepadButtons = true;
    jumpRequested = false;
    attackRequested = false;
    interactRequested = false;
    restartRequested = false;
    releaseCamera();
    cameraDeltaX = 0;
    cameraDeltaY = 0;
    gamepadLookX = 0;
    gamepadLookY = 0;
  }

  function pollGamepad() {
    gamepadX = 0;
    gamepadZ = 0;
    if (!readGamepads || document.hidden || !document.hasFocus()) return;

    let gamepad: Gamepad | undefined;
    try {
      gamepad = readGamepads().find((pad) => pad?.connected && pad.mapping === "standard") ?? undefined;
    } catch {
      // A browser can expose the API but block access through Permissions Policy.
      readGamepads = undefined;
      return;
    }

    const x = gamepad?.axes[0] ?? 0;
    const z = -(gamepad?.axes[1] ?? 0);
    const length = Math.hypot(x, z);
    if (length > gamepadDeadZone) {
      const strength = (Math.min(length, 1) - gamepadDeadZone) / (1 - gamepadDeadZone);
      gamepadX = x / length * strength;
      gamepadZ = z / length * strength;
    }
    gamepadLookX = Math.abs(gamepad?.axes[2] ?? 0) > gamepadDeadZone ? gamepad!.axes[2] : 0;
    gamepadLookY = Math.abs(gamepad?.axes[3] ?? 0) > gamepadDeadZone ? gamepad!.axes[3] : 0;

    const jumpPressed = gamepad?.buttons[gamepadJumpButton]?.pressed ?? false;
    const attackPressed = gamepad?.buttons[gamepadAttackButton]?.pressed ?? false;
    const interactPressed = gamepad?.buttons[gamepadInteractButton]?.pressed ?? false;
    const restartPressed = gamepad?.buttons[gamepadRestartButton]?.pressed ?? false;
    if (!syncGamepadButtons) {
      jumpRequested ||= jumpPressed && !jumpHeld;
      attackRequested ||= attackPressed && !attackHeld;
      interactRequested ||= interactPressed && !interactHeld;
      restartRequested ||= restartPressed && !restartHeld;
    }
    jumpHeld = jumpPressed;
    attackHeld = attackPressed;
    interactHeld = interactPressed;
    restartHeld = restartPressed;
    syncGamepadButtons = false;
  }

  function moveStick(event: PointerEvent) {
    const bounds = stick.getBoundingClientRect();
    const radius = bounds.width * 0.32;
    const dx = event.clientX - (bounds.left + bounds.width / 2);
    const dy = event.clientY - (bounds.top + bounds.height / 2);
    const distance = Math.hypot(dx, dy);
    const displayScale = radius / Math.max(radius, distance);
    knob.style.transform = `translate(${dx * displayScale}px, ${dy * displayScale}px)`;

    // A small dead zone prevents movement when the thumb rests near the center.
    const strength = Math.max(0, (Math.min(distance / radius, 1) - 0.14) / 0.86);
    stickX = (dx / (distance || 1)) * strength;
    stickZ = (-dy / (distance || 1)) * strength;
  }

  stick.addEventListener("pointerdown", (event) => {
    if (stickPointer !== null || event.button !== 0) return;
    event.preventDefault();
    stickPointer = event.pointerId;
    stick.setPointerCapture(event.pointerId);
    moveStick(event);
  }, { signal });
  stick.addEventListener("pointermove", (event) => {
    if (event.pointerId === stickPointer) moveStick(event);
  }, { signal });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const) {
    stick.addEventListener(type, (event) => {
      if (event.pointerId === stickPointer) releaseStick();
    }, { signal });
  }
  function bindTouchButton(button: HTMLButtonElement, request: () => void) {
    button.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      request();
    }, { signal });
    button.addEventListener("click", (event) => {
      if (event.detail === 0) request();
    }, { signal });
  }

  bindTouchButton(jump, () => { jumpRequested = true; });
  bindTouchButton(attack, () => { attackRequested = true; });
  canvas.addEventListener("pointerdown", (event) => {
    const wantsCamera = event.button === 2 || (event.pointerType === "touch" && event.clientX > window.innerWidth / 2);
    if (wantsCamera) {
      event.preventDefault();
      cameraPointer = event.pointerId;
      cameraPointerType = event.pointerType;
      cameraLastX = event.clientX;
      cameraLastY = event.clientY;
      canvas.setPointerCapture(event.pointerId);
      canvas.focus();
      return;
    }
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    event.preventDefault();
    canvas.focus();
    attackRequested = true;
  }, { signal });
  canvas.addEventListener("pointermove", (event) => {
    if (event.pointerId !== cameraPointer) return;
    cameraDeltaX += event.clientX - cameraLastX;
    cameraDeltaY += event.clientY - cameraLastY;
    cameraLastX = event.clientX;
    cameraLastY = event.clientY;
  }, { signal });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const) {
    canvas.addEventListener(type, (event) => {
      if (event.pointerId === cameraPointer) releaseCamera();
    }, { signal });
  }
  canvas.addEventListener("contextmenu", (event) => event.preventDefault(), { signal });
  interact.addEventListener("click", () => {
    interactRequested = true;
    interact.blur();
  }, { signal });
  restart.addEventListener("click", (event) => {
    restartRequested = true;
    if (event.detail > 0) restart.blur();
  }, { signal });

  window.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented
      || (event.target instanceof HTMLElement && event.target.closest("dialog"))) return;
    if (event.code in movementKeys) {
      keys.add(event.code);
      event.preventDefault();
    } else if (event.code === "Space" && !(event.target instanceof HTMLButtonElement)) {
      event.preventDefault();
      if (!event.repeat) jumpRequested = true;
    } else if (event.code === "KeyE" && !event.repeat) {
      interactRequested = true;
    } else if (event.code === "KeyR" && !event.repeat) {
      restartRequested = true;
    }
  }, { signal });
  window.addEventListener("keyup", (event) => keys.delete(event.code), { signal });
  window.addEventListener("blur", reset, { signal });
  document.addEventListener("visibilitychange", reset, { signal });

  return {
    reset,
    pollGamepad,
    movement() {
      let x = stickX + gamepadX;
      let z = stickZ + gamepadZ;
      for (const code of keys) {
        const [dx, dz] = movementKeys[code];
        x += dx;
        z += dz;
      }
      const length = Math.max(1, Math.hypot(x, z));
      return { x: x / length, z: z / length };
    },
    takeJump() {
      const requested = jumpRequested;
      jumpRequested = false;
      return requested;
    },
    takeAttack() {
      const requested = attackRequested;
      attackRequested = false;
      return requested;
    },
    takeInteract() {
      const requested = interactRequested;
      interactRequested = false;
      return requested;
    },
    takeRestart() {
      const requested = restartRequested;
      restartRequested = false;
      return requested;
    },
    cameraOrbit() {
      const orbit = { x: cameraDeltaX, y: cameraDeltaY, pointerType: cameraPointerType, gamepadX: gamepadLookX, gamepadY: gamepadLookY };
      cameraDeltaX = 0;
      cameraDeltaY = 0;
      return orbit;
    },
    dispose() {
      reset();
      listeners.abort();
    },
  };
}

export type GameInput = ReturnType<typeof createInput>;

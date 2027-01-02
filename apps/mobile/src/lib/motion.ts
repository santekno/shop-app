// The app's small animations, in one place, so they feel alike and every
// one of them honours the device's "reduce motion" setting.
//
// How Reanimated 4 keeps them smooth: a shared value lives on the UI
// thread, and a function passed to useAnimatedStyle is a worklet, compiled
// to run there too. A spring or a timing started with withSpring /
// withTiming is stepped by the UI thread's frame callback. The JS thread
// is only involved to START it (an event handler writes `value = …`), so a
// busy JS thread (a big list rendering) does not make the heart stutter.
// No setInterval, no requestAnimationFrame loop, no setState per frame.
/** A card scales to this while a finger is down on it. */
export const PRESSED_SCALE = 0.97;

// Is this a phone or tablet? One answer for the whole game, known before anything else runs. No imports, so every core file may use it.
//   ?phone=1 forces the phone version on a computer, ?phone=0 forces the computer version on a phone.
const nav = globalThis.navigator, q = globalThis.location ? new URLSearchParams(location.search) : null, agent = nav?.userAgent ?? '';
const touch = (nav?.maxTouchPoints ?? 0) > 0, media = (m) => globalThis.matchMedia?.(m).matches ?? false;
export const isApple = /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && (nav?.maxTouchPoints ?? 0) > 1); // an iPad calls itself a Mac
const handheld = touch && (/Android|Mobi/.test(agent) || isApple || (media('(pointer: coarse)') && !media('(any-pointer: fine)')));
const forced = q?.get('phone');
export const isPhone = forced === '1' ? true : forced === '0' ? false : handheld;

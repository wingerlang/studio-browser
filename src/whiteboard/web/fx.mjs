// Små effekter: toasts, konfetti, high-five, emoji-skurar och nedräkning.

const reduceMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function toast(root, text, {tone = 'info', ms = 3200} = {}) {
 let stack = root.querySelector('.toasts');
 if (!stack) {
  stack = document.createElement('div');
  stack.className = 'toasts';
  stack.setAttribute('role', 'status');
  stack.setAttribute('aria-live', 'polite');
  root.append(stack);
 }
 const el = document.createElement('div');
 el.className = `toast toast-${tone}`;
 el.textContent = text;
 stack.append(el);
 setTimeout(() => {
  el.classList.add('out');
  setTimeout(() => el.remove(), 300);
 }, ms);
}

/** Emojis som sprutar ut från en punkt (skärmkoordinater i root). */
export function burst(root, x, y, emoji = '🎉', count = 14) {
 if (reduceMotion()) count = 3;
 for (let i = 0; i < count; i++) {
  const el = document.createElement('div');
  el.className = 'burst';
  el.textContent = Array.isArray(emoji) ? emoji[i % emoji.length] : emoji;
  const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
  const dist = 50 + Math.random() * 70;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  el.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
  el.style.setProperty('--dy', `${Math.sin(angle) * dist - 30}px`);
  el.style.setProperty('--r', `${Math.random() * 120 - 60}deg`);
  root.append(el);
  setTimeout(() => el.remove(), 1100);
 }
}

export function confetti(root, count = 120) {
 if (reduceMotion()) return;
 const colors = ['#ffe066', '#ff8787', '#74c0fc', '#8ce99a', '#d0bfff', '#ffa94d'];
 const rect = root.getBoundingClientRect();
 for (let i = 0; i < count; i++) {
  const el = document.createElement('i');
  el.className = 'confetti';
  el.style.left = `${Math.random() * rect.width}px`;
  el.style.background = colors[i % colors.length];
  el.style.setProperty('--fall', `${rect.height + 40}px`);
  el.style.setProperty('--drift', `${Math.random() * 200 - 100}px`);
  el.style.setProperty('--spin', `${Math.random() * 1080 - 540}deg`);
  el.style.animationDelay = `${Math.random() * 400}ms`;
  el.style.animationDuration = `${1600 + Math.random() * 1400}ms`;
  root.append(el);
  setTimeout(() => el.remove(), 3600);
 }
}

/** Stor nedräkning mitt på skärmen: 3, 2, 1 och sedan valfri text. */
export function countdown(root, finalText = 'Avslöjat!') {
 return new Promise(resolve => {
  const el = document.createElement('div');
  el.className = 'countdown';
  root.append(el);
  const steps = reduceMotion() ? [finalText] : ['3', '2', '1', finalText];
  let i = 0;
  const next = () => {
   if (i >= steps.length) {
    el.remove();
    resolve();
    return;
   }
   el.textContent = steps[i];
   el.classList.remove('pop');
   void el.offsetWidth;
   el.classList.add('pop');
   i++;
   setTimeout(next, i === steps.length ? 900 : 650);
  };
  next();
 });
}

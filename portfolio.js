import { gestureStudy } from './gesture-study.js';

gestureStudy(document.querySelector('.gesture canvas'));
if ('WebGL2RenderingContext' in window) {
  import('./sculpture.js')
    .then(({mountSculpture}) => mountSculpture(document.querySelector('.sculpture')))
    .catch(() => {
      // The static render also serves browsers that disable WebGL.
      document.querySelector('.sculpture').classList.remove('ready');
    });
}

const projects = document.querySelector('.projects');
const choices = document.querySelectorAll('[data-layout]');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
for (const button of choices) {
  button.addEventListener('click', () => {
    if (button.getAttribute('aria-pressed') === 'true') return;
    const cards = [...projects.children];
    const before = cards.map(card => card.getBoundingClientRect());
    projects.classList.toggle('list', button.dataset.layout === 'list');
    choices.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    if (reduced.matches) return;
    cards.forEach((card,i) => {
      const after = card.getBoundingClientRect();
      const x = before[i].left - after.left;
      const y = before[i].top - after.top;
      card.animate([{transform:'translate('+x+'px,'+y+'px)',opacity:.25},{transform:'none',opacity:1}],
        {duration:400, easing:'cubic-bezier(.22,1,.36,1)'});
    });
  });
}

const mosaic = document.querySelector('.mosaic');
mosaic.addEventListener('pointermove', event => {
  if (reduced.matches || event.pointerType === 'touch') return;
  const rect = mosaic.getBoundingClientRect();
  mosaic.style.setProperty('--split', (event.clientX-rect.left)/rect.width*100 + '%');
});
mosaic.addEventListener('pointerleave', () => mosaic.style.removeProperty('--split'));

const pageTitle = document.title;
const dialogs = [...document.querySelectorAll('dialog')];
function projectFromHash(hash) {
  return dialogs.find(dialog => '#' + dialog.id === hash);
}
let trigger;
function showProject() {
  const project = projectFromHash(location.hash);
  const current = dialogs.find(dialog => dialog.open);
  // Escape can close a native dialog before the history event arrives.
  // Still restore the page title and focus when leaving a project.
  if (project && current === project) return;
  current?.close();
  document.title = project ? project.querySelector('h2').textContent + ' — Sriakshay Vaitla' : pageTitle;
  if (project) {
    trigger ??= projects.querySelector('a[href="#' + project.id + '"]');
    project.showModal();
    project.scrollTop = 0;
  } else {
    trigger?.focus({preventScroll:true});
    trigger = undefined;
  }
}

function closeProject() {
  if (history.state?.project) {
    history.back();
  } else {
    history.replaceState(null,'','#work');
    showProject();
    document.querySelector('#work').scrollIntoView();
  }
}

document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (!link || !projectFromHash(link.hash) || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (link.closest('dialog')) {
    history.replaceState(history.state,'',link.hash);
  } else {
    trigger = link;
    history.pushState({project:true},'',link.hash);
  }
  showProject();
});
for (const dialog of dialogs) {
  dialog.querySelector('header button').addEventListener('click', closeProject);
  dialog.addEventListener('cancel',event => {
    event.preventDefault();
    closeProject();
  });
  dialog.addEventListener('click',event => {
    if (event.target === dialog) closeProject();
  });
}
window.addEventListener('popstate',showProject);
window.addEventListener('hashchange',showProject);
showProject();

const compare = document.querySelector('.compare');
const split = compare.querySelector('input');
function compareImages() {
  compare.style.setProperty('--cut',split.value+'%');
  split.setAttribute('aria-valuetext',split.value+'% original, '+(100-split.value)+'% mosaic');
}
split.addEventListener('input',compareImages);
compareImages();
const zoom = document.querySelector('.zoom-controls button');
const pan = document.querySelector('.pan');
const [panX,panY] = pan.querySelectorAll('input');
zoom.addEventListener('click', () => {
  const magnified = pan.hidden;
  zoom.setAttribute('aria-pressed',String(magnified));
  zoom.textContent = magnified ? 'Zoom out' : 'Zoom 4×';
  pan.hidden = !magnified;
  compare.style.setProperty('--zoom',magnified ? 4 : 1);
});
pan.addEventListener('input', () => {
  compare.style.setProperty('--x',panX.value+'%');
  compare.style.setProperty('--y',panY.value+'%');
});

const email = document.querySelector('.email');
let dismiss;
email.querySelector('button').addEventListener('click',async () => {
  const status = email.querySelector('[role=status]');
  const address = email.querySelector('a');
  try {
    await navigator.clipboard.writeText(address.textContent);
    status.textContent = 'Email copied';
  } catch {
    const range = document.createRange();
    range.selectNodeContents(address);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    status.textContent = 'Email selected. Use Copy to save it.';
  }
  clearTimeout(dismiss);
  dismiss = setTimeout(() => {status.textContent='';},3000);
});

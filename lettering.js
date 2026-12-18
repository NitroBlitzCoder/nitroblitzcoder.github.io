// Keep the original words readable if a visitor opts out of motion.
(() => {
  const {gsap, SplitText} = window;
  if (!gsap || !SplitText) return;
  gsap.registerPlugin(SplitText);
  const motion = gsap.matchMedia();
  motion.add('(prefers-reduced-motion: no-preference)', () => {
    const listeners = new AbortController();
    const {signal} = listeners;
    const name = document.querySelector('#name');
    const split = SplitText.create('.name-line', {
      tag:'span', type:'chars', charsClass:'letter', aria:'none'
    });
    const letters = split.chars;
    let ready = false;
    gsap.from(letters, {
      opacity:0, yPercent:48, rotationX:-72, rotationZ:5, transformPerspective:560,
      duration:.78, stagger:.031, ease:'power4.out',
      onComplete:() => { ready = true; }
    });

    // One lift per glyph, weighted by distance to the pointer.
    const retire = () => {
      if (!ready) return;
      gsap.to(letters,{yPercent:0,rotationZ:0,scaleY:1,duration:.56,ease:'elastic.out(1,.57)',overwrite:'auto'});
    };
    let nextFrame;
    name.addEventListener('pointermove', event => {
      if (!ready || event.pointerType === 'touch') return;
      cancelAnimationFrame(nextFrame);
      nextFrame = requestAnimationFrame(() => {
        const weights = letters.map(char => {
          const rect = char.getBoundingClientRect();
          const x = event.clientX - (rect.left + rect.width/2);
          const y = event.clientY - (rect.top + rect.height/2);
          const w = Math.exp(-(x*x+y*y) / (rect.height*rect.height*.44));
          return {lift:w, tilt:Math.sign(x)*w};
        });
        gsap.to(letters,{
          yPercent:i => -9*weights[i].lift, scaleY:i => 1+.065*weights[i].lift,
          rotationZ:i => -3*weights[i].tilt, duration:.26, ease:'power3.out', overwrite:'auto'
        });
      });
    },{signal});
    name.addEventListener('pointerleave', () => {cancelAnimationFrame(nextFrame);retire();},{signal});

    // Roll the link labels inside their own line. The visual echo is hidden from readers.
    const labels = [];
    for (const link of document.querySelectorAll('.masthead nav a, .intro-links .filled')) {
      const text = link.firstChild;
      if (text.nodeType !== Node.TEXT_NODE) continue;
      const clip = document.createElement('span');
      clip.className = 'roll';
      const a = document.createElement('span');
      a.textContent = text.textContent.trim();
      const b = a.cloneNode(true);
      b.setAttribute('aria-hidden','true');
      clip.append(a,b);
      text.replaceWith(clip);
      labels.push([clip,text]);
    }

    const reveal = heading => {
      const words = SplitText.create(heading,{type:'words',tag:'span',aria:'auto'});
      gsap.from(words.words,{
        yPercent:40, opacity:.05, rotation:2, stagger:.065, duration:.68,
        ease:'power4.out', onComplete:() => words.revert()
      });
    };
    const observer = new IntersectionObserver(entries => {
      for (const {target,isIntersecting} of entries) {
        if (!isIntersecting) continue;
        observer.unobserve(target);
        reveal(target);
      }
    },{threshold:.25});
    document.querySelectorAll('main h2,footer h2,.profile h3').forEach(heading => observer.observe(heading));

    // Restart titles when moving between case studies, including via history.
    const cases = new MutationObserver(entries => {
      for (const {target} of entries) {
        if (!target.open) continue;
        gsap.fromTo(target.querySelector('h2'),
          {opacity:0,y:14,clipPath:'inset(0% 100% 0% -4%)'},
          {opacity:1,y:0,clipPath:'inset(-8% -4% -10% -4%)',duration:.65,ease:'power3.out',clearProps:'all',overwrite:true});
      }
    });
    for (const dialog of document.querySelectorAll('dialog')) cases.observe(dialog,{attributeFilter:['open']});
    return () => {
      observer.disconnect();
      cases.disconnect();
      listeners.abort();
      cancelAnimationFrame(nextFrame);
      gsap.killTweensOf(letters);
      split.revert();
      for (const [clip,text] of labels) clip.replaceWith(text);
    };
  });
})();

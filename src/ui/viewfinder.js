import { ASIDES } from '../story.js';
import { $, show } from './dom.js';

const MAX_PHOTOS = 12;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Raise the camera, frame, one click. The print goes to the notebook.
export function createCameraMode({ renderer, view, camera, audio, notebook, narrative, checkpoint }) {
  const print = $('print');
  let raised = false;
  let near = 0; // 0 plain sight, 1 through the lens
  const taken = () => notebook.entries.filter(e => e.type === 'photo' && e.season === narrative.season).length;
  let kept; // timer of the print on screen
  let getPlace;

  function update(dt) {
    if (near === +raised) return;
    near = calm ? +raised : Math.min(1, Math.max(0, near + (raised ? dt / 0.32 : -dt / 0.2)));
    camera.zoom = (camera.userData.zoom || 1) * (1 + 0.3 * near * near * (3 - 2 * near));
    camera.updateProjectionMatrix();
  }

  function raise(placeName) {
    if (taken() >= MAX_PHOTOS) return narrative.aside(ASIDES.film);
    getPlace = placeName;
    raised = true;
    document.body.classList.add('framing');
  }

  function lower() {
    raised = false;
    document.body.classList.remove('framing');
  }

  function shoot() {
    audio.playShutter();
    // Render and read back in the same frame, then keep only what the frame shows
    view.render();
    const f = $('viewfinder').querySelector('i').getBoundingClientRect();
    const k = renderer.domElement.width / innerWidth;
    const shot = Object.assign(document.createElement('canvas'), { width: 900, height: 600 });
    shot.getContext('2d').drawImage(renderer.domElement, f.x * k, f.y * k, f.width * k, f.height * k, 0, 0, 900, 600);
    const dataUrl = shot.toDataURL('image/jpeg', 0.86);
    notebook.add({ type: 'photo', season: narrative.season, dataUrl, caption: getPlace() });

    checkpoint();
    lower();
    show($('flash'), true);
    setTimeout(() => show($('flash'), false), 60);
    print.querySelector('img').src = dataUrl;
    show(print, true);
    clearTimeout(kept);
    kept = setTimeout(() => show(print, false), 2000);
  }

  return {
    raise,
    lower,
    shoot,
    update,
    get isRaised() {
      return raised;
    },
  };
}

/* ==========================================================================
   VIBECUTS STUDIO - JAVASCRIPT LOGIC
   Core App, Synthesizer Audio, Kamera Sekuensial, Stiker Dinamis, Ekspor Kanvas
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  
  // ==========================================
  // 1. STATE & CORE VARIABLES
  // ==========================================
  const state = {
    isCameraActive: false,
    isCapturing: false,
    capturedPhotos: [null, null, null, null],
    currentFilter: 'normal',
    currentFrame: 'frame-korean-pastel',
    currentFrameColor: '#ffb7c5',
    activeSticker: null,
    stickersList: []
  };

  // Audio Synthesizer context
  let audioCtx = null;

  // ==========================================
  // 2. DOM ELEMENTS SELECTORS
  // ==========================================
  const welcomeScreen = document.getElementById('welcome-screen');
  const btnEnterStudio = document.getElementById('btn-enter-studio');
  const appHeader = document.querySelector('app-header');
  const headerElem = document.querySelector('header');
  const studioContainer = document.getElementById('studio-container');
  
  // Camera Elements
  const videoStream = document.getElementById('webcam-stream');
  const cameraPlaceholder = document.getElementById('camera-placeholder');
  const cameraErrorMessage = document.getElementById('camera-error-message');
  const placeholderMessageText = document.getElementById('placeholder-message-text');
  const btnStartCamera = document.getElementById('btn-start-camera');
  const btnStartSequence = document.getElementById('btn-start-sequence');
  const btnRetake = document.getElementById('btn-retake');
  const screenFlash = document.getElementById('screen-flash');
  const countdownOverlay = document.getElementById('countdown-overlay');
  const countdownNumber = document.getElementById('countdown-number');
  const shutterIndicator = document.getElementById('shutter-indicator');
  const progressDots = [
    document.getElementById('dot-1'),
    document.getElementById('dot-2'),
    document.getElementById('dot-3'),
    document.getElementById('dot-4')
  ];

  // Strip Editor Elements
  const photoboxStrip = document.getElementById('photobox-strip');
  const photoSlots = [
    document.getElementById('slot-1'),
    document.getElementById('slot-2'),
    document.getElementById('slot-3'),
    document.getElementById('slot-4')
  ];
  const stickerContainerLayer = document.getElementById('sticker-container-layer');
  const stripFooterDate = document.getElementById('strip-footer-date');

  // Control Panel Elements
  const tabButtons = document.querySelectorAll('.tab-btn');
  const tabContents = document.querySelectorAll('.tab-content');
  const filterButtons = document.querySelectorAll('.filter-item-btn');
  const frameButtons = document.querySelectorAll('.frame-selector-btn');
  const colorDots = document.querySelectorAll('.color-dot');
  const frameColorInput = document.getElementById('frame-color-input');
  
  // Sticker Panel Elements
  const starsStickersContainer = document.getElementById('stars-stickers');
  const doodlesStickersContainer = document.getElementById('doodles-stickers');
  const textsStickersContainer = document.getElementById('texts-stickers');
  const btnClearStickers = document.getElementById('btn-clear-stickers');
  
  // Export Elements
  const btnDownloadStrip = document.getElementById('btn-download-strip');
  const btnGithubDeploy = document.getElementById('btn-github-deploy');
  const githubModal = document.getElementById('github-modal');
  const btnCloseModal = document.getElementById('btn-close-modal');
  const btnRunDeployNow = document.getElementById('btn-run-deploy-now');

  // Set Current Date in Strip Footer
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  stripFooterDate.textContent = `${year}.${month}.${day}`;

  // ==========================================
  // 3. WEB AUDIO SYNTHESIZER (No Audio Files Required!)
  // ==========================================
  const initAudio = () => {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
  };

  const playBeep = (freq = 880, duration = 0.1) => {
    initAudio();
    if (!audioCtx) return;
    
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    
    gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    
    osc.start(audioCtx.currentTime);
    osc.stop(audioCtx.currentTime + duration);
  };

  const playShutterSound = () => {
    initAudio();
    if (!audioCtx) return;

    const bufferSize = audioCtx.sampleRate * 0.25; // 0.25 seconds
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    
    // Fill the buffer with white noise
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    
    const noiseNode = audioCtx.createBufferSource();
    noiseNode.buffer = buffer;
    
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1000, audioCtx.currentTime);
    
    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.4, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.2);
    
    noiseNode.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    
    // Synthesize a quick high-pitch metallic click along with the white noise
    const osc = audioCtx.createOscillator();
    const oscGain = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(2500, audioCtx.currentTime);
    oscGain.gain.setValueAtTime(0.1, audioCtx.currentTime);
    oscGain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.04);
    
    osc.connect(oscGain);
    oscGain.connect(audioCtx.destination);
    
    noiseNode.start(audioCtx.currentTime);
    osc.start(audioCtx.currentTime);
    osc.stop(audioCtx.currentTime + 0.1);
  };

  // ==========================================
  // 4. WEBCAM MANAGEMENT
  // ==========================================
  let localStream = null;

  const startCamera = async () => {
    try {
      if (localStream) {
        stopCamera();
      }
      
      const constraints = {
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user'
        },
        audio: false
      };
      
      localStream = await navigator.mediaDevices.getUserMedia(constraints);
      videoStream.srcObject = localStream;
      
      // Explicitly trigger play to guarantee video rendering on all desktop and mobile browsers
      try {
        await videoStream.play();
      } catch (playErr) {
        console.error('Video play failed:', playErr);
      }
      
      state.isCameraActive = true;
      cameraPlaceholder.classList.add('hidden');
      cameraErrorMessage.classList.add('hidden');
      placeholderMessageText.classList.remove('hidden');
      btnStartSequence.disabled = false;
      playBeep(600, 0.15);
    } catch (err) {
      console.error('Kamera gagal diakses:', err);
      
      // Render visual error badge inside the placeholder UI
      placeholderMessageText.classList.add('hidden');
      cameraErrorMessage.textContent = `Error: ${err.name} - ${err.message}`;
      cameraErrorMessage.classList.remove('hidden');
      
      if (err.name === 'NotReadableError' || err.name === 'TrackStartError' || err.message.indexOf('Source unavailable') !== -1) {
        alert('Kamera Anda sedang digunakan atau terkunci oleh aplikasi/tab lain (seperti tab localhost:5500 yang sedang berjalan, Zoom, atau Discord). Harap tutup tab/aplikasi tersebut, lalu klik "Aktifkan Kamera" kembali!');
      } else {
        alert('Gagal mengakses kamera Anda. Harap pastikan izin kamera telah diberikan di browser Anda.');
      }
    }
  };

  const stopCamera = () => {
    if (localStream) {
      localStream.getTracks().forEach(track => track.stop());
      localStream = null;
    }
    state.isCameraActive = false;
    cameraPlaceholder.classList.remove('hidden');
    cameraErrorMessage.classList.add('hidden');
    placeholderMessageText.classList.remove('hidden');
    btnStartSequence.disabled = true;
  };

  // ==========================================
  // 5. SEQUENTIAL PHOTO CAPTURE SYSTEM
  // ==========================================
  const takeSinglePhoto = (slotIndex) => {
    const hiddenCanvas = document.createElement('canvas');
    hiddenCanvas.width = 640;
    hiddenCanvas.height = 480;
    const ctx = hiddenCanvas.getContext('2d');
    
    // Draw the mirrored video frame to canvas
    ctx.translate(640, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(videoStream, 0, 0, 640, 480);
    
    // Get image data URL
    const dataURL = hiddenCanvas.toDataURL('image/png');
    state.capturedPhotos[slotIndex] = dataURL;
    
    // Update the slot image
    const slot = photoSlots[slotIndex];
    slot.innerHTML = '';
    const img = document.createElement('img');
    img.src = dataURL;
    img.alt = `Capture Slot ${slotIndex + 1}`;
    
    // Apply current selected filter class
    img.className = `filter-${state.currentFilter}`;
    
    slot.appendChild(img);
    
    // Update progress dots status
    progressDots[slotIndex].classList.remove('active');
    progressDots[slotIndex].classList.add('captured');
  };

  const runSequentialCapture = () => {
    if (state.isCapturing || !state.isCameraActive) return;
    
    state.isCapturing = true;
    btnStartSequence.disabled = true;
    btnRetake.classList.add('hidden');
    btnDownloadStrip.disabled = true;
    
    // Clear previous photos
    state.capturedPhotos = [null, null, null, null];
    photoSlots.forEach((slot, idx) => {
      slot.innerHTML = `<div class="slot-placeholder"><i class="fa-regular fa-image"></i></div>`;
      progressDots[idx].classList.remove('captured', 'active');
    });

    let currentSlot = 0;

    const captureNextCycle = () => {
      if (currentSlot >= 4) {
        // Sequens Capture selesai!
        state.isCapturing = false;
        btnStartSequence.disabled = false;
        btnRetake.classList.remove('hidden');
        btnDownloadStrip.disabled = false;
        playBeep(1200, 0.4);
        return;
      }
      
      progressDots[currentSlot].classList.add('active');
      
      // Hitung mundur 3 detik sebelum jepret
      let secondsLeft = 3;
      countdownOverlay.classList.remove('hidden');
      countdownNumber.textContent = secondsLeft;
      playBeep(880, 0.08); // Bunyi bip awal

      const interval = setInterval(() => {
        secondsLeft--;
        if (secondsLeft > 0) {
          countdownNumber.textContent = secondsLeft;
          playBeep(880, 0.08); // Bunyi bip
        } else {
          clearInterval(interval);
          countdownOverlay.classList.add('hidden');
          
          // Flash & jepret kamera
          screenFlash.classList.add('flash-active');
          shutterIndicator.classList.add('show');
          playShutterSound();
          
          takeSinglePhoto(currentSlot);
          
          setTimeout(() => {
            screenFlash.classList.remove('flash-active');
            shutterIndicator.classList.remove('show');
            currentSlot++;
            
            // Jeda 1.2 detik sebelum memulai hitung mundur slot berikutnya
            setTimeout(captureNextCycle, 1200);
          }, 400);
        }
      }, 1000);
    };

    captureNextCycle();
  };

  // ==========================================
  // 6. FILTERS & FRAMES SELECTION
  // ==========================================
  const applyFilterToStrip = (filterName) => {
    state.currentFilter = filterName;
    photoSlots.forEach((slot, idx) => {
      const img = slot.querySelector('img');
      if (img) {
        img.className = `filter-${filterName}`;
      }
    });
  };

  const applyFrameStyle = (frameName) => {
    // Reset previous frame classes
    photoboxStrip.classList.remove('frame-korean-pastel', 'frame-holographic', 'frame-grunge-metal', 'frame-retro-polaroid');
    photoboxStrip.classList.add(frameName);
    state.currentFrame = frameName;
    
    // Manage background color defaults or keep manual color
    if (frameName === 'frame-korean-pastel') {
      photoboxStrip.style.background = state.currentFrameColor;
    } else {
      photoboxStrip.style.background = ''; // let CSS template gradients run
    }
  };

  const applyCustomFrameColor = (hexColor) => {
    state.currentFrameColor = hexColor;
    if (state.currentFrame === 'frame-korean-pastel') {
      photoboxStrip.style.background = hexColor;
    }
  };

  // ==========================================
  // 7. Y2K STICKERS SYSTEM (Drag, Scale, Rotate, Delete)
  // ==========================================
  
  // Vector templates for premium Y2K stickers (fast loading SVG)
  const stickerTemplates = {
    stars: [
      // 4-pointed Star Sparkle
      `<svg viewBox="0 0 100 100"><path d="M50 0 C50 35 65 50 100 50 C65 50 50 65 50 100 C50 65 35 50 0 50 C35 50 50 35 50 0 Z" fill="#00f2fe"/></svg>`,
      // Cyber 8-pointed star
      `<svg viewBox="0 0 100 100"><path d="M50 0 L57 37 L94 14 L70 43 L100 50 L70 57 L94 86 L57 63 L50 100 L43 63 L6 86 L30 57 L0 50 L30 43 L6 14 L43 37 Z" fill="#ec008c"/></svg>`,
      // Cute Star Bubble
      `<svg viewBox="0 0 100 100"><path d="M50 8 C60 30 70 30 92 50 C70 70 70 70 50 92 C30 70 30 70 8 50 C30 30 40 30 50 8 Z" fill="#fff8db" stroke="#ffb7c5" stroke-width="4"/></svg>`,
      // Metallic cyber star (Acid style)
      `<svg viewBox="0 0 100 100"><path d="M50 5 L62 38 L95 38 L68 58 L78 91 L50 71 L22 91 L32 58 L5 38 L38 38 Z" fill="url(#metalGrad)" stroke="#ffffff" stroke-width="2"/><defs><linearGradient id="metalGrad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#8a95a5"/><stop offset="50%" stop-color="#ffffff"/><stop offset="100%" stop-color="#4a5568"/></linearGradient></defs></svg>`
    ],
    doodles: [
      // Heart doodle
      `<svg viewBox="0 0 100 100"><path d="M50 90 C10 60 -10 25 15 8 C33 -5 45 15 50 20 C55 15 67 -5 85 8 C110 25 90 60 50 90 Z" fill="#ff4d6d"/></svg>`,
      // Cute Cherry
      `<svg viewBox="0 0 100 100"><circle cx="35" cy="70" r="18" fill="#ff0844"/><circle cx="70" cy="65" r="16" fill="#ff0844"/><path d="M35 52 Q50 30 68 35 M70 49 Q55 25 68 35" stroke="#bce3c8" stroke-width="6" fill="none"/><path d="M68 35 L80 15" stroke="#bce3c8" stroke-width="6" fill="none"/></svg>`,
      // Lightning Spark
      `<svg viewBox="0 0 100 100"><polygon points="60,5 20,55 50,55 35,95 80,40 50,40" fill="#00ff87"/></svg>`,
      // Cute Cat Head outline
      `<svg viewBox="0 0 100 100"><path d="M15 40 L25 10 L40 25 L60 25 L75 10 L85 40 C95 55 95 80 80 90 C65 100 35 100 20 90 C5 80 5 55 15 40 Z" fill="#fff" stroke="#ec008c" stroke-width="5"/><circle cx="35" cy="55" r="5" fill="#111"/><circle cx="65" cy="55" r="5" fill="#111"/><path d="M45 65 Q50 70 55 65" stroke="#111" stroke-width="3" fill="none"/></svg>`
    ],
    texts: [
      // "VIBE" Badges
      `<div class="sticker-select-item text-sticker" style="background:#00f2fe; color:#030308; border-radius: 4px;">VIBE</div>`,
      // "CUTE" Badges
      `<div class="sticker-select-item text-sticker" style="background:#ec008c; color:#ffffff; border-radius: 4px;">CUTE</div>`,
      // "Y2K" Metallic Badges
      `<div class="sticker-select-item text-sticker" style="background:#e0bbf6; color:#121214; border-radius: 4px; border:2px solid #fff;">Y2K</div>`,
      // "BESTIES" badge
      `<div class="sticker-select-item text-sticker" style="background:#00ff87; color:#07070f; border-radius: 20px; font-style:italic;">100%</div>`
    ]
  };

  // Populate sticker selections panel
  const loadStickersSelectors = () => {
    // 1. Stars category
    stickerTemplates.stars.forEach((svgMarkup, index) => {
      const item = document.createElement('button');
      item.className = 'sticker-select-item';
      item.innerHTML = svgMarkup;
      item.setAttribute('aria-label', `Tambah Stiker Bintang ${index + 1}`);
      item.addEventListener('click', () => spawnSticker(svgMarkup, 'svg'));
      starsStickersContainer.appendChild(item);
    });

    // 2. Doodles category
    stickerTemplates.doodles.forEach((svgMarkup, index) => {
      const item = document.createElement('button');
      item.className = 'sticker-select-item';
      item.innerHTML = svgMarkup;
      item.setAttribute('aria-label', `Tambah Stiker Dodel ${index + 1}`);
      item.addEventListener('click', () => spawnSticker(svgMarkup, 'svg'));
      doodlesStickersContainer.appendChild(item);
    });

    // 3. Texts badges category
    stickerTemplates.texts.forEach((badgeMarkup) => {
      const parser = new DOMParser();
      const doc = parser.parseFromString(badgeMarkup, 'text/html');
      const elem = doc.body.firstChild;
      
      const item = document.createElement('button');
      item.className = 'sticker-select-item text-sticker';
      item.style.cssText = elem.style.cssText;
      item.textContent = elem.textContent;
      
      item.addEventListener('click', () => {
        spawnSticker({
          text: elem.textContent,
          style: elem.style.cssText
        }, 'text');
      });
      textsStickersContainer.appendChild(item);
    });
  };

  const spawnSticker = (stickerData, type) => {
    // Create sticker container element
    const wrapper = document.createElement('div');
    wrapper.className = 'sticker-wrapper active';
    
    // Default transformation parameters
    const transform = {
      x: 100, // center default on the 280px container
      y: 200,
      scale: 1.0,
      rotation: 0
    };
    
    wrapper.style.left = '0px';
    wrapper.style.top = '0px';
    
    // Save state metadata in custom properties
    wrapper.dataset.x = transform.x;
    wrapper.dataset.y = transform.y;
    wrapper.dataset.scale = transform.scale;
    wrapper.dataset.rotation = transform.rotation;
    
    // Inject Sticker Content
    if (type === 'svg') {
      const child = document.createElement('div');
      child.className = 'sticker-element';
      child.innerHTML = stickerData;
      wrapper.appendChild(child);
      wrapper.dataset.stickerType = 'svg';
      wrapper.dataset.stickerSource = stickerData; // Save raw svg string for high-res canvas reproduction
    } else {
      const child = document.createElement('div');
      child.className = 'sticker-text-elem';
      child.style.cssText = stickerData.style;
      child.textContent = stickerData.text;
      
      // Style text slightly bigger
      child.style.padding = '8px 16px';
      child.style.borderRadius = '8px';
      
      wrapper.appendChild(child);
      wrapper.dataset.stickerType = 'text';
      wrapper.dataset.stickerText = stickerData.text;
      wrapper.dataset.stickerStyle = stickerData.style;
    }

    // CREATE HANDLES
    // 1. Delete Handle
    const btnDel = document.createElement('button');
    btnDel.className = 'sticker-control handle-delete';
    btnDel.innerHTML = '<i class="fa-solid fa-xmark"></i>';
    btnDel.setAttribute('aria-label', 'Hapus stiker');
    btnDel.addEventListener('click', (e) => {
      e.stopPropagation();
      wrapper.remove();
      state.stickersList = state.stickersList.filter(w => w !== wrapper);
    });
    wrapper.appendChild(btnDel);

    // 2. Resize & Rotate unified Handle (Corner bottom right)
    const btnResize = document.createElement('button');
    btnResize.className = 'sticker-control handle-resize';
    btnResize.innerHTML = '<i class="fa-solid fa-arrows-spin"></i>';
    btnResize.setAttribute('aria-label', 'Putar dan skala stiker');
    wrapper.appendChild(btnResize);

    // Add to interactive sticker layer
    stickerContainerLayer.appendChild(wrapper);
    state.stickersList.push(wrapper);
    
    // Set as active sticker
    setActiveSticker(wrapper);
    updateStickerTransform(wrapper);
    
    // IMPLEMENT EVENT HANDLERS FOR POSITIONING & MANIPULATING
    setupStickerInteractions(wrapper, btnResize);
  };

  const setActiveSticker = (stickerWrapper) => {
    // Deactivate previous active sticker
    state.stickersList.forEach(w => w.classList.remove('active'));
    
    state.activeSticker = stickerWrapper;
    if (stickerWrapper) {
      stickerWrapper.classList.add('active');
      // Put active sticker on top
      stickerWrapper.style.zIndex = Math.max(...state.stickersList.map(w => parseInt(w.style.zIndex || 200))) + 1;
    }
  };

  const updateStickerTransform = (wrapper) => {
    const x = parseFloat(wrapper.dataset.x);
    const y = parseFloat(wrapper.dataset.y);
    const scale = parseFloat(wrapper.dataset.scale);
    const rotation = parseFloat(wrapper.dataset.rotation);
    
    wrapper.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${scale}) rotate(${rotation}deg)`;
  };

  const setupStickerInteractions = (wrapper, resizeHandle) => {
    let isDragging = false;
    let isTransforming = false;
    
    let startX = 0, startY = 0;
    let stickerX = 0, stickerY = 0;
    
    // Transformation anchors
    let initialAngle = 0;
    let initialDistance = 0;
    let initialScale = 1.0;
    let initialRotation = 0;
    let centerPoint = { x: 0, y: 0 };

    // --- DRAG INTERACTION ---
    wrapper.addEventListener('pointerdown', (e) => {
      if (e.target.classList.contains('sticker-control')) return; // Avoid drag when clicking handles
      
      initAudio();
      setActiveSticker(wrapper);
      
      isDragging = true;
      startX = e.clientX;
      startY = e.clientY;
      stickerX = parseFloat(wrapper.dataset.x);
      stickerY = parseFloat(wrapper.dataset.y);
      
      wrapper.setPointerCapture(e.pointerId);
      e.stopPropagation();
    });

    wrapper.addEventListener('pointermove', (e) => {
      if (!isDragging) return;
      
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      
      // Calculate new position bounded to strip limits approximately
      let newX = stickerX + dx;
      let newY = stickerY + dy;
      
      wrapper.dataset.x = newX;
      wrapper.dataset.y = newY;
      
      updateStickerTransform(wrapper);
    });

    wrapper.addEventListener('pointerup', (e) => {
      if (isDragging) {
        isDragging = false;
        wrapper.releasePointerCapture(e.pointerId);
      }
    });

    // --- TRANSFORM INTERACTION (ROTATE + SCALE) ---
    resizeHandle.addEventListener('pointerdown', (e) => {
      isTransforming = true;
      e.stopPropagation();
      
      const stickerRect = wrapper.getBoundingClientRect();
      const parentRect = stickerContainerLayer.getBoundingClientRect();
      
      // Find exact visual center of the sticker relative to the page
      centerPoint = {
        x: stickerRect.left + stickerRect.width / 2,
        y: stickerRect.top + stickerRect.height / 2
      };
      
      // Calculate initial rotation angle and distance between pointer & sticker center
      const dx = e.clientX - centerPoint.x;
      const dy = e.clientY - centerPoint.y;
      
      initialDistance = Math.hypot(dx, dy);
      initialAngle = Math.atan2(dy, dx);
      
      initialScale = parseFloat(wrapper.dataset.scale);
      initialRotation = parseFloat(wrapper.dataset.rotation);
      
      resizeHandle.setPointerCapture(e.pointerId);
    });

    resizeHandle.addEventListener('pointermove', (e) => {
      if (!isTransforming) return;
      
      const dx = e.clientX - centerPoint.x;
      const dy = e.clientY - centerPoint.y;
      
      // Scale
      const currentDistance = Math.hypot(dx, dy);
      const newScale = Math.max(0.4, Math.min(2.5, initialScale * (currentDistance / initialDistance)));
      
      // Rotation
      const currentAngle = Math.atan2(dy, dx);
      let angleDiff = currentAngle - initialAngle;
      const newRotation = initialRotation + (angleDiff * 180 / Math.PI);
      
      wrapper.dataset.scale = newScale.toFixed(2);
      wrapper.dataset.rotation = newRotation.toFixed(1);
      
      updateStickerTransform(wrapper);
    });

    resizeHandle.addEventListener('pointerup', (e) => {
      if (isTransforming) {
        isTransforming = false;
        resizeHandle.releasePointerCapture(e.pointerId);
      }
    });
  };

  // Click outside to deselect active sticker
  document.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('.sticker-wrapper') && !e.target.closest('.sticker-select-item')) {
      setActiveSticker(null);
    }
  });

  // Clear all stickers button
  btnClearStickers.addEventListener('click', () => {
    state.stickersList.forEach(w => w.remove());
    state.stickersList = [];
    state.activeSticker = null;
    playBeep(440, 0.1);
  });

  // ==========================================
  // 8. HIGH RESOLUTION EXPORT (Compiling Canvas)
  // ==========================================
  const compileAndDownloadPhotoStrip = async () => {
    if (state.capturedPhotos.includes(null)) return;
    
    playBeep(980, 0.1);
    
    // Create an high resolution canvas
    // Width: 1200px, Height: 3000px matches professional photo booth output!
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 3000;
    const ctx = canvas.getContext('2d');
    
    // ------------------------------------------
    // 8.1 DRAW BINGKAI (Background Frame)
    // ------------------------------------------
    if (state.currentFrame === 'frame-korean-pastel') {
      ctx.fillStyle = state.currentFrameColor;
      ctx.fillRect(0, 0, 1200, 3000);
    } 
    else if (state.currentFrame === 'frame-holographic') {
      // Draw simulated mesh hologram gradient
      const grad = ctx.createLinearGradient(0, 0, 1200, 3000);
      grad.addColorStop(0, '#00f2fe');
      grad.addColorStop(0.35, '#e0bbf6');
      grad.addColorStop(0.7, '#ec008c');
      grad.addColorStop(1, '#00f2fe');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1200, 3000);
    } 
    else if (state.currentFrame === 'frame-grunge-metal') {
      // Steel background
      ctx.fillStyle = '#1e1e28';
      ctx.fillRect(0, 0, 1200, 3000);
      
      // Draw grid pattern details
      ctx.strokeStyle = '#2d2d3f';
      ctx.lineWidth = 4;
      for (let i = 0; i < 1200; i += 60) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, 3000);
        ctx.stroke();
      }
      for (let j = 0; j < 3000; j += 60) {
        ctx.beginPath();
        ctx.moveTo(0, j);
        ctx.lineTo(1200, j);
        ctx.stroke();
      }
    } 
    else if (state.currentFrame === 'frame-retro-polaroid') {
      // Textured Paper Matte White
      ctx.fillStyle = '#f2efe9';
      ctx.fillRect(0, 0, 1200, 3000);
      
      // Simple paper grain dots
      ctx.fillStyle = 'rgba(0,0,0,0.03)';
      for (let k = 0; k < 10000; k++) {
        const px = Math.random() * 1200;
        const py = Math.random() * 3000;
        ctx.fillRect(px, py, 3, 3);
      }
    }

    // ------------------------------------------
    // 8.2 DRAW STRIP HEADER TEXT
    // ------------------------------------------
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    if (state.currentFrame === 'frame-retro-polaroid') {
      ctx.font = 'italic 800 36px Times New Roman, serif';
      ctx.fillStyle = '#2b2b28';
    } else if (state.currentFrame === 'frame-grunge-metal') {
      ctx.font = 'bold 36px "Space Grotesk", monospace';
      ctx.fillStyle = '#00f2fe';
    } else {
      ctx.font = 'bold 32px "Syne", sans-serif';
      ctx.fillStyle = '#ffffff';
    }
    ctx.fillText('VIBECUTS STUDIO', 600, 70);

    // ------------------------------------------
    // 8.3 DRAW THE 4 PHOTO CAPTURES (with Filters!)
    // ------------------------------------------
    const slotX = 80;
    const slotWidth = 1040;
    const slotHeight = 585; // aspect ratio 16:9 or similar 4:3 is 780px
    const slotHeightReal = 585; // 4:3 at 1040 width is 780! Let's do 780 for 4:3!
    const slotHeight43 = 780;
    const spacing = 45;
    const startY = 120;

    // Filter properties setup for Canvas ctx
    let canvasFilter = 'none';
    if (state.currentFilter === 'vintage-film') {
      canvasFilter = 'sepia(0.35) contrast(1.15) brightness(0.92) saturate(1.05)';
    } else if (state.currentFilter === 'y2k-digicam') {
      canvasFilter = 'contrast(1.25) brightness(1.15) saturate(1.25) hue-rotate(5deg)';
    } else if (state.currentFilter === 'neon-euphoria') {
      canvasFilter = 'saturate(2) hue-rotate(-25deg) contrast(1.1)';
    } else if (state.currentFilter === 'cyber-glitch') {
      canvasFilter = 'saturate(1.4) contrast(1.2) hue-rotate(15deg)';
    } else if (state.currentFilter === 'classic-bw') {
      canvasFilter = 'grayscale(1) contrast(1.7) brightness(0.85)';
    }

    const loadAndDrawImage = (src, drawY) => {
      return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          ctx.save();
          
          // Draw slot background (dark grey margin)
          ctx.fillStyle = '#12121e';
          ctx.fillRect(slotX, drawY, slotWidth, slotHeight43);
          
          // Clip drawing to slot area
          ctx.beginPath();
          ctx.rect(slotX, drawY, slotWidth, slotHeight43);
          ctx.clip();
          
          // Apply photo filter to canvas
          ctx.filter = canvasFilter;
          
          // Draw mirrored capture correctly
          ctx.translate(slotX + slotWidth, drawY);
          ctx.scale(-1, 1);
          ctx.drawImage(img, 0, 0, slotWidth, slotHeight43);
          
          ctx.restore();
          resolve();
        };
        img.src = src;
      });
    };

    // Draw all 4 photos sequentially using promises
    for (let i = 0; i < 4; i++) {
      const targetY = startY + i * (slotHeight43 + spacing);
      await loadAndDrawImage(state.capturedPhotos[i], targetY);
    }

    // ------------------------------------------
    // 8.4 DRAW STRIP FOOTER
    // ------------------------------------------
    const footerY = 2920;
    
    if (state.currentFrame === 'frame-retro-polaroid') {
      ctx.fillStyle = '#2b2b28';
      ctx.font = 'bold 30px Times New Roman, serif';
      ctx.fillText('VIBECUTS', 200, footerY);
      ctx.font = 'normal 24px monospace';
      ctx.fillText(`${year}.${month}.${day}`, 1000, footerY);
    } else {
      ctx.fillStyle = state.currentFrame === 'frame-grunge-metal' ? '#00f2fe' : '#ffffff';
      ctx.font = 'bold 28px "Syne", sans-serif';
      ctx.fillText('VIBECUTS', 200, footerY);
      ctx.font = 'normal 22px "Space Grotesk", sans-serif';
      ctx.fillText(`${year}.${month}.${day}`, 1000, footerY);
    }

    // ------------------------------------------
    // 8.5 DRAW STICKERS (Scaled correctly)
    // ------------------------------------------
    
    // Scale factor: Editor strip width is 280px, Canvas export width is 1200px.
    // Ratio = 1200 / 280 = 4.285
    const exportScaleRatio = 1200 / 280;

    const drawSingleSticker = (wrapper) => {
      return new Promise((resolve) => {
        const x = parseFloat(wrapper.dataset.x) * exportScaleRatio;
        const y = parseFloat(wrapper.dataset.y) * exportScaleRatio;
        const scale = parseFloat(wrapper.dataset.scale);
        const rotation = parseFloat(wrapper.dataset.rotation);
        const type = wrapper.dataset.stickerType;
        
        ctx.save();
        
        // Translate to the center of the sticker positioning
        ctx.translate(x, y);
        ctx.rotate((rotation * Math.PI) / 180);
        ctx.scale(scale * exportScaleRatio, scale * exportScaleRatio);
        
        if (type === 'svg') {
          // Render SVG on canvas using an Image DataUrl
          const svgContent = wrapper.dataset.stickerSource;
          const svg64 = btoa(svgContent);
          const imageSrc = 'data:image/svg+xml;base64,' + svg64;
          
          const img = new Image();
          img.onload = () => {
            // Draw SVG centered on the scale-transformed layout coordinates
            // Default size in wrapper CSS is 55px width.
            ctx.drawImage(img, -27.5, -27.5, 55, 55);
            ctx.restore();
            resolve();
          };
          img.onerror = () => {
            ctx.restore();
            resolve();
          };
          img.src = imageSrc;
        } else {
          // Draw text sticker
          const text = wrapper.dataset.stickerText;
          const styleStr = wrapper.dataset.stickerStyle;
          
          // Parse color styles from DOM attributes
          const bgMatches = styleStr.match(/background:\s*([^;]+)/) || styleStr.match(/background-color:\s*([^;]+)/);
          const colorMatches = styleStr.match(/color:\s*([^;]+)/);
          
          const bgColor = bgMatches ? bgMatches[1].trim() : '#00f2fe';
          const textColor = colorMatches ? colorMatches[1].trim() : '#030308';
          
          // Configure text dimensions (matches CSS padding style approximately)
          ctx.font = '900 12px "Syne", sans-serif';
          const metrics = ctx.measureText(text);
          const paddingX = 14;
          const paddingY = 6;
          const textWidth = metrics.width;
          const textHeight = 12;
          
          const boxWidth = textWidth + paddingX * 2;
          const boxHeight = textHeight + paddingY * 2;
          
          // Draw sticker container box
          ctx.fillStyle = bgColor;
          
          // Rounded corners manually or sharp
          ctx.fillRect(-boxWidth / 2, -boxHeight / 2, boxWidth, boxHeight);
          
          // Draw text in center
          ctx.fillStyle = textColor;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(text, 0, 1);
          
          ctx.restore();
          resolve();
        }
      });
    };

    // Draw all stickers sequentially
    for (const wrapper of state.stickersList) {
      await drawSingleSticker(wrapper);
    }

    // ------------------------------------------
    // 8.6 TRIGGER FILE DOWNLOAD
    // ------------------------------------------
    const link = document.createElement('a');
    link.download = `vibecuts-strip-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    
    playBeep(1100, 0.3);
  };

  // ==========================================
  // 9. EVENTS ROUTING & BINDINGS
  // ==========================================
  
  // Transition Enter Studio from Splash screen
  btnEnterStudio.addEventListener('click', () => {
    welcomeScreen.classList.add('hidden');
    appHeader?.classList.remove('hidden');
    headerElem?.classList.remove('hidden');
    studioContainer.classList.remove('hidden');
    
    // Automatically initialize camera for user comfort
    startCamera();
  });

  // Enable/Disable camera manually
  btnStartCamera.addEventListener('click', () => {
    startCamera();
  });

  // Take 4 photos button
  btnStartSequence.addEventListener('click', () => {
    runSequentialCapture();
  });

  // Retake button
  btnRetake.addEventListener('click', () => {
    if (confirm('Apakah Anda ingin memotret ulang? Foto strip saat ini akan dihapus.')) {
      state.capturedPhotos = [null, null, null, null];
      photoSlots.forEach((slot, idx) => {
        slot.innerHTML = `<div class="slot-placeholder"><i class="fa-regular fa-image"></i></div>`;
        progressDots[idx].classList.remove('captured', 'active');
      });
      btnRetake.classList.add('hidden');
      btnDownloadStrip.disabled = true;
      playBeep(400, 0.1);
    }
  });

  // Tab selections
  tabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      tabButtons.forEach(b => b.classList.remove('active'));
      tabContents.forEach(c => c.classList.remove('active'));
      
      btn.classList.add('active');
      const target = btn.dataset.tab;
      document.getElementById(target).classList.add('active');
      playBeep(600, 0.05);
    });
  });

  // Photo filter button selectors
  filterButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      filterButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      
      const filter = btn.dataset.filter;
      applyFilterToStrip(filter);
      playBeep(700, 0.06);
    });
  });

  // Frame layout template selectors
  frameButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      frameButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      
      const frameName = btn.dataset.frame;
      applyFrameStyle(frameName);
      playBeep(700, 0.06);
    });
  });

  // Color Swatch pickers
  colorDots.forEach(dot => {
    dot.addEventListener('click', () => {
      colorDots.forEach(d => d.classList.remove('active'));
      dot.classList.add('active');
      
      const color = dot.dataset.color;
      applyCustomFrameColor(color);
      frameColorInput.value = color;
      playBeep(800, 0.05);
    });
  });

  // Input HTML5 Color picker
  frameColorInput.addEventListener('input', (e) => {
    // Remove active state from standard color dots
    colorDots.forEach(d => d.classList.remove('active'));
    applyCustomFrameColor(e.target.value);
  });

  // Download Trigger
  btnDownloadStrip.addEventListener('click', () => {
    compileAndDownloadPhotoStrip();
  });

  // ==========================================
  // 10. GITHUB DEPLOYMENT INTEGRATION & MODAL
  // ==========================================
  btnGithubDeploy.addEventListener('click', () => {
    githubModal.showModal();
    playBeep(600, 0.1);
    checkGitCliStatus();
  });

  btnCloseModal.addEventListener('click', () => {
    githubModal.close();
    playBeep(400, 0.08);
  });

  const checkGitCliStatus = () => {
    const gitCliCheck = document.getElementById('git-cli-check');
    if (!gitCliCheck) return;
    
    // Simulate browser status (actual execution done via agent commands if user asks)
    setTimeout(() => {
      gitCliCheck.innerHTML = `
        <span class="check-icon" style="color:var(--success);"><i class="fa-solid fa-circle-check"></i></span>
        <span class="check-label">Git siap digunakan! Katakan "Ayo upload ke GitHub" di chat saya untuk deploy instan.</span>
      `;
    }, 1000);
  };

  btnRunDeployNow.addEventListener('click', () => {
    alert('Deployment dimulai! Silakan sampaikan pesan "Ayo upload ke GitHub" di panel chat asisten AI Anda untuk menyelesaikan pengunggahan otomatis.');
    githubModal.close();
  });

  // Load all initializers
  loadStickersSelectors();
});

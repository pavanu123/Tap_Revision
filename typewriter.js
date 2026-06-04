/* ===================================================
   JAVA REVISION WEBSITE — TYPEWRITER SCRIPT
   Provides HTML-aware scroll-triggered typing effects
   and synthesized typing sounds using the Web Audio API.
   =================================================== */

// Sound controller & AudioContext storage
let audioCtx = null;
let soundEnabled = false;

// Upgraded Mechanical Typewriter key click synthesizer
function playClickSound(isSpace = false) {
  if (!soundEnabled) return;
  
  try {
    // 1. Initialize AudioContext if not already created
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    
    // Resume context if suspended (browser autoplay policy)
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }

    const playTime = audioCtx.currentTime;

    // 2. Plastic Key-cap Click (Bandpass-filtered Transient Noise)
    // Create a very short buffer of white noise. Length MUST be integer.
    const duration = isSpace ? 0.055 : 0.035;
    const noiseBufferSize = Math.floor(audioCtx.sampleRate * duration);
    const noiseBuffer = audioCtx.createBuffer(1, noiseBufferSize, audioCtx.sampleRate);
    const noiseData = noiseBuffer.getChannelData(0);
    for (let i = 0; i < noiseBuffer.length; i++) {
      noiseData[i] = Math.random() * 2 - 1;
    }

    const noiseSource = audioCtx.createBufferSource();
    noiseSource.buffer = noiseBuffer;

    const noiseFilter = audioCtx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    // Deeper pitch for space bar, higher sharp pitch for normal keys
    const centerFreq = isSpace ? (800 + Math.random() * 150) : (1300 + Math.random() * 250);
    noiseFilter.frequency.setValueAtTime(centerFreq, playTime);
    noiseFilter.Q.setValueAtTime(4, playTime);

    const noiseGain = audioCtx.createGain();
    const volume = isSpace ? 0.05 : 0.07;
    noiseGain.gain.setValueAtTime(volume, playTime);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, playTime + duration - 0.01);

    noiseSource.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(audioCtx.destination);

    // 3. Housing Resonance (Triangle oscillator)
    const osc = audioCtx.createOscillator();
    const oscGain = audioCtx.createGain();
    
    osc.type = 'triangle';
    const oscFreq = isSpace ? (200 + Math.random() * 40) : (320 + Math.random() * 60);
    osc.frequency.setValueAtTime(oscFreq, playTime);

    const oscVolume = isSpace ? 0.015 : 0.02;
    oscGain.gain.setValueAtTime(oscVolume, playTime);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, playTime + duration);

    const oscFilter = audioCtx.createBiquadFilter();
    oscFilter.type = 'lowpass';
    oscFilter.frequency.setValueAtTime(500, playTime);

    osc.connect(oscFilter);
    oscFilter.connect(oscGain);
    oscGain.connect(audioCtx.destination);

    // Start & stop nodes
    noiseSource.start(playTime);
    osc.start(playTime);
    
    noiseSource.stop(playTime + duration + 0.02);
    osc.stop(playTime + duration + 0.02);
  } catch (e) {
    console.error('Audio click synthesis failed:', e);
  }
}

// Synthesize a typewriter carriage return metal bell sound ("Ding!")
function playBellSound() {
  if (!soundEnabled) return;
  
  try {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }

    const playTime = audioCtx.currentTime;
    
    // Create metallic bell sound using dual high-pitched sine oscillators
    const osc1 = audioCtx.createOscillator();
    const osc2 = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(2100, playTime);
    
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(2600, playTime);
    
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1400, playTime);
    
    gainNode.gain.setValueAtTime(0.02, playTime);
    gainNode.gain.exponentialRampToValueAtTime(0.00001, playTime + 0.3);
    
    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    
    osc1.start(playTime);
    osc2.start(playTime);
    
    osc1.stop(playTime + 0.35);
    osc2.stop(playTime + 0.35);
  } catch (e) {
    console.error('Audio bell synthesis failed:', e);
  }
}

// Function to animate typing a pre code block
function animateTypewriter(preElement) {
  // Prevent duplicate typing runs unless explicitly reset
  if (preElement.classList.contains('typing-started')) return;
  preElement.classList.add('typing-started');

  const codeNode = preElement.querySelector('code') || preElement;
  
  // 1. Traverse and extract all nested text nodes
  const textNodes = [];
  function findTextNodes(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      textNodes.push(node);
    } else if (node.nodeName !== 'SPAN' || !node.classList.contains('typing-cursor')) {
      for (let i = 0; i < node.childNodes.length; i++) {
        findTextNodes(node.childNodes[i]);
      }
    }
  }
  findTextNodes(codeNode);

  // Remove existing typing cursor if any
  const oldCursor = codeNode.querySelector('.typing-cursor');
  if (oldCursor) oldCursor.remove();

  // 2. Cache original strings and empty them
  const originalTexts = textNodes.map(node => {
    const originalText = node.nodeValue;
    node.nodeValue = '';
    return originalText;
  });

  // Save reference to original strings to support clicking to skip
  preElement.dataset.originalTexts = JSON.stringify(originalTexts);

  // 3. Insert fresh typing cursor
  const cursor = document.createElement('span');
  cursor.className = 'typing-cursor';
  cursor.textContent = '▋';
  codeNode.appendChild(cursor);

  let nodeIndex = 0;
  let charIndex = 0;
  let isCancelled = false;

  // Click-to-Skip handler
  const skipHandler = () => {
    if (isCancelled) return;
    isCancelled = true;
    
    // Instantly fill text values
    for (let i = 0; i < textNodes.length; i++) {
      textNodes[i].nodeValue = originalTexts[i];
    }
    cursor.remove();
    preElement.removeEventListener('click', skipHandler);
    preElement.classList.add('typing-completed');
  };
  
  preElement.addEventListener('click', skipHandler);
  preElement.setAttribute('title', 'Click to skip typing animation');
  preElement.style.cursor = 'pointer';

  // Dynamic typing speed calculation to prevent extremely long delays
  const totalLength = originalTexts.reduce((sum, txt) => sum + txt.length, 0);
  const baseSpeed = totalLength > 1000 ? 4 : (totalLength > 500 ? 8 : 15);

  function typeNextCharacter() {
    if (isCancelled) return;

    // Check if element was reset externally (e.g. sound enabled restart)
    if (!preElement.classList.contains('typing-started')) {
      cursor.remove();
      return;
    }

    if (nodeIndex >= textNodes.length) {
      cursor.remove();
      preElement.removeEventListener('click', skipHandler);
      preElement.classList.add('typing-completed');
      return;
    }

    const node = textNodes[nodeIndex];
    const text = originalTexts[nodeIndex];

    if (charIndex < text.length) {
      const char = text[charIndex];
      node.nodeValue += char;
      
      // Synthesize key sound
      if (char === '\n') {
        playBellSound();
      } else if (char === ' ') {
        playClickSound(true); // Spacebar
      } else if (char.trim() !== '') {
        playClickSound(false); // Alpha-numeric key
      }

      charIndex++;
      const randomDelay = Math.random() * (baseSpeed * 0.8);
      setTimeout(typeNextCharacter, baseSpeed + randomDelay);
    } else {
      nodeIndex++;
      charIndex = 0;
      setTimeout(typeNextCharacter, baseSpeed);
    }
  }

  typeNextCharacter();
}

// Function to trigger typewriter restarts on visible elements
function restartVisibleAnimations() {
  const codeBlocks = document.querySelectorAll('.code-block pre');
  codeBlocks.forEach(pre => {
    // Check if element is currently inside the visible viewport
    const rect = pre.getBoundingClientRect();
    const isVisible = (
      rect.top >= 0 &&
      rect.left >= 0 &&
      rect.bottom <= (window.innerHeight || document.documentElement.clientHeight) &&
      rect.right <= (window.innerWidth || document.documentElement.clientWidth)
    );

    if (isVisible) {
      // Reset classes to trigger a fresh typewriter animate cycle
      pre.classList.remove('typing-started', 'typing-completed');
      animateTypewriter(pre);
    }
  });
}

// Initializing Scroll-triggering
document.addEventListener('DOMContentLoaded', () => {
  // Create & Insert Audio Toggle Button
  const navLinks = document.querySelector('.nav-links');
  if (navLinks) {
    const li = document.createElement('li');
    li.style.display = 'flex';
    li.style.alignItems = 'center';
    li.style.marginLeft = '10px';
    
    const toggleBtn = document.createElement('button');
    toggleBtn.className = 'sound-toggle muted';
    toggleBtn.innerHTML = '🔇 Typing Sound';
    
    toggleBtn.addEventListener('click', (e) => {
      e.preventDefault();
      
      // Initialize AudioContext under direct user gesture
      if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }
      
      soundEnabled = !soundEnabled;
      
      if (soundEnabled) {
        audioCtx.resume().then(() => {
          toggleBtn.className = 'sound-toggle';
          toggleBtn.innerHTML = '🔊 Typing Sound';
          
          // Play indicator bell sound to confirm audio is active
          playBellSound();
          
          // Re-trigger typing on any visible block so the user hears it immediately!
          restartVisibleAnimations();
        });
      } else {
        toggleBtn.className = 'sound-toggle muted';
        toggleBtn.innerHTML = '🔇 Typing Sound';
      }
    });

    li.appendChild(toggleBtn);
    navLinks.appendChild(li);
  }

  // Set up Scroll-triggering via IntersectionObserver
  const codeBlocks = document.querySelectorAll('.code-block pre');
  const observerOptions = {
    root: null,
    rootMargin: '0px 0px -10% 0px',
    threshold: 0.15
  };

  const observer = new IntersectionObserver((entries, obs) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        animateTypewriter(entry.target);
        obs.unobserve(entry.target); // Trigger only once
      }
    });
  }, observerOptions);

  codeBlocks.forEach(block => observer.observe(block));
});

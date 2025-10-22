<template>
  <div class="scanner">
    <!-- Video preview area -->
    <div class="preview">
      <!-- Live camera feed -->
      <video ref="videoRef" autoplay playsinline muted></video>
      <!-- Hidden canvas used for taking a still frame from the video -->
      <canvas ref="canvasRef" class="hidden"></canvas>
    </div>

    <!-- Camera + scan control buttons -->
    <div class="controls">
      <!-- Start camera button -->
      <button @click="startCamera" :disabled="isStarting || isStreaming">
        {{ isStarting ? 'Starting…' : (isStreaming ? 'Camera On' : 'Open Camera') }}
      </button>

      <!-- Capture single frame and try to scan QR code -->
      <button @click="captureAndScan" :disabled="!isStreaming || isCapturing">
        {{ isCapturing ? 'Scanning…' : 'Capture & Scan' }}
      </button>

      <!-- Stop and close camera stream -->
      <button @click="stopCamera" :disabled="!isStreaming">Close Camera</button>
    </div>

    <!-- Display the latest scanned QR code -->
    <div class="result" v-if="qrStore.lastScanned">
      <h3>Last scanned</h3>
      <p class="value">{{ qrStore.lastScanned }}</p>
    </div>

    <!-- Collapsible section showing all previous scans -->
    <details class="history" v-if="qrStore.history.length">
      <summary>History ({{ qrStore.history.length }})</summary>
      <ul>
        <!-- Loop through stored scan results -->
        <li v-for="(item, i) in qrStore.history" :key="i">
          <code>{{ item.text }}</code>
          <small>— {{ new Date(item.at).toLocaleString() }}</small>
        </li>
      </ul>
      <button @click="qrStore.clearHistory()">Clear history</button>
    </details>

    <!-- Show any error messages (like camera permission denied) -->
    <p v-if="error" class="err">{{ error }}</p>
  </div>
</template>

<script setup>
// ---------------------------
// Imports and setup section
// ---------------------------

// ref → for reactive variables (holds camera state, video element, etc.)
import { ref, onBeforeUnmount } from 'vue'

// jsQR → lightweight library to decode QR codes from image data
import jsQR from 'jsqr'

// useQrStore → Pinia store where we keep scan results and history
import { useQrStore } from '@/stores/qrStore'

// Create a reference to the shared QR store
const qrStore = useQrStore()

// ---------------------------
// Local state for this component
// ---------------------------

// Refs for DOM elements
const videoRef = ref(null)   // points to <video> tag
const canvasRef = ref(null)  // points to <canvas> tag

// Store the MediaStream object (camera feed)
const streamHandle = ref(null)

// Reactive flags for camera state
const isStreaming = ref(false)  // true = camera is currently running
const isStarting = ref(false)   // true = camera is in process of starting
const isCapturing = ref(false)  // true = we’re decoding a frame
const error = ref('')           // holds error message if any

// ---------------------------
// Function: start the camera
// ---------------------------
async function startCamera() {
  error.value = ''  // clear previous errors
  if (isStreaming.value || isStarting.value) return // already running

  isStarting.value = true  // show “Starting…” while loading
  try {
    // Set camera options — try to use rear (environment) camera if available
    const constraints = {
      video: {
        facingMode: { ideal: 'environment' }, // back camera on phones
        width: { ideal: 1280 },               // preferred resolution
        height: { ideal: 720 }
      },
      audio: false // we don’t need sound
    }

    // Ask browser for permission and access to the camera
    const stream = await navigator.mediaDevices.getUserMedia(constraints)

    // Save the stream so we can stop it later
    streamHandle.value = stream

    // Attach the camera stream to the <video> element so it shows the live feed
    videoRef.value.srcObject = stream

    // Wait for the video to start playing
    await videoRef.value.play()

    // Mark as active
    isStreaming.value = true
  } catch (e) {
    // Handle any errors (no permission, no camera, etc.)
    error.value = 'Could not access camera: ' + (e?.message || e)
  } finally {
    // Whether success or error, stop showing “Starting…”
    isStarting.value = false
  }
}

// ---------------------------
// Function: stop the camera
// ---------------------------
function stopCamera() {
  // If a stream exists, stop all tracks (turn off webcam)
  if (streamHandle.value) {
    streamHandle.value.getTracks().forEach(t => t.stop())
    streamHandle.value = null
  }
  isStreaming.value = false
}

// When component is closed/unmounted, make sure we stop the camera
onBeforeUnmount(stopCamera)

// ---------------------------
// Function: capture and scan
// ---------------------------
async function captureAndScan() {
  // Only proceed if camera is on and not already scanning
  if (!isStreaming.value || isCapturing.value) return

  isCapturing.value = true
  error.value = ''

  try {
    const video = videoRef.value
    const canvas = canvasRef.value

    // Get the size of the video frame
    const w = video.videoWidth
    const h = video.videoHeight

    // Video not ready yet → stop early
    if (!w || !h) {
      throw new Error('Video not ready. Try again in a second.')
    }

    // Match canvas size to the video frame
    canvas.width = w
    canvas.height = h

    // Draw one frame from the video onto the hidden canvas
    const ctx = canvas.getContext('2d')
    ctx.drawImage(video, 0, 0, w, h)

    // Extract raw pixel data from that frame
    const imgData = ctx.getImageData(0, 0, w, h)

    // Use jsQR to analyze the pixels and try to find a QR code
    const result = jsQR(imgData.data, imgData.width, imgData.height)

    // If we got a QR result, store it in Pinia
    if (result && result.data) {
      qrStore.addScan(result.data)
    } else {
      // If nothing found, show message
      error.value = 'No QR code found in this frame. Try again.'
    }
  } catch (e) {
    // Catch and show any unexpected errors
    error.value = 'Scan error: ' + (e?.message || e)
  } finally {
    // Reset scanning flag so user can click again
    isCapturing.value = false
  }
}
</script>

<style scoped>
/* Overall container styling */
.scanner {
  max-width: 720px;
  margin: 1rem auto;
  padding: 1rem;
  border-radius: 16px;
  box-shadow: 0 8px 24px rgba(0,0,0,.08);
}

/* Video preview area */
.preview {
  position: relative;
  aspect-ratio: 16/9;
  background: #111;
  border-radius: 12px;
  overflow: hidden;
}

/* Make the live video fill the box */
video {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

/* Hide canvas — we only use it for analysis */
.hidden { display: none; }

/* Button group styling */
.controls {
  display: flex;
  gap: .5rem;
  margin: .75rem 0 0;
  flex-wrap: wrap;
}

/* Buttons basic style */
button {
  padding: .6rem .9rem;
  border-radius: 10px;
  border: 1px solid #ddd;
  background: #fff;
  cursor: pointer;
}

/* Disabled buttons look faded */
button:disabled {
  opacity: .6;
  cursor: not-allowed;
}

/* Scanned result area */
.result { margin-top: 1rem; }
.value {
  padding: .6rem .8rem;
  background: #f6f6f6;
  border-radius: 8px;
  word-break: break-all;
}

/* History dropdown */
.history summary {
  cursor: pointer;
  margin-top: .75rem;
}
.history ul {
  margin: .5rem 0;
  padding-left: 1rem;
}

/* Error text */
.err {
  color: #b00020;
  margin-top: .5rem;
}
</style>

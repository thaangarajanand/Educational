const durationInput = document.getElementById('duration');
const timerElement = document.getElementById('timer');
const timerStatus = document.getElementById('timer-status');
const startButton = document.getElementById('start');
const pauseButton = document.getElementById('pause');
const resetButton = document.getElementById('reset');
const startRecordingButton = document.getElementById('start-recording');
const stopRecordingButton = document.getElementById('stop-recording');
const recordingStatus = document.getElementById('recording-status');
const downloadLink = document.getElementById('download');

let remainingSeconds = 240 * 60;
let timerId = null;
let mediaRecorder = null;
let mediaStream = null;
let recordedChunks = [];
let recordingUrl = null;

function updateTimer() {
  const hours = String(Math.floor(remainingSeconds / 3600)).padStart(2, '0');
  const minutes = String(Math.floor((remainingSeconds % 3600) / 60)).padStart(2, '0');
  const seconds = String(remainingSeconds % 60).padStart(2, '0');
  timerElement.textContent = `${hours}:${minutes}:${seconds}`;
}

function resetTimer() {
  if (timerId) clearInterval(timerId);
  timerId = null;
  const minutes = Number(durationInput.value) || 240;
  remainingSeconds = minutes * 60;
  timerStatus.textContent = 'Ready';
  updateTimer();
}

startButton.addEventListener('click', () => {
  if (timerId) return;
  timerStatus.textContent = 'Running';
  timerId = setInterval(() => {
    if (remainingSeconds <= 0) {
      clearInterval(timerId);
      timerId = null;
      timerStatus.textContent = 'Time expired';
      return;
    }
    remainingSeconds -= 1;
    updateTimer();
  }, 1000);
});

pauseButton.addEventListener('click', () => {
  if (!timerId) return;
  clearInterval(timerId);
  timerId = null;
  timerStatus.textContent = 'Paused';
});

resetButton.addEventListener('click', resetTimer);

async function startRecording() {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    recordingStatus.textContent = 'Recording is not supported in this browser';
    return;
  }

  try {
    mediaStream = await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: true,
    });
    recordedChunks = [];
    mediaRecorder = new MediaRecorder(mediaStream);
    mediaRecorder.ondataavailable = (event) => {
      if (event.data.size > 0) recordedChunks.push(event.data);
    };
    mediaRecorder.onstop = () => {
      const blob = new Blob(recordedChunks, {
        type: mediaRecorder.mimeType || 'video/webm',
      });
      if (recordingUrl) URL.revokeObjectURL(recordingUrl);
      recordingUrl = URL.createObjectURL(blob);
      downloadLink.href = recordingUrl;
      downloadLink.download = `stage2-recording-${Date.now()}.webm`;
      downloadLink.hidden = false;
      recordingStatus.textContent = 'Recording saved locally';
      mediaStream.getTracks().forEach((track) => track.stop());
    };
    mediaRecorder.start();
    recordingStatus.textContent = 'Recording';
  } catch (error) {
    recordingStatus.textContent = `Recording failed: ${error.message}`;
  }
}

stopRecordingButton.addEventListener('click', () => {
  if (mediaRecorder && mediaRecorder.state !== 'inactive') mediaRecorder.stop();
});

startRecordingButton.addEventListener('click', startRecording);

window.addEventListener('beforeunload', () => {
  if (timerId) clearInterval(timerId);
  if (mediaStream) mediaStream.getTracks().forEach((track) => track.stop());
});

resetTimer();

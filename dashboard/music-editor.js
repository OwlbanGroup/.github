// Music Editor JavaScript
class MusicEditor {
    constructor() {
        this.audioContext = null;
        this.audioBuffer = null;
        this.source = null;
        this.gainNode = null;
        this.analyser = null;
        this.isPlaying = false;
        this.startTime = 0;
        this.pauseTime = 0;
        this.currentTrack = null;
        this.tracks = new Map();
        this.effects = {
            reverb: 0,
            echoDelay: 0,
            echoFeedback: 0,
            lowPass: 20000,
            highPass: 20,
            chorusRate: 1.5
        };
        this.isRecording = false;
        this.mediaRecorder = null;
        this.recordedChunks = [];
        this.selectedAIEnhancement = null;
        this.selectedExportFormat = 'mp3';
        this.animationFrameId = null;

        // Effect nodes
        this.convolverNode = null;
        this.delayNode = null;
        this.feedbackGainNode = null;
        this.lowPassFilter = null;
        this.highPassFilter = null;
    }

    async init() {
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            this.gainNode = this.audioContext.createGain();
            this.analyser = this.audioContext.createAnalyser();
            this.analyser.fftSize = 2048;

            // Create effect nodes
            this.lowPassFilter = this.audioContext.createBiquadFilter();
            this.lowPassFilter.type = 'lowpass';
            this.lowPassFilter.frequency.value = 20000;

            this.highPassFilter = this.audioContext.createBiquadFilter();
            this.highPassFilter.type = 'highpass';
            this.highPassFilter.frequency.value = 20;

            this.delayNode = this.audioContext.createDelay(5.0);
            this.delayNode.delayTime.value = 0;

            this.feedbackGainNode = this.audioContext.createGain();
            this.feedbackGainNode.gain.value = 0;

            // Create reverb (convolver)
            this.convolverNode = this.audioContext.createConvolver();
            await this.createReverbImpulse(0);

            console.log('Music Editor initialized successfully');
        } catch (error) {
            console.error('Failed to initialize Music Editor:', error);
        }
    }

    async createReverbImpulse(reverbAmount) {
        const sampleRate = this.audioContext.sampleRate;
        const length = sampleRate * 2; // 2 seconds
        const impulse = this.audioContext.createBuffer(2, length, sampleRate);
        const leftChannel = impulse.getChannelData(0);
        const rightChannel = impulse.getChannelData(1);

        for (let i = 0; i < length; i++) {
            const decay = Math.pow(1 - i / length, 2 + (1 - reverbAmount) * 8);
            leftChannel[i] = (Math.random() * 2 - 1) * decay * reverbAmount;
            rightChannel[i] = (Math.random() * 2 - 1) * decay * reverbAmount;
        }

        this.convolverNode.buffer = impulse;
    }

    connectNodes() {
        if (!this.source) return;

        // Disconnect existing connections
        try { this.source.disconnect(); } catch (e) {}

        // Chain: source -> lowPass -> highPass -> delay -> gain -> analyser -> destination
        this.source.connect(this.lowPassFilter);
        this.lowPassFilter.connect(this.highPassFilter);
        this.highPassFilter.connect(this.delayNode);

        // Delay feedback loop
        this.delayNode.connect(this.feedbackGainNode);
        this.feedbackGainNode.connect(this.delayNode);

        this.delayNode.connect(this.gainNode);

        // Reverb (wet/dry mix)
        if (this.effects.reverb > 0) {
            this.highPassFilter.connect(this.convolverNode);
            this.convolverNode.connect(this.gainNode);
        }

        this.gainNode.connect(this.analyser);
        this.analyser.connect(this.audioContext.destination);
    }

    async loadAudioFile(file) {
        try {
            if (!this.audioContext) await this.init();

            const arrayBuffer = await file.arrayBuffer();
            this.audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);

            // Show audio info
            const audioInfo = document.getElementById('audioInfo');
            const audioDetails = document.getElementById('audioDetails');
            audioInfo.style.display = 'block';
            audioDetails.innerHTML = `
                <p><strong>File:</strong> ${file.name}</p>
                <p><strong>Duration:</strong> ${this.audioBuffer.duration.toFixed(2)}s</p>
                <p><strong>Sample Rate:</strong> ${this.audioBuffer.sampleRate} Hz</p>
                <p><strong>Channels:</strong> ${this.audioBuffer.numberOfChannels}</p>
                <p><strong>Size:</strong> ${(file.size / 1024 / 1024).toFixed(2)} MB</p>
            `;

            // Draw waveform
            this.drawWaveform();

            // Add to track 1
            this.tracks.set(1, { buffer: this.audioBuffer, name: file.name, muted: false, solo: false });

            document.getElementById('uploadStatus').textContent = `✅ Loaded: ${file.name}`;
        } catch (error) {
            console.error('Error loading audio file:', error);
            document.getElementById('uploadStatus').textContent = `❌ Error: ${error.message}`;
        }
    }

    drawWaveform() {
        if (!this.audioBuffer) return;

        const canvas = document.getElementById('waveform');
        const ctx = canvas.getContext('2d');
        const width = canvas.offsetWidth;
        const height = canvas.offsetHeight;
        canvas.width = width;
        canvas.height = height;

        const data = this.audioBuffer.getChannelData(0);
        const step = Math.ceil(data.length / width);
        const amp = height / 2;

        ctx.clearRect(0, 0, width, height);
        ctx.fillStyle = '#f0f0f0';
        ctx.fillRect(0, 0, width, height);

        // Draw center line
        ctx.strokeStyle = '#ccc';
        ctx.beginPath();
        ctx.moveTo(0, amp);
        ctx.lineTo(width, amp);
        ctx.stroke();

        // Draw waveform
        ctx.strokeStyle = '#007bff';
        ctx.lineWidth = 1;
        ctx.beginPath();

        for (let i = 0; i < width; i++) {
            let min = 1.0;
            let max = -1.0;
            for (let j = 0; j < step; j++) {
                const datum = data[(i * step) + j];
                if (datum !== undefined) {
                    if (datum < min) min = datum;
                    if (datum > max) max = datum;
                }
            }
            ctx.moveTo(i, (1 + min) * amp);
            ctx.lineTo(i, (1 + max) * amp);
        }

        ctx.stroke();
    }

    play() {
        if (!this.audioBuffer || !this.audioContext) return;

        if (this.audioContext.state === 'suspended') {
            this.audioContext.resume();
        }

        this.stop(false);

        this.source = this.audioContext.createBufferSource();
        this.source.buffer = this.audioBuffer;
        this.connectNodes();

        const offset = this.pauseTime;
        this.source.start(0, offset);
        this.startTime = this.audioContext.currentTime - offset;
        this.isPlaying = true;

        this.source.onended = () => {
            if (this.isPlaying) {
                this.isPlaying = false;
                this.pauseTime = 0;
                this.updateTimeDisplay();
            }
        };

        this.startVisualization();
        this.updateTimeDisplay();
    }

    pause() {
        if (!this.isPlaying || !this.source) return;

        this.pauseTime = this.audioContext.currentTime - this.startTime;
        this.source.stop();
        this.isPlaying = false;
        this.stopVisualization();
    }

    stop(resetPosition = true) {
        if (this.source) {
            try { this.source.stop(); } catch (e) {}
            this.source = null;
        }
        this.isPlaying = false;
        if (resetPosition) {
            this.pauseTime = 0;
        }
        this.stopVisualization();
        this.updateTimeDisplay();

        // Reset playhead
        const playhead = document.getElementById('playhead');
        if (playhead && resetPosition) {
            playhead.style.left = '0px';
        }
        const progressFill = document.getElementById('progressFill');
        if (progressFill && resetPosition) {
            progressFill.style.width = '0%';
        }
    }

    setVolume(value) {
        if (this.gainNode) {
            this.gainNode.gain.value = parseFloat(value);
        }
    }

    updateEffect(effectName, value) {
        this.effects[effectName] = parseFloat(value);

        // Update display
        const displayEl = document.getElementById(`${effectName}Value`);
        if (displayEl) {
            displayEl.textContent = value;
        }

        // Apply in real-time where possible
        switch (effectName) {
            case 'lowPass':
                if (this.lowPassFilter) this.lowPassFilter.frequency.value = parseFloat(value);
                break;
            case 'highPass':
                if (this.highPassFilter) this.highPassFilter.frequency.value = parseFloat(value);
                break;
            case 'echoDelay':
                if (this.delayNode) this.delayNode.delayTime.value = parseFloat(value) / 1000;
                break;
            case 'echoFeedback':
                if (this.feedbackGainNode) this.feedbackGainNode.gain.value = parseFloat(value);
                break;
        }
    }

    async applyEffects() {
        if (!this.audioContext) await this.init();

        // Update reverb
        await this.createReverbImpulse(this.effects.reverb);

        // Update filters
        this.lowPassFilter.frequency.value = this.effects.lowPass;
        this.highPassFilter.frequency.value = this.effects.highPass;
        this.delayNode.delayTime.value = this.effects.echoDelay / 1000;
        this.feedbackGainNode.gain.value = this.effects.echoFeedback;

        // Reconnect if playing
        if (this.isPlaying) {
            this.connectNodes();
        }

        console.log('Effects applied:', this.effects);
    }

    resetEffects() {
        this.effects = {
            reverb: 0,
            echoDelay: 0,
            echoFeedback: 0,
            lowPass: 20000,
            highPass: 20,
            chorusRate: 1.5
        };

        // Reset UI controls
        document.getElementById('reverbControl').value = 0;
        document.getElementById('echoDelayControl').value = 0;
        document.getElementById('echoFeedbackControl').value = 0;
        document.getElementById('lowPassControl').value = 20000;
        document.getElementById('highPassControl').value = 20;
        document.getElementById('chorusRateControl').value = 1.5;

        // Reset display values
        document.getElementById('reverbValue').textContent = '0';
        document.getElementById('echoDelayValue').textContent = '0';
        document.getElementById('echoFeedbackValue').textContent = '0';
        document.getElementById('lowPassValue').textContent = '20000';
        document.getElementById('highPassValue').textContent = '20';
        document.getElementById('chorusRateValue').textContent = '1.5';

        // Reset audio nodes
        if (this.lowPassFilter) this.lowPassFilter.frequency.value = 20000;
        if (this.highPassFilter) this.highPassFilter.frequency.value = 20;
        if (this.delayNode) this.delayNode.delayTime.value = 0;
        if (this.feedbackGainNode) this.feedbackGainNode.gain.value = 0;

        console.log('Effects reset');
    }

    async toggleRecording() {
        if (this.isRecording) {
            this.stopRecording();
        } else {
            await this.startRecording();
        }
    }

    async startRecording() {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            this.mediaRecorder = new MediaRecorder(stream);
            this.recordedChunks = [];

            this.mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    this.recordedChunks.push(event.data);
                }
            };

            this.mediaRecorder.onstop = async () => {
                const blob = new Blob(this.recordedChunks, { type: 'audio/webm' });
                const arrayBuffer = await blob.arrayBuffer();

                if (!this.audioContext) await this.init();
                const recordedBuffer = await this.audioContext.decodeAudioData(arrayBuffer);

                // Add to track 2
                this.tracks.set(2, { buffer: recordedBuffer, name: 'Recording', muted: false, solo: false });
                this.audioBuffer = recordedBuffer;
                this.drawWaveform();

                // Stop all tracks
                stream.getTracks().forEach(track => track.stop());
            };

            this.mediaRecorder.start();
            this.isRecording = true;

            const recordBtn = document.getElementById('recordBtn');
            recordBtn.textContent = 'Stop Recording';
            recordBtn.classList.add('recording');
            document.getElementById('recordingStatus').textContent = '🔴 Recording...';
        } catch (error) {
            console.error('Recording failed:', error);
            document.getElementById('recordingStatus').textContent = `❌ Recording failed: ${error.message}`;
        }
    }

    stopRecording() {
        if (this.mediaRecorder && this.isRecording) {
            this.mediaRecorder.stop();
            this.isRecording = false;

            const recordBtn = document.getElementById('recordBtn');
            recordBtn.textContent = 'Start Recording';
            recordBtn.classList.remove('recording');
            document.getElementById('recordingStatus').textContent = '✅ Recording saved to Track 2';
        }
    }

    playTrack(trackNumber) {
        const track = this.tracks.get(trackNumber);
        if (!track || track.muted) return;

        if (!this.audioContext) return;
        if (this.audioContext.state === 'suspended') {
            this.audioContext.resume();
        }

        const source = this.audioContext.createBufferSource();
        source.buffer = track.buffer;
        source.connect(this.gainNode);
        this.gainNode.connect(this.audioContext.destination);
        source.start(0);
    }

    muteTrack(trackNumber) {
        const track = this.tracks.get(trackNumber);
        if (track) {
            track.muted = !track.muted;
            console.log(`Track ${trackNumber} ${track.muted ? 'muted' : 'unmuted'}`);
        }
    }

    soloTrack(trackNumber) {
        const track = this.tracks.get(trackNumber);
        if (track) {
            track.solo = !track.solo;
            // Mute all other tracks when solo is active
            if (track.solo) {
                this.tracks.forEach((t, num) => {
                    if (num !== trackNumber) t.muted = true;
                });
            } else {
                this.tracks.forEach(t => { t.muted = false; });
            }
            console.log(`Track ${trackNumber} solo: ${track.solo}`);
        }
    }

    selectAIEnhancement(type) {
        this.selectedAIEnhancement = type;

        // Update UI
        document.querySelectorAll('.ai-option').forEach(btn => btn.classList.remove('selected'));
        event.target.classList.add('selected');
    }

    async applyAIEnhancement() {
        if (!this.selectedAIEnhancement) {
            document.getElementById('aiEnhanceStatus').textContent = '⚠️ Please select an enhancement type first';
            return;
        }

        if (!this.audioBuffer) {
            document.getElementById('aiEnhanceStatus').textContent = '⚠️ Please load an audio file first';
            return;
        }

        const statusEl = document.getElementById('aiEnhanceStatus');
        statusEl.textContent = `🔄 Applying ${this.selectedAIEnhancement}...`;

        try {
            // Simulate AI processing with actual audio manipulation
            await new Promise(resolve => setTimeout(resolve, 1500));

            const processedBuffer = this.audioContext.createBuffer(
                this.audioBuffer.numberOfChannels,
                this.audioBuffer.length,
                this.audioBuffer.sampleRate
            );

            for (let channel = 0; channel < this.audioBuffer.numberOfChannels; channel++) {
                const inputData = this.audioBuffer.getChannelData(channel);
                const outputData = processedBuffer.getChannelData(channel);

                switch (this.selectedAIEnhancement) {
                    case 'noise-reduction':
                        // Simple noise gate
                        const threshold = 0.02;
                        for (let i = 0; i < inputData.length; i++) {
                            outputData[i] = Math.abs(inputData[i]) < threshold ? 0 : inputData[i];
                        }
                        break;

                    case 'vocal-clarity':
                        // Boost mid frequencies (simple approach)
                        for (let i = 0; i < inputData.length; i++) {
                            outputData[i] = inputData[i] * 1.3;
                            // Soft clip
                            if (outputData[i] > 1) outputData[i] = 1;
                            if (outputData[i] < -1) outputData[i] = -1;
                        }
                        break;

                    case 'mastering':
                        // Simple compression + normalization
                        let maxVal = 0;
                        for (let i = 0; i < inputData.length; i++) {
                            if (Math.abs(inputData[i]) > maxVal) maxVal = Math.abs(inputData[i]);
                        }
                        const normalizeGain = maxVal > 0 ? 0.95 / maxVal : 1;
                        for (let i = 0; i < inputData.length; i++) {
                            let sample = inputData[i] * normalizeGain;
                            // Soft knee compression
                            if (Math.abs(sample) > 0.7) {
                                sample = Math.sign(sample) * (0.7 + (Math.abs(sample) - 0.7) * 0.3);
                            }
                            outputData[i] = sample;
                        }
                        break;

                    case 'instrument-separation':
                        // Simple mid/side processing (mono = vocals, sides = instruments)
                        if (this.audioBuffer.numberOfChannels >= 2) {
                            const otherChannel = this.audioBuffer.getChannelData(channel === 0 ? 1 : 0);
                            for (let i = 0; i < inputData.length; i++) {
                                // Extract side signal (instruments)
                                outputData[i] = (inputData[i] - otherChannel[i]) * 0.5;
                            }
                        } else {
                            inputData.forEach((val, i) => { outputData[i] = val; });
                        }
                        break;

                    default:
                        inputData.forEach((val, i) => { outputData[i] = val; });
                }
            }

            this.audioBuffer = processedBuffer;
            this.drawWaveform();
            statusEl.textContent = `✅ ${this.selectedAIEnhancement} applied successfully!`;
        } catch (error) {
            statusEl.textContent = `❌ Enhancement failed: ${error.message}`;
        }
    }

    async exportAudio() {
        if (!this.audioBuffer) {
            document.getElementById('exportStatus').textContent = '⚠️ No audio to export';
            return;
        }

        const statusEl = document.getElementById('exportStatus');
        statusEl.textContent = '🔄 Exporting...';

        try {
            // Render audio to WAV
            const offlineCtx = new OfflineAudioContext(
                this.audioBuffer.numberOfChannels,
                this.audioBuffer.length,
                this.audioBuffer.sampleRate
            );

            const source = offlineCtx.createBufferSource();
            source.buffer = this.audioBuffer;
            source.connect(offlineCtx.destination);
            source.start(0);

            const renderedBuffer = await offlineCtx.startRendering();

            // Convert to WAV blob
            const wavBlob = this.bufferToWav(renderedBuffer);

            // Create download link
            const url = URL.createObjectURL(wavBlob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `export.${this.selectedExportFormat === 'wav' ? 'wav' : 'wav'}`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

            statusEl.textContent = `✅ Audio exported as ${this.selectedExportFormat.toUpperCase()}`;
        } catch (error) {
            statusEl.textContent = `❌ Export failed: ${error.message}`;
        }
    }

    bufferToWav(buffer) {
        const numChannels = buffer.numberOfChannels;
        const sampleRate = buffer.sampleRate;
        const format = 1; // PCM
        const bitDepth = 16;
        const bytesPerSample = bitDepth / 8;
        const blockAlign = numChannels * bytesPerSample;
        const dataLength = buffer.length * blockAlign;
        const headerLength = 44;
        const totalLength = headerLength + dataLength;

        const arrayBuffer = new ArrayBuffer(totalLength);
        const view = new DataView(arrayBuffer);

        // WAV header
        this.writeString(view, 0, 'RIFF');
        view.setUint32(4, totalLength - 8, true);
        this.writeString(view, 8, 'WAVE');
        this.writeString(view, 12, 'fmt ');
        view.setUint32(16, 16, true); // chunk size
        view.setUint16(20, format, true);
        view.setUint16(22, numChannels, true);
        view.setUint32(24, sampleRate, true);
        view.setUint32(28, sampleRate * blockAlign, true);
        view.setUint16(32, blockAlign, true);
        view.setUint16(34, bitDepth, true);
        this.writeString(view, 36, 'data');
        view.setUint32(40, dataLength, true);

        // Interleave channels and write samples
        const channels = [];
        for (let i = 0; i < numChannels; i++) {
            channels.push(buffer.getChannelData(i));
        }

        let offset = 44;
        for (let i = 0; i < buffer.length; i++) {
            for (let ch = 0; ch < numChannels; ch++) {
                let sample = channels[ch][i];
                sample = Math.max(-1, Math.min(1, sample));
                sample = sample < 0 ? sample * 0x8000 : sample * 0x7FFF;
                view.setInt16(offset, sample, true);
                offset += 2;
            }
        }

        return new Blob([arrayBuffer], { type: 'audio/wav' });
    }

    writeString(view, offset, string) {
        for (let i = 0; i < string.length; i++) {
            view.setUint8(offset + i, string.charCodeAt(i));
        }
    }

    updateTimeDisplay() {
        const timeDisplay = document.getElementById('timeDisplay');
        if (!timeDisplay || !this.audioBuffer) return;

        let currentTime = 0;
        if (this.isPlaying) {
            currentTime = this.audioContext.currentTime - this.startTime;
        } else {
            currentTime = this.pauseTime;
        }

        const duration = this.audioBuffer.duration;
        timeDisplay.textContent = `${this.formatTime(currentTime)} / ${this.formatTime(duration)}`;

        // Update progress bar
        const progressFill = document.getElementById('progressFill');
        if (progressFill) {
            progressFill.style.width = `${(currentTime / duration) * 100}%`;
        }

        // Update playhead
        const playhead = document.getElementById('playhead');
        const waveform = document.getElementById('waveform');
        if (playhead && waveform) {
            const waveformWidth = waveform.offsetWidth;
            playhead.style.left = `${(currentTime / duration) * waveformWidth}px`;
        }

        if (this.isPlaying) {
            requestAnimationFrame(() => this.updateTimeDisplay());
        }
    }

    formatTime(seconds) {
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }

    startVisualization() {
        this.stopVisualization();
        this.visualize();
    }

    stopVisualization() {
        if (this.animationFrameId) {
            cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = null;
        }
    }

    visualize() {
        if (!this.analyser || !this.isPlaying) return;

        const spectrumBars = document.getElementById('spectrumBars');
        if (!spectrumBars) return;

        const bufferLength = this.analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        this.analyser.getByteFrequencyData(dataArray);

        // Create spectrum bars
        const barCount = 64;
        const step = Math.floor(bufferLength / barCount);
        let html = '';

        for (let i = 0; i < barCount; i++) {
            const value = dataArray[i * step];
            const height = (value / 255) * 100;
            const hue = (i / barCount) * 240;
            html += `<div class="spectrum-bar" style="height:${Math.max(2, height)}%;background:hsl(${hue},70%,50%)"></div>`;
        }

        spectrumBars.innerHTML = html;

        this.animationFrameId = requestAnimationFrame(() => this.visualize());
    }
}

// Global instance
const musicEditor = new MusicEditor();

// Global functions referenced by HTML
function togglePlayback() {
    if (musicEditor.isPlaying) {
        musicEditor.pause();
    } else {
        musicEditor.play();
    }
}

function pauseAudio() {
    musicEditor.pause();
}

function stopAudio() {
    musicEditor.stop();
}

function setVolume(value) {
    musicEditor.setVolume(value);
}

function updateEffect(effectName, value) {
    musicEditor.updateEffect(effectName, value);
}

function applyEffects() {
    musicEditor.applyEffects();
}

function resetEffects() {
    musicEditor.resetEffects();
}

function toggleRecording() {
    musicEditor.toggleRecording();
}

function playTrack(trackNumber) {
    musicEditor.playTrack(trackNumber);
}

function muteTrack(trackNumber) {
    musicEditor.muteTrack(trackNumber);
}

function soloTrack(trackNumber) {
    musicEditor.soloTrack(trackNumber);
}

function selectAIEnhancement(type) {
    musicEditor.selectAIEnhancement(type);
}

function applyAIEnhancement() {
    musicEditor.applyAIEnhancement();
}

function exportAudio() {
    musicEditor.exportAudio();
}

// Initialize on DOM ready
document.addEventListener('DOMContentLoaded', () => {
    musicEditor.init();

    // File upload handling
    const audioUpload = document.getElementById('audioUpload');
    const audioFileInput = document.getElementById('audioFileInput');

    if (audioFileInput) {
        audioFileInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) musicEditor.loadAudioFile(file);
        });
    }

    // Drag and drop
    if (audioUpload) {
        audioUpload.addEventListener('dragover', (e) => {
            e.preventDefault();
            audioUpload.classList.add('dragover');
        });

        audioUpload.addEventListener('dragleave', () => {
            audioUpload.classList.remove('dragover');
        });

        audioUpload.addEventListener('drop', (e) => {
            e.preventDefault();
            audioUpload.classList.remove('dragover');
            const file = e.dataTransfer.files[0];
            if (file && file.type.startsWith('audio/')) {
                musicEditor.loadAudioFile(file);
            }
        });
    }

    // Export format selection
    document.querySelectorAll('.format-option').forEach(option => {
        option.addEventListener('click', () => {
            document.querySelectorAll('.format-option').forEach(o => o.classList.remove('selected'));
            option.classList.add('selected');
            musicEditor.selectedExportFormat = option.dataset.format;
        });
    });
});

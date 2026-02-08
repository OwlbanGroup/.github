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
            reverb: null,
            echo: null,
            lowpass: null,
            highpass: null,
            chorus: null
        };
        this.recorder = null;
        this.recordedChunks = [];
        this.isRecording = false;
        this.animationFrameId = null;

        this.init();
    }

    async init() {
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            this.gainNode = this.audioContext.createGain();
            this.analyser = this.audioContext.createAnalyser();
            this.analyser.fftSize = 2048;

            this.gainNode.connect(this.analyser);
            this.analyser.connect(this.audioContext.destination);

            this.initEffects();
            this.initUI();
            this.initDragDrop();
            console.log('Music Editor initialized');
        } catch (error) {
            console.error('Failed to initialize Music Editor:', error);
        }
    }

    initEffects() {
        // Reverb (convolver)
        this.effects.reverb = this.audioContext.createConvolver();
        this.generateReverbImpulse(2, 2);

        // Echo (delay)
        this.effects.echo = this.audioContext.createDelay(5.0);
        this.effects.echo.delayTime.value = 0.3;
        this.effects.echoFeedback = this.audioContext.createGain();
        this.effects.echoFeedback.gain.value = 0.4;
        this.effects.echo.connect(this.effects.echoFeedback);
        this.effects.echoFeedback.connect(this.effects.echo);

        // Low-pass filter
        this.effects.lowpass = this.audioContext.createBiquadFilter();
        this.effects.lowpass.type = 'lowpass';
        this.effects.lowpass.frequency.value = 20000;

        // High-pass filter
        this.effects.highpass = this.audioContext.createBiquadFilter();
        this.effects.highpass.type = 'highpass';
        this.effects.highpass.frequency.value = 0;

        // Chorus (modulated delay)
        this.effects.chorus = this.audioContext.createDelay(0.05);
        this.effects.chorus.delayTime.value = 0.02;
        this.effects.chorusLFO = this.audioContext.createOscillator();
        this.effects.chorusLFO.frequency.value = 1.5;
        this.effects.chorusDepth = this.audioContext.createGain();
        this.effects.chorusDepth.gain.value = 0.002;
        this.effects.chorusLFO.connect(this.effects.chorusDepth);
        this.effects.chorusDepth.connect(this.effects.chorus.delayTime);
        this.effects.chorusLFO.start();
    }

    generateReverbImpulse(duration, decay) {
        const sampleRate = this.audioContext.sampleRate;
        const length = sampleRate * duration;
        const impulse = this.audioContext.createBuffer(2, length, sampleRate);

        for (let channel = 0; channel < 2; channel++) {
            const channelData = impulse.getChannelData(channel);
            for (let i = 0; i < length; i++) {
                channelData[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
            }
        }

        this.effects.reverb.buffer = impulse;
    }

    initUI() {
        // File upload
        const fileInput = document.getElementById('audio-file-input');
        if (fileInput) {
            fileInput.addEventListener('change', (e) => this.loadAudioFile(e.target.files[0]));
        }

        // Playback controls
        const playBtn = document.getElementById('play-btn');
        const pauseBtn = document.getElementById('pause-btn');
        const stopBtn = document.getElementById('stop-btn');
        const volumeSlider = document.getElementById('volume-slider');

        if (playBtn) playBtn.addEventListener('click', () => this.play());
        if (pauseBtn) pauseBtn.addEventListener('click', () => this.pause());
        if (stopBtn) stopBtn.addEventListener('click', () => this.stop());
        if (volumeSlider) {
            volumeSlider.addEventListener('input', (e) => {
                this.setVolume(parseFloat(e.target.value));
            });
        }

        // Effect controls
        this.bindEffectControl('reverb-mix', (val) => this.setReverbMix(val));
        this.bindEffectControl('echo-delay', (val) => this.setEchoDelay(val));
        this.bindEffectControl('echo-feedback', (val) => this.setEchoFeedback(val));
        this.bindEffectControl('lowpass-freq', (val) => this.setLowpassFrequency(val));
        this.bindEffectControl('highpass-freq', (val) => this.setHighpassFrequency(val));
        this.bindEffectControl('chorus-rate', (val) => this.setChorusRate(val));

        // Record controls
        const recordBtn = document.getElementById('record-btn');
        const stopRecordBtn = document.getElementById('stop-record-btn');
        if (recordBtn) recordBtn.addEventListener('click', () => this.startRecording());
        if (stopRecordBtn) stopRecordBtn.addEventListener('click', () => this.stopRecording());

        // Export controls
        const exportBtn = document.getElementById('export-btn');
        if (exportBtn) exportBtn.addEventListener('click', () => this.exportAudio());

        // Track controls
        this.initTrackControls();
    }

    bindEffectControl(elementId, callback) {
        const el = document.getElementById(elementId);
        if (el) {
            el.addEventListener('input', (e) => callback(parseFloat(e.target.value)));
        }
    }

    initDragDrop() {
        const dropZone = document.getElementById('drop-zone');
        if (!dropZone) return;

        dropZone.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropZone.classList.add('drag-over');
        });

        dropZone.addEventListener('dragleave', () => {
            dropZone.classList.remove('drag-over');
        });

        dropZone.addEventListener('drop', (e) => {
            e.preventDefault();
            dropZone.classList.remove('drag-over');
            const file = e.dataTransfer.files[0];
            if (file && file.type.startsWith('audio/')) {
                this.loadAudioFile(file);
            }
        });
    }

    initTrackControls() {
        const trackElements = document.querySelectorAll('.track-control');
        trackElements.forEach((el, index) => {
            const trackId = `track-${index + 1}`;
            this.tracks.set(trackId, {
                id: trackId,
                buffer: null,
                source: null,
                gainNode: this.audioContext.createGain(),
                muted: false,
                solo: false
            });

            const playBtn = el.querySelector('.track-play');
            const muteBtn = el.querySelector('.track-mute');
            const soloBtn = el.querySelector('.track-solo');

            if (playBtn) playBtn.addEventListener('click', () => this.playTrack(trackId));
            if (muteBtn) muteBtn.addEventListener('click', () => this.toggleMuteTrack(trackId));
            if (soloBtn) soloBtn.addEventListener('click', () => this.toggleSoloTrack(trackId));
        });
    }

    async loadAudioFile(file) {
        if (!file) return;

        try {
            const arrayBuffer = await file.arrayBuffer();
            this.audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);

            const fileNameEl = document.getElementById('file-name');
            if (fileNameEl) fileNameEl.textContent = file.name;

            const durationEl = document.getElementById('audio-duration');
            if (durationEl) durationEl.textContent = this.formatTime(this.audioBuffer.duration);

            this.drawWaveform();
            console.log(`Loaded audio: ${file.name} (${this.formatTime(this.audioBuffer.duration)})`);
        } catch (error) {
            console.error('Failed to load audio file:', error);
        }
    }

    play() {
        if (!this.audioBuffer || this.isPlaying) return;

        if (this.audioContext.state === 'suspended') {
            this.audioContext.resume();
        }

        this.source = this.audioContext.createBufferSource();
        this.source.buffer = this.audioBuffer;

        // Build effect chain
        this.connectEffectChain(this.source);

        const offset = this.pauseTime;
        this.source.start(0, offset);
        this.startTime = this.audioContext.currentTime - offset;
        this.isPlaying = true;

        this.source.onended = () => {
            if (this.isPlaying) {
                this.isPlaying = false;
                this.pauseTime = 0;
                this.updatePlaybackUI(false);
            }
        };

        this.updatePlaybackUI(true);
        this.startVisualization();
    }

    pause() {
        if (!this.isPlaying) return;

        this.pauseTime = this.audioContext.currentTime - this.startTime;
        this.source.stop();
        this.isPlaying = false;
        this.updatePlaybackUI(false);
        this.stopVisualization();
    }

    stop() {
        if (this.source) {
            try { this.source.stop(); } catch (e) { /* already stopped */ }
        }
        this.isPlaying = false;
        this.pauseTime = 0;
        this.updatePlaybackUI(false);
        this.stopVisualization();

        const playheadEl = document.getElementById('playhead');
        if (playheadEl) playheadEl.style.left = '0%';
    }

    connectEffectChain(source) {
        let lastNode = source;

        // Low-pass filter
        lastNode.connect(this.effects.lowpass);
        lastNode = this.effects.lowpass;

        // High-pass filter
        lastNode.connect(this.effects.highpass);
        lastNode = this.effects.highpass;

        // Connect to gain node (volume)
        lastNode.connect(this.gainNode);
    }

    setVolume(value) {
        if (this.gainNode) {
            this.gainNode.gain.setValueAtTime(value, this.audioContext.currentTime);
        }
    }

    setReverbMix(value) {
        this.generateReverbImpulse(value * 3 + 0.5, value * 3 + 1);
    }

    setEchoDelay(value) {
        if (this.effects.echo) {
            this.effects.echo.delayTime.setValueAtTime(value, this.audioContext.currentTime);
        }
    }

    setEchoFeedback(value) {
        if (this.effects.echoFeedback) {
            this.effects.echoFeedback.gain.setValueAtTime(value, this.audioContext.currentTime);
        }
    }

    setLowpassFrequency(value) {
        if (this.effects.lowpass) {
            this.effects.lowpass.frequency.setValueAtTime(value, this.audioContext.currentTime);
        }
    }

    setHighpassFrequency(value) {
        if (this.effects.highpass) {
            this.effects.highpass.frequency.setValueAtTime(value, this.audioContext.currentTime);
        }
    }

    setChorusRate(value) {
        if (this.effects.chorusLFO) {
            this.effects.chorusLFO.frequency.setValueAtTime(value, this.audioContext.currentTime);
        }
    }

    // Multi-track methods
    playTrack(trackId) {
        const track = this.tracks.get(trackId);
        if (!track || !track.buffer) return;

        if (track.source) {
            try { track.source.stop(); } catch (e) { /* already stopped */ }
        }

        track.source = this.audioContext.createBufferSource();
        track.source.buffer = track.buffer;
        track.source.connect(track.gainNode);
        track.gainNode.connect(this.gainNode);
        track.source.start();
    }

    toggleMuteTrack(trackId) {
        const track = this.tracks.get(trackId);
        if (!track) return;

        track.muted = !track.muted;
        track.gainNode.gain.setValueAtTime(
            track.muted ? 0 : 1,
            this.audioContext.currentTime
        );
    }

    toggleSoloTrack(trackId) {
        const track = this.tracks.get(trackId);
        if (!track) return;

        track.solo = !track.solo;

        // If soloing, mute all other tracks
        if (track.solo) {
            this.tracks.forEach((t, id) => {
                if (id !== trackId) {
                    t.gainNode.gain.setValueAtTime(0, this.audioContext.currentTime);
                } else {
                    t.gainNode.gain.setValueAtTime(1, this.audioContext.currentTime);
                }
            });
        } else {
            // Restore all tracks to their mute state
            this.tracks.forEach((t) => {
                t.gainNode.gain.setValueAtTime(
                    t.muted ? 0 : 1,
                    this.audioContext.currentTime
                );
            });
        }
    }

    // Recording
    async startRecording() {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            this.recorder = new MediaRecorder(stream);
            this.recordedChunks = [];

            this.recorder.ondataavailable = (e) => {
                if (e.data.size > 0) {
                    this.recordedChunks.push(e.data);
                }
            };

            this.recorder.onstop = async () => {
                const blob = new Blob(this.recordedChunks, { type: 'audio/webm' });
                const arrayBuffer = await blob.arrayBuffer();
                const buffer = await this.audioContext.decodeAudioData(arrayBuffer);

                // Add to first available track
                for (const [trackId, track] of this.tracks) {
                    if (!track.buffer) {
                        track.buffer = buffer;
                        console.log(`Recording added to ${trackId}`);
                        break;
                    }
                }

                stream.getTracks().forEach(t => t.stop());
            };

            this.recorder.start();
            this.isRecording = true;
            this.updateRecordingUI(true);
            console.log('Recording started');
        } catch (error) {
            console.error('Failed to start recording:', error);
        }
    }

    stopRecording() {
        if (this.recorder && this.isRecording) {
            this.recorder.stop();
            this.isRecording = false;
            this.updateRecordingUI(false);
            console.log('Recording stopped');
        }
    }

    // Visualization
    drawWaveform() {
        const canvas = document.getElementById('waveform-canvas');
        if (!canvas || !this.audioBuffer) return;

        const ctx = canvas.getContext('2d');
        const width = canvas.width;
        const height = canvas.height;
        const data = this.audioBuffer.getChannelData(0);
        const step = Math.ceil(data.length / width);

        ctx.clearRect(0, 0, width, height);
        ctx.fillStyle = '#1a1a2e';
        ctx.fillRect(0, 0, width, height);

        ctx.beginPath();
        ctx.strokeStyle = '#00d4ff';
        ctx.lineWidth = 1;

        for (let i = 0; i < width; i++) {
            let min = 1.0;
            let max = -1.0;

            for (let j = 0; j < step; j++) {
                const datum = data[i * step + j];
                if (datum < min) min = datum;
                if (datum > max) max = datum;
            }

            const yMin = ((1 + min) / 2) * height;
            const yMax = ((1 + max) / 2) * height;

            ctx.moveTo(i, yMin);
            ctx.lineTo(i, yMax);
        }

        ctx.stroke();
    }

    startVisualization() {
        const canvas = document.getElementById('spectrum-canvas');
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        const width = canvas.width;
        const height = canvas.height;
        const bufferLength = this.analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);

        const draw = () => {
            this.animationFrameId = requestAnimationFrame(draw);
            this.analyser.getByteFrequencyData(dataArray);

            ctx.fillStyle = '#1a1a2e';
            ctx.fillRect(0, 0, width, height);

            const barWidth = (width / bufferLength) * 2.5;
            let x = 0;

            for (let i = 0; i < bufferLength; i++) {
                const barHeight = (dataArray[i] / 255) * height;

                const hue = (i / bufferLength) * 240;
                ctx.fillStyle = `hsl(${hue}, 100%, 50%)`;
                ctx.fillRect(x, height - barHeight, barWidth, barHeight);

                x += barWidth + 1;
            }

            // Update playhead position
            if (this.isPlaying && this.audioBuffer) {
                const currentTime = this.audioContext.currentTime - this.startTime;
                const progress = (currentTime / this.audioBuffer.duration) * 100;
                const playheadEl = document.getElementById('playhead');
                if (playheadEl) playheadEl.style.left = `${Math.min(progress, 100)}%`;
            }
        };

        draw();
    }

    stopVisualization() {
        if (this.animationFrameId) {
            cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = null;
        }
    }

    // Export
    async exportAudio() {
        if (!this.audioBuffer) {
            console.warn('No audio loaded to export');
            return;
        }

        const formatSelect = document.getElementById('export-format');
        const format = formatSelect ? formatSelect.value : 'wav';

        try {
            const offlineCtx = new OfflineAudioContext(
                this.audioBuffer.numberOfChannels,
                this.audioBuffer.length,
                this.audioBuffer.sampleRate
            );

            const source = offlineCtx.createBufferSource();
            source.buffer = this.audioBuffer;
            source.connect(offlineCtx.destination);
            source.start();

            const renderedBuffer = await offlineCtx.startRendering();
            const blob = this.bufferToWavBlob(renderedBuffer);

            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `export.${format === 'wav' ? 'wav' : format}`;
            a.click();
            URL.revokeObjectURL(url);

            console.log(`Audio exported as ${format}`);
        } catch (error) {
            console.error('Export failed:', error);
        }
    }

    bufferToWavBlob(buffer) {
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

        // Interleave channels and write PCM data
        const channels = [];
        for (let ch = 0; ch < numChannels; ch++) {
            channels.push(buffer.getChannelData(ch));
        }

        let offset = 44;
        for (let i = 0; i < buffer.length; i++) {
            for (let ch = 0; ch < numChannels; ch++) {
                const sample = Math.max(-1, Math.min(1, channels[ch][i]));
                const intSample = sample < 0 ? sample * 0x8000 : sample * 0x7FFF;
                view.setInt16(offset, intSample, true);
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

    // AI Audio Enhancement (sends to backend)
    async enhanceAudio(type) {
        if (!this.audioBuffer) {
            console.warn('No audio loaded to enhance');
            return;
        }

        const statusEl = document.getElementById('ai-status');
        if (statusEl) statusEl.textContent = `Applying ${type}...`;

        try {
            // Simulate AI enhancement with local processing
            switch (type) {
                case 'noise-reduction':
                    await this.applyNoiseReduction();
                    break;
                case 'vocal-clarity':
                    await this.applyVocalClarity();
                    break;
                case 'mastering':
                    await this.applyMastering();
                    break;
                case 'instrument-separation':
                    await this.applyInstrumentSeparation();
                    break;
            }

            if (statusEl) statusEl.textContent = `${type} applied successfully`;
            this.drawWaveform();
        } catch (error) {
            console.error(`AI enhancement failed (${type}):`, error);
            if (statusEl) statusEl.textContent = `Failed to apply ${type}`;
        }
    }

    async applyNoiseReduction() {
        // Simple noise gate implementation
        const channelData = this.audioBuffer.getChannelData(0);
        const threshold = 0.02;
        for (let i = 0; i < channelData.length; i++) {
            if (Math.abs(channelData[i]) < threshold) {
                channelData[i] = 0;
            }
        }
    }

    async applyVocalClarity() {
        // Boost mid-range frequencies using offline processing
        const offlineCtx = new OfflineAudioContext(
            this.audioBuffer.numberOfChannels,
            this.audioBuffer.length,
            this.audioBuffer.sampleRate
        );

        const source = offlineCtx.createBufferSource();
        source.buffer = this.audioBuffer;

        const peakFilter = offlineCtx.createBiquadFilter();
        peakFilter.type = 'peaking';
        peakFilter.frequency.value = 3000;
        peakFilter.Q.value = 1.0;
        peakFilter.gain.value = 4;

        source.connect(peakFilter);
        peakFilter.connect(offlineCtx.destination);
        source.start();

        this.audioBuffer = await offlineCtx.startRendering();
    }

    async applyMastering() {
        // Simple loudness normalization
        const offlineCtx = new OfflineAudioContext(
            this.audioBuffer.numberOfChannels,
            this.audioBuffer.length,
            this.audioBuffer.sampleRate
        );

        const source = offlineCtx.createBufferSource();
        source.buffer = this.audioBuffer;

        const compressor = offlineCtx.createDynamicsCompressor();
        compressor.threshold.value = -24;
        compressor.knee.value = 30;
        compressor.ratio.value = 4;
        compressor.attack.value = 0.003;
        compressor.release.value = 0.25;

        const makeupGain = offlineCtx.createGain();
        makeupGain.gain.value = 1.5;

        source.connect(compressor);
        compressor.connect(makeupGain);
        makeupGain.connect(offlineCtx.destination);
        source.start();

        this.audioBuffer = await offlineCtx.startRendering();
    }

    async applyInstrumentSeparation() {
        // Simple mid/side separation (vocal isolation approximation)
        if (this.audioBuffer.numberOfChannels < 2) {
            console.warn('Instrument separation requires stereo audio');
            return;
        }

        const left = this.audioBuffer.getChannelData(0);
        const right = this.audioBuffer.getChannelData(1);

        // Extract center (vocals) by subtracting sides
        for (let i = 0; i < left.length; i++) {
            const mid = (left[i] + right[i]) / 2;
            left[i] = mid;
            right[i] = mid;
        }
    }

    // UI update helpers
    updatePlaybackUI(playing) {
        const playBtn = document.getElementById('play-btn');
        const pauseBtn = document.getElementById('pause-btn');
        if (playBtn) playBtn.disabled = playing;
        if (pauseBtn) pauseBtn.disabled = !playing;
    }

    updateRecordingUI(recording) {
        const recordBtn = document.getElementById('record-btn');
        const stopRecordBtn = document.getElementById('stop-record-btn');
        if (recordBtn) recordBtn.disabled = recording;
        if (stopRecordBtn) stopRecordBtn.disabled = !recording;

        const indicator = document.getElementById('recording-indicator');
        if (indicator) {
            indicator.style.display = recording ? 'inline-block' : 'none';
        }
    }

    formatTime(seconds) {
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    }

    // Cleanup
    destroy() {
        this.stop();
        this.stopVisualization();
        if (this.recorder && this.isRecording) {
            this.recorder.stop();
        }
        if (this.audioContext) {
            this.audioContext.close();
        }
    }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.musicEditor = new MusicEditor();

    // Wire up AI enhancement buttons
    const enhanceButtons = document.querySelectorAll('[data-enhance]');
    enhanceButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const type = btn.getAttribute('data-enhance');
            window.musicEditor.enhanceAudio(type);
        });
    });
});

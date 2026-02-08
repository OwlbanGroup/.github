/**
 * Music Editor - Web Audio API based audio editor
 * Provides audio playback, effects, recording, and multi-track editing
 */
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
            lowPass: null,
            highPass: null,
            chorus: null
        };
        this.recorder = null;
        this.recordedChunks = [];
        this.waveformCanvas = null;
        this.spectrumCanvas = null;
        this.animationId = null;
    }

    async initialize() {
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            this.gainNode = this.audioContext.createGain();
            this.analyser = this.audioContext.createAnalyser();
            this.analyser.fftSize = 2048;

            // Connect gain -> analyser -> destination
            this.gainNode.connect(this.analyser);
            this.analyser.connect(this.audioContext.destination);

            // Initialize effects
            this._initEffects();

            // Setup canvases
            this.waveformCanvas = document.getElementById('waveformCanvas');
            this.spectrumCanvas = document.getElementById('spectrumCanvas');

            console.log('✅ Music Editor initialized');
            return true;
        } catch (error) {
            console.error('Failed to initialize Music Editor:', error);
            return false;
        }
    }

    _initEffects() {
        // Reverb (convolver)
        this.effects.reverb = this.audioContext.createConvolver();
        this._generateReverbImpulse(2, 2);

        // Echo (delay)
        this.effects.echo = this.audioContext.createDelay(5.0);
        this.effects.echo.delayTime.value = 0.3;
        this.effects.echoFeedback = this.audioContext.createGain();
        this.effects.echoFeedback.gain.value = 0.4;
        this.effects.echo.connect(this.effects.echoFeedback);
        this.effects.echoFeedback.connect(this.effects.echo);

        // Low Pass Filter
        this.effects.lowPass = this.audioContext.createBiquadFilter();
        this.effects.lowPass.type = 'lowpass';
        this.effects.lowPass.frequency.value = 5000;

        // High Pass Filter
        this.effects.highPass = this.audioContext.createBiquadFilter();
        this.effects.highPass.type = 'highpass';
        this.effects.highPass.frequency.value = 100;

        // Chorus (using oscillator modulated delay)
        this.effects.chorus = this.audioContext.createDelay(0.05);
        this.effects.chorus.delayTime.value = 0.025;
        this.effects.chorusLFO = this.audioContext.createOscillator();
        this.effects.chorusLFO.frequency.value = 1.5;
        this.effects.chorusDepth = this.audioContext.createGain();
        this.effects.chorusDepth.gain.value = 0.002;
        this.effects.chorusLFO.connect(this.effects.chorusDepth);
        this.effects.chorusDepth.connect(this.effects.chorus.delayTime);
        this.effects.chorusLFO.start();
    }

    _generateReverbImpulse(duration, decay) {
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

    async loadAudioFile(file) {
        try {
            if (this.audioContext.state === 'suspended') {
                await this.audioContext.resume();
            }

            const arrayBuffer = await file.arrayBuffer();
            this.audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);
            this.currentTrack = {
                name: file.name,
                buffer: this.audioBuffer,
                duration: this.audioBuffer.duration
            };

            this._drawWaveform();
            this._updateTrackInfo();

            console.log(`✅ Loaded: ${file.name} (${this.audioBuffer.duration.toFixed(2)}s)`);
            return true;
        } catch (error) {
            console.error('Failed to load audio file:', error);
            return false;
        }
    }

    play() {
        if (!this.audioBuffer || this.isPlaying) return;

        this.source = this.audioContext.createBufferSource();
        this.source.buffer = this.audioBuffer;
        this.source.connect(this.gainNode);

        this.source.onended = () => {
            this.isPlaying = false;
            this._stopVisualization();
        };

        const offset = this.pauseTime;
        this.source.start(0, offset);
        this.startTime = this.audioContext.currentTime - offset;
        this.isPlaying = true;

        this._startVisualization();
    }

    pause() {
        if (!this.isPlaying) return;

        this.source.stop();
        this.pauseTime = this.audioContext.currentTime - this.startTime;
        this.isPlaying = false;
        this._stopVisualization();
    }

    stop() {
        if (this.source) {
            try { this.source.stop(); } catch (e) { /* already stopped */ }
        }
        this.pauseTime = 0;
        this.isPlaying = false;
        this._stopVisualization();
    }

    setVolume(value) {
        if (this.gainNode) {
            this.gainNode.gain.setValueAtTime(value, this.audioContext.currentTime);
        }
    }

    setReverbLevel(value) {
        this._generateReverbImpulse(value, 2);
    }

    setEchoDelay(value) {
        if (this.effects.echo) {
            this.effects.echo.delayTime.value = value;
        }
    }

    setEchoFeedback(value) {
        if (this.effects.echoFeedback) {
            this.effects.echoFeedback.gain.value = value;
        }
    }

    setLowPassFrequency(value) {
        if (this.effects.lowPass) {
            this.effects.lowPass.frequency.value = value;
        }
    }

    setHighPassFrequency(value) {
        if (this.effects.highPass) {
            this.effects.highPass.frequency.value = value;
        }
    }

    setChorusRate(value) {
        if (this.effects.chorusLFO) {
            this.effects.chorusLFO.frequency.value = value;
        }
    }

    // Multi-track management
    addTrack(name, buffer) {
        this.tracks.set(name, {
            buffer,
            muted: false,
            solo: false,
            volume: 1.0,
            source: null
        });
    }

    toggleMute(trackName) {
        const track = this.tracks.get(trackName);
        if (track) {
            track.muted = !track.muted;
        }
    }

    toggleSolo(trackName) {
        const track = this.tracks.get(trackName);
        if (track) {
            track.solo = !track.solo;
        }
    }

    // Recording
    async startRecording() {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            this.recorder = new MediaRecorder(stream);
            this.recordedChunks = [];

            this.recorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    this.recordedChunks.push(event.data);
                }
            };

            this.recorder.onstop = () => {
                const blob = new Blob(this.recordedChunks, { type: 'audio/webm' });
                this._handleRecordedAudio(blob);
                stream.getTracks().forEach(track => track.stop());
            };

            this.recorder.start();
            console.log('🎙️ Recording started');
            return true;
        } catch (error) {
            console.error('Failed to start recording:', error);
            return false;
        }
    }

    stopRecording() {
        if (this.recorder && this.recorder.state === 'recording') {
            this.recorder.stop();
            console.log('🎙️ Recording stopped');
        }
    }

    async _handleRecordedAudio(blob) {
        const arrayBuffer = await blob.arrayBuffer();
        const audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);
        this.audioBuffer = audioBuffer;
        this.currentTrack = {
            name: 'Recording',
            buffer: audioBuffer,
            duration: audioBuffer.duration
        };
        this._drawWaveform();
    }

    // Export
    async exportAudio(format = 'wav') {
        if (!this.audioBuffer) return null;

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
        const wavBlob = this._bufferToWav(renderedBuffer);

        const url = URL.createObjectURL(wavBlob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `export.${format === 'wav' ? 'wav' : format}`;
        a.click();
        URL.revokeObjectURL(url);

        return wavBlob;
    }

    _bufferToWav(buffer) {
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
        this._writeString(view, 0, 'RIFF');
        view.setUint32(4, totalLength - 8, true);
        this._writeString(view, 8, 'WAVE');
        this._writeString(view, 12, 'fmt ');
        view.setUint32(16, 16, true);
        view.setUint16(20, format, true);
        view.setUint16(22, numChannels, true);
        view.setUint32(24, sampleRate, true);
        view.setUint32(28, sampleRate * blockAlign, true);
        view.setUint16(32, blockAlign, true);
        view.setUint16(34, bitDepth, true);
        this._writeString(view, 36, 'data');
        view.setUint32(40, dataLength, true);

        // Interleave channels
        const channels = [];
        for (let i = 0; i < numChannels; i++) {
            channels.push(buffer.getChannelData(i));
        }

        let offset = 44;
        for (let i = 0; i < buffer.length; i++) {
            for (let ch = 0; ch < numChannels; ch++) {
                const sample = Math.max(-1, Math.min(1, channels[ch][i]));
                view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7FFF, true);
                offset += 2;
            }
        }

        return new Blob([arrayBuffer], { type: 'audio/wav' });
    }

    _writeString(view, offset, string) {
        for (let i = 0; i < string.length; i++) {
            view.setUint8(offset + i, string.charCodeAt(i));
        }
    }

    // Visualization
    _drawWaveform() {
        if (!this.waveformCanvas || !this.audioBuffer) return;

        const canvas = this.waveformCanvas;
        const ctx = canvas.getContext('2d');
        const data = this.audioBuffer.getChannelData(0);
        const step = Math.ceil(data.length / canvas.width);
        const amp = canvas.height / 2;

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#1a1a2e';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.beginPath();
        ctx.strokeStyle = '#00d4ff';
        ctx.lineWidth = 1;

        for (let i = 0; i < canvas.width; i++) {
            let min = 1.0, max = -1.0;
            for (let j = 0; j < step; j++) {
                const datum = data[(i * step) + j] || 0;
                if (datum < min) min = datum;
                if (datum > max) max = datum;
            }
            ctx.moveTo(i, (1 + min) * amp);
            ctx.lineTo(i, (1 + max) * amp);
        }

        ctx.stroke();
    }

    _startVisualization() {
        if (!this.spectrumCanvas) return;

        const canvas = this.spectrumCanvas;
        const ctx = canvas.getContext('2d');
        const bufferLength = this.analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);

        const draw = () => {
            this.animationId = requestAnimationFrame(draw);
            this.analyser.getByteFrequencyData(dataArray);

            ctx.fillStyle = '#1a1a2e';
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            const barWidth = (canvas.width / bufferLength) * 2.5;
            let x = 0;

            for (let i = 0; i < bufferLength; i++) {
                const barHeight = (dataArray[i] / 255) * canvas.height;
                const hue = (i / bufferLength) * 360;
                ctx.fillStyle = `hsl(${hue}, 100%, 50%)`;
                ctx.fillRect(x, canvas.height - barHeight, barWidth, barHeight);
                x += barWidth + 1;
            }
        };

        draw();
    }

    _stopVisualization() {
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }
    }

    _updateTrackInfo() {
        const infoEl = document.getElementById('trackInfo');
        if (infoEl && this.currentTrack) {
            infoEl.textContent = `${this.currentTrack.name} — ${this.currentTrack.duration.toFixed(2)}s`;
        }
    }

    getCurrentTime() {
        if (!this.isPlaying) return this.pauseTime;
        return this.audioContext.currentTime - this.startTime;
    }

    getDuration() {
        return this.audioBuffer ? this.audioBuffer.duration : 0;
    }

    destroy() {
        this.stop();
        this._stopVisualization();
        if (this.audioContext) {
            this.audioContext.close();
        }
    }
}

// Initialize on page load
let musicEditor;
document.addEventListener('DOMContentLoaded', () => {
    const initBtn = document.getElementById('initMusicEditor');
    if (initBtn) {
        initBtn.addEventListener('click', async () => {
            musicEditor = new MusicEditor();
            await musicEditor.initialize();
        });
    }

    // File upload handler
    const fileInput = document.getElementById('audioFileInput');
    if (fileInput) {
        fileInput.addEventListener('change', async (e) => {
            if (!musicEditor) {
                musicEditor = new MusicEditor();
                await musicEditor.initialize();
            }
            if (e.target.files[0]) {
                await musicEditor.loadAudioFile(e.target.files[0]);
            }
        });
    }

    // Playback controls
    const playBtn = document.getElementById('playBtn');
    if (playBtn) playBtn.addEventListener('click', () => musicEditor?.play());

    const pauseBtn = document.getElementById('pauseBtn');
    if (pauseBtn) pauseBtn.addEventListener('click', () => musicEditor?.pause());

    const stopBtn = document.getElementById('stopBtn');
    if (stopBtn) stopBtn.addEventListener('click', () => musicEditor?.stop());

    // Volume control
    const volumeSlider = document.getElementById('volumeSlider');
    if (volumeSlider) {
        volumeSlider.addEventListener('input', (e) => {
            musicEditor?.setVolume(parseFloat(e.target.value));
        });
    }

    // Effects controls
    const reverbSlider = document.getElementById('reverbSlider');
    if (reverbSlider) {
        reverbSlider.addEventListener('input', (e) => musicEditor?.setReverbLevel(parseFloat(e.target.value)));
    }

    const echoDelaySlider = document.getElementById('echoDelaySlider');
    if (echoDelaySlider) {
        echoDelaySlider.addEventListener('input', (e) => musicEditor?.setEchoDelay(parseFloat(e.target.value)));
    }

    const echoFeedbackSlider = document.getElementById('echoFeedbackSlider');
    if (echoFeedbackSlider) {
        echoFeedbackSlider.addEventListener('input', (e) => musicEditor?.setEchoFeedback(parseFloat(e.target.value)));
    }

    const lowPassSlider = document.getElementById('lowPassSlider');
    if (lowPassSlider) {
        lowPassSlider.addEventListener('input', (e) => musicEditor?.setLowPassFrequency(parseFloat(e.target.value)));
    }

    const highPassSlider = document.getElementById('highPassSlider');
    if (highPassSlider) {
        highPassSlider.addEventListener('input', (e) => musicEditor?.setHighPassFrequency(parseFloat(e.target.value)));
    }

    const chorusRateSlider = document.getElementById('chorusRateSlider');
    if (chorusRateSlider) {
        chorusRateSlider.addEventListener('input', (e) => musicEditor?.setChorusRate(parseFloat(e.target.value)));
    }

    // Recording
    const recordBtn = document.getElementById('recordBtn');
    if (recordBtn) {
        recordBtn.addEventListener('click', async () => {
            if (!musicEditor) {
                musicEditor = new MusicEditor();
                await musicEditor.initialize();
            }
            await musicEditor.startRecording();
        });
    }

    const stopRecordBtn = document.getElementById('stopRecordBtn');
    if (stopRecordBtn) {
        stopRecordBtn.addEventListener('click', () => musicEditor?.stopRecording());
    }

    // Export
    const exportBtn = document.getElementById('exportBtn');
    if (exportBtn) {
        exportBtn.addEventListener('click', () => {
            const format = document.getElementById('exportFormat')?.value || 'wav';
            musicEditor?.exportAudio(format);
        });
    }
});

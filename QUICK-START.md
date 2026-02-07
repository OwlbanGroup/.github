# 🚀 Quick Start Guide - AI Dashboard

## ✅ Website is LIVE!

Your AI Dashboard is running at: **http://localhost:3000**

---

## 🌐 Access the Website

### Main Dashboard
```
http://localhost:3000
```

### Health Check
```
http://localhost:3000/health
```

### API Status
```
http://localhost:3000/api/public/status
```

---

## 🔑 Authentication (For Protected Features)

### 1. Register a New User
```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}'
```

**Response:**
```json
{"message":"User registered successfully"}
```

### 2. Login to Get JWT Token
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}'
```

**Response:**
```json
{"token":"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."}
```

### 3. Use Token for Protected Endpoints
```bash
# Save your token
TOKEN="your-token-here"

# Access protected endpoint
curl -X GET http://localhost:3000/api/operations \
  -H "Authorization: Bearer $TOKEN"
```

---

## 📊 Test the Dashboard Features

### Check Financial Data
```bash
curl http://localhost:3000/api/public/financial/status
```

### Check GPU Metrics (if NVIDIA GPU available)
```bash
curl http://localhost:3000/api/public/gpu
```

### View Prometheus Metrics
```bash
curl http://localhost:3000/metrics
```

---

## 🛠️ Server Management

### Check if Server is Running
```bash
ps aux | grep "node app.js" | grep -v grep
```

### View Server Logs
```bash
tail -f /vercel/sandbox/.blackbox/tmp/shell_tool_67b941dc132a.log
```

### Stop the Server
```bash
# Find the process ID
ps aux | grep "node app.js" | grep -v grep

# Kill the process (replace 4658 with actual PID)
kill 4658
```

### Restart the Server
```bash
cd /vercel/sandbox && node app.js &
```

---

## 🎨 Dashboard Sections

When you open http://localhost:3000 in your browser, you'll see:

1. **Global Operations KPIs** - Real-time operational metrics
2. **Global Banking Metrics** - Banking sector analytics
3. **Revenue & Profits Analytics** - Financial performance tracking
4. **Open Source @ J.P. Morgan** - Information about JPMC open source
5. **NVIDIA AI Control Panel** - AI inference and GPU monitoring
6. **NVIDIA Cloud AI** - Cloud-based AI model management

---

## 🔧 Configuration

### Current Setup
- ✅ Server running on port 3000
- ✅ Development environment
- ✅ JWT authentication enabled
- ✅ Rate limiting active (100 req/15min)
- ✅ Security headers enabled
- ✅ WebSocket support active

### Optional Enhancements
To enable full AI features, edit `/vercel/sandbox/.env` and add:

```env
# AI Services
OPENAI_API_KEY=your-openai-key
HF_API_KEY=your-huggingface-key

# NVIDIA Cloud
NVIDIA_API_KEY=your-nvidia-key
NVIDIA_ORG_ID=your-org-id

# Financial Data
ALPHA_VANTAGE_API_KEY=your-alpha-vantage-key
```

Then restart the server.

---

## 📱 Browser Access

Simply open your web browser and navigate to:
```
http://localhost:3000
```

You should see the **Owlban Group Dashboard - JPMorgan & NVIDIA Control Panel**

---

## ✨ What's Working

- ✅ Web server on port 3000
- ✅ Dashboard UI with charts
- ✅ REST API endpoints
- ✅ WebSocket real-time features
- ✅ Authentication system
- ✅ Security middleware
- ✅ Error handling
- ✅ Logging system
- ✅ Metrics collection

---

## 🎯 Next Steps

1. **Open the dashboard** in your browser: http://localhost:3000
2. **Register a user** to access protected features
3. **Explore the UI** - charts, AI panels, metrics
4. **Add API keys** (optional) for full AI functionality
5. **Set up databases** (optional) for data persistence

---

## 📞 Need Help?

### Check Logs
```bash
# Application logs
tail -f /vercel/sandbox/logs/combined.log

# Error logs
tail -f /vercel/sandbox/logs/error.log
```

### Verify Server Health
```bash
curl http://localhost:3000/health
```

### Test API
```bash
curl http://localhost:3000/api/public/status
```

---

**Status**: ✅ READY TO USE
**URL**: http://localhost:3000
**Documentation**: See WEBSITE-STATUS.md for detailed information

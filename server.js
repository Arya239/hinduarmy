const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors()); // Allow requests from browser
app.use(express.json({ limit: '10mb' })); // Allow JSON data (up to 10MB for images)

// Security: Don't serve system files or database
app.use((req, res, next) => {
    const lowerPath = req.path.toLowerCase();
    if (lowerPath === '/data.json' || lowerPath === '/server.js' || lowerPath === '/package.json') {
        return res.status(403).send('Access Denied');
    }
    next();
});

app.use(express.static(__dirname)); // Serve HTML files

// Database File
const DATA_FILE = path.join(__dirname, 'data.json');

// Helper: Read Data from File
function readData() {
    if (!fs.existsSync(DATA_FILE)) {
        // Create default data if file doesn't exist
        return { recruits: [], chat: [], securityLogs: [], galleryLogs: [] };
    }
    return JSON.parse(fs.readFileSync(DATA_FILE));
}

// Helper: Write Data to File
function writeData(data) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

// Middleware: Check for Admin Password on server side
const ADMIN_PASS = process.env.ADMIN_PASS || "raam"; // Server-side secret (Use env var if available)

function requireAuth(req, res, next) {
    const authHeader = req.headers['x-admin-pass'];
    if (authHeader === ADMIN_PASS) {
        next();
    } else {
        res.status(401).json({ error: "Unauthorized: Wrong Password" });
    }
}

// --- API Routes (Endpoints) ---

// 1. Recruits (Join Requests)
app.get('/api/recruits', requireAuth, (req, res) => {
    res.json(readData().recruits);
});

app.post('/api/recruits', (req, res) => {
    const data = readData();
    // Add new recruit with Pending status
    data.recruits.push({ ...req.body, status: 'Pending' });
    writeData(data);
    res.json({ success: true, message: "Request Saved" });
});

app.put('/api/recruits/:index', requireAuth, (req, res) => {
    const data = readData();
    const idx = parseInt(req.params.index);
    if (data.recruits[idx]) {
        data.recruits[idx].status = req.body.status;
        writeData(data);
        res.json({ success: true });
    } else {
        res.status(404).json({ error: "User not found" });
    }
});

app.delete('/api/recruits/:index', requireAuth, (req, res) => {
    const data = readData();
    const idx = parseInt(req.params.index);
    if (data.recruits[idx]) {
        data.recruits.splice(idx, 1);
        writeData(data);
        res.json({ success: true });
    } else {
        res.status(404).json({ error: "User not found" });
    }
});

// 2. Chat (War Room)
app.get('/api/chat', (req, res) => {
    res.json(readData().chat);
});

app.post('/api/chat', (req, res) => {
    const data = readData();
    data.chat.push(req.body);
    // Keep only last 100 messages to save space
    if (data.chat.length > 100) data.chat.shift();
    writeData(data);
    res.json({ success: true });
});

app.delete('/api/chat', requireAuth, (req, res) => {
    const data = readData();
    data.chat = [];
    writeData(data);
    res.json({ success: true });
});

// 3. Logs (Security & Gallery)
app.get('/api/logs/:type', requireAuth, (req, res) => {
    const data = readData();
    const type = req.params.type; // 'security' or 'gallery'
    res.json(data[`${type}Logs`] || []);
});

app.post('/api/logs/:type', (req, res) => {
    const data = readData();
    const type = req.params.type;
    const key = `${type}Logs`;
    if (data[key]) {
        data[key].unshift(req.body);
        if (data[key].length > 50) data[key].pop(); // Keep last 50 logs
        writeData(data);
        res.json({ success: true });
    } else {
        res.status(400).json({ error: "Invalid log type" });
    }
});

// Start the Server
app.listen(PORT, () => {
    console.log(`-----------------------------------------------`);
    console.log(`✅ Server is running!`);
    console.log(`🌍 Website: http://localhost:${PORT}/index.html`);
    console.log(`🛡️  Admin:   http://localhost:${PORT}/requests.html`);
    console.log(`-----------------------------------------------`);
});
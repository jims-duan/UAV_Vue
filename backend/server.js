const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

let clients = new Map(); // 改用 Map 存储客户端连接
let clientIdCounter = 0;

// 缓存当前服务状态
let currentServiceStatus = {
    lidar: false,
    mapping: false,
    mavros: false,
    fuel: false,
    foxglove: false
};

// 记录上次请求的状态，用于去重
let lastRequestedStatus = {
    lidar: null,
    mapping: null,
    mavros: null,
    fuel: null,
    foxglove: null
};

// 服务名与 systemd 服务名映射
const serviceStatusList = [
    { key: 'lidar',   display: '激光雷达',   systemd: 'uav_mid360.service' },
    { key: 'mapping', display: '建图功能',   systemd: 'uav_fast_lio.service' },
    { key: 'mavros',  display: 'uav_mavros', systemd: 'uav_mavros.service' },
    { key: 'fuel',    display: 'uav_fuel',   systemd: 'uav_fuel.service' },
    { key: 'foxglove',display: 'Foxglove',   systemd: 'uav_foxglove.service' },
];

const { exec } = require('child_process');

// ==================== 辅助函数 ====================
async function initLastRequestedStatus() {
    const realStatus = await getRealServiceStatus();
    lastRequestedStatus = {
        lidar: realStatus.lidar,
        mapping: realStatus.mapping,
        mavros: realStatus.mavros,
        fuel: realStatus.fuel,
        foxglove: realStatus.foxglove
    };
    console.log('📝 初始化 lastRequestedStatus:', lastRequestedStatus);
}

// 获取所有服务的真实状态
async function getRealServiceStatus() {
    const statusChecks = serviceStatusList.map(service =>
        new Promise(resolve => {
            exec(`systemctl is-active ${service.systemd}`, (error, stdout) => {
                const isActive = stdout.trim() === 'active';
                resolve([service.key, isActive]);
            });
        })
    );

    const results = await Promise.all(statusChecks);
    const statusObj = {};
    results.forEach(([key, isActive]) => {
        statusObj[key] = isActive;
    });
    return statusObj;
}

// 更新缓存的状态
async function updateCachedStatus() {
    const realStatus = await getRealServiceStatus();
    currentServiceStatus = { ...realStatus };
    return currentServiceStatus;
}

// 向所有客户端推送服务状态
async function broadcastServiceStatus() {
    if (clients.size === 0) return;

    const statusObj = await getRealServiceStatus();
    currentServiceStatus = { ...statusObj };

    const statusMessage = `data: ${JSON.stringify({
        type: 'service-status',
        status: statusObj,
        timestamp: new Date().toISOString()
    })}\n\n`;

    const disconnectedClients = [];
    
    // ✅ 修改这里：clients 存储的是 response 对象
    for (const [clientId, clientRes] of clients) {
        try {
            clientRes.write(statusMessage);
        } catch (error) {
            console.error(`推送失败，客户端 ${clientId} 可能已断开:`, error.message);
            disconnectedClients.push(clientId);
        }
    }

    // 清理断开的客户端
    disconnectedClients.forEach(clientId => {
        clients.delete(clientId);
    });

    if (disconnectedClients.length > 0) {
        console.log(`清理了 ${disconnectedClients.length} 个断开的客户端，当前连接数: ${clients.size}`);
    }
}

// 执行系统命令
function executeCommand(command, device, status) {
    return new Promise((resolve) => {
        console.log(`▶️ 执行命令: ${command}`);
        exec(command, (error, stdout, stderr) => {
            if (error) {
                console.error(`❌ 执行命令失败 (${device}): ${error.message}`);
                resolve({ success: false, error: error.message });
            } else {
                console.log(`✅ 命令执行成功 (${device} -> ${status ? '启动' : '停止'})`);
                if (stdout) console.log(`📂 输出: ${stdout.trim()}`);
                if (stderr) console.log(`⚠️ stderr: ${stderr.trim()}`);
                resolve({ success: true, output: stdout });
            }
        });
    });
}

// ==================== SSE 连接端点 ====================

// SSE 连接端点 - 修改后
app.get('/events', (req, res) => {
    const clientId = ++clientIdCounter;
    
    res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'Access-Control-Allow-Origin': '*'
    });

    // 发送连接成功消息
    res.write(`data: ${JSON.stringify({
        type: 'connection',
        status: 'connected',
        clientId: clientId,
        message: '连接成功'
    })}\n\n`);

    // ✅ 直接存储 response 对象
    clients.set(clientId, res);
    
    console.log(`✅ 客户端 ${clientId} 已连接，当前连接数: ${clients.size}`);

    // 心跳检测
    const heartbeatInterval = setInterval(() => {
        if (clients.has(clientId)) {
            try {
                const clientRes = clients.get(clientId);
                clientRes.write(`: heartbeat\n\n`);
            } catch (error) {
                clearInterval(heartbeatInterval);
                clients.delete(clientId);
                console.log(`💔 客户端 ${clientId} 心跳失败，已移除`);
            }
        } else {
            clearInterval(heartbeatInterval);
        }
    }, 30000);

    // 客户端断开连接
    req.on('close', () => {
        clearInterval(heartbeatInterval);
        clients.delete(clientId);
        console.log(`❌ 客户端 ${clientId} 已断开，当前连接数: ${clients.size}`);
    });
});

// ==================== 定时推送服务状态 ====================

// 每秒检测服务状态并推送
setInterval(async () => {
    if (clients.size === 0) return;
    await broadcastServiceStatus();
}, 1000);

// 启动时立即获取一次状态
setTimeout(async () => {
    await updateCachedStatus();
    await initLastRequestedStatus();
    console.log('📊 初始服务状态已加载:', currentServiceStatus);
}, 1000);

// ==================== 设备状态接收端点 ====================

/**
 * 接收单个设备状态更新
 */
app.post('/api/device-status', async (req, res) => {
    const { device, status, timestamp } = req.body;

    // 参数验证
    if (!device || status === undefined) {
        console.log('❌ 收到无效的设备状态请求: 缺少必要字段');
        return res.status(400).json({
            error: '缺少必要字段: device 和 status 是必需的'
        });
    }

    // 有效的设备列表
    const validDevices = ['lidar', 'mapping', 'mavros', 'fuel', 'foxglove'];
    if (!validDevices.includes(device)) {
        console.log(`❌ 无效的设备名称: ${device}`);
        return res.status(400).json({
            error: `无效的设备名称: ${device}，有效设备: ${validDevices.join(', ')}`
        });
    }

    // 中英文名称映射
    const deviceNames = {
        'lidar': '激光雷达',
        'mapping': '建图功能',
        'mavros': 'uav_mavros',
        'fuel': 'uav_fuel',
        'foxglove': 'Foxglove'
    };

    // 设备对应的 systemd 命令
    const deviceCommands = {
        'lidar': {
            true: 'sudo systemctl restart uav_mid360.service',
            false: 'sudo systemctl stop uav_mid360.service'
        },
        'mapping': {
            true: 'sudo systemctl restart uav_fast_lio.service',
            false: 'sudo systemctl stop uav_fast_lio.service'
        },
        'mavros': {
            true: 'sudo systemctl restart uav_mavros.service',
            false: 'sudo systemctl stop uav_mavros.service'
        },
        'fuel': {
            true: 'sudo systemctl restart uav_fuel.service',
            false: 'sudo systemctl stop uav_fuel.service'
        },
        'foxglove': {
            true: 'sudo systemctl restart uav_foxglove.service',
            false: 'sudo systemctl stop uav_foxglove.service'
        }
    };

    const deviceName = deviceNames[device];
    const statusText = status ? '开启' : '关闭';
    const timeStr = timestamp ? new Date(timestamp).toLocaleString() : new Date().toLocaleString();

    console.log('\n📨 收到设备状态请求:');
    console.log(`   - 设备: ${deviceName} (${device})`);
    console.log(`   - 状态: ${statusText}`);
    console.log(`   - 时间: ${timeStr}`);
    console.log(`   - 客户端IP: ${req.ip}`);

    // ========== 关键：状态去重检查 ==========
    if (lastRequestedStatus[device] === status) {
        console.log(`   ⏭️ 状态未变化，跳过执行 (当前状态=${status})`);
        return res.json({
            success: true,
            message: `状态未变化，跳过执行`,
            skipped: true,
            device: device,
            status: status
        });
    }

    // 更新上次请求状态
    lastRequestedStatus[device] = status;

    // 执行命令
    const command = deviceCommands[device][status];
    const execResult = await executeCommand(command, device, status);

    if (execResult.success) {
        // 等待一小段时间让服务状态稳定
        await new Promise(resolve => setTimeout(resolve, 500));
        
        // 更新缓存的状态
        await updateCachedStatus();
        
        console.log(`   ✅ 设备 ${deviceName} 已${statusText}`);
        
        // 广播最新的服务状态给所有客户端
        await broadcastServiceStatus();
    } else {
        console.log(`   ❌ 设备 ${deviceName} ${statusText} 失败`);
    }

    // 返回响应
    res.json({
        success: execResult.success,
        message: `设备状态已更新: ${deviceName} ${statusText}`,
        device: device,
        status: status,
        commandExecuted: command,
        timestamp: new Date().toISOString()
    });
});

/**
 * 接收所有设备状态批量更新
 */
app.post('/api/all-device-status', async (req, res) => {
    const { lidar, mapping, mavros, fuel, foxglove, timestamp } = req.body;

    console.log('\n📦 收到批量设备状态更新:');
    console.log(`   - 时间: ${timestamp ? new Date(timestamp).toLocaleString() : new Date().toLocaleString()}`);
    console.log(`   - 客户端IP: ${req.ip}`);

    // 收集需要更新的设备
    const updates = [];
    const devices = [
        { key: 'lidar', value: lidar, name: '激光雷达', command: 'uav_mid360.service' },
        { key: 'mapping', value: mapping, name: '建图功能', command: 'uav_fast_lio.service' },
        { key: 'mavros', value: mavros, name: 'uav_mavros', command: 'uav_mavros.service' },
        { key: 'fuel', value: fuel, name: 'uav_fuel', command: 'uav_fuel.service' },
        { key: 'foxglove', value: foxglove, name: 'Foxglove', command: 'uav_foxglove.service' }
    ];

    const deviceCommands = {
        'lidar': { true: 'sudo systemctl restart uav_mid360.service', false: 'sudo systemctl stop uav_mid360.service' },
        'mapping': { true: 'sudo systemctl restart uav_fast_lio.service', false: 'sudo systemctl stop uav_fast_lio.service' },
        'mavros': { true: 'sudo systemctl restart uav_mavros.service', false: 'sudo systemctl stop uav_mavros.service' },
        'fuel': { true: 'sudo systemctl restart uav_fuel.service', false: 'sudo systemctl stop uav_fuel.service' },
        'foxglove': { true: 'sudo systemctl restart uav_foxglove.service', false: 'sudo systemctl stop uav_foxglove.service' }
    };

    for (const device of devices) {
        if (device.value !== undefined) {
            const statusText = device.value ? '开启' : '关闭';
            console.log(`   - ${device.name}: ${statusText}`);
            
            // 检查状态是否变化
            if (lastRequestedStatus[device.key] !== device.value) {
                lastRequestedStatus[device.key] = device.value;
                const command = deviceCommands[device.key][device.value];
                updates.push(executeCommand(command, device.key, device.value));
            } else {
                console.log(`     ⏭️ ${device.name} 状态未变化，跳过`);
            }
        }
    }

    // 执行所有命令
    if (updates.length > 0) {
        console.log(`\n📌 执行 ${updates.length} 个命令...`);
        await Promise.all(updates);
        
        // 等待服务稳定
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        // 更新缓存并广播
        await updateCachedStatus();
        await broadcastServiceStatus();
    } else {
        console.log('   ⏭️ 没有需要执行的命令');
    }

    res.json({
        success: true,
        message: '批量设备状态已处理',
        updatesExecuted: updates.length,
        received: { lidar, mapping, mavros, fuel, foxglove, timestamp },
        timestamp: new Date().toISOString()
    });
});

/**
 * 获取当前所有设备状态（真实状态）
 */
app.get('/api/device-status', async (req, res) => {
    console.log('\n🔍 收到设备状态查询请求');
    console.log(`   - 客户端IP: ${req.ip}`);

    // 获取真实的服务状态
    const realStatus = await getRealServiceStatus();
    
    // 更新缓存
    currentServiceStatus = { ...realStatus };
    
    console.log(`   - 返回状态:`, realStatus);

    res.json({
        ...realStatus,
        timestamp: new Date().toISOString()
    });
});

/**
 * 获取单个设备状态
 */
app.get('/api/device-status/:device', async (req, res) => {
    const { device } = req.params;
    const validDevices = ['lidar', 'mapping', 'mavros', 'fuel', 'foxglove'];
    
    if (!validDevices.includes(device)) {
        return res.status(400).json({
            error: `无效的设备名称: ${device}`
        });
    }

    const realStatus = await getRealServiceStatus();
    
    res.json({
        device: device,
        status: realStatus[device],
        timestamp: new Date().toISOString()
    });
});

/**
 * 重启指定设备
 */
app.post('/api/device-restart/:device', async (req, res) => {
    const { device } = req.params;
    const validDevices = ['lidar', 'mapping', 'mavros', 'fuel', 'foxglove'];
    
    if (!validDevices.includes(device)) {
        return res.status(400).json({
            error: `无效的设备名称: ${device}`
        });
    }

    const deviceNames = {
        'lidar': '激光雷达',
        'mapping': '建图功能',
        'mavros': 'uav_mavros',
        'fuel': 'uav_fuel',
        'foxglove': 'Foxglove'
    };

    const deviceCommands = {
        'lidar': 'sudo systemctl restart uav_mid360.service',
        'mapping': 'sudo systemctl restart uav_fast_lio.service',
        'mavros': 'sudo systemctl restart uav_mavros.service',
        'fuel': 'sudo systemctl restart uav_fuel.service',
        'foxglove': 'sudo systemctl restart uav_foxglove.service'
    };

    console.log(`\n🔄 收到设备重启请求: ${deviceNames[device]}`);
    
    const command = deviceCommands[device];
    const result = await executeCommand(command, device, true);
    
    if (result.success) {
        await new Promise(resolve => setTimeout(resolve, 500));
        await updateCachedStatus();
        await broadcastServiceStatus();
    }
    
    res.json({
        success: result.success,
        message: `${deviceNames[device]} 重启${result.success ? '成功' : '失败'}`,
        device: device,
        timestamp: new Date().toISOString()
    });
});

// 基础路由
app.get('/', (req, res) => {
    console.log(`\n👋 根路径访问 - IP: ${req.ip}`);
    res.json({
        message: '欢迎访问 UAV 后端 API',
        version: '2.0.0',
        endpoints: {
            'SSE连接': '/events - 服务器推送事件',
            '设备状态查询': 'GET /api/device-status - 获取所有设备状态',
            '单个设备状态': 'GET /api/device-status/:device - 获取单个设备状态',
            '设备控制': 'POST /api/device-status - 控制单个设备',
            '批量控制': 'POST /api/all-device-status - 批量控制设备',
            '设备重启': 'POST /api/device-restart/:device - 重启设备'
        },
        serverTime: new Date().toISOString()
    });
});

// 健康检查端点
app.get('/health', (req, res) => {
    res.json({
        status: 'healthy',
        clients: clients.size,
        uptime: process.uptime(),
        timestamp: new Date().toISOString()
    });
});

// 错误处理中间件
app.use((err, req, res, next) => {
    console.error('服务器错误:', err);
    res.status(500).json({
        error: '服务器内部错误',
        message: err.message
    });
});

// 启动服务器
const server = app.listen(PORT, '0.0.0.0', () => {
    console.log('\n🚀 ==================================');
    console.log('   外设指挥中心后端服务已启动 v2.0');
    console.log('=====================================');
    console.log(`服务器运行在:`);
    console.log(`- 本地: http://localhost:${PORT}`);
    console.log(`- 健康检查: http://localhost:${PORT}/health`);

    const { networkInterfaces } = require('os');
    const nets = networkInterfaces();

    for (const name of Object.keys(nets)) {
        for (const net of nets[name]) {
            if (net.family === 'IPv4' && !net.internal) {
                console.log(`- 网络: http://${net.address}:${PORT}`);
            }
        }
    }
    console.log('=====================================');
    console.log('✨ 新功能:');
    console.log('   - 状态去重，避免重复命令');
    console.log('   - 真实服务状态查询');
    console.log('   - 自动心跳检测');
    console.log('   - 设备重启接口');
    console.log('=====================================\n');
});

// 优雅关闭
process.on('SIGTERM', () => {
    console.log('收到 SIGTERM 信号，正在关闭服务器...');
    server.close(() => {
        console.log('服务器已关闭');
        process.exit(0);
    });
});

module.exports = app;